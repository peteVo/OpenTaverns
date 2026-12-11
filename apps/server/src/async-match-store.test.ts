import {mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,beforeEach,expect,test} from 'vitest';
import {fallbackAction,replayGame} from '@opentaverns/mosaic';
import {AsyncMatchStore} from './async-match-store';
import {asyncDeadline} from './async-match';
let root:string;
beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'ot-async-'));});
afterEach(()=>rmSync(root,{recursive:true,force:true}));
const seats=['red','blue'].map(id=>({id,name:id}));
const open=()=>new AsyncMatchStore(root);
test('full match: reopen each turn, race the deadline worker, retry, and restore real standings',()=>{
 let s=open().create('m',seats,42,100,1);
 for(let i=0;i<20;i++){
  const fence={matchId:'m',expectedRevision:i},actor=s.game.active!,due=asyncDeadline(s)!;
  const q={...fence,actionId:'action-'+i,action:fallbackAction(s.game)};
  if(i%2===0){
   s=open().move(actor,q,due-1);expect(open().expire(fence,due)).toEqual(s);
   expect(open().move(actor,q,due+1)).toEqual(s);
  }else{
   expect(()=>open().move(actor,q,due)).toThrow(/window/);
   s=open().expire(fence,due+500);expect(open().expire(fence,due+999)).toEqual(s);
   expect(()=>open().move(actor,q,due+999)).toThrow(/Stale/);
  }
  expect(open().read('m')).toEqual(s);
 }
 expect(s.game.phase).toBe('GAME_OVER');expect(s.game.winners.length).toBeGreaterThan(0);
 expect(s.game).toEqual(replayGame(seats,42,s.game.actionLog));
 expect(asyncDeadline(s)).toBeNull();
});
test('failed replacement never advances a match; duplicate creation and malformed records fail closed',()=>{
 const store=open(),s=store.create('m',seats,42,100,1),file=join(store.directory,'m.json'),bytes=readFileSync(file);
 expect(()=>store.create('m',seats,9,90)).toThrow();
 const failing=new AsyncMatchStore(root,{beforeRename(){throw Error('interrupted');}});
 expect(()=>failing.expire({matchId:'m',expectedRevision:0},asyncDeadline(s)!)).toThrow('interrupted');
 expect(readFileSync(file)).toEqual(bytes);expect(open().read('m')).toEqual(s);
 for(const bad of [Buffer.concat([bytes,Buffer.from(' ')]),JSON.stringify({...JSON.parse(bytes.toString()),version:2}),
  JSON.stringify({...JSON.parse(bytes.toString()),extra:1}),Buffer.alloc(50000)]){
  writeFileSync(file,bad);expect(()=>open().read('m')).toThrow();
 }
 rmSync(file);symlinkSync(join(root,'outside'),file);expect(()=>open().read('m')).toThrow();
 expect(()=>open().read('../x')).toThrow();
});
test('bounded sweep resumes in key order, isolates damaged snapshots and never catches up multiple turns at once',()=>{
 const store=open();
 for(const key of ['z','b','a','m'])store.create(key,seats,42,100,1);
 writeFileSync(join(store.directory,'b.json'),'broken');
 writeFileSync(join(store.directory,'.stage-00000000-0000-0000-0000-000000000001.tmp'),'junk');
 const due=asyncDeadline(store.read('a')!)!,seen:string[]=[];
 expect(store.sweep(due-1,{limit:2})).toEqual({after:'b',checked:2,advanced:0,errors:1});
 expect(store.sweep(due,{limit:2,onAdvanced:s=>seen.push(s.metadata.matchId)})).toEqual({after:'b',checked:2,advanced:1,errors:1});
 const resumed=open();
 expect(resumed.sweep(due,{after:'b',limit:2,onAdvanced:s=>seen.push(s.metadata.matchId)})).toEqual({after:null,checked:2,advanced:2,errors:0});
 expect(seen).toEqual(['a','m','z']);
 expect(resumed.sweep(due).advanced).toBe(0);
 expect(resumed.expire({matchId:'a',expectedRevision:0},due).game.revision).toBe(1);
 expect(resumed.sweep(due+100_000_000,{limit:1}).advanced).toBe(1);
 expect(resumed.read('a')?.game.revision).toBe(2);
 for(const limit of [0,17,1.1,NaN])expect(()=>resumed.sweep(due,{limit})).toThrow();
 expect(()=>resumed.sweep(due,{after:'../'})).toThrow();
 expect(()=>resumed.sweep(Infinity)).toThrow();
});
test('return queue is read-only, scoped to frozen seats and sorted by turn then due then id',()=>{
 const store=open();
 const actorByKey=new Map<string,string>();
 for(const [key,start,own] of [['z',100,true],['a',100,true],['b',10,false],['c',20,true],['private',0,true]] as const){
  const s=store.create(key,seats,42,start,1);
  actorByKey.set(key,key==='private'?'intruder':own?s.game.active!:seats.find(p=>p.id!==s.game.active)!.id);
 }
 const rows=store.queue(k=>actorByKey.get(k));
 expect(rows.map(r=>r.partyId)).toEqual(['c','a','z','b']);
 expect(Object.keys(rows[0]!).sort()).toEqual(['deadlineAt','ownTurn','partyId','phase','round']);
 expect(store.queue(k=>actorByKey.get(k),2)).toEqual(rows.slice(0,2));
 expect(store.queue(()=>undefined)).toEqual([]);
 expect(open().read('c')!.game.revision).toBe(0);
});
