import {test,expect} from 'vitest';
import {issuePartyInvite,verifyPartyInvite,maxPartyInviteSeconds} from './party-invite';

const key=Buffer.alloc(32,42), partyId='ab'.repeat(24), binding={partyId,generation:4}, now=1000;
const issue=()=>issuePartyInvite(key,binding,now,120);
test('admits only within a bounded time window, exclusive at expiry',()=>{
  const token=issue();
  expect(token).toMatch(/^[A-Za-z0-9_-]{64}$/);
  for(const time of [now,now+119]) expect(verifyPartyInvite(key,binding,time,token)).toBe(true);
  for(const time of [now-1,now+120,now+121]) expect(verifyPartyInvite(key,binding,time,token)).toBe(false);
  const longest=issuePartyInvite(key,binding,now,maxPartyInviteSeconds);
  expect(verifyPartyInvite(key,binding,now+maxPartyInviteSeconds-1,longest)).toBe(true);
});
test('binds party, durable generation and key; rotating revokes previous invites',()=>{
  const token=issue();
  expect(verifyPartyInvite(key,{...binding,partyId:'cd'.repeat(24)},now,token)).toBe(false);
  expect(verifyPartyInvite(key,{...binding,generation:5},now,token)).toBe(false);
  expect(verifyPartyInvite(Buffer.alloc(32,13),binding,now,token)).toBe(false);
});
test('refuses malformed credentials and changes to either dates or signature',()=>{
  const token=issue();
  for(const v of [null,{},[],123,'',token+'=',token+'\n',' '.repeat(64),token.slice(1),'!'.repeat(64)])
    expect(verifyPartyInvite(key,binding,now,v)).toBe(false);
  for(const i of [7,15,16,47]){
    const bytes=Buffer.from(token,'base64url');bytes[i]=bytes[i]!^1;
    expect(verifyPartyInvite(key,binding,now,bytes.toString('base64url'))).toBe(false);
  }
});
test('rejects invalid bounds, parties, key sizes and unsafe integer arithmetic',()=>{
  for(const ttl of [0,-1,1.5,maxPartyInviteSeconds+1,Infinity,NaN])
    expect(()=>issuePartyInvite(key,binding,now,ttl)).toThrow('Invalid party invitation parameters.');
  expect(()=>issuePartyInvite(key,binding,Number.MAX_SAFE_INTEGER,1)).toThrow();
  for(const invalid of [{...binding,partyId:'ab'},{...binding,partyId:partyId.toUpperCase()},{...binding,generation:-1}]){
    expect(()=>issuePartyInvite(key,invalid,now,10)).toThrow();
    expect(verifyPartyInvite(key,invalid,now,issue())).toBe(false);
  }
  expect(()=>issuePartyInvite(Buffer.alloc(31),binding,now,10)).toThrow();
  expect(verifyPartyInvite(key,binding,1.5,issue())).toBe(false);
});
