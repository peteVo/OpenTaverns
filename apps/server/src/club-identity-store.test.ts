import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {chmodSync,mkdtempSync,readFileSync,rmSync,statSync,symlinkSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {ClubIdentityStore} from './club-identity-store';
const key=Buffer.alloc(32,7),one={issuer:'example.invalid/a',subject:'private-person'},two={issuer:'example.invalid/b',subject:one.subject};
describe('private club identity registry',()=>{
 let root:string,file:string,s:ClubIdentityStore;
 beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'ot-binding-'));file=join(root,'club-identities-v1.json');s=new ClubIdentityStore(root,key);});
 afterEach(()=>rmSync(root,{recursive:true,force:true}));
 it('does not auto-create, coalesce issuers or persist raw provider data',()=>{
  expect(s.lookup(one)).toBeNull();const id=s.create(one);expect(s.create(one)).toBe(id);
  expect(s.lookup(two)).toBeNull();expect(new ClubIdentityStore(root,key).lookup(one)).toBe(id);
  const bytes=readFileSync(file,'utf8');expect(bytes).not.toContain(one.issuer);expect(bytes).not.toContain(one.subject);
  expect(statSync(file).mode&0o777).toBe(0o600);expect(()=>new ClubIdentityStore(root,Buffer.alloc(32,8)).create(two)).toThrow();
  expect(readFileSync(file,'utf8')).toBe(bytes);
 });
 it('never merges accounts, rejects wrong proofs, and deletes live bindings',()=>{
  const id=s.create(one),other=s.create(two),three={...one,subject:'second-login'};
  expect(()=>s.link(id,two,three)).toThrow();expect(()=>s.link(id,one,two)).toThrow();
  s.link(id,one,three);expect(s.lookup(three)).toBe(id);expect(()=>s.unlink(id,one,one)).toThrow();
  s.unlink(id,three,one);expect(s.lookup(one)).toBeNull();expect(()=>s.delete(id,one)).toThrow();
  s.delete(id,three);const reopened=new ClubIdentityStore(root,key);expect(reopened.lookup(three)).toBeNull();
  expect(reopened.create(three)).not.toBe(id);expect(reopened.lookup(two)).toBe(other);
 });
 it('refuses loose permissions, noncanonical data, links, short keys and malformed subjects',()=>{
  s.create(one);expect(()=>new ClubIdentityStore(root,key.subarray(0,31))).toThrow();
  expect(()=>s.create({...one,subject:'\ud800'})).toThrow();const bytes=readFileSync(file);
  chmodSync(file,0o644);expect(()=>s.lookup(one)).toThrow();chmodSync(file,0o600);
  writeFileSync(file,Buffer.concat([bytes,Buffer.from(' ')]));expect(()=>s.create(two)).toThrow();
  unlinkSync(file);const target=join(root,'target');writeFileSync(target,bytes,{mode:0o600});symlinkSync(target,file);
  expect(()=>s.create(two)).toThrow();expect(readFileSync(target)).toEqual(bytes);
 });
});
