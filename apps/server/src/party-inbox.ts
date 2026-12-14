import {createHash} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,opendirSync,readSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {join} from 'node:path';
import {z} from 'zod';
import {clearInbox,configureInbox,enqueueInbox,INBOX_TTL,inboxSnapshot,markInboxRead,newInbox,viewInbox} from './club-inbox';

const kinds=z.enum(['invitation','turn','deadline','match']);
const minute=z.number().int().min(0).max(1439);
const cmd=z.discriminatedUnion('type',[
 z.object({type:z.literal('preferences'),enabledKinds:z.array(kinds).max(4).refine(a=>a.length===new Set(a).size),quiet:z.object({start:minute,end:minute}).strict().refine(q=>q.start!==q.end).nullable()}).strict(),
 z.object({type:z.literal('read'),id:z.string().regex(/^[a-f0-9]{32}$/)}).strict(),z.object({type:z.literal('clear')}).strict(),
]);
const saved=z.object({party:z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),time:z.number().int().nonnegative(),since:z.partialRecord(kinds,z.number().int().nonnegative()),box:inboxSnapshot}).strict();
type Saved=z.infer<typeof saved>;
const digest=(...parts:string[])=>createHash('sha256').update(JSON.stringify(['OpenTaverns/party-inbox/v1',...parts])).digest('hex');
const bytes=(s:Saved)=>Buffer.from(JSON.stringify(saved.parse(s))+'\n');
function need(v:unknown):asserts v{if(!v)throw Error('Inbox unavailable.');}
const missing=(e:unknown)=>(e as NodeJS.ErrnoException).code==='ENOENT';

// The caller owns the exclusive TableStore lock throughout this instance's lifetime.
export class PartyInboxStore{
 private dir:string;
 constructor(root:string){
  need(lstatSync(root).isDirectory());this.dir=join(root,'party-inboxes-v1');
  mkdirSync(this.dir,{recursive:true,mode:0o700});this.checkDir();
  const stage=join(this.dir,'.stage');try{const s=lstatSync(stage);need(s.isFile()&&s.nlink===1);unlinkSync(stage);}catch(e){if(!missing(e))throw e;}
 }
 private checkDir(){const s=lstatSync(this.dir);need(s.isDirectory()&&(s.mode&0o077)===0);}
 private read(file:string):Saved|undefined{
  let fd:number;
  try{fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}catch(e){if(missing(e))return;throw e;}
  try{
   const st=fstatSync(fd);need(st.isFile()&&st.nlink===1&&(st.mode&0o077)===0&&st.size>0&&st.size<=32768);
   const b=Buffer.alloc(st.size+1);let n=0;while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
   need(n===st.size);const state=saved.parse(JSON.parse(b.subarray(0,n).toString()));
   need(bytes(state).equals(b.subarray(0,n))&&state.box.prefs.enabled.every(k=>state.since[k]!==undefined&&state.since[k]!<=state.time));
   return state;
  }finally{closeSync(fd);}
 }
 private write(file:string,state:Saved){
  const data=bytes(state);need(data.length<=32768);const stage=join(this.dir,'.stage'),out=openSync(stage,'wx',0o600);
  try{try{writeFileSync(out,data);fsyncSync(out);}finally{closeSync(out);}renameSync(stage,file);}
  catch(e){try{unlinkSync(stage);}catch{/* Preserve the original storage error. */}throw e;}
 }
 private files(){
  const files:string[]=[];let count=0;const dir=opendirSync(this.dir);
  try{for(let item=dir.readSync();item;item=dir.readSync()){need(++count<=2048);if(/^[a-f0-9]{64}\.json$/.test(item.name))files.push(item.name);}}
  finally{dir.closeSync();}
  return {files,count};
 }
 private access(party:string,owner:string,ms:number,change?:(box:Saved['box'],s:number,since:Saved['since'])=>Saved['box']){
  this.checkDir();need(Number.isSafeInteger(ms)&&ms>=0);const now=Math.floor(ms/1000);
  const file=join(this.dir,digest(party,owner)+'.json');
  const existing=this.read(file),state=existing??saved.parse({party,time:0,since:{},box:newInbox(owner)});
  need(state.party===party&&state.box.owner===owner&&ms>=state.time);
  const current={...state.box,rows:state.box.rows.filter(r=>r.created+INBOX_TTL>now)};
  const box=change?change(current,now,state.since):current;
  if(JSON.stringify(box)!==JSON.stringify(state.box)){
   if(!existing)need(this.files().count<2048);
   const since:Saved['since']={};
   for(const k of box.prefs.enabled)since[k]=state.box.prefs.enabled.includes(k)&&JSON.stringify(box.prefs.quiet)===JSON.stringify(state.box.prefs.quiet)?state.since[k]!:ms;
   this.write(file,{party,time:ms,since,box});
  }
  const {prefs,items}=viewInbox(box,owner,now);
  return {preferences:{enabledKinds:prefs.enabled,quiet:prefs.quiet},notices:items};
 }
 /** Bounded idle cleanup. Retain the owner's preferences and opt-in
  * cutoff; don't touch a noncanonical, wrongly named or newer snapshot. */
 sweep(ms:number,after:string|null,limit=16){
  this.checkDir();need(Number.isSafeInteger(ms)&&ms>=0&&Number.isInteger(limit)&&limit>=1&&limit<=32);
  need(after===null||/^[a-f0-9]{64}\.json$/.test(after));
  const names=this.files().files.sort().filter(name=>after===null||name>after);
  const now=Math.floor(ms/1000);let removed=0;
  for(const name of names.slice(0,limit)){
   try{
    const file=join(this.dir,name),state=this.read(file);
    if(!state||ms<state.time||name!==digest(state.party,state.box.owner)+'.json')continue;
    const rows=state.box.rows.filter(row=>row.created+INBOX_TTL>now);
    if(rows.length===state.box.rows.length)continue;
    this.write(file,{...state,time:ms,box:{...state.box,rows}});
    removed+=state.box.rows.length-rows.length;
   }catch{/* An invalid inbox must not stop other owners' cleanup. */}
  }
  return {after:names.length>limit?names[limit-1]!:null,removed};
 }
 notify(party:string,actor:string,kind:z.infer<typeof kinds>,stableEventId:string,eventMs:number,nowMs=eventMs){
  need(typeof stableEventId==='string'&&stableEventId.length>0&&stableEventId.length<=512);
  kinds.parse(kind);need(Number.isSafeInteger(eventMs)&&eventMs>=0&&eventMs<=nowMs);
  this.access(party,actor,nowMs,(box,s,since)=>since[kind]===undefined||eventMs<=since[kind]!?box:
   enqueueInbox(box,actor,{id:digest(party,actor,kind,stableEventId).slice(0,32),kind,created:Math.floor(eventMs/1000)},s,Math.floor(eventMs/60000)%1440));
 }
 view(party:string,actor:string,nowMs:number){return this.access(party,actor,nowMs);}
 command(party:string,actor:string,input:unknown,nowMs:number){
  const c=cmd.parse(input);
  return this.access(party,actor,nowMs,(box,s)=>c.type==='preferences'?configureInbox(box,actor,{enabled:c.enabledKinds,quiet:c.quiet},s):
   c.type==='read'?markInboxRead(box,actor,c.id,s):clearInbox(box,actor,s));
 }
}
type Access=(req:IncomingMessage,id:string)=>string|null|undefined;
export function partyInboxHandler(store:PartyInboxStore|null,access:Access,clock=Date.now){
 return async(req:IncomingMessage,res:ServerResponse,url:URL,readBody:(r:IncomingMessage)=>Promise<unknown>):Promise<boolean>=>{
  const match=/^\/api\/parties\/([a-f0-9]{48})\/inbox$/.exec(url.pathname);if(!match)return false;
  function reply(status:number,value:unknown){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','cross-origin-resource-policy':'same-origin','x-content-type-options':'nosniff'});res.end(JSON.stringify(value));return true;}
  const hidden=()=>reply(404,{error:'Inbox unavailable.'});
  const host='127.0.0.1:'+req.socket.localPort,origin='http://'+host;
  if(!store||req.url!==url.pathname||req.socket.remoteAddress!=='127.0.0.1'||req.socket.localAddress!=='127.0.0.1'||!req.socket.localPort||
   req.headers.host!==host||Object.keys(req.headers).some(k=>k==='forwarded'||k.startsWith('x-forwarded-'))||
   ((req.method!=='GET'||req.headers.origin!==undefined)&&req.headers.origin!==origin))return hidden();
  try{const id=match[1]!,actor=access(req,id);if(!actor)return hidden();
   if(req.method==='GET')return reply(200,store.view(id,actor,clock()));
   if(req.method!=='POST')return hidden();
   if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return reply(415,{error:'Use JSON.'});
   const c=cmd.safeParse(await readBody(req).catch(()=>undefined));if(!c.success)return reply(400,{error:'Invalid inbox command.'});
   if(access(req,id)!==actor)return hidden();
   return reply(200,store.command(id,actor,c.data,clock()));
  }catch{return reply(503,{error:'Inbox unavailable.'});}
 };
}
