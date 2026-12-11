import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ClubIdentityStore} from './club-identity-store.js';
import {ClubSessionStore,CLUB_SESSION_TTL_MS} from './club-session-store.js';
import {createClubAccountData} from './club-account-data.js';

describe('owner-only club identity and live session controls',()=>{
 let root:string,now:number,ids:ClubIdentityStore,sessions:ClubSessionStore,api:ReturnType<typeof createClubAccountData>;
 const alice={issuer:'https://test.invalid',subject:'private-alice'},bob={...alice,subject:'private-bob'};
 const again={issuer:'https://other.invalid',subject:'private-alternate'};
 function reopen(){
  ids=new ClubIdentityStore(root,Buffer.alloc(32,2));sessions=new ClubSessionStore(root,Buffer.alloc(32,3),()=>now);
  api=createClubAccountData(ids,sessions);
 }
 const bytes=(file:string)=>readFileSync(join(root,file),'utf8');
 const snapshot=()=>Object.fromEntries(readdirSync(root).map(f=>[f,bytes(f)]));
 beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'ot-club-controls-'));now=100;reopen();});
 afterEach(()=>rmSync(root,{force:true,recursive:true}));
 it('exports only the current owner’s live sessions and number of linked sign-ins without writing',()=>{
  const a=ids.create(alice),b=ids.create(bob),one=sessions.issue(a),other=sessions.issue(b);
  ids.link(a,alice,again);now+=1;const two=sessions.issue(a);now+=1;const three=sessions.issue(a);
  sessions.revokeSelf(three.token);reopen();
  const before=snapshot(),exported=api.exportSelf(two.token);
  expect(exported).toEqual({version:1,scope:'club-identity-and-active-sessions',account:a,linkedSignIns:2,
   sessions:[{current:true,expiresAt:two.expiresAt},{current:false,expiresAt:one.expiresAt}]});
  expect(api.exportSelf(other.token)).toMatchObject({account:b,linkedSignIns:1,sessions:[{current:true,expiresAt:other.expiresAt}]});
  for(const s of [alice.issuer,alice.subject,again.issuer,again.subject,b,one.token,two.token,other.token,'digest','keyId'])
   expect(JSON.stringify(exported)).not.toContain(s);
  expect(api.exportSelf(three.token)).toBeNull();
  now=one.expiresAt;expect(api.exportSelf(one.token)).toBeNull();
  expect(api.exportSelf(two.token)?.sessions).toEqual([{current:true,expiresAt:two.expiresAt}]);
  now=99;expect(api.exportSelf(two.token)).toBeNull();
  expect(snapshot()).toEqual(before);
 });
 it('requires both a current club session and its own fresh verified subject, never a guest or target ID',()=>{
  const a=ids.create(alice),b=ids.create(bob),one=sessions.issue(a),two=sessions.issue(a),other=sessions.issue(b);
  const guest='synthetic-guest-room-cookie';writeFileSync(join(root,'synthetic-guest-state'),guest);
  const before=snapshot();
  for(const token of [a,b,guest,'not-a-token','f'.repeat(64)]) {
   expect(api.exportSelf(token)).toBeNull();expect(api.revokeSessions(token,alice,'all')).toBeNull();
  }
  expect(api.revokeSessions(one.token,bob,'all')).toBeNull();
  expect(api.revokeSessions(one.token,again,'others')).toBeNull();
  expect(api.revokeSessions(one.token,alice,'invalid' as 'all')).toBeNull();
  now+=CLUB_SESSION_TTL_MS;expect(api.revokeSessions(one.token,alice,'all')).toBeNull();
  expect(snapshot()).toEqual(before);now=100;
  expect(api.revokeSessions(one.token,alice,'others')).toEqual({removed:1,currentSignedOut:false});
  reopen();expect(sessions.resolve(two.token)).toBeNull();expect(sessions.resolve(one.token)).toBe(a);
  expect(api.revokeSessions(one.token,alice,'others')).toEqual({removed:0,currentSignedOut:false});
  expect(api.revokeSessions(one.token,alice,'all')).toEqual({removed:1,currentSignedOut:true});
  reopen();expect(api.exportSelf(one.token)).toBeNull();expect(api.exportSelf(other.token)?.account).toBe(b);
  expect(ids.lookup(alice)).toBe(a);expect(bytes('synthetic-guest-state')).toBe(guest);
 });
 it('does not acknowledge partial revocation after a staging failure and accepts a linked reauthentication',()=>{
  const a=ids.create(alice),one=sessions.issue(a),two=sessions.issue(a);ids.link(a,alice,again);
  writeFileSync(join(root,'.club-sessions-v1.stage'),'uncommitted',{mode:0o600});
  const before=bytes('club-sessions-v1.json');
  expect(()=>api.revokeSessions(one.token,again,'all')).toThrow();expect(bytes('club-sessions-v1.json')).toBe(before);
  reopen();expect(sessions.resolve(one.token)).toBe(a);expect(sessions.resolve(two.token)).toBe(a);
  expect(api.revokeSessions(one.token,again,'all')).toEqual({removed:2,currentSignedOut:true});
  reopen();expect(api.exportSelf(one.token)).toBeNull();expect(api.exportSelf(two.token)).toBeNull();
 });
 it('denies access from an orphaned session and never treats rebinding or revoke-all as account deletion',()=>{
  const a=ids.create(alice),old=sessions.issue(a);ids.delete(a,alice);
  expect(sessions.resolve(old.token)).toBe(a);expect(api.exportSelf(old.token)).toBeNull();
  const b=ids.create(alice);expect(b).not.toBe(a);const newSession=sessions.issue(b);
  expect(api.revokeSessions(old.token,alice,'all')).toBeNull();
  expect(api.exportSelf(newSession.token)?.account).toBe(b);
  expect(api.revokeSessions(newSession.token,alice,'all')).toEqual({removed:1,currentSignedOut:true});
  expect(ids.lookup(alice)).toBe(b);expect(sessions.resolve(old.token)).toBe(a);
 });
});
