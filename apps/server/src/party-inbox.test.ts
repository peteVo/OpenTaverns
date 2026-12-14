import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {afterEach,expect,test} from 'vitest';
import {PartyInboxStore,partyInboxHandler} from './party-inbox';
import {INBOX_CAP,INBOX_TTL} from './club-inbox';

const roots:string[]=[];
const setup=()=>{const root=mkdtempSync(join(tmpdir(),'ot-inbox-test-'));roots.push(root);return {root,store:new PartyInboxStore(root)};};
afterEach(()=>{while(roots.length)rmSync(roots.pop()!,{recursive:true,force:true});});
const pref={type:'preferences',enabledKinds:['match'],quiet:null};
test('durable per-party and per-member opt-in, stable event identity, private read and clear',()=>{
 const {store,root}=setup();store.notify('p','a','match','private source',10);
 expect(store.view('p','a',15).notices).toEqual([]);
 store.command('p','a',pref,20);store.notify('p','a','match','prior',19,21);store.notify('p','a','match','private source',22);
 const notices=store.view('p','a',22).notices;expect(notices).toHaveLength(1);
 expect(JSON.stringify(notices)).not.toContain('private');const id=notices[0]!.id;
 expect(store.view('p','b',22).notices).toEqual([]);expect(store.view('q','a',22).notices).toEqual([]);
 const next=new PartyInboxStore(root);expect(next.command('p','a',{type:'read',id},23).notices[0]!.read).toBe(true);
 next.command('p','a',{type:'clear'},24);next.notify('p','a','match','private source',22,25);
 expect(next.view('p','a',25).notices).toEqual([]);expect(()=>next.view('p','a',23)).toThrow();
});
test('UTC quiet interval uses source time; preference changes never backfill; TTL and capacity bounded',()=>{
 const {store}=setup();const start=60000;store.command('p','a',{...pref,quiet:{start:1,end:3}},start);
 store.notify('p','a','match','quiet',start+1,240000);expect(store.view('p','a',240000).notices).toEqual([]);
 store.command('p','a',pref,240000);store.notify('p','a','match','quiet',start+1,240001);
 for(let i=0;i<INBOX_CAP+1;i++)store.notify('p','a','match',String(i),241000);
 expect(store.view('p','a',241000).notices).toHaveLength(INBOX_CAP);
 expect(store.view('p','a',241000+1000*INBOX_TTL).notices).toEqual([]);
 expect(()=>store.view('p','a',241000)).toThrow();
});
test('rejects noncanonical snapshots instead of overwriting them',()=>{
 const {store,root}=setup();store.command('p','a',pref,1);const dir=join(root,'party-inboxes-v1');
 const f=join(dir,readdirSync(dir)[0]!);writeFileSync(f,Buffer.concat([readFileSync(f),Buffer.from(' ')]));
 expect(()=>store.command('p','a',{type:'clear'},5)).toThrow();
});
test('loopback membership and exact origin precede commands; body cannot choose owner',async()=>{
 const {store}=setup();const url=new URL('http://127.0.0.1:3210/api/parties/'+'a'.repeat(48)+'/inbox');
 let actor:string|undefined='alice',code=0;
 const handle=partyInboxHandler(store,()=>actor,()=>100);
 const req={method:'POST',url:url.pathname,socket:{localPort:3210,remoteAddress:'127.0.0.1',localAddress:'127.0.0.1'},headers:{host:url.host,origin:url.origin,'content-type':'application/json'}} as IncomingMessage;
 const res={writeHead(n:number){code=n;},end(){}} as ServerResponse;
 await handle(req,res,url,async()=>({...pref,actor:'bob'}));expect(code).toBe(400);
 await handle(req,res,url,async()=>pref);expect(code).toBe(200);
 await handle(req,res,url,async()=>{actor=undefined;return pref;});expect(code).toBe(404);
 actor='alice';req.headers.origin='http://elsewhere';await handle(req,res,url,async()=>pref);expect(code).toBe(404);
});

test('idle batches prune only expired rows and preserve opt-in cutoffs across reopen',()=>{
 const {store,root}=setup(),dir=join(root,'party-inboxes-v1');
 const start=120_000,created=start+1000,expiry=created+1000*INBOX_TTL;
 for(const actor of ['alice','bob']){
  store.command('p',actor,pref,start);
  store.notify('p',actor,'match','old',created);
 }
 store.notify('p','bob','match','newer',created+1000);
 const states=()=>readdirSync(dir).map(name=>JSON.parse(readFileSync(join(dir,name),'utf8')));
 expect(store.sweep(expiry-1,null).removed).toBe(0);
 expect(states().map(state=>state.box.rows.length).sort()).toEqual([1,2]);
 const batch=store.sweep(expiry,null,1);
 expect(batch.removed).toBe(1);expect(batch.after).not.toBeNull();
 expect(store.sweep(expiry,batch.after,1)).toEqual({removed:1,after:null});
 const after=states();
 expect(after.map(state=>state.box.rows.length).sort()).toEqual([0,1]);
 expect(after.every(state=>state.since.match===start&&state.box.prefs.enabled.includes('match'))).toBe(true);
 const reopened=new PartyInboxStore(root);
 expect(reopened.view('p','alice',expiry)).toEqual({preferences:{enabledKinds:['match'],quiet:null},notices:[]});
 expect(reopened.view('p','bob',expiry).notices).toHaveLength(1);
 expect(reopened.sweep(expiry,null).removed).toBe(0);
});

test('idle sweep skips wrongly named and malformed files without blocking valid rows',()=>{
 const {store,root}=setup(),dir=join(root,'party-inboxes-v1');
 store.command('p','alice',pref,1);store.notify('p','alice','match','old',1000);
 const original=readFileSync(join(dir,readdirSync(dir)[0]!));
 const mismatched=join(dir,'0'.repeat(64)+'.json'),invalid=join(dir,'1'.repeat(64)+'.json');
 writeFileSync(mismatched,original,{mode:0o600});writeFileSync(invalid,'invalid',{mode:0o600});
 expect(store.sweep(1000+1000*INBOX_TTL,null).removed).toBe(1);
 expect(readFileSync(mismatched)).toEqual(original);expect(readFileSync(invalid,'utf8')).toBe('invalid');
});
