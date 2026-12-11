import {randomBytes} from 'node:crypto';
import {chmodSync,existsSync,lstatSync,mkdtempSync,readFileSync,rmSync,symlinkSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,describe,expect,it} from 'vitest';
import {TableStore} from './storage.js';
import {ClubProfileStore} from './club-profile-store.js';
import type {ClubParty} from './club-profile.js';

const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32);
const p=(name:string)=>({name,avatar:'lantern',locale:'en',allowRequests:true,allowFriendInvites:true});
const roots:string[]=[];
afterEach(()=>{while(roots.length)rmSync(roots.pop()!,{recursive:true,force:true});});
function fixture(){
  const root=mkdtempSync(join(tmpdir(),'ot-profile-test-'));roots.push(root);
  let writer=new TableStore(root,'z'.repeat(32)),now=100;
  const key=randomBytes(32), sessions=new Map([['token-a',a],['token-b',b],['token-c',c]]);
  const party:ClubParty={id:'party',members:[{account:a,handle:'A'},{account:b,handle:'B'},{account:c,handle:'C'}]};
  const parties=new Map([['party',party],['other',{...party,id:'other'}]]);
  const confirmations=new Map([['erase-a','token-a']]);
  const trust={
    resolveSession:(t:string)=>sessions.get(t)??null,
    currentParty:(s:string)=>parties.get(s)??null,
    consumeProfileErasure:(token:string,receipt:string,owner:string)=>{
      if(sessions.get(token)!==owner||confirmations.get(receipt)!==token)return false;
      confirmations.delete(receipt);return true;
    },
  };
  const open=(k=key)=>new ClubProfileStore(root,k,trust,()=>now);
  const store=open();
  return {root,key,parties,party,sessions,trust,open,store,file:join(root,'club-profiles-v1.registry'),
    setTime:(n:number)=>{now=n;},close:()=>writer.close(),reopen:()=>{writer.close();writer=new TableStore(root,'z'.repeat(32));return open();}};
}
describe.skipIf(process.platform==='win32')('unmounted single-writer club profiles',()=>{
  it('retains a consented friendship only in its original party, including after a clean restart',()=>{
    const f=fixture(),{store:s}=f;
    s.command('token-a','party',{type:'settings',profile:p('Ari')});
    s.command('token-b','party',{type:'settings',profile:p('Mai')});
    expect(s.command('token-a','party',{type:'request',target:'B'}).contacts).toEqual([]);
    const reopened=f.reopen(),invitation=reopened.view('token-b','party').contacts[0]!;
    expect(invitation).toEqual({handle:'A',name:'Ari',avatar:'lantern',status:'request',ticket:expect.stringMatching(/^[a-f0-9]{32}$/)});
    expect(()=>reopened.command('token-b','other',{type:'accept',target:'A',ticket:invitation.ticket})).toThrow();
    const accepted=reopened.command('token-b','party',{type:'accept',target:'A',ticket:invitation.ticket});
    expect(accepted.contacts).toEqual([{handle:'A',name:'Ari',avatar:'lantern',status:'friend',ticket:null}]);
    expect(reopened.view('token-a','party').contacts[0]?.name).toBe('Mai');
    expect(reopened.view('token-a','other').contacts).toEqual([]);
    expect(reopened.view('token-c','party').contacts).toEqual([]);
    expect(lstatSync(f.file).mode&0o777).toBe(0o600);
    const bytes=readFileSync(f.file).toString('utf8');
    for(const secret of ['token-a','token-b','token-c','erase-a'])expect(bytes).not.toContain(secret);
    expect(JSON.stringify(accepted)).not.toContain(a);
    expect(f.reopen().view('token-b','party')).toEqual(accepted);
  });
  it('fails closed on forged fields, mismatched roster, duplicate account, departed seat and revoked session',()=>{
    const f=fixture(),s=f.store;
    s.command('token-a','party',{type:'settings',profile:p('Ari')});
    const before=readFileSync(f.file);
    expect(()=>s.command('token-a','party',{type:'settings',owner:b,profile:p('Mai')})).toThrow();
    f.parties.set('other',f.party);
    expect(()=>s.view('token-a','other')).toThrow();
    f.party.members.push({account:a,handle:'fake'});
    expect(()=>s.command('token-a','party',{type:'settings',profile:p('Joe')})).toThrow();
    f.party.members=f.party.members.filter(m=>m.account!==a);
    expect(()=>s.view('token-a','party')).toThrow();
    f.sessions.delete('token-b');
    expect(()=>s.view('token-b','party')).toThrow();
    expect(()=>s.command('token-z','party',{type:'settings',profile:p('Z')})).toThrow();
    expect(readFileSync(f.file)).toEqual(before);
  });
  it('carries rate limits and expiry across restarts and refuses time reversal',()=>{
    const f=fixture(),s=f.store;
    for(const id of ['a','b'])s.command('token-'+id,'party',{type:'settings',profile:p(id)});
    for(let i=0;i<8;i++)s.command('token-a','party',{type:'request',target:'B'});
    expect(()=>f.reopen().command('token-a','party',{type:'request',target:'B'})).toThrow();
    f.setTime(3700);
    expect(()=>s.command('token-a','party',{type:'request',target:'B'})).not.toThrow();
    const ticket=s.view('token-b','party').contacts[0]!.ticket;
    f.setTime(86500);expect(s.view('token-b','party').contacts).toEqual([]);
    expect(readFileSync(f.file).toString('utf8')).not.toContain(ticket);
    f.setTime(86499);expect(()=>f.reopen().view('token-b','party')).toThrow();
    f.setTime(86500);expect(()=>s.command('token-b','party',{type:'accept',target:'A',ticket})).toThrow();
  });
  it('requires owner and separate confirmation; erases the live profile and all incoming and outgoing ties and blocks',()=>{
    const f=fixture(),s=f.store;
    for(const id of ['a','b','c'])s.command('token-'+id,'party',{type:'settings',profile:p('private-'+id)});
    s.command('token-a','party',{type:'request',target:'B'});
    s.command('token-c','other',{type:'block',target:'A'});
    expect(()=>s.eraseProfile('token-b','erase-a')).toThrow();
    expect(()=>s.eraseProfile('token-a','not-a-confirmation')).toThrow();
    s.eraseProfile('token-a','erase-a');
    const restarted=f.reopen();
    expect(restarted.view('token-a','party')).toEqual({self:null,contacts:[]});
    expect(restarted.view('token-b','party').contacts).toEqual([]);
    expect(restarted.view('token-b','party').self!.name).toBe('private-b');
    expect(()=>restarted.eraseProfile('token-a','erase-a')).toThrow();
    const body=readFileSync(f.file).subarray(32).toString('utf8');
    expect(body).not.toContain(a);expect(body).not.toContain('private-a');
  });
  it('preserves accepted state on a refused write, refuses tampering or wrong key, and requires the writer lock',()=>{
    const f=fixture(),s=f.store;
    s.command('token-a','party',{type:'settings',profile:p('Ari')});
    const original=readFileSync(f.file),stage=join(f.root,'.club-profiles-v1.stage');
    const sentinel=join(f.root,'sentinel');writeFileSync(sentinel,'do not touch',{mode:0o600});
    symlinkSync(sentinel,stage);
    expect(()=>s.command('token-a','party',{type:'settings',profile:p('new name')})).toThrow();
    expect(readFileSync(f.file)).toEqual(original);
    expect(readFileSync(sentinel,'utf8')).toBe('do not touch');
    unlinkSync(stage);writeFileSync(stage,'interrupted private write',{mode:0o600});
    s.command('token-a','party',{type:'settings',profile:p('Changed')});
    expect(existsSync(stage)).toBe(false);
    expect(()=>f.open(randomBytes(32)).view('token-a','party')).toThrow();
    const data=readFileSync(f.file);data[data.length-1]=(data[data.length-1]??0)^1;writeFileSync(f.file,data);
    expect(()=>s.view('token-a','party')).toThrow();
    writeFileSync(f.file,original);chmodSync(f.file,0o644);
    expect(()=>s.view('token-a','party')).toThrow();
    chmodSync(f.file,0o600);f.close();expect(()=>s.view('token-a','party')).toThrow();
  });
});
