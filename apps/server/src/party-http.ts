import {randomBytes,timingSafeEqual} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {serialize} from 'cookie';
import {z} from 'zod';
import {partyActorId} from './party-membership';
import {createParty,projectParty} from './party-model';
import {PartyStore} from './party-store';
import {requirePartyKey} from './party-key-guard';

const createInput=z.object({name:z.string().min(1).max(64),role:z.enum(['player','spectator'])}).strict();
const partyPath=/^\/api\/parties\/([a-f0-9]{48})$/;
const prefix='/api/parties';
const errors={hidden:{error:'Party not found.'},invalid:{error:'Check the party details.'},unavailable:{error:'Party data is unavailable.'}};
function reply(res:ServerResponse,status:number,value:unknown) {
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','cross-origin-resource-policy':'same-origin','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(value));
}
function cookieBytes(value:string) {
  return value.length===43&&/^[A-Za-z0-9_-]+$/.test(value)&&Buffer.from(value,'base64url').toString('base64url')===value;
}
function guest(req:IncomingMessage):string|undefined {
  const values=(req.headers.cookie??'').split(';').map(part=>part.trim()).filter(part=>part.split('=',1)[0]?.trim()==='ot_session');
  if(!values.length)return undefined;
  const raw=values[0]!.slice('ot_session='.length);
  if(values.length!==1||!values[0]!.startsWith('ot_session=')||!cookieBytes(raw))throw Error('Invalid guest session.');
  return raw;
}
function localOrigin(req:IncomingMessage) {
  // Preview only: no proxy, LAN, alternative host, or port alias is trusted.
  if(req.socket.remoteAddress!=='127.0.0.1'||req.socket.localAddress!=='127.0.0.1'||!req.socket.localPort)return;
  if(Object.keys(req.headers).some(key=>key==='forwarded'||key.startsWith('x-forwarded-')))return;
  const host='127.0.0.1:'+req.socket.localPort;
  if(req.headers.host===host)return 'http://'+host;
}
export function readPartyPreviewKey(development:boolean,enabled:string|undefined,value:string|undefined) {
  if(!development||enabled!=='1')return null;
  if(!value||!cookieBytes(value))throw Error('The local party preview requires a dedicated 32-byte identity key.');
  return Buffer.from(value,'base64url');
}

export function localPartyHandler(directory:string,key:Buffer|null,adminKey:string) {
  if(key&&Buffer.byteLength(adminKey)===43&&cookieBytes(adminKey)&&timingSafeEqual(key,Buffer.from(adminKey,'base64url')))throw Error('The local party preview requires its own identity key.');
  const store=key?new PartyStore(directory):null;
  if(store&&key)requirePartyKey(directory,key,()=>store.load().length>0);
  return async (req:IncomingMessage,res:ServerResponse,url:URL,readBody:(req:IncomingMessage)=>Promise<unknown>)=>{
    const creating=url.pathname===prefix&&req.method==='POST';
    const id=req.method==='GET'?partyPath.exec(url.pathname)?.[1]:undefined;
    if(!store||!key||(!creating&&!id)||url.search||req.url!==url.pathname)return reply(res,404,errors.hidden);
    const origin=localOrigin(req), requestOrigin=req.headers.origin;
    if(!origin||(creating||requestOrigin!==undefined)&&requestOrigin!==origin)return reply(res,404,errors.hidden);
    let session:string|undefined;
    try{session=guest(req);}catch{return reply(res,creating?400:404,creating?errors.invalid:errors.hidden);}
    if(creating) {
      if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return reply(res,415,errors.invalid);
      let party:ReturnType<typeof createParty>;
      const fresh=!session;
      try{
        const {name,role}=createInput.parse(await readBody(req));
        const partyId=randomBytes(24).toString('hex');
        session??=randomBytes(32).toString('base64url');
        party=createParty(partyId,{id:partyActorId(key,partyId,session),name,role});
      }catch{return reply(res,400,errors.invalid);}
      try{store.save(party);}catch{return reply(res,503,errors.unavailable);}
      if(fresh)res.setHeader('set-cookie',serialize('ot_session',session,{httpOnly:true,sameSite:'lax',path:'/',maxAge:60*60*24*90}));
      return reply(res,201,projectParty(party,party.hostId));
    }
    if(!session||!id)return reply(res,404,errors.hidden);
    const actor=partyActorId(key,id,session);
    try{
      const snapshot=store.read(id);
      if(!snapshot||snapshot.party.phase==='dissolved'||!snapshot.party.members.some(member=>member.id===actor))return reply(res,404,errors.hidden);
      return reply(res,200,projectParty(snapshot.party,actor));
    }catch{return reply(res,404,errors.hidden);}
  };
}
