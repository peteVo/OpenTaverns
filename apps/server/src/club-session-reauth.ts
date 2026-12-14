import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {createClubAccountData} from './club-account-data.js';
import type {ClubIdentityStore,VerifiedClubSubject} from './club-identity-store.js';
import type {createClubOidcRevocationProvider} from './club-oidc-provider.js';
import {MAX_CLUB_PROVIDER_TRANSACTIONS} from './club-provider-transaction.js';
import type {ClubRevocationScope} from './club-provider-transaction.js';
import type {ClubSessionStore} from './club-session-store.js';

export const CLUB_REVOCATION_CONFIRM_MS=60_000;
const digest=(label:string,value:string)=>createHash('sha256').update(label+'\0'+value,'ascii').digest();
const bind=(session:string)=>digest('OpenTaverns/club-revoke/session/v1',session);
const ticketKey=(ticket:string)=>digest('OpenTaverns/club-revoke/confirmation/v1',ticket).toString('hex');
type Pending={binding:Buffer;proof:VerifiedClubSubject;scope:ClubRevocationScope;issuedAt:number;expiresAt:number};

/**
 * Unmounted, single-writer service. A future adapter must derive the session
 * from the canonical HttpOnly cookie, enforce trusted ingress and same-origin
 * POST on both start and confirmation, and return no-store responses. Deliver
 * the confirmation to the callback browser only, never in URLs or logs.
 * Neither sign-in nor the callback may revoke anything or mint a new session.
 */
export function createClubSessionReauth(identities:ClubIdentityStore,sessions:ClubSessionStore,
 provider:ReturnType<typeof createClubOidcRevocationProvider>,clock:()=>number=Date.now){
 const pending=new Map<string,Pending>(),accountData=createClubAccountData(identities,sessions);
 function prune(){
  const now=clock();
  if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(now+CLUB_REVOCATION_CONFIRM_MS)){
   pending.clear();return null;
  }
  for(const [key,p] of pending)if(now<p.issuedAt||now>=p.expiresAt)pending.delete(key);
  return now;
 }
 return {
  begin(session:string,scope:ClubRevocationScope){
   if(prune()===null||!sessions.resolve(session))return null;
   return provider.begin(bind(session).toString('hex'),scope);
  },
  async complete(session:string,target:string,cookies:string){
   const account=sessions.resolve(session);
   if(prune()===null||!account)return {confirmation:null};
   const binding=bind(session);
   const completed=await provider.complete(target,cookies,binding.toString('hex'));
   const now=prune(),proof=completed.proof;
   const refused={confirmation:null,clearCookie:completed.clearCookie};
   if(now===null||!proof||now>=proof.expiresAt||sessions.resolve(session)!==account||
      identities.lookup(proof.subject)!==account||pending.size>=MAX_CLUB_PROVIDER_TRANSACTIONS)return refused;
   const ticket=randomBytes(32).toString('base64url'),key=ticketKey(ticket);
   if(pending.has(key))return refused;
   pending.set(key,{binding,proof:proof.subject,scope:proof.scope,issuedAt:now,
    expiresAt:Math.min(proof.expiresAt,now+CLUB_REVOCATION_CONFIRM_MS)});
   return {confirmation:{ticket,scope:proof.scope},clearCookie:completed.clearCookie};
  },
  confirm(session:string,ticket:string,scope:ClubRevocationScope){
   if(prune()===null||!sessions.resolve(session)||typeof ticket!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(ticket))return null;
   const key=ticketKey(ticket),entry=pending.get(key);
   if(!entry||entry.scope!==scope||!timingSafeEqual(entry.binding,bind(session)))return null;
   pending.delete(key);
   return accountData.revokeSessions(session,entry.proof,scope);
  },
 };
}
