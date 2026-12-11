import {randomBytes} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {TLSSocket} from 'node:tls';
import {z} from 'zod';
import type {ClubSessionStore} from './club-session-store';
import {listMatchedRoomsForSession,moveMatchedRoomForSession,openMatchedRoomForSession,readMatchedMove,validMatchId,validRoomClock,type PairPolicy} from './matchmaking-room';
import type {MatchmakingStore} from './matchmaking-store';

const prefix='/api/club/matchmaking';
const roomPath=/^\/rooms\/([a-f0-9]{32})(\/move)?$/;
const clubCookie='__Host-opentaverns-club';
const maxBody=2048;
const hidden={error:'Not found.'};
const badRequest={error:'Request not accepted.'};
const unavailable={error:'Matchmaking is unavailable.'};
const pool=z.strictObject({game:z.literal('mosaic'),seats:z.literal(2),mode:z.literal('live'),rules:z.literal('standard')});
const handle=z.string().refine(validMatchId);
const command=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('join'),pool}),
  z.strictObject({type:z.literal('leave'),enrollment:handle}),
  z.strictObject({type:z.literal('accept'),reservation:handle}),
]);

type Options={
  ingress:{mode:'direct-https'|'isolated-loopback-test';origin:string};
  store:MatchmakingStore;
  sessions:Pick<ClubSessionStore,'resolve'>;
  allowAccount:(account:string)=>boolean;
  pairPolicy:PairPolicy;
  clock?:()=>number;
};

function answer(res:ServerResponse,status:number,value:unknown,close=false){
  res.writeHead(status,{
    'content-type':'application/json; charset=utf-8','cache-control':'no-store',
    'cross-origin-resource-policy':'same-origin','x-content-type-options':'nosniff',
    'referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'",
    ...(close?{connection:'close'}:{}),
  });
  res.end(JSON.stringify(value));
}

function matchingHeaders(req:IncomingMessage){
  const found=new Set<string>();
  const onlyOne=new Set(['host','origin','cookie','content-type','content-length','content-encoding','transfer-encoding','sec-fetch-site']);
  for(let i=0;i<req.rawHeaders.length;i+=2){
    const name=req.rawHeaders[i]!.toLowerCase();
    if(name==='forwarded'||name.startsWith('x-forwarded-')||(onlyOne.has(name)&&found.has(name)))return false;
    found.add(name);
  }
  return !req.headers.upgrade;
}
function sessionCookie(req:IncomingMessage){
  const cookie=req.headers.cookie;
  if(typeof cookie!=='string'||cookie.length>4096)return null;
  const matches=cookie.split(';').map(part=>part.trim()).filter(part=>part.split('=',1)[0]?.trim()===clubCookie);
  if(matches.length!==1||!matches[0]!.startsWith(clubCookie+'='))return null;
  const token=matches[0]!.slice(clubCookie.length+1);
  return token.length===64&&/^[a-f0-9]{64}$/.test(token)?token:null;
}
function bodySize(req:IncomingMessage){
  if(req.headers['transfer-encoding']!==undefined||req.headers['content-encoding']!==undefined)return null;
  if(!/^application\/json(?:; ?charset=utf-8)?$/i.test(req.headers['content-type']??''))return null;
  const length=req.headers['content-length'];
  if(typeof length!=='string'||!/^[1-9][0-9]{0,3}$/.test(length))return null;
  const n=Number(length);
  return n<=maxBody?n:null;
}
async function smallJson(req:IncomingMessage,expected:number):Promise<unknown>{
  const bytes=await new Promise<Buffer|null>(resolve=>{
    let n=0,done=false;
    const chunks:Buffer[]=[];
    const timer=setTimeout(()=>finish(null),2000);
    function finish(body:Buffer|null){
      if(done)return;
      done=true;clearTimeout(timer);
      req.off('data',data).off('end',end).off('aborted',abort);
      // The response closes incomplete input. Absorb a later socket error.
      if(body===null)req.pause();else req.off('error',abort);
      resolve(body);
    }
    function data(chunk:Buffer){n+=chunk.length;if(n>expected)finish(null);else chunks.push(chunk);}
    function end(){finish(n===expected?Buffer.concat(chunks,n):null);}
    function abort(){finish(null);}
    req.on('data',data).once('end',end).once('error',abort).once('aborted',abort);
  });
  if(!bytes)return null;
  try{
    const json=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
    const parsed:unknown=JSON.parse(json);
    // Browser callers can use JSON.stringify. Requiring its compact form
    // excludes duplicate keys, alternate escapes and ambiguous JSON encodings.
    return JSON.stringify(parsed)===json?parsed:null;
  }catch{return null;}
}

// Unmounted and absent unless the caller deliberately provides both a verified
// club session resolver and a restricted pilot eligibility check. The HTTP
// transport serves no ordinary table, guest, WebSocket, or public queue route.
export function createMatchmakingHttp(config?:Options){
  if(!config)return undefined;
  const {store,sessions,allowAccount,pairPolicy,ingress}=config;
  const origin=new URL(ingress.origin);
  const local=ingress.mode==='isolated-loopback-test';
  if(origin.origin!==ingress.origin||(local?origin.protocol!=='http:'||origin.hostname!=='127.0.0.1'||!origin.port:
    ingress.mode!=='direct-https'||origin.protocol!=='https:')||typeof allowAccount!=='function'||typeof pairPolicy!=='function'){
    throw Error('Invalid private matchmaking ingress.');
  }
  const clock=config.clock??(()=>Math.floor(Date.now()/1000));
  const eligible=(account:string)=>{
    try{return validMatchId(account)&&allowAccount(account)===true;}catch{return false;}
  };
  const permits:PairPolicy=(a,b)=>{
    try{return eligible(a)&&eligible(b)&&pairPolicy(a,b)===true;}catch{return false;}
  };
  const actor=(token:string|null)=>{
    if(!token)return null;
    const account=sessions.resolve(token);
    return account&&eligible(account)?account:null;
  };
  const randomHandle=()=>randomBytes(16).toString('hex');
  return async(req:IncomingMessage,res:ServerResponse):Promise<boolean>=>{
    const url=req.url??'';
    if(url!==prefix&&!url.startsWith(prefix+'/')&&!url.startsWith(prefix+'?'))return false;
    const path=url.slice(prefix.length),post=req.method==='POST',get=req.method==='GET';
    const match=roomPath.exec(path);
    const room=match&&path===('/rooms/'+match[1]+(match[2]??''))?match[1]:undefined;
    const queue=path==='/queue',roomList=path==='/rooms',move=!!room&&match?.[2]==='/move';
    const allowedPath=queue?(get||post):roomList?get:room?(move?post:get):false;
    const rightSocket=local?(req.socket.remoteAddress==='127.0.0.1'&&req.socket.localAddress==='127.0.0.1'&&String(req.socket.localPort)===origin.port):
      (req.socket as TLSSocket).encrypted===true;
    if(!allowedPath||!rightSocket||!matchingHeaders(req)||req.headers.host!==origin.host||
       (req.headers['sec-fetch-site']!==undefined&&req.headers['sec-fetch-site']!=='same-origin')||
       ((post||req.headers.origin!==undefined)&&req.headers.origin!==origin.origin)||
       (!post&&(req.headers['transfer-encoding']!==undefined||
        (req.headers['content-length']!==undefined&&req.headers['content-length']!=='0')))){
      answer(res,404,hidden,true);return true;
    }
    const token=sessionCookie(req);
    try{
      const first=actor(token);
      if(!first){answer(res,404,hidden,true);return true;}
      let data:unknown;
      if(post){
        const n=bodySize(req);
        if(n===null){answer(res,400,badRequest,true);return true;}
        data=await smallJson(req,n);
        if(actor(token)!==first){answer(res,404,hidden,true);return true;}
        if(data===null){answer(res,400,badRequest,true);return true;}
      }
      const now=clock();
      if(!validRoomClock(now)){answer(res,503,unavailable);return true;}
      if(queue){
        if(post){
          const q=command.safeParse(data);
          if(!q.success){answer(res,400,badRequest);return true;}
          if(q.data.type==='join'){
            store.command(first,{...q.data,enrollment:randomHandle(),issuedAt:now},now,permits);
            store.reserve(now,randomHandle(),permits);
          }else{
            store.command(first,q.data,now,permits);
            if(q.data.type==='accept'){
              const reservation=q.data.reservation;
              // An unrelated account cannot drive a committed pair's handoff.
              if(store.pending().some(i=>i.id===reservation&&i.accounts.includes(first)))store.materialize(reservation,now,permits);
            }
          }
        }
        answer(res,200,store.view(first,now));
      }else if(roomList){
        answer(res,200,{matches:listMatchedRoomsForSession(store,sessions,token!,now,permits)});
      }else if(move){
        const q=readMatchedMove(data);
        if(!q||q.match!==room){answer(res,400,badRequest);return true;}
        const receipt=moveMatchedRoomForSession(store,sessions,token!,q,now,permits);
        answer(res,receipt?200:404,receipt??hidden);
      }else{
        const opening=openMatchedRoomForSession(store,sessions,token!,room!,now,permits);
        answer(res,opening?200:404,opening??hidden);
      }
    }catch{answer(res,503,unavailable);}
    return true;
  };
}
