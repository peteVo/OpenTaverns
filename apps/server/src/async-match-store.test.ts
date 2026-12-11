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
