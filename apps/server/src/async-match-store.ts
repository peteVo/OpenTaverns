import {randomUUID} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,opendirSync,readSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {createGame} from '@opentaverns/mosaic';
import {asyncDeadline,applyAsyncMosaicMove,expireAsyncMosaicTurn,startAsyncMosaic,type AsyncMosaic,type AsyncMove,type AsyncTurnFence} from './async-match';

const id=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant=z.number().int().min(0).max(8_640_000_000_000_000);
const tile=z.object({tile:id,row:z.number().int().min(0).max(4),col:z.number().int().min(0).max(4)}).strict();
const action=z.object({type:z.literal('DRAFT_AND_PLACE'),round:z.number().int().min(1).max(10),turn:z.number().int().min(1).max(40),
 revision:z.number().int().min(0).max(39),offer:id,placements:z.tuple([tile,tile])}).strict();
const turn=z.discriminatedUnion('type',[
 z.object({type:z.literal('move'),actor:id,actionId:id,at:instant,action}).strict(),
 z.object({type:z.literal('timeout'),at:instant}).strict(),
]);
const record=z.object({version:z.literal(1),matchId:id,startedAt:instant,turnHours:z.union([z.literal(1),z.literal(24),z.literal(72)]),
 seats:z.array(z.object({id,name:z.string().min(1).max(24)}).strict()).min(2).max(4),seed:z.number().int().min(0).max(0xffffffff),turns:z.array(turn).max(40)}).strict();
type RecordData=z.infer<typeof record>;
const maxBytes=48*1024;
function need(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}
function game(r:RecordData){
 let s=startAsyncMosaic(r.matchId,createGame(r.seats,r.seed),r.startedAt,r.turnHours);
 for(const [i,t] of r.turns.entries()){
  const fence={matchId:r.matchId,expectedRevision:i};
  s=t.type==='timeout'?expireAsyncMosaicTurn(s,fence,t.at):applyAsyncMosaicMove(s,t.actor,{...fence,actionId:t.actionId,action:t.action},t.at);
  need(s.game.revision===i+1,'Invalid stored async turn.');
 }
 return s;
}
function encode(r:RecordData){return JSON.stringify(record.parse(r))+'\n';}

/** Private local domain store only. Caller owns the parent TableStore writer lock.
 * Replay reconstructs the authoritative game; snapshots are not client projections.
 * File fsync + same-directory rename; no cross-file or power-loss guarantee. */
export class AsyncMatchStore{
 readonly directory:string;
 constructor(root:string,private hooks:{beforeRename?:()=>void}={}){
  this.directory=join(root,'async-mosaic');
  try{mkdirSync(this.directory,{mode:0o700});}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}
  this.check();
  // A killed writer can leave its private temp file. Fail closed on unexpected
  // entries; clean only regular, single-link staging files under the held lock.
  const entries=opendirSync(this.directory),stages:string[]=[];
  try{let count=0;for(let e=entries.readSync();e;e=entries.readSync()){
   need(++count<=272,'Async directory full.');
   if(/^\.stage-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.tmp$/.test(e.name)){
    const path=join(this.directory,e.name),st=lstatSync(path);need(st.isFile()&&st.nlink===1&&stages.length<16,'Invalid async staging file.');stages.push(path);
   }else need(/^[A-Za-z0-9_-]{1,64}\.json$/.test(e.name)&&e.isFile(),'Invalid async directory entry.');
  }}finally{entries.closeSync();}
  for(const path of stages)unlinkSync(path);
 }
 private check(){need(lstatSync(this.directory).isDirectory(),'Invalid async directory.');}
 private path(key:string){this.check();return join(this.directory,id.parse(key)+'.json');}
 private load(key:string):RecordData|null{
  const path=this.path(key);
  let fd:number;
  try{fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw e;}
  try{
   const stat=fstatSync(fd);need(stat.isFile()&&stat.nlink===1&&stat.size>0&&stat.size<=maxBytes,'Invalid async file.');
   const bytes=Buffer.alloc(stat.size+1);let n=0;
   while(n<bytes.length){const got=readSync(fd,bytes,n,bytes.length-n,null);if(!got)break;n+=got;}
   need(n===stat.size,'Changed async file.');
   const raw=bytes.subarray(0,n),r=record.parse(JSON.parse(raw.toString('utf8')));
   need(r.matchId===key&&raw.equals(Buffer.from(encode(r))),'Noncanonical async file.');return r;
  }finally{closeSync(fd);}
 }
 read(key:string){const r=this.load(key);return r?game(r):null;}
 private keys(){
  this.check();
  const keys:string[]=[],dir=opendirSync(this.directory);
  try{let count=0;for(let e=dir.readSync();e;e=dir.readSync()){
   need(++count<=272,'Async directory full.');
   if(!e.isFile()||!/^([A-Za-z0-9_-]{1,64})\.json$/.test(e.name))continue;
   const key=e.name.slice(0,-5);
   keys.push(key);
  }}finally{dir.closeSync();}
  return keys.sort();
 }
 /** Return only minimal active-match summaries for a resolved, frozen seat. */
 queue(resolveActor:(matchId:string)=>string|undefined,limit=20){
  z.number().int().min(1).max(20).parse(limit);
  const rows:{partyId:string;deadlineAt:number;ownTurn:boolean;round:number;phase:AsyncMosaic['game']['phase']}[]=[];
  for(const key of this.keys()){
   const actor=resolveActor(key);if(!actor)continue;
   try{
    const r=this.load(key);if(!r?.seats.some(seat=>seat.id===actor))continue;
    const s=game(r),due=asyncDeadline(s);if(due===null)continue;
    rows.push({partyId:key,deadlineAt:due,ownTurn:s.game.active===actor,round:s.game.round,phase:s.game.phase});
   }catch{/* Corrupt private records are not a client-visible error channel. */}
  }
  return rows.sort((a,b)=>Number(b.ownTurn)-Number(a.ownTurn)||a.deadlineAt-b.deadlineAt||
   (a.partyId<b.partyId?-1:a.partyId===b.partyId?0:1)).slice(0,limit);
 }
 /** Explicit worker step, never started by opening or reading a store. Cursor is
  * exclusive and transient: restarting at the beginning is safe. */
 sweep(nowMs:number,options:{after?:string|null;limit?:number;onAdvanced?:(snapshot:AsyncMosaic)=>void}={}){
  instant.parse(nowMs);
  const after=options.after==null?null:id.parse(options.after);
  const limit=z.number().int().min(1).max(16).parse(options.limit===undefined?4:options.limit);
  const keys=this.keys().filter(key=>after===null||key>after);
  let checked=0,advanced=0,errors=0;
  for(const key of keys.slice(0,limit)){
   checked++;
   try{
    const before=this.read(key);if(!before)continue;
    const due=asyncDeadline(before);if(due===null||due>nowMs)continue;
    const revision=before.game.revision;
    const next=this.expire({matchId:key,expectedRevision:revision},nowMs);
    if(next.game.revision===revision+1){advanced++;options.onAdvanced?.(next);}
   }catch{errors++;}
  }
  return {after:keys.length>limit?keys[limit-1]!:null,checked,advanced,errors};
 }
 private save(r:RecordData){
  const dst=this.path(r.matchId),tmp=join(this.directory,'.stage-'+randomUUID()+'.tmp'),body=encode(r);
  need(Buffer.byteLength(body)<=maxBytes,'Full async record.');
  const fd=openSync(tmp,'wx',0o600);let renamed=false;
  try{
   try{writeFileSync(fd,body);fsyncSync(fd);}finally{closeSync(fd);}
   this.hooks.beforeRename?.();renameSync(tmp,dst);renamed=true;
  }finally{if(!renamed)unlinkSync(tmp);}
 }
 create(matchId:string,seats:{id:string;name:string}[],seed:number,startedAt:number,turnHours:1|24|72=24){
  need(this.load(matchId)===null,'Existing async match.');
  const dir=opendirSync(this.directory);try{let count=0;while(dir.readSync())need(++count<256,'Async directory full.');}finally{dir.closeSync();}
  const r=record.parse({version:1,matchId,seats,seed,startedAt,turnHours,turns:[]});const s=game(r);this.save(r);return s;
 }
 private update(key:string,next:(s:AsyncMosaic)=>AsyncMosaic,t:()=>RecordData['turns'][number]){
  const r=this.load(key);need(r,'Unknown async match.');
  const prev=game(r),after=next(prev);if(after!==prev){r.turns.push(t());this.save(r);}return after;
 }
 move(actor:string,q:AsyncMove,at:number){return this.update(q.matchId,s=>applyAsyncMosaicMove(s,actor,q,at),
  ()=>({type:'move',actor,actionId:q.actionId,at,action:q.action}));}
 expire(q:AsyncTurnFence,at:number){return this.update(q.matchId,s=>expireAsyncMosaicTurn(s,q,at),()=>({type:'timeout',at}));}
}
