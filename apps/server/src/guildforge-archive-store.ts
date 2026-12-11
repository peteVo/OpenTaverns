import { createHmac, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cardIds, maxReplaySteps, type Game } from '@opentaverns/guildforge';
import { z } from 'zod';
import { beginGuildforgeReplay, prepareGuildforgeRecipe, readGuildforgeArchive, restoreGuildforgeArchive, type GuildforgeReplaySeat } from './guildforge-archive';

const id=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const revision=z.number().int().min(0).max(maxReplaySteps-1);
const card=z.enum(cardIds);
const action=z.discriminatedUnion('type',[
  z.strictObject({type:z.enum(['PLAY','BUY']),revision,card}),
  z.strictObject({type:z.literal('CHOOSE'),revision,card:z.nullable(card)}),
  z.strictObject({type:z.enum(['MARKET','END']),revision}),
]);
const player=z.strictObject({seatId:id,name:z.string().min(1).max(64),memberId:z.nullable(hash)});
const opening=z.strictObject({matchId:id,startedAt:instant,seed:z.number().int().min(0).max(0xffffffff),seats:z.array(player).min(2).max(4)});
const pending=opening.extend({kind:z.literal('pending')});
const completed=opening.extend({kind:z.literal('completed'),rules:z.literal(1),completedAt:instant,steps:z.array(action).min(1).max(maxReplaySteps),terminalDigest:hash});
const removed=z.strictObject({kind:z.literal('removed'),matchId:id,removedAt:instant});
const index=z.strictObject({version:z.literal(1),generation:instant,writtenAt:instant,
  entries:z.array(z.discriminatedUnion('kind',[pending,completed,removed])).max(64)});
const envelope=z.strictObject({index,mac:hash});
type Manifest=z.infer<typeof index>;
type Entry=Manifest['entries'][number];
type Hooks={now?:()=>number; beforeRename?:()=>void; minimumGeneration?:()=>number};
const maxBytes=2*1024*1024;
export const guildforgeHistoryLifetimeMs=30*24*3600*1000;
const unavailable=()=>Error('Guildforge history unavailable.');
function need(ok:unknown):asserts ok {if(!ok)throw unavailable();}
const missing=(error:unknown)=>(error as NodeJS.ErrnoException).code==='ENOENT';
const retentionFrom=(e:Entry)=>e.kind==='completed'?e.completedAt:e.kind==='removed'?e.removedAt:e.startedAt;
const live=(when:number,now:number)=>when<=now&&now-when<guildforgeHistoryLifetimeMs;
function syncDirectory(directory:string) {
  const fd=openSync(directory,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
  try{fsyncSync(fd);}finally{closeSync(fd);}
}

/** Private single-writer service under the caller's TableStore lock. Keep a
 * stable 32-byte key outside backup snapshots and load trusted member identity
 * from the room/session, not request params. No raw bearer/cookie belongs in
 * any seat ID or label. The store hashes member IDs per match; private seeds
 * and action recipes are authenticated, not encrypted. Secure the data path
 * and backups. Expiry hides before pruning; erasure is not secure disk wiping.
 * An independently saved generation floor can reject old validly signed backups;
 * the class does not create, preserve or advance that external trust anchor. */
export class GuildforgeArchiveStore {
  readonly directory:string;
  private readonly key:Buffer;
  private seenGeneration=0;
  private seenTime=0;
  constructor(root:string,key:Uint8Array,private hooks:Hooks={}) {
    need(key instanceof Uint8Array&&key.length===32&&lstatSync(root).isDirectory());
    this.key=Buffer.from(key);this.directory=join(root,'guildforge-history');
    try{mkdirSync(this.directory,{mode:0o700});syncDirectory(root);}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}
    this.checkDirectory();
  }
  private checkDirectory() {
    const s=lstatSync(this.directory);need(s.isDirectory()&&(s.mode&0o077)===0);
  }
  private generationFloor() {
    const floor=(this.hooks.minimumGeneration??(()=>0))();need(Number.isSafeInteger(floor)&&floor>=0);
    return Math.max(floor,this.seenGeneration);
  }
  private now(m:Manifest) {
    const now=(this.hooks.now??Date.now)();need(Number.isSafeInteger(now)&&now>=Math.max(m.writtenAt,this.seenTime));
    this.seenTime=now;return now;
  }
  private mac(m:Manifest) {
    return createHmac('sha256',this.key).update('OpenTaverns/GuildforgeHistory/v1\0').update(JSON.stringify(m)).digest();
  }
  private member(matchId:string,memberId:string) {
    return createHmac('sha256',this.key).update('OpenTaverns/GuildforgeMember/v1\0').update(matchId).update('\0').update(memberId).digest('hex');
  }
  private read():Manifest {
    this.checkDirectory();
    let fd:number;
    try{fd=openSync(join(this.directory,'history.json'),constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW);}
    catch(error){if(missing(error)&&this.generationFloor()===0)return {version:1,writtenAt:0,generation:0,entries:[]};throw unavailable();}
    try{
      const s=fstatSync(fd);need(s.isFile()&&s.nlink===1&&(s.mode&0o077)===0&&s.size>0&&s.size<=maxBytes);
      const b=Buffer.alloc(s.size+1);let n=0;
      while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
      need(n===s.size);
      const doc=envelope.parse(JSON.parse(b.subarray(0,n).toString('utf8')));
      need(b.subarray(0,n).equals(Buffer.from(JSON.stringify(doc)+'\n')));
      const m=doc.index;
      need(timingSafeEqual(this.mac(m),Buffer.from(doc.mac,'hex'))&&m.generation>=1&&m.generation>=this.generationFloor());
      need(m.entries.every((e,i)=>(!i||m.entries[i-1]!.matchId<e.matchId)&&retentionFrom(e)<=m.writtenAt&&
        (e.kind!=='completed'||e.startedAt<=e.completedAt)));
      this.seenGeneration=m.generation;
      return m;
    }catch{throw unavailable();}finally{closeSync(fd);}
  }
  get generation() {return this.read().generation;}
  private write(old:Manifest,now:number,entries:Entry[]) {
    this.checkDirectory();
    const m=index.parse({...old,generation:old.generation+1,writtenAt:now,
      entries:[...entries].sort((a,b)=>a.matchId<b.matchId?-1:1)});
    const bytes=Buffer.from(JSON.stringify({index:m,mac:this.mac(m).toString('hex')})+'\n');
    need(bytes.length<=maxBytes);
    const tmp=join(this.directory,'history.next');
    try{unlinkSync(tmp);}catch(error){if(!missing(error))throw error;}
    const fd=openSync(tmp,'wx',0o600);
    try{
      try{writeFileSync(fd,bytes);fsyncSync(fd);}finally{closeSync(fd);}
      this.hooks.beforeRename?.();renameSync(tmp,join(this.directory,'history.json'));
      this.seenGeneration=m.generation;
      syncDirectory(this.directory);
    }catch(error){try{unlinkSync(tmp);}catch{/* Only an uncommitted staging file. */}throw error;}
  }

  /** For new trusted match IDs only. Commit the original roster before returning
   * the fresh authoritative game. Never recreate/restart an existing opening. */
  begin(matchId:string,seats:readonly GuildforgeReplaySeat[],seed:number):Game {
    const m=this.read(),now=this.now(m);
    need(id.safeParse(matchId).success&&!m.entries.some(e=>e.matchId===matchId)&&Array.isArray(seats));
    const frozen=seats.map(({seatId,name,memberId})=>{
      need(memberId===null||id.safeParse(memberId).success);
      return {seatId,name,memberId:memberId===null?null:this.member(matchId,memberId)};
    });
    const r=pending.parse({kind:'pending',matchId,startedAt:now,seed,seats:frozen});
    const {game}=beginGuildforgeReplay(matchId,r.seats,seed);
    this.write(m,now,[...m.entries.filter(e=>live(retentionFrom(e),now)),r]);
    return game;
  }

  /** No roster changes can be made here. After restart the caller supplies the
   * authoritative terminal game with its contiguous engine trace, not raw moves. */
  save(matchId:string,completedAt:number,terminal:Game):'saved'|'unchanged' {
    const m=this.read(),now=this.now(m);
    const p=m.entries.find(e=>e.matchId===matchId);
    need(p&&p.kind!=='removed'&&live(retentionFrom(p),now)&&live(completedAt,now)&&Number.isSafeInteger(completedAt)&&completedAt>=p.startedAt);
    const {binding}=beginGuildforgeReplay(matchId,p.seats,p.seed);
    const r=completed.parse({kind:'completed',startedAt:p.startedAt,...prepareGuildforgeRecipe(binding,completedAt,terminal)});
    if(p.kind==='completed'){need(JSON.stringify(r)===JSON.stringify(p));return 'unchanged';}
    restoreGuildforgeArchive(completed.parse(JSON.parse(JSON.stringify(r))));
    this.write(m,now,m.entries.map(e=>e===p?r:e).filter(e=>live(retentionFrom(e),now)));
    return 'saved';
  }
  list(memberId:string) {
    if(!id.safeParse(memberId).success)return [];
    const m=this.read(),now=this.now(m);
    return m.entries.filter(e=>e.kind==='completed').sort((a,b)=>b.completedAt-a.completedAt||a.matchId.localeCompare(b.matchId))
      .filter(e=>live(e.completedAt,now)&&e.seats.some(s=>s.memberId===this.member(e.matchId,memberId)))
      .slice(0,16).map(e=>{
        const {matchId,completedAt,frames}=restoreGuildforgeArchive(e);return {matchId,completedAt,frames};
      });
  }
  getFrame(matchId:string,memberId:string,frame:number,mode:'public'|'viewer'='public') {
    if(!id.safeParse(matchId).success||!id.safeParse(memberId).success||!Number.isInteger(frame)||frame<0||
       (mode!=='public'&&mode!=='viewer'))return null;
    const m=this.read(),now=this.now(m),e=m.entries.find(e=>e.matchId===matchId);
    if(e?.kind!=='completed'||!live(e.completedAt,now)||frame>e.steps.length)return null;
    const member=this.member(matchId,memberId);
    if(!e.seats.some(s=>s.memberId===member))return null;
    return readGuildforgeArchive(restoreGuildforgeArchive(e),member,frame,mode);
  }
  erase(matchId:string):boolean {
    const m=this.read(),now=this.now(m),p=m.entries.find(e=>e.matchId===matchId);
    if(!p||p.kind==='removed')return false;
    this.write(m,now,m.entries.map(e=>e===p?{kind:'removed',matchId,removedAt:now}:e));
    return true;
  }
  prune():number {
    const m=this.read(),now=this.now(m),kept=m.entries.filter(e=>live(retentionFrom(e),now));
    if(kept.length!==m.entries.length)this.write(m,now,kept);
    return m.entries.length-kept.length;
  }
}
