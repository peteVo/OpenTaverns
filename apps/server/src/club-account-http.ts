import type {IncomingMessage,ServerResponse} from 'node:http';
import type {ClubIdentityStore,VerifiedClubSubject} from './club-identity-store.js';
import {CLUB_SESSION_TTL_MS,type ClubSessionStore} from './club-session-store.js';

const cookie='__Host-opentaverns-club';
const prefix='/api/club/account';
type Options={
 origin:string;
 identities:ClubIdentityStore;
 sessions:ClubSessionStore;
 // A future provider adapter must verify the complete flow, including state,
 // nonce, issuer, audience and proof, and return no redirect or raw claims.
 verifyCallback:(req:IncomingMessage)=>Promise<VerifiedClubSubject|null>;
};
export function createClubAccountHttp(config?:Options){
 if(!config||typeof config.verifyCallback!=='function')return undefined;
 const origin=new URL(config.origin);
 if(origin.protocol!=='https:'||origin.origin!==config.origin)throw Error('Invalid club account origin.');
 function send(res:ServerResponse,status:number,body:unknown,session?:string){
  res.statusCode=status;res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
  if(session!==undefined)res.setHeader('Set-Cookie',`${cookie}=${session}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${session?CLUB_SESSION_TTL_MS/1000:0}`);
  res.end(JSON.stringify(body));
 }
 return async (req:IncomingMessage,res:ServerResponse)=>{
  if(!req.url?.startsWith(prefix+'/'))return false;
  const path=req.url.split('?',1)[0],headers=req.headers;
  const token=(headers.cookie??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookie+'='));
  if(headers.host!==origin.host||headers.forwarded!==undefined||Object.keys(headers).some(k=>k.startsWith('x-forwarded-'))||
     (headers.origin!==undefined&&headers.origin!==origin.origin)||token.length>1){
   send(res,403,{});return true;
  }
  try{
   if(req.url===prefix+'/self'&&req.method==='GET'){
    const account=token[0]?config.sessions.resolve(token[0].slice(cookie.length+1)):null;
    send(res,account?200:401,account?{account}:{});return true;
   }
   if(req.url===prefix+'/logout'&&req.method==='POST'){
    if(headers.origin!==origin.origin){send(res,403,{});return true;}
    if(token[0])config.sessions.revokeSelf(token[0].slice(cookie.length+1));
    send(res,200,{},'');return true;
   }
   if(path===prefix+'/callback'&&req.method==='GET'){
    const proof=await config.verifyCallback(req);
    if(!proof){send(res,401,{});return true;}
    const account=config.identities.create(proof);
    const session=config.sessions.issue(account);
    send(res,200,{},session.token);return true;
   }
   send(res,404,{});
  }catch{send(res,503,{});}
  return true;
 };
}
