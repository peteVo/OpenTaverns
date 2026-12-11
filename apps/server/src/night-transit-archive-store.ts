import { createHmac,timingSafeEqual } from 'node:crypto';
import { closeSync,constants,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,readSync,renameSync,unlinkSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Game } from '@opentaverns/night-transit';
import { z } from 'zod';
import { captureNightHistoryRecipe,exactNightHistoryOpening,nightHistoryDigest,nightHistoryId,nightHistoryOpening,
  nightHistoryRecipe,nightHistoryTime,nightHistoryUnavailable,projectNightHistoryFrame,verifyNightHistoryRecipe,type NightHistorySeat } from './night-transit-archive';

const tombstone=z.strictObject({kind:z.literal('removed'),matchId:nightHistoryId,completedAt:nightHistoryTime});
const manifest=z.strictObject({version:z.literal(1),writtenAt:nightHistoryTime,items:z.array(z.discriminatedUnion('kind',[nightHistoryRecipe,tombstone])).max(64)});
const envelope=z.strictObject({manifest,mac:nightHistoryDigest});
export const nightHistorySeal=z.strictObject({issuedAt:nightHistoryTime,binding:nightHistoryDigest});
type Seal=z.infer<typeof nightHistorySeal>;
type Manifest=z.infer<typeof manifest>;
type Hooks={now?:()=>number; beforeRename?:()=>void};
const maxBytes=2*1024*1024;
export const nightHistoryLifetimeMs=30*24*3600*1000;
const unavailable=nightHistoryUnavailable;
function need(ok:unknown):asserts ok {if(!ok)throw unavailable();}
const missing=(e:unknown)=>(e as NodeJS.ErrnoException).code==='ENOENT';
const live=(t:number,now:number)=>t<=now&&now-t<nightHistoryLifetimeMs;
function syncDirectory(directory:string) {
  const fd=openSync(directory,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
  try{fsyncSync(fd);}finally{closeSync(fd);}
}

/** Private single writer, called under a stable server TableStore lock. Arm
 * only the real revision-zero room with original frozen member bindings; persist
 * its seal beside that room. Save only after the terminal room has committed, with
 * an authoritative completion time. The key must be server-owned and stable
 * across restarts. Store member digests, not bare membership IDs or credentials.
 * Exact Shadow movement reconstructs the result privately; directory and backups
 * must remain private. No routes, live archive, full truth projection, or
 * protection against restoring a complete but older authenticated backup. */
export class NightTransitArchiveStore {
  readonly directory:string;
  private readonly key:Buffer;
  private seenTime=0;
  constructor(root:string,key:Uint8Array,private hooks:Hooks={}) {
    need(key instanceof Uint8Array&&key.length===32&&lstatSync(root).isDirectory());
    this.key=Buffer.from(key);this.directory=join(root,'night-transit-history');
    try{mkdirSync(this.directory,{mode:0o700});syncDirectory(root);}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}
    this.checkDirectory();
  }
  private checkDirectory() {
    const s=lstatSync(this.directory);need(s.isDirectory()&&(s.mode&0o077)===0);
  }
  private now(writtenAt=0) {
    const now=(this.hooks.now??Date.now)();need(Number.isSafeInteger(now)&&now>=Math.max(writtenAt,this.seenTime));
    this.seenTime=now;return now;
  }
  private mac(domain:string,value:unknown) {
    return createHmac('sha256',this.key).update('OpenTaverns/NightTransitHistory/v1/'+domain+'\0').update(JSON.stringify(value)).digest();
  }
  private member(matchId:string,memberId:string) {
    return this.mac('member',[matchId,memberId]).toString('hex');
  }
  private opening(matchId:string,game:Game,seats:readonly NightHistorySeat[]) {
    need(nightHistoryId.safeParse(matchId).success&&Array.isArray(seats)&&seats.length===game.players.length&&
      new Set(seats.map(s=>s.seatId)).size===seats.length&&seats.every(s=>game.players.some(p=>p.id===s.seatId)&&
        (s.memberId===null||nightHistoryId.safeParse(s.memberId).success)));
    return nightHistoryOpening.parse({seed:game.seed,settings:game.settings,seats:game.players.map(({id,name})=>{
      const member=seats.find(s=>s.seatId===id)!.memberId;
      return {id,name,member:member===null?null:this.member(matchId,member)};
    })});
  }
  arm(matchId:string,game:Game,seats:readonly NightHistorySeat[]):Seal {
    const opening=this.opening(matchId,game,seats);
    exactNightHistoryOpening(opening,game);
    const issuedAt=this.now();
    return {issuedAt,binding:this.mac('opening',[matchId,issuedAt,opening]).toString('hex')};
  }
  private read():Manifest {
    this.checkDirectory();
    let fd:number;
    try{fd=openSync(join(this.directory,'history.json'),constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW);}
    catch(error){if(missing(error))return {version:1,writtenAt:0,items:[]};throw unavailable();}
    try{
      const s=fstatSync(fd);need(s.isFile()&&s.nlink===1&&(s.mode&0o077)===0&&s.size>0&&s.size<=maxBytes);
      const b=Buffer.alloc(s.size+1);let n=0;
      while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
      need(n===s.size);
      const doc=envelope.parse(JSON.parse(b.subarray(0,n).toString('utf8')));
      need(b.subarray(0,n).equals(Buffer.from(JSON.stringify(doc)+'\n')));
      const m=doc.manifest;
      need(timingSafeEqual(this.mac('manifest',m),Buffer.from(doc.mac,'hex'))&&m.items.every((e,i)=>
        (!i||m.items[i-1]!.matchId<e.matchId)&&e.completedAt<=m.writtenAt));
      return m;
    }catch{throw unavailable();}finally{closeSync(fd);}
  }
  private write(now:number,items:Manifest['items']) {
    this.checkDirectory();
    const m=manifest.parse({version:1,writtenAt:now,items:[...items].sort((a,b)=>a.matchId<b.matchId?-1:1)});
    const bytes=Buffer.from(JSON.stringify({manifest:m,mac:this.mac('manifest',m).toString('hex')})+'\n');
    need(bytes.length<=maxBytes);
    const tmp=join(this.directory,'history.next');
    try{unlinkSync(tmp);}catch(error){if(!missing(error))throw error;}
    const fd=openSync(tmp,'wx',0o600);
    try{
      try{writeFileSync(fd,bytes);fsyncSync(fd);}finally{closeSync(fd);}
      this.hooks.beforeRename?.();renameSync(tmp,join(this.directory,'history.json'));syncDirectory(this.directory);
    }catch(error){try{unlinkSync(tmp);}catch{/* Only an uncommitted staging file. */}throw error;}
  }
  save(matchId:string,completedAt:number,terminal:Game,seats:readonly NightHistorySeat[],seal:Seal):'saved'|'unchanged' {
    const m=this.read(),now=this.now(m.writtenAt);
    const opening=this.opening(matchId,terminal,seats),start=nightHistorySeal.parse(seal);
    need(nightHistoryTime.safeParse(completedAt).success&&live(completedAt,now)&&start.issuedAt<=completedAt&&
      timingSafeEqual(this.mac('opening',[matchId,start.issuedAt,opening]),Buffer.from(start.binding,'hex')));
    const r=captureNightHistoryRecipe(matchId,completedAt,opening,terminal),prior=m.items.find(e=>e.matchId===matchId);
    if(prior){need(JSON.stringify(prior)===JSON.stringify(r));return 'unchanged';}
    verifyNightHistoryRecipe(nightHistoryRecipe.parse(JSON.parse(JSON.stringify(r))));
    this.write(now,[...m.items.filter(e=>live(e.completedAt,now)),r]);return 'saved';
  }
  list(memberId:string) {
    if(!nightHistoryId.safeParse(memberId).success)return [];
    const m=this.read(),now=this.now(m.writtenAt);
    return m.items.filter(e=>e.kind==='saved').filter(e=>live(e.completedAt,now)&&e.seats.some(s=>s.member===this.member(e.matchId,memberId)))
      .sort((a,b)=>b.completedAt-a.completedAt||a.matchId.localeCompare(b.matchId)).slice(0,16).map(e=>{
        verifyNightHistoryRecipe(e);return {matchId:e.matchId,completedAt:e.completedAt,frames:e.log.length};
      });
  }
  getFrame(matchId:string,memberId:string,frame:number) {
    if(!nightHistoryId.safeParse(matchId).success||!nightHistoryId.safeParse(memberId).success||!Number.isInteger(frame)||frame<0)return null;
    const m=this.read(),now=this.now(m.writtenAt),e=m.items.find(e=>e.matchId===matchId);
    if(e?.kind!=='saved'||!live(e.completedAt,now)||!e.seats.some(s=>s.member===this.member(matchId,memberId)))return null;
    return projectNightHistoryFrame(e,frame);
  }
  erase(matchId:string) {
    const m=this.read(),now=this.now(m.writtenAt),item=m.items.find(e=>e.matchId===matchId);
    if(!item||item.kind!=='saved')return false;
    this.write(now,m.items.map(e=>e!==item?e:{kind:'removed',matchId,completedAt:item.completedAt}));return true;
  }
  prune() {
    const m=this.read(),now=this.now(m.writtenAt),remaining=m.items.filter(e=>live(e.completedAt,now));
    if(remaining.length!==m.items.length)this.write(now,remaining);
    return m.items.length-remaining.length;
  }
}
