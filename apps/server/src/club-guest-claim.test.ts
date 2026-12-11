import {chmodSync,existsSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {TableStore} from './storage.js';
import {ClubIdentityStore} from './club-identity-store.js';
import {ClubSessionStore} from './club-session-store.js';
import {createClubGuestClaimJournal} from './club-guest-claim.js';

describe('unmounted guest history consent journal',()=>{
 let root:string,table:TableStore<{code:string}>,now:number,ids:ClubIdentityStore,sessions:ClubSessionStore;
 const key=Buffer.alloc(32,3),purpose='guest-history-consent-only-v1' as const;
 const alice={issuer:'https://synthetic.invalid',subject:'synthetic-alice'},bob={...alice,subject:'synthetic-bob'};
 const guest=Buffer.alloc(32,5).toString('base64url'),otherGuest=Buffer.alloc(32,6).toString('base64url');
 const directory=()=>join(root,'club-guest-consent');
 const file=()=>join(directory(),'journal.json');
 const eligible=vi.fn((value:string)=>[guest,otherGuest].includes(value));
 type Options=Parameters<typeof createClubGuestClaimJournal>[2];
 type Fresh=NonNullable<ReturnType<Options['consumeFreshReauthentication']>>;
 const oneShot=new Map<string,Fresh>();
 const verifier=vi.fn<Options['consumeFreshReauthentication']>((e)=>{
  if(typeof e!=='string')return null;
  const found=oneShot.get(e);oneShot.delete(e);return found??null;
 });
 const open=(beforeRename?:()=>void,storageKey=key)=>createClubGuestClaimJournal(root,storageKey,
  {identities:ids,sessions,hasEligibleHistory:eligible,consumeFreshReauthentication:verifier},{now:()=>now,beforeRename});
 const bytes=()=>readFileSync(file(),'utf8');
 type Journal=ReturnType<typeof open>;
 type Browser=Parameters<Journal['begin']>[0];
 type Challenge=NonNullable<ReturnType<Journal['begin']>>;
 function owner(subject=alice,guestCookie=guest):Browser{
  return {guestCookie,clubCookie:sessions.issue(ids.create(subject)).token};
 }
 function syntheticReauth(c:Challenge,values:Partial<Fresh>={}){
  const receipt='receipt-'+c.challenge;oneShot.set(receipt,{purpose,challenge:c.challenge,subject:alice,authenticatedAt:now,...values});return receipt;
 }
 function assent(j:Journal,who:Browser,subject=alice){
  const c=j.begin(who)!;expect(c).not.toBeNull();
  const r=j.reauthenticate(who,c.challenge,syntheticReauth(c,{subject}))!;expect(r).not.toBeNull();
  return {purpose:r.purpose,confirmation:r.confirmation,consent:true} as const;
 }
 beforeEach(()=>{
  root=mkdtempSync(join(tmpdir(),'ot-guest-consent-'));now=100;
  table=new TableStore(root,'synthetic-admin-key-only-used-for-test');
  ids=new ClubIdentityStore(root,Buffer.alloc(32,1));sessions=new ClubSessionStore(root,Buffer.alloc(32,2),()=>now);
  oneShot.clear();eligible.mockClear();verifier.mockClear();
 });
 afterEach(()=>{table.close();rmSync(root,{recursive:true,force:true});});

 it('requires both exact same-browser cookies, actual consent and one purpose-bound reauthentication',()=>{
  const j=open(),who=owner(),otherBrowser=owner(),crossAccount=owner(bob);
  const c=j.begin(who)!;expect(c.purpose).toBe(purpose);expect(j.begin(who)).toBeNull();
  const evidence=syntheticReauth(c);
  for(const other of [
   {...who,guestCookie:otherGuest},otherBrowser,crossAccount,
   {guestCookie:guest,clubCookie:'0'.repeat(64)}
  ])expect(j.reauthenticate(other,c.challenge,evidence)).toBeNull();
  expect(verifier).not.toHaveBeenCalled();
  expect(existsSync(file())).toBe(false);
  const confirmation=j.reauthenticate(who,c.challenge,evidence)!;
  expect(verifier).toHaveBeenLastCalledWith(evidence,c);
  expect(j.reauthenticate(who,c.challenge,evidence)).toBeNull();
  expect(j.confirm(who,{purpose,confirmation:c.challenge,consent:true})).toBeNull();
  const intent={purpose,confirmation:confirmation.confirmation,consent:true} as const;
  expect(j.confirm(who,{...intent,consent:false as true})).toBeNull();
  expect(j.confirm(who,{...intent,purpose:'account-delete' as typeof purpose})).toBeNull();
  expect(j.confirm(otherBrowser,intent)).toBeNull();expect(j.confirm(crossAccount,intent)).toBeNull();
  expect(existsSync(file())).toBe(false);
  expect(j.confirm(who,intent)).toEqual({status:'recorded',scope:purpose,transferred:false});
  expect(j.confirm(who,intent)).toBeNull();
  expect(statSync(file()).mode&0o777).toBe(0o600);expect(statSync(directory()).mode&0o777).toBe(0o700);
  for(const value of [guest,otherGuest,who.clubCookie,alice.subject,alice.issuer,c.challenge,confirmation.confirmation,'historyId'])
   expect(bytes()).not.toContain(value);
  expect(table.load()).toEqual([]);
 });

 it('rejects unknown history, malformed cookies, expired or stale proofs, and revoked accounts',()=>{
  const j=open(),who=owner();
  const alias=who.guestCookie.slice(0,-1)+String.fromCharCode(who.guestCookie.charCodeAt(42)+1);
  expect(Buffer.from(alias,'base64url')).toEqual(Buffer.from(who.guestCookie,'base64url'));
  for(const creds of [
   {...who,guestCookie:Buffer.alloc(32,9).toString('base64url')},{...who,guestCookie:alias},
   {...who,clubCookie:'guest-only'},{...who,clubCookie:'0'.repeat(64)}
  ])expect(j.begin(creds)).toBeNull();
  for(const update of [
   {purpose:'sign-in' as typeof purpose},{challenge:'wrong'},{authenticatedAt:99},{authenticatedAt:101},{subject:bob}
  ]){
   const c=j.begin(who)!;
   expect(j.reauthenticate(who,c.challenge,syntheticReauth(c,update))).toBeNull();
   expect(j.reauthenticate(who,c.challenge,syntheticReauth(c))).toBeNull();
  }
  const expired=j.begin(who)!;now=expired.expiresAt;
  expect(j.reauthenticate(who,expired.challenge,syntheticReauth(expired))).toBeNull();
  let agreement=assent(j,who);now+=120000;expect(j.confirm(who,agreement)).toBeNull();
  agreement=assent(j,who);sessions.revokeSelf(who.clubCookie);expect(j.confirm(who,agreement)).toBeNull();
  const reopened=owner();
  agreement=assent(j,reopened);ids.delete(ids.lookup(alice)!,alice);expect(j.confirm(reopened,agreement)).toBeNull();
  expect(existsSync(file())).toBe(false);
 });

 it('restarts pending flows without transferring anything and preserves a single exclusive marker',()=>{
  let j=open();const first=owner(),second=owner(bob),leftPending=assent(j,first);
  table.close();table=new TableStore(root,'synthetic-admin-key-only-used-for-test');
  j=open();expect(j.confirm(first,leftPending)).toBeNull();
  const a=assent(j,first),b=assent(j,second,bob);
  expect(j.confirm(first,a)?.status).toBe('recorded');
  const before=bytes();j=open();
  expect(j.confirm(second,b)).toBeNull();
  expect(j.confirm(second,assent(j,second,bob))).toBeNull();
  expect(j.confirm(first,assent(j,first))).toEqual({status:'already-recorded',scope:purpose,transferred:false});
  expect(bytes()).toEqual(before);expect(JSON.parse(before).body.claims).toHaveLength(1);
 });

 it('does not acknowledge an interrupted write and fails closed on tampering, wrong key or no lock',()=>{
  let fail=false;let j=open(()=>{if(fail)throw Error('interrupted');});
  const first=owner(),second=owner(alice,otherGuest);
  expect(j.confirm(first,assent(j,first))?.status).toBe('recorded');
  const before=bytes(),resubmit=assent(j,second);
  fail=true;expect(()=>j.confirm(second,resubmit)).toThrow('interrupted');expect(bytes()).toBe(before);
  fail=false;expect(j.confirm(second,resubmit)?.status).toBe('recorded');
  const accepted=bytes();
  j=open(undefined,Buffer.alloc(32,9));expect(()=>j.confirm(first,assent(j,first))).toThrow('unavailable');
  expect(bytes()).toBe(accepted);
  j=open();const forged=JSON.parse(accepted);forged.body.claims[0].account='f'.repeat(32);
  const retry=assent(j,first);
  writeFileSync(file(),JSON.stringify(forged)+'\n');
  expect(()=>j.confirm(first,retry)).toThrow('unavailable');
  writeFileSync(file(),accepted);chmodSync(file(),0o644);
  expect(()=>j.confirm(first,retry)).toThrow('unavailable');
  chmodSync(file(),0o600);expect(j.confirm(first,retry)?.status).toBe('already-recorded');table.close();
  expect(()=>open()).toThrow();expect(()=>j.begin(first)).toThrow();
  expect(bytes()).toBe(accepted);
 });
 it('bounds short-lived flows and never extends a confirmation past the original reauthentication window',()=>{
  const j=open();
  const first=owner(),last=owner(bob);const c=j.begin(first)!;
  now=c.expiresAt-1;
  const r=j.reauthenticate(first,c.challenge,syntheticReauth(c))!;
  expect(r.expiresAt).toBe(c.expiresAt);
  now++;expect(j.confirm(first,{purpose,confirmation:r.confirmation,consent:true})).toBeNull();
  const entries=Array.from({length:64},(_,i)=>owner({issuer:alice.issuer,subject:'fixture-'+i}));
  for(const entry of entries)expect(j.begin(entry)).not.toBeNull();
  expect(j.begin(last)).toBeNull();
  now+=5*60000;expect(j.begin(last)).not.toBeNull();
  expect(existsSync(file())).toBe(false);
 });
});
