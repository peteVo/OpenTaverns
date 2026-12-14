import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';

export const CLUB_PROVIDER_TTL_MS=300_000;
export const MAX_CLUB_PROVIDER_TRANSACTIONS=256;
const token=()=>randomBytes(32).toString('base64url');
const valid=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
const hash=(value:string)=>createHash('sha256').update(value,'ascii').digest();
const cookieName='__Host-opentaverns-club-flow';
export type ClubRevocationScope='others'|'all';
type Intent={binding:string;scope:ClubRevocationScope};
type Pending={browserHash:Buffer;nonce:string;verifier:string;issuedAt:number;intent?:Intent};
type Callback={issuer:string;callbackUrl:string;state:string;browser:string;binding?:string};

function httpsUrl(value:string){
 const u=new URL(value);
 if((u.href!==value&&u.origin!==value)||u.protocol!=='https:'||u.username||u.password||u.search||u.hash||value.includes('?')||value.includes('#'))
  throw Error('Invalid club provider transaction configuration.');
}

// One instance for one trusted, configured issuer and exact registered callback.
// Keeps only short-lived in-memory data. An application restart cancels pending
// flows. Caller must construct callbackUrl from verified HTTPS ingress and exact
// path, excluding OAuth query parameters; never use caller-supplied return URLs.
export class ClubProviderTransactions {
 private readonly pending=new Map<string,Pending>();
 constructor(private readonly issuer:string,private readonly callbackUrl:string,private readonly clock:()=>number=Date.now,private readonly cookie:typeof cookieName|'__Host-opentaverns-club-revoke-flow'=cookieName){
  httpsUrl(issuer);httpsUrl(callbackUrl);
 }
 private prune(){
  const now=this.clock();
  if(!Number.isSafeInteger(now)||now<0)throw Error('Club provider clock unavailable.');
  for(const [key,p] of this.pending)if(now<p.issuedAt||now-p.issuedAt>=CLUB_PROVIDER_TTL_MS)this.pending.delete(key);
  return now;
 }
 begin(intent?:Intent){
  const issuedAt=this.prune();if(this.pending.size>=MAX_CLUB_PROVIDER_TRANSACTIONS)return null;
  const state=token(),browser=token(),nonce=token(),verifier=token();
  if(this.pending.has(state))return null;
  this.pending.set(state,{browserHash:hash(browser),nonce,verifier,issuedAt,intent:intent?{...intent}:undefined});
  return {
   issuer:this.issuer,
   authorization:{response_type:'code',redirect_uri:this.callbackUrl,state,nonce,
    code_challenge_method:'S256',code_challenge:hash(verifier).toString('base64url')} as const,
   setCookie:`${this.cookie}=${browser}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${CLUB_PROVIDER_TTL_MS/1000}`
  };
 }
 // Browser value is the opaque cookie only; adapter must reject duplicate cookies.
 // Consume synchronously before awaiting the code exchange. Returned nonce is
 // for the approved OIDC library to verify, not evidence of an authenticated user.
 consume({issuer,callbackUrl,state,browser,binding}:Callback){
  this.prune();
  if(issuer!==this.issuer||callbackUrl!==this.callbackUrl||!valid(state)||!valid(browser))return null;
  const p=this.pending.get(state);
  if(!p||!timingSafeEqual(hash(browser),p.browserHash))return null;
  if(p.intent?(!binding||!timingSafeEqual(hash(binding),hash(p.intent.binding))):binding!==undefined)return null;
  this.pending.delete(state);
  return {issuer:this.issuer,redirectUri:this.callbackUrl,expectedNonce:p.nonce,codeVerifier:p.verifier,issuedAt:p.issuedAt,scope:p.intent?.scope,
   clearCookie:`${this.cookie}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`};
 }
}
