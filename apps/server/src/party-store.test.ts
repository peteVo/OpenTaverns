import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,symlinkSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {afterEach,describe,expect,it} from 'vitest';
import {applyPartyCommand,createParty,type Party} from './party-model';
import {PartyStore} from './party-store';
import {TableStore} from './storage';

const root=resolve('.test-data');
mkdirSync(root,{recursive:true});
const clean:Array<()=>void>=[];
afterEach(()=>{while(clean.length) clean.pop()!();});
function fixture(hook?:()=>void) {
  const path=mkdtempSync(join(root,'party-store-'));
  clean.push(()=>rmSync(path,{recursive:true,force:true}));
  const tables=new TableStore<{code:string}>(path);
  clean.push(()=>tables.close());
  return {path,tables,store:new PartyStore(path,{beforeRename:hook})};
}
const open=(key='night')=>createParty(key,{id:'host',name:'Host',role:'player'});
const joinParty=(p:Party)=>applyPartyCommand(p,'guest',{type:'join',epoch:p.epoch,name:'Guest',role:'player'});
function preparing(store:PartyStore,key='night') {
  let p=open(key);
  store.save(p);
  p=joinParty(p); store.save(p);
  p=applyPartyCommand(p,'guest',{type:'vote',epoch:p.epoch,version:0,gameId:'mosaic'}); store.save(p);
  for(const actor of ['host','guest']) {p=applyPartyCommand(p,actor,{type:'ready',epoch:p.epoch,version:0,ready:true});store.save(p);}
  return p;
}
const launch=(p:Party)=>applyPartyCommand(p,'host',{type:'launch',epoch:p.epoch,revision:p.revision,requestId:'requested-1'});
const link={launchId:'launch-1',roomCode:'ZXY456'};

describe('Party snapshot storage',()=>{
  it('keeps Party IDs and files separate, persists open roster, and rejects stale writes',()=>{
    const {path,tables,store}=fixture();
    const host=open('ABC234'), joined=joinParty(host);
    tables.save({code:'ABC234'});
    expect(store.save(host)).toMatchObject({version:1,party:host,reservation:null});
    expect(store.save(joined)).toMatchObject({party:joined});
    expect(store.save(joined)).toEqual(store.read(joined.id));
    expect(()=>store.save(host)).toThrow('Stale party snapshot');
    expect(tables.load()).toEqual([{code:'ABC234'}]);
    expect(statSync(join(store.directory,'ABC234.json')).mode&0o777).toBe(0o600);
    tables.close();
    const reopenedTables=new TableStore(path);clean.push(()=>reopenedTables.close());
    expect(new PartyStore(path).load()).toEqual([{version:1,party:joined,reservation:null}]);
  });

  it('recovers a pending reservation and returns its terminal receipt across restarts without making a room',()=>{
    const {path,tables,store}=fixture();
    const party=launch(preparing(store));
    const pending=store.reserveLaunch(party,link);
    expect(pending.reservation).toEqual({status:'pending',epoch:party.epoch,...link});
    tables.close();
    const reopenedTables=new TableStore<{code:string}>(path);clean.push(()=>reopenedTables.close());
    const revived=new PartyStore(path);
    expect(revived.load()).toEqual([pending]);
    expect(revived.reserveLaunch(party,link)).toEqual(pending);
    expect(()=>revived.reserveLaunch(party,{...link,roomCode:'ABC234'})).toThrow('already been reserved');
    expect(()=>revived.settleLaunch(party.id,{...link,launchId:'another'},{status:'canceled'})).toThrow('No matching');
    const committed=revived.settleLaunch(party.id,link,{status:'committed',matchId:'match-1'});
    expect(committed.reservation).toMatchObject({status:'committed',matchId:'match-1',...link});
    expect(new PartyStore(path).reserveLaunch(party,link)).toEqual(committed);
    expect(new PartyStore(path).settleLaunch(party.id,link,{status:'committed',matchId:'match-1'})).toEqual(committed);
    expect(()=>revived.settleLaunch(party.id,link,{status:'canceled'})).toThrow('already settled');
    expect(reopenedTables.load()).toEqual([]);
  });

  it('retains the previous snapshot on interrupted reservation and settlement, and ignores only staged-file remnants',()=>{
    let interrupt=false;
    const {path,store}=fixture(()=>{if(interrupt) throw Error('Injected interruption');});
    const ready=preparing(store), previous=readFileSync(join(store.directory,'night.json'));
    const party=launch(ready);
    interrupt=true;
    expect(()=>store.reserveLaunch(party,link)).toThrow('Injected interruption');
    expect(readFileSync(join(store.directory,'night.json'))).toEqual(previous);
    expect(readdirSync(store.directory)).toEqual(['night.json']);
    writeFileSync(join(store.directory,`.staged-${'a'.repeat(32)}.tmp`),'abandoned');
    expect(new PartyStore(path).read('night')?.party.phase).toBe('open');
    interrupt=false;
    const pending=store.reserveLaunch(party,link);
    interrupt=true;
    expect(()=>store.settleLaunch(party.id,link,{status:'committed',matchId:'match-2'})).toThrow('Injected interruption');
    expect(new PartyStore(path).load()).toEqual([pending]);
    interrupt=false;
    const canceled=store.settleLaunch(party.id,link,{status:'canceled'});
    expect(store.reserveLaunch(party,link)).toEqual(canceled);
    expect(()=>store.settleLaunch(party.id,link,{status:'committed',matchId:'match-2'})).toThrow('already settled');
    expect(()=>store.reserveLaunch(launch(preparing(store,'second')),link)).toThrow('link collision');
  });

  it('records a finished match and reopens the roster in one retryable snapshot',()=>{
    let interrupt=false;
    const {path,store}=fixture(()=>{if(interrupt)throw Error('interrupted result write');});
    const party=launch(preparing(store));
    store.reserveLaunch(party,link);
    const identity={...link,matchId:'match-1'};
    const summary={type:'players' as const,winners:['Guest']};
    const digest='a'.repeat(64);
    expect(()=>store.recordResult(party.id,identity,summary,digest,100)).toThrow('matching committed');
    const committed=store.settleLaunch(party.id,link,{status:'committed',matchId:identity.matchId});
    interrupt=true;
    expect(()=>store.recordResult(party.id,identity,summary,digest,100)).toThrow('interrupted result');
    expect(new PartyStore(path).read(party.id)).toEqual(committed);
    interrupt=false;
    const completed=store.recordResult(party.id,identity,summary,digest,101);
    expect(completed.party.phase).toBe('open');
    expect(completed.party.epoch).toBe(party.epoch+1);
    expect(completed.party.members.every(member=>!member.ready&&member.vote===null)).toBe(true);
    expect(completed.history).toMatchObject([{gameId:'mosaic',...identity,result:summary,completedAt:101}]);
    expect(store.recordResult(party.id,identity,summary,digest,102)).toEqual(completed);
    expect(()=>store.recordResult(party.id,identity,{type:'players',winners:['Host']},digest,102)).toThrow('already recorded');
    const voted=applyPartyCommand(completed.party,'host',{type:'vote',epoch:completed.party.epoch,version:0,gameId:'night-transit'});
    expect(store.save(voted).history).toEqual(completed.history);
  });

  it('rejects unknown fields or versions, wrong identities, duplicate keys, and non-regular or oversized snapshots',()=>{
    const {path,store}=fixture();
    const valid=store.save(open());
    const file=join(store.directory,'night.json');
    const overwrite=(value:unknown)=>writeFileSync(file,JSON.stringify(value));
    overwrite({...valid,version:2}); expect(()=>store.load()).toThrow('Unsupported');
    overwrite({...valid,party:{...valid.party,id:'different'}}); expect(()=>store.load()).toThrow('identity mismatch');
    overwrite({...valid,party:{...valid.party,members:[{...valid.party.members[0],token:'synthetic-secret'}]}}); expect(()=>store.load()).toThrow('Unsupported');
    writeFileSync(file,`{"version":1,${JSON.stringify(valid).slice(1)}`); expect(()=>store.load()).toThrow('Non-canonical');
    overwrite({...valid,reservation:{status:'pending',...link,epoch:0}}); expect(()=>store.load()).toThrow('reservation mismatch');
    writeFileSync(file,Buffer.alloc(50*1024)); expect(()=>store.read('night')).toThrow('snapshot size');
    writeFileSync(file,Buffer.from([0xff])); expect(()=>store.read('night')).toThrow('Unsupported');
    overwrite(valid);
    const target=join(path,'ordinary.json'); writeFileSync(target,'unchanged');
    symlinkSync(target,join(store.directory,'linked.json'));
    expect(()=>store.read('linked')).toThrow('snapshot file');
    expect(()=>store.load()).toThrow('Unexpected party storage entry');
    expect(readFileSync(target,'utf8')).toBe('unchanged');
    expect(()=>store.read('../night')).toThrow('Invalid party storage identity');
  });

  it('refuses a redirected party directory even when it points within the synthetic root',()=>{
    const {path}=fixture();
    const alternate=join(path,'alternate'), nested=join(path,'nested');
    mkdirSync(alternate);mkdirSync(nested);
    symlinkSync(alternate,join(nested,'parties'));
    expect(()=>new PartyStore(nested)).toThrow('Invalid party storage directory');
    expect(readdirSync(alternate)).toEqual([]);
  });
});

describe('durable party invitation metadata',()=>{
  it('keeps legacy bytes untouched, persists rotation across reopen, and preserves invites across ordinary joins',()=>{
    const {path,store}=fixture();
    const p=open(),legacy=store.save(p);
    expect(legacy.invitation).toBeUndefined();
    const file=join(store.directory,p.id+'.json');
    expect(readFileSync(file,'utf8')).toBe(JSON.stringify({version:1,party:p,reservation:null}));
    const first=store.rotateInvite(p.id,'host',100,60);
    expect(first.invitation).toEqual({active:true,generation:1,issuedAt:100,expiresAt:160});
    expect(store.save(joinParty(p)).invitation).toEqual(first.invitation);
    const reopened=new PartyStore(path);
    expect(reopened.read(p.id)?.invitation).toEqual(first.invitation);
    expect(reopened.rotateInvite(p.id,'host',100,60).invitation?.generation).toBe(2);
    expect(JSON.parse(readFileSync(file,'utf8')).invitation).toEqual({active:true,generation:2,issuedAt:100,expiresAt:160});
  });
  it('invalidates invites on host transfer and never revives one after handing ownership back',()=>{
    const {store}=fixture(), initial=open(),joined=joinParty(initial);
    store.save(initial);store.save(joined);store.rotateInvite(joined.id,'host',10,10);
    const transfer=(p:Party,actor:string,target:string)=>applyPartyCommand(p,actor,{type:'transfer-host',epoch:p.epoch,memberId:target});
    const second=transfer(joined,'host','guest');
    expect(store.save(second).invitation).toEqual({active:false,generation:1});
    expect(()=>store.rotateInvite(second.id,'host',10,10)).toThrow('current host');
    expect(store.save(transfer(second,'guest','host')).invitation).toEqual({active:false,generation:1});
    expect(store.rotateInvite(second.id,'host',10,10).invitation?.generation).toBe(2);
  });
  it('preserves metadata on failed/invalid rotation and deactivates it on launch or dissolution',()=>{
    let fail=false;
    const {path,store}=fixture(()=>{if(fail)throw Error('interrupted');});
    const p=preparing(store),old=store.rotateInvite(p.id,'host',100,45);
    for(const ttl of [0,1.5,86401])expect(()=>store.rotateInvite(p.id,'host',100,ttl)).toThrow('validity');
    fail=true;expect(()=>store.rotateInvite(p.id,'host',101,45)).toThrow('interrupted');
    expect(new PartyStore(path).read(p.id)).toEqual(old);
    fail=false;const launched=store.reserveLaunch(launch(p),link);
    expect(launched.invitation).toEqual({active:false,generation:1});
    expect(()=>store.rotateInvite(p.id,'host',101,45)).toThrow('current host');
    expect(store.settleLaunch(p.id,link,{status:'canceled'}).invitation).toEqual(launched.invitation);
    const other=open('other');store.save(other);store.rotateInvite(other.id,'host',20,30);
    expect(store.save(applyPartyCommand(other,'host',{type:'dissolve',epoch:other.epoch})).invitation).toEqual({active:false,generation:1});
  });
});
