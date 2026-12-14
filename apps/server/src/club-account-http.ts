import type {IncomingMessage,ServerResponse} from 'node:http';
import type {TLSSocket} from 'node:tls';
import type {ClubIdentityStore} from './club-identity-store.js';
import type {ClubProvider,createClubOidcRevocationProvider} from './club-oidc-provider.js';
import {CLUB_REVOCATION_CONFIRM_MS,createClubSessionReauth} from './club-session-reauth.js';
import {CLUB_SESSION_TTL_MS,type ClubSessionStore} from './club-session-store.js';
import {createClubAccountData} from './club-account-data.js';

const cookie='__Host-opentaverns-club';
const prefix='/api/club/account';
const confirmationCookieName='__Host-opentaverns-club-revoke-confirm';
const revocationPath=/^\/api\/club\/account\/revoke\/(others|all)\/(start|confirm)$/;
type Options={origin:string;identities:ClubIdentityStore;sessions:ClubSessionStore;provider:ClubProvider;revocation?:ReturnType<typeof createClubOidcRevocationProvider>};
// Deliberately unmounted. This adapter supports only direct, verified HTTPS
// ingress; accepting proxy metadata would require a separately trusted boundary.
export function createClubAccountHttp(config?:Options){
 if(!config?.provider)return undefined;
 const origin=new URL(config.origin);
 if(origin.protocol!=='https:'||origin.origin!==config.origin||config.provider.origin!==origin.origin||
    config.revocation&&config.revocation.origin!==origin.origin)
  throw Error('Invalid club account origin.');
 function send(res:ServerResponse,status:number,body:unknown,cookies:string[]=[],location?:string){
  res.statusCode=status;res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(cookies.length)res.setHeader('Set-Cookie',cookies);
  if(location)res.setHeader('Location',location);
  res.end(JSON.stringify(body));
 }
 const data=createClubAccountData(config.identities,config.sessions);
 const reauth=config.revocation?createClubSessionReauth(config.identities,config.sessions,config.revocation):undefined;
 const confirmCookie=(value:string)=>`${confirmationCookieName}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${value?CLUB_REVOCATION_CONFIRM_MS/1000:0}`;
 const sessionCookie=(value:string)=>`${cookie}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${value?CLUB_SESSION_TTL_MS/1000:0}`;
 return async(req:IncomingMessage,res:ServerResponse)=>{
  if(!req.url?.startsWith(prefix+'/'))return false;
  const path=req.url.split('?',1)[0],headers=req.headers;
  const names=(req.rawHeaders??[]).filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  const token=(headers.cookie??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookie+'='));
  if((req.socket as TLSSocket)?.encrypted!==true||headers.host!==origin.host||headers.forwarded!==undefined||
     Object.keys(headers).some(k=>k.startsWith('x-forwarded-'))||
     ['host','origin','cookie'].some(n=>names.filter(k=>k===n).length>1)||
     (headers.origin!==undefined&&headers.origin!==origin.origin)||token.length>1){
   send(res,403,{});return true;
  }
  const cookies:string[]=[];
  try{
   if(reauth&&path?.startsWith(prefix+'/revoke/')){
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    const order=revocationPath.exec(req.url),tickets=(headers.cookie??'').split(';').map(x=>x.trim())
      .filter(x=>x.startsWith(confirmationCookieName+'='));
    if(tickets.length>1){send(res,403,{});return true;}
    const session=token[0]?.slice(cookie.length+1);
    if(order&&req.method==='POST'){
     if(headers.origin!==origin.origin||(headers['sec-fetch-site']!==undefined&&headers['sec-fetch-site']!=='same-origin')||
        names.filter(k=>k==='sec-fetch-site').length>1){
      send(res,403,{});return true;
     }
     if(headers['transfer-encoding']!==undefined||(headers['content-length']!==undefined&&headers['content-length']!=='0')||
        names.filter(k=>k==='content-length').length>1){
      send(res,400,{});return true;
     }
     if(!session){send(res,401,{});return true;}
     const scope=order[1]==='all'?'all':'others';
     if(order[2]==='start'){
      const flow=reauth.begin(session,scope);
      if(!flow){send(res,401,{});return true;}
      send(res,303,{},[flow.setCookie,confirmCookie('')],flow.location);return true;
     }
     const ticket=tickets[0]?.slice(confirmationCookieName.length+1);
     const result=ticket?reauth.confirm(session,ticket,scope):null;
     if(!result){send(res,401,{});return true;}
     cookies.push(confirmCookie(''));
     if(result.currentSignedOut)cookies.push(sessionCookie(''));
     send(res,200,result,cookies);return true;
    }
    if(path===prefix+'/revoke/callback'&&req.method==='GET'){
     const completed=session?await reauth.complete(session,req.url,headers.cookie??''):null;
     if(completed?.clearCookie)cookies.push(completed.clearCookie);
     if(!completed?.confirmation){send(res,401,{},[...cookies,confirmCookie('')]);return true;}
     cookies.push(confirmCookie(completed.confirmation.ticket));
     send(res,200,{scope:completed.confirmation.scope,confirmationRequired:true},cookies);return true;
    }
    send(res,404,{});return true;
   }
   if(req.url===prefix+'/start'&&req.method==='POST'){
    if(headers.origin!==origin.origin){send(res,403,{});return true;}
    const flow=config.provider.begin();
    if(!flow){send(res,503,{});return true;}
    send(res,303,{},[flow.setCookie],flow.location);return true;
   }
   if(req.url===prefix+'/self'&&req.method==='GET'){
    const account=token[0]?config.sessions.resolve(token[0].slice(cookie.length+1)):null;
    send(res,account?200:401,account?{account}:{});return true;
   }
   // This read-only control is an explicit same-origin action, not a document
   // link or sign-in callback. Do not accept target IDs, uploads or redirects.
   if(req.url===prefix+'/export'&&req.method==='POST'){
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(headers.origin!==origin.origin||
       (headers['sec-fetch-site']!==undefined&&headers['sec-fetch-site']!=='same-origin')||
       names.filter(k=>k==='sec-fetch-site').length>1){
     send(res,403,{});return true;
    }
    if(headers['transfer-encoding']!==undefined||
       (headers['content-length']!==undefined&&headers['content-length']!=='0')){
     send(res,400,{});return true;
    }
    const result=token[0]?data.exportSelf(token[0].slice(cookie.length+1)):null;
    send(res,result?200:401,result??{});return true;
   }
   if(req.url===prefix+'/logout'&&req.method==='POST'){
    if(headers.origin!==origin.origin){send(res,403,{});return true;}
    if(token[0])config.sessions.revokeSelf(token[0].slice(cookie.length+1));
    send(res,200,{},[sessionCookie('')]);return true;
   }
   if(path===prefix+'/callback'&&req.method==='GET'){
    const {proof,clearCookie}=await config.provider.complete(req.url,headers.cookie??'');
    if(clearCookie)cookies.push(clearCookie);
    if(!proof){send(res,401,{},cookies);return true;}
    const account=config.identities.create(proof);
    const session=config.sessions.issue(account);
    cookies.push(sessionCookie(session.token));send(res,303,{},cookies,'/');return true;
   }
   send(res,404,{});
  }catch{send(res,503,{},cookies);}
  return true;
 };
}
