import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyAction, type Game } from '@opentaverns/cipher';
import { z } from 'zod';
import { captureCipherArchive, readCipherArchive } from './cipher-archive';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const team = z.enum(['amber','indigo']);
const revision = z.number().int().min(0).max(359);
const action = z.discriminatedUnion('type', [
  z.strictObject({ type:z.literal('CLUE'), revision, word:z.string().min(2).max(30), count:z.number().int().min(1).max(3) }),
  z.strictObject({ type:z.literal('GUESS'), revision, cell:z.number().int().min(0).max(19) }),
  z.strictObject({ type:z.enum(['PASS','WITHDRAW','TIMEOUT']), revision }),
]);
const recipe = z.strictObject({
  kind:z.literal('saved'), matchId:id, completedAt:instant, rules:z.literal(1), terminalDigest:digest,
  locale:z.enum(['en','vi','de']), first:team, words:z.array(z.string().min(1).max(64)).length(20),
  key:z.array(z.enum(['amber','indigo','neutral','trap'])).length(20),
  players:z.array(z.strictObject({ seatId:id, memberId:id, name:z.string().min(1).max(64) })).min(4).max(10),
  log:z.array(z.strictObject({ actor:z.union([id,z.literal('@system')]), action })).min(1).max(360),
});
const removed = z.strictObject({ kind:z.literal('removed'), matchId:id, completedAt:instant });
const index = z.strictObject({ version:z.literal(1), entries:z.array(z.discriminatedUnion('kind',[recipe,removed])).max(64) });
const signed = z.strictObject({ index, mac:digest });
type Index = z.infer<typeof index>;
type Recipe = z.infer<typeof recipe>;
type Seats = Parameters<typeof captureCipherArchive>[3];
type Hooks = { now?:()=>number; beforeRename?:()=>void };
const maxBytes = 2 * 1024 * 1024;
export const cipherHistoryLifetimeMs = 30 * 24 * 3600 * 1000;
const unavailable = () => Error('Cipher history unavailable.');
function need(ok:unknown):asserts ok { if (!ok) throw unavailable(); }

// Stable object order across the capture/replay path and engine revisions. Presence
// alone is not part of play. A semantically changed replay must never replace history.
function canonical(value:unknown):string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const o = value as Record<string,unknown>;
  return '{' + Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',') + '}';
}
function terminalDigest(g:Game) {
  return createHash('sha256').update(canonical({...g,players:g.players.map(p=>({...p,connected:true}))})).digest('hex');
}
function replayRecipe(r:Recipe) {
  let game:Game = {gameVersion:r.rules,locale:r.locale,first:r.first,active:r.first,words:r.words,key:r.key,
    players:r.players.map((p,i)=>({id:p.seatId,name:p.name,team:i%2?'indigo':'amber',master:i<2,connected:true})),
    revealed:Array<boolean>(20).fill(false),phase:'CLUE',turn:1,revision:0,clue:null,winner:null,reason:null,log:[]};
  for (const {actor,action} of r.log) game=applyAction(game,actor,action);
  need(game.phase==='GAME_OVER'&&terminalDigest(game)===r.terminalDigest);
  return game;
}
function restore(r:Recipe) {
  return captureCipherArchive(r.matchId,r.completedAt,replayRecipe(r),r.players);
}

/** Server-only, single writer under the caller's TableStore lock. Provide a stable
 * 32-byte secret and an authenticated frozen membership binding, not request params.
 * Private word keys are needed for historical master views. They are authenticated
 * but not encrypted at rest: the directory and its backups need private access.
 * An operator may erase a match for everyone; expiry hides it before physical prune.
 * No route, multi-process lock, secure erasure or backup rollback detection here. */
export class CipherArchiveStore {
  readonly directory:string;
  private readonly key:Buffer;
  constructor(root:string,key:Uint8Array,private hooks:Hooks={}) {
    need(key instanceof Uint8Array && key.length===32 && lstatSync(root).isDirectory());
    this.key=Buffer.from(key);
    this.directory=join(root,'cipher-history');
    try { mkdirSync(this.directory,{mode:0o700}); }
    catch (e) { if ((e as NodeJS.ErrnoException).code!=='EEXIST') throw e; }
    this.checkDirectory();
  }
  private checkDirectory() {
    const s=lstatSync(this.directory); need(s.isDirectory() && !(s.mode&0o077));
  }
  private now() { const n=(this.hooks.now??Date.now)();need(Number.isSafeInteger(n)&&n>=0);return n; }
  private live(completedAt:number,now:number) { return completedAt<=now && now-completedAt<cipherHistoryLifetimeMs; }
  private mac(m:Index) {
    return createHmac('sha256',this.key).update('OpenTaverns/CipherHistory/v1\0').update(JSON.stringify(m)).digest();
  }
  private read():Index {
    this.checkDirectory();
    let fd:number;
    try {fd=openSync(join(this.directory,'history.json'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}
    catch (e) {if ((e as NodeJS.ErrnoException).code==='ENOENT') return {version:1,entries:[]};throw unavailable();}
    try {
      const s=fstatSync(fd);need(s.isFile()&&s.nlink===1&&!(s.mode&0o077)&&s.size>0&&s.size<=maxBytes);
      const b=Buffer.alloc(s.size+1);let n=0;
      while(n<b.length) {const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
      need(n===s.size);
      const envelope=signed.parse(JSON.parse(b.subarray(0,n).toString('utf8')));
      need(b.subarray(0,n).equals(Buffer.from(JSON.stringify(envelope)+'\n')));
      need(timingSafeEqual(this.mac(envelope.index),Buffer.from(envelope.mac,'hex')));
      const entries=envelope.index.entries;
      need(entries.every((e,i)=>i===0||entries[i-1]!.matchId<e.matchId));
      return envelope.index;
    } catch {throw unavailable();} finally {closeSync(fd);}
  }
  private write(m:Index) {
    this.checkDirectory();
    const bytes=Buffer.from(JSON.stringify({index:m,mac:this.mac(m).toString('hex')})+'\n');
    need(bytes.length<=maxBytes);
    const tmp=join(this.directory,'history.next');
    try {unlinkSync(tmp);} catch (e) {if ((e as NodeJS.ErrnoException).code!=='ENOENT') throw e;}
    const fd=openSync(tmp,'wx',0o600);
    try {
      try {writeFileSync(fd,bytes);fsyncSync(fd);} finally {closeSync(fd);}
      this.hooks.beforeRename?.();renameSync(tmp,join(this.directory,'history.json'));
      const dir=openSync(this.directory,constants.O_RDONLY|constants.O_DIRECTORY);
      try {fsyncSync(dir);} finally {closeSync(dir);}
    } catch (e) {
      try {unlinkSync(tmp);} catch { /* Uncommitted staging only. */ }
      throw e;
    }
  }
  save(matchId:string,completedAt:number,terminal:Game,seats:Seats):'saved'|'unchanged' {
    const now=this.now();need(this.live(completedAt,now));
    captureCipherArchive(matchId,completedAt,terminal,seats);
    const r=recipe.parse({kind:'saved',matchId,completedAt,rules:terminal.gameVersion,terminalDigest:terminalDigest(terminal),
      locale:terminal.locale,first:terminal.first,words:terminal.words,key:terminal.key,
      players:terminal.players.map(p=>({seatId:p.id,memberId:seats.find(s=>s.seatId===p.id)!.memberId,name:p.name})),log:terminal.log});
    // Validate the exact serialized recipe before committing. Roles are derived
    // from original seat order; a format or reconstruction change must not leave
    // an acknowledged record whose terminal state cannot be restored.
    replayRecipe(recipe.parse(JSON.parse(JSON.stringify(r))));
    const m=this.read(),prior=m.entries.find(e=>e.matchId===matchId);
    if(prior) {need(JSON.stringify(prior)===JSON.stringify(r));return 'unchanged';}
    m.entries=m.entries.filter(e=>now-e.completedAt<cipherHistoryLifetimeMs);
    need(m.entries.length<64);m.entries.push(r);m.entries.sort((a,b)=>a.matchId<b.matchId?-1:1);
    this.write(m);return 'saved';
  }
  list(memberId:string) {
    const now=this.now();
    return this.read().entries.flatMap(r=>{
      if(r.kind!=='saved'||!this.live(r.completedAt,now)||!r.players.some(p=>p.memberId===memberId))return [];
      const a=restore(r);return [{matchId:a.matchId,completedAt:a.completedAt,frames:a.frames}];
    }).sort((a,b)=>b.completedAt-a.completedAt);
  }
  getFrame(matchId:string,memberId:string,frame:number,mode:'public'|'viewer'='public') {
    const now=this.now(),r=this.read().entries.find(e=>e.matchId===matchId);
    if(r?.kind!=='saved'||!this.live(r.completedAt,now)||!r.players.some(p=>p.memberId===memberId)||
       !Number.isInteger(frame)||frame<0||frame>r.log.length||(mode!=='public'&&mode!=='viewer'))return null;
    return readCipherArchive(restore(r),memberId,frame,mode);
  }
  erase(matchId:string) {
    const m=this.read(),i=m.entries.findIndex(e=>e.matchId===matchId&&e.kind==='saved');
    if(i<0)return false;m.entries[i]={kind:'removed',matchId,completedAt:m.entries[i]!.completedAt};this.write(m);return true;
  }
  prune() {
    const now=this.now(),m=this.read(),n=m.entries.length;m.entries=m.entries.filter(e=>now-e.completedAt<cipherHistoryLifetimeMs);
    if(n!==m.entries.length)this.write(m);return n-m.entries.length;
  }
}
