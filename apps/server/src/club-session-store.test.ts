import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ClubSessionStore,CLUB_SESSION_TTL_MS} from './club-session-store.js';

describe('private club sessions',()=>{
 let root:string,file:string,now:number,s:ClubSessionStore;
 const key=Buffer.alloc(32,3),a='a'.repeat(32),b='b'.repeat(32);
 beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'ot-session-'));file=join(root,'club-sessions-v1.json');now=100;
  s=new ClubSessionStore(root,key,()=>now);});
 afterEach(()=>rmSync(root,{recursive:true,force:true}));
 it('persists only opaque account and keyed digest, with fixed expiry across restart',()=>{
  const {token,expiresAt}=s.issue(a);expect(token).toMatch(/^[a-f0-9]{64}$/);expect(expiresAt).toBe(100+CLUB_SESSION_TTL_MS);
  expect(readFileSync(file,'utf8')).not.toContain(token);expect(statSync(file).mode&0o777).toBe(0o600);
  s=new ClubSessionStore(root,key,()=>now);now=99;expect(s.resolve(token)).toBeNull();
  now=expiresAt-1;expect(s.resolve(token)).toBe(a);now++;expect(s.resolve(token)).toBeNull();
 });
 it('revokes one bearer or all owned sessions without affecting others',()=>{
  const one=s.issue(a),two=s.issue(a),other=s.issue(b);expect(one.token).not.toBe(two.token);
  expect(s.resolve('invalid')).toBeNull();expect(s.resolve('0'.repeat(64))).toBeNull();
  expect(s.revokeSelf(one.token)).toBe(true);expect(s.revokeSelf(one.token)).toBe(false);expect(s.resolve(two.token)).toBe(a);
  expect(s.revokeAccount(a)).toBe(1);s=new ClubSessionStore(root,key,()=>now);
  expect(s.resolve(two.token)).toBeNull();expect(s.resolve(other.token)).toBe(b);
 });
 it('rejects wrong key and corrupt store without repair or replacement',()=>{
  const {token}=s.issue(a),body=readFileSync(file,'utf8'),wrong=new ClubSessionStore(root,Buffer.alloc(32),()=>now);
  expect(()=>wrong.resolve(token)).toThrow();expect(()=>wrong.issue(b)).toThrow();expect(readFileSync(file,'utf8')).toBe(body);
  writeFileSync(file,body+' ');expect(()=>s.resolve(token)).toThrow();expect(()=>s.issue(b)).toThrow();
  expect(readFileSync(file,'utf8')).toBe(body+' ');
 });
 it('keeps old committed state if staging fails and discards interrupted stage on restart',()=>{
  const {token}=s.issue(a),body=readFileSync(file,'utf8');writeFileSync(join(root,'.club-sessions-v1.stage'),'uncommitted',{mode:0o600});
  expect(()=>s.revokeSelf(token)).toThrow();expect(()=>s.issue(b)).toThrow();expect(readFileSync(file,'utf8')).toBe(body);
  s=new ClubSessionStore(root,key,()=>now);expect(s.resolve(token)).toBe(a);expect(s.revokeSelf(token)).toBe(true);
 });
 it('bounds issuance per account and frees expired capacity',()=>{
  for(let i=0;i<8;i++)s.issue(a);expect(()=>s.issue(a)).toThrow();expect(()=>s.issue('bad')).toThrow();
  now+=CLUB_SESSION_TTL_MS;expect(s.resolve(s.issue(a).token)).toBe(a);
 });
});
