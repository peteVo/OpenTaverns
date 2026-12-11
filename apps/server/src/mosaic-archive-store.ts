import {constants,closeSync,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,readSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {replayGame} from '@opentaverns/mosaic';
import {z} from 'zod';
import {captureMosaicArchive,readMosaicArchive} from './mosaic-archive';

const id=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), num=z.number().int().nonnegative();
const placement=z.strictObject({tile:id,row:num.max(4),col:num.max(4)});
const action=z.discriminatedUnion('type',[z.strictObject({type:z.literal('TIMEOUT')}),z.strictObject({
  type:z.literal('DRAFT_AND_PLACE'),round:num.max(10),turn:num.max(40),revision:num.max(40),offer:id,placements:z.tuple([placement,placement])})]);
const recipe=z.strictObject({kind:z.literal('saved'),matchId:id,completedAt:num,seed:z.number().int(),
  players:z.array(z.strictObject({id,name:z.string().min(1).max(64),memberId:id})).min(2).max(4),
  log:z.array(z.strictObject({actor:z.union([id,z.literal('@system')]),action})).min(20).max(40)});
const removed=z.strictObject({kind:z.literal('removed'),matchId:id,completedAt:num});
const manifest=z.strictObject({version:z.literal(1),entries:z.array(z.discriminatedUnion('kind',[recipe,removed])).max(64)});
type Manifest=z.infer<typeof manifest>;
type Archive=ReturnType<typeof captureMosaicArchive>;
const maxBytes=1024*1024;
export const mosaicHistoryLifetimeMs=30*24*3600*1000;
const unavailable=()=>Error('Mosaic history unavailable.');
function restore(r:z.infer<typeof recipe>) {
  const game=replayGame(r.players.map(({id,name})=>({id,name})),r.seed,r.log);
  return captureMosaicArchive(r.matchId,r.completedAt,game,r.players.map(({id:seatId,memberId})=>({seatId,memberId})));
}
const encode=(m:Manifest)=>JSON.stringify(m)+'\n';
/** Caller holds the enclosing TableStore lock. Clock and completedAt are trusted server
 * milliseconds. No public route; never pass caller-supplied identity or time here.
 * At most 64 total live records/tombstones. No silent eviction. Expired records
 * become inaccessible immediately and are physically removed on prune or next save.
 * No promise of filesystem secure erasure or cross-store transactions. */
export class MosaicArchiveStore {
  readonly directory:string;
  constructor(root:string,private readonly hooks:{now?:()=>number;beforeRename?:()=>void}={}) {
    this.directory=join(root,'mosaic-history');
    try{mkdirSync(this.directory,{mode:0o700});}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}
    if(!lstatSync(this.directory).isDirectory())throw unavailable();
  }
  private read():Manifest {
    const path=join(this.directory,'history.json');
    let fd:number;
    try{fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}
    catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {version:1,entries:[]};throw e;}
    try{
      const s=fstatSync(fd); if(!s.isFile()||s.size>maxBytes)throw unavailable();
      const b=Buffer.alloc(s.size+1);let n=0;
      while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
      if(n!==s.size)throw unavailable();
      const bytes=b.subarray(0,n),m=manifest.parse(JSON.parse(bytes.toString('utf8')));
      if(!Buffer.from(encode(m)).equals(bytes)||m.entries.some((e,i)=>i>0&&m.entries[i-1]!.matchId>=e.matchId))throw unavailable();
      return m;
    }finally{closeSync(fd);}
  }
  private write(m:Manifest) {
    const bytes=encode(m);if(Buffer.byteLength(bytes)>maxBytes)throw unavailable();
    const tmp=join(this.directory,'history.next');
    // A previous process can die before rename. Only the lock owner may remove this name.
    try{unlinkSync(tmp);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
    const fd=openSync(tmp,'wx',0o600);
    try{
      try{writeFileSync(fd,bytes);fsyncSync(fd);}finally{closeSync(fd);}
      this.hooks.beforeRename?.();renameSync(tmp,join(this.directory,'history.json'));
      const dir=openSync(this.directory,constants.O_RDONLY|constants.O_DIRECTORY);
      try{fsyncSync(dir);}finally{closeSync(dir);}
    }catch(error){
      try{unlinkSync(tmp);}catch{/* Preserve the original storage error; the next lock owner can clear staging. */}
      throw error;
    }
  }
  private now(){const n=(this.hooks.now??Date.now)();if(!Number.isSafeInteger(n)||n<0)throw unavailable();return n;}
  private live(completedAt:number,now:number){return completedAt<=now&&now-completedAt<mosaicHistoryLifetimeMs;}
  save(input:Archive):'saved'|'unchanged' {
    const a=captureMosaicArchive(input.matchId,input.completedAt,input.game,input.seats),now=this.now();
    if(input.rulesVersion!==1||!this.live(a.completedAt,now))throw unavailable();
    const record=recipe.parse({kind:'saved',matchId:a.matchId,completedAt:a.completedAt,seed:a.game.seed,
      players:a.game.players.map(({id,name})=>({id,name,memberId:a.seats.find(s=>s.seatId===id)!.memberId})),log:a.game.actionLog});
    const m=this.read(),prior=m.entries.find(e=>e.matchId===a.matchId);
    if(prior){if(JSON.stringify(prior)===JSON.stringify(record))return 'unchanged';throw unavailable();}
    m.entries=m.entries.filter(e=>now-e.completedAt<mosaicHistoryLifetimeMs);
    if(m.entries.length>=64)throw unavailable();m.entries.push(record);m.entries.sort((a,b)=>a.matchId<b.matchId?-1:1);
    this.write(m);return 'saved';
  }
  list(memberId:string) {
    const now=this.now();return this.read().entries.flatMap(r=>r.kind==='saved'&&this.live(r.completedAt,now)&&r.players.some(p=>p.memberId===memberId)
      ?[{matchId:r.matchId,completedAt:r.completedAt,frames:restore(r).game.actionLog.length}]:[]).sort((a,b)=>b.completedAt-a.completedAt);
  }
  /** Bounded personal aggregates for the same verified retained records as history.
   * Wins include ties; sharedWins is the subset with multiple winners.
   * The timestamps mark earliest and latest retained completion, not lifetime milestones. */
  stats(memberId:string) {
    const now=this.now();
    const result={played:0,won:0,sharedWins:0,firstMatch:null as number|null,completed:null as number|null};
    for(const r of this.read().entries){
      if(r.kind!=='saved'||!this.live(r.completedAt,now))continue;
      const player=r.players.find(p=>p.memberId===memberId);
      if(!player)continue;
      const {game}=restore(r);
      result.played++;
      if(game.winners.includes(player.id)){result.won++;if(game.winners.length>1)result.sharedWins++;}
      result.firstMatch=Math.min(result.firstMatch??r.completedAt,r.completedAt);
      result.completed=Math.max(result.completed??r.completedAt,r.completedAt);
    }
    return result;
  }
  getFrame(matchId:string,memberId:string,frame:number) {
    const now=this.now(),r=this.read().entries.find(e=>e.matchId===matchId);
    if(r?.kind!=='saved'||!this.live(r.completedAt,now)||!r.players.some(p=>p.memberId===memberId))return null;
    return readMosaicArchive(restore(r),memberId,frame);
  }
  /** Operator-only erase for all participants; no user-supplied deletion route. */
  erase(matchId:string) {
    const m=this.read(),i=m.entries.findIndex(e=>e.matchId===matchId&&e.kind==='saved');
    if(i<0)return false;const {completedAt}=m.entries[i]!;m.entries[i]={kind:'removed',matchId,completedAt};this.write(m);return true;
  }
  prune(){const now=this.now(),m=this.read(),n=m.entries.length;m.entries=m.entries.filter(e=>now-e.completedAt<mosaicHistoryLifetimeMs);
    if(n!==m.entries.length)this.write(m);return n-m.entries.length;}
}
