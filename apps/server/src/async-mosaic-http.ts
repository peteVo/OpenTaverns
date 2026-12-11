import {randomInt} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {project} from '@opentaverns/mosaic';
import {z} from 'zod';
import {asyncDeadline,type AsyncMosaic,type AsyncMove} from './async-match';
import type {AsyncMatchStore} from './async-match-store';

type Access={actor:string;open:boolean;host:boolean;agreedHours?:1|24|72;players:{id:string;name:string;ready:boolean}[]};
const start=z.object({turnHours:z.union([z.literal(1),z.literal(24),z.literal(72)])}).strict();
const fence=z.object({matchId:z.string(),expectedRevision:z.number().int().min(0).max(40),actionId:z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),action:z.object({}).passthrough()}).strict();
function view(s:AsyncMosaic,actor:string){
 const v=project(s.game),seat=(id:string|null)=>v.players.find(p=>p.id===id)?.seat??null;
 return {matchId:s.metadata.matchId,revision:v.revision,deadlineAt:asyncDeadline(s),turnHours:s.metadata.turnHours,
  selfSeat:seat(actor),activeSeat:seat(v.active),phase:v.phase,round:v.round,turn:v.turn,market:v.market,commissions:v.commissions,
  players:v.players.map(({seat,name,board,score})=>({seat,name,board,score})),winningSeats:v.winners.map(seat)};
}
export function asyncMosaicHandler(store:AsyncMatchStore,access:(req:IncomingMessage,partyId:string)=>Access|undefined,clock=Date.now,observed?:(match:AsyncMosaic)=>void){
 const report=(match:AsyncMosaic)=>{try{observed?.(match);}catch{/* Inbox failure must not undo a persisted game move. */}};
 return async(req:IncomingMessage,res:ServerResponse,url:URL,readBody:(r:IncomingMessage)=>Promise<unknown>):Promise<boolean>=>{
  const m=/^\/api\/parties\/([a-f0-9]{48})\/async-mosaic(\/move)?$/.exec(url.pathname);
  if(!m)return false;
  function reply(status:number,value:unknown={error:status===404?'Not found.':'Request not accepted.'}){
   res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','cross-origin-resource-policy':'same-origin'});res.end(JSON.stringify(value));return true;
  }
  const id=m[1]!,post=req.method==='POST',host='127.0.0.1:'+req.socket.localPort;
  if(req.url!==url.pathname||(!post&&(req.method!=='GET'||m[2]))||req.headers.host!==host||
   !['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||
   Object.keys(req.headers).some(k=>k==='forwarded'||k.startsWith('x-forwarded-'))||
   ((post||req.headers.origin!==undefined)&&req.headers.origin!=='http://'+host))return reply(404);
  if(!access(req,id))return reply(404);
  if(post&&!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return reply(415);
  const body=post?await readBody(req).catch(()=>null):null;
  const who=access(req,id);if(!who)return reply(404);
  try{
   if(post&&!m[2]){
    if(!who.host||!who.players.some(p=>p.id===who.actor))return reply(404);
    const q=start.safeParse(body);if(!q.success)return reply(400);
    if(!who.open||(who.agreedHours!==undefined&&who.agreedHours!==q.data.turnHours)||who.players.length<2||who.players.length>4||!who.players.every(p=>p.ready)||store.read(id))return reply(409);
    const saved=store.create(id,who.players.map(({id,name})=>({id,name})),randomInt(0x100000000),clock(),q.data.turnHours);
    report(saved);return reply(201,view(saved,who.actor));
   }
   let s=store.read(id);if(!s||!s.game.players.some(p=>p.id===who.actor))return reply(404);
   report(s);
   const now=clock();
   if(post){
    const q=fence.safeParse(body);if(!q.success||q.data.matchId!==id)return reply(400);
    try{s=store.move(who.actor,q.data as AsyncMove,now);}catch(e){if(e instanceof z.ZodError)return reply(400);throw e;}
   }else{
    const due=asyncDeadline(s);if(due!==null&&now>=due)s=store.expire({matchId:id,expectedRevision:s.game.revision},now);
   }
   report(s);
   return reply(200,view(s,who.actor));
  }catch{return reply(409);}
 };
}
