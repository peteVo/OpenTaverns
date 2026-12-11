import * as oidc from 'openid-client';
import {ClubProviderTransactions,CLUB_PROVIDER_TTL_MS} from './club-provider-transaction.js';
import type {VerifiedClubSubject} from './club-identity-store.js';

const callbackPath='/api/club/account/callback';
const flowCookie='__Host-opentaverns-club-flow';
const maxBytes=64*1024;
type Pins=Readonly<{issuer:string;authorizationEndpoint:string;tokenEndpoint:string;jwksUri:string;clientId:string;callbackUrl:string}>;
type Transport=(url:string,options:RequestInit)=>Promise<Response>;
type Completion={proof:VerifiedClubSubject|null;clearCookie?:string};
export type ClubProvider={
 readonly origin:string;
 begin():{location:string;setCookie:string}|null;
 complete(target:string,cookies:string):Promise<Completion>;
};

function requirePin(ok:unknown):asserts ok {if(!ok)throw Error('Invalid club provider configuration.');}
function endpoint(value:string) {
 const u=new URL(value);
 requirePin(u.protocol==='https:'&&value===u.href&&!u.username&&!u.password&&!/[?#]/.test(value));
 return u;
}

// A transport or custom stream that ignores AbortSignal still cannot hold the
// login attempt open. Native fetch also receives the signal to release its I/O.
function within<T>(signal:AbortSignal,task:()=>Promise<T>):Promise<T>{
 signal.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const abort=()=>reject(Error('Club provider timed out.'));
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve().then(task).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
 });
}

// The caller supplies the approved transport; there is deliberately no ambient
// fetch default, discovery, UserInfo, refresh-token storage or dynamic client.
export function createClubOidcProvider(settings:Pins,transport:Transport):ClubProvider{
 const {issuer,authorizationEndpoint,tokenEndpoint,jwksUri,clientId,callbackUrl}=settings;
 const callback=endpoint(callbackUrl);
 requirePin(callback.pathname===callbackPath&&typeof transport==='function'&&typeof clientId==='string'&&/^[\x21-\x7e]{1,256}$/.test(clientId));
 const issuerOrigin=new URL(issuer).origin;
 const transactions=new ClubProviderTransactions(issuer,callbackUrl);
 const pins=[authorizationEndpoint,tokenEndpoint,jwksUri];
 requirePin(pins.every(p=>endpoint(p).origin===issuerOrigin)&&new Set(pins).size===3);
 const config=new oidc.Configuration({
  issuer,authorization_endpoint:authorizationEndpoint,token_endpoint:tokenEndpoint,jwks_uri:jwksUri,
  authorization_response_iss_parameter_supported:true,
 },clientId,{id_token_signed_response_alg:'RS256',[oidc.clockTolerance]:0},oidc.None());
 config.timeout=5;
 config[oidc.customFetch]=async(url,options)=>{
  if(!((url===tokenEndpoint&&options.method==='POST')||(url===jwksUri&&options.method==='GET')))
   throw Error('Club provider transport unavailable.');
  const signal=options.signal??AbortSignal.timeout(5000);
  const body=options.body;
  if(url===tokenEndpoint?!(body instanceof URLSearchParams):body!==undefined)
   throw Error('Club provider request unavailable.');
  const response=await within(signal,()=>transport(url,{method:options.method,headers:options.headers,
   body:body instanceof URLSearchParams?body:undefined,signal,redirect:'error',credentials:'omit',cache:'no-store'}));
  // Also bound the decoded bytes: Content-Length alone does not bound a
  // compressed or chunked response. Never forward provider response headers.
  const length=response.headers.get('content-length'),type=response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if(response.status!==200||response.redirected||(response.url&&response.url!==url)||!response.body||
     (type!=='application/json'&&(url!==jwksUri||type!=='application/jwk-set+json'))||
     (length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))){
   void response.body?.cancel().catch(()=>{});throw Error('Club provider response unavailable.');
  }
  const reader=response.body.getReader(),out=new Uint8Array(maxBytes);
  let count=0;
  try{
   for(;;){
    const part=await within(signal,()=>reader.read());
    if(part.done)break;
    if(part.value.length>maxBytes-count)throw Error('Club provider response unavailable.');
    out.set(part.value,count);count+=part.value.length;
   }
   return new Response(out.slice(0,count),{headers:{'content-type':type}});
  }catch(error){void reader.cancel().catch(()=>{});throw error;}
  finally{reader.releaseLock();}
 };
 oidc.enableNonRepudiationChecks(config);
 let exchanging=0;
 return {
  origin:callback.origin,
  begin(){
   const flow=transactions.begin();if(!flow)return null;
   const location=oidc.buildAuthorizationUrl(config,{...flow.authorization,scope:'openid'});
   return {location:location.href,setCookie:flow.setCookie};
  },
  async complete(target,cookies){
   const denied={proof:null};
   // Use only the exact registered callback as base. No request-derived host,
   // absolute redirect, fragments, ambiguous parameters or duplicate cookies.
   if(target.length>8192||cookies.length>8192||!target.startsWith(callbackPath+'?')||/[#\s\\]/.test(target))return denied;
   const callbackUrlWithQuery=new URL(callbackUrl+target.slice(callbackPath.length));
   const params=callbackUrlWithQuery.searchParams;
   if([...params.keys()].some(k=>!['code','state','iss','error'].includes(k)||params.getAll(k).length!==1))return denied;
   const browser=cookies.split(';').map(s=>s.trim()).filter(s=>s.split('=',1)[0]===flowCookie);
   if(browser.length!==1||!browser[0]!.startsWith(flowCookie+'='))return denied;
   const state=params.get('state')??'';
   const flow=transactions.consume({issuer,callbackUrl,state,browser:browser[0]!.slice(flowCookie.length+1)});
   if(!flow)return denied;
   const refused={...denied,clearCookie:flow.clearCookie};
   if(exchanging>=8)return refused;
   exchanging++;
   try{
    const code=params.get('code');
    if(params.get('iss')!==issuer||params.has('error')||!code||code.length>2048||!/^[\x21-\x7e]+$/.test(code))
     return refused;
    const tokens=await oidc.authorizationCodeGrant(config,callbackUrlWithQuery,{
     expectedState:state,expectedNonce:flow.expectedNonce,pkceCodeVerifier:flow.codeVerifier,idTokenExpected:true,
    });
    const claims=tokens.claims();
    const now=Math.floor(Date.now()/1000);
    // This application trusts only its single configured audience. Even with
    // a singleton aud reject an explicit different authorized party.
    if(!claims||claims.iss!==issuer||
       !(claims.aud===clientId||(Array.isArray(claims.aud)&&claims.aud.length===1&&claims.aud[0]===clientId))||
       (claims.azp!==undefined&&claims.azp!==clientId)||
       !Number.isSafeInteger(claims.iat)||claims.iat>now||claims.iat<now-CLUB_PROVIDER_TTL_MS/1000||
       typeof claims.sub!=='string'||!/^[\x21-\x7e]{1,255}$/.test(claims.sub))
     return refused;
    return {proof:{issuer,subject:claims.sub},clearCookie:flow.clearCookie};
   }catch{return refused;}finally{exchanging--;}
  },
 };
}
