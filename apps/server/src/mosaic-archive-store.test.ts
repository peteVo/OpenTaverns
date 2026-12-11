import {mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {afterEach,expect,test} from 'vitest';
import {applyAction,createGame,fallbackAction} from '@opentaverns/mosaic';
import {createScenario} from '../../../packages/mosaic/src/scenarios';
import {captureMosaicArchive,readMosaicArchive} from './mosaic-archive';
import {MosaicArchiveStore,mosaicHistoryLifetimeMs} from './mosaic-archive-store';
const dirs:string[]=[];
const root=()=>{const r=mkdtempSync(join(tmpdir(),'ot-mosaic-store-'));dirs.push(r);return r;};
afterEach(()=>{for(const r of dirs.splice(0))rmSync(r,{recursive:true,force:true});});
function completed(matchId='match',completedAt=100){
  const players=[{id:'p1',name:'An'},{id:'p2',name:'Bé'}];let g=createGame(players,3);
  while(g.phase!=='GAME_OVER'){g=g.revision%2?applyAction(g,'@system',{type:'TIMEOUT'}):applyAction(g,g.active!,fallbackAction(g));}
  return captureMosaicArchive(matchId,completedAt,g,players.map(p=>({seatId:p.id,memberId:'member-'+p.id})));
}
test('exact canonical archive survives restart, retains no full game, and only members see frames or metadata',()=>{
  const r=root(),hooks={now:()=>101},a=completed(),s=new MosaicArchiveStore(r,hooks);
  expect(s.save(a)).toBe('saved');const path=join(s.directory,'history.json'),bytes=readFileSync(path,'utf8');
  expect(bytes).not.toMatch(/"bag"|"history"|"winners"|"board"|"connected"/);
  expect(statSync(path).mode&0o777).toBe(0o600);const fresh=new MosaicArchiveStore(r,hooks);
  expect(fresh.save(a)).toBe('unchanged');expect(readFileSync(path,'utf8')).toBe(bytes);
  expect(()=>fresh.save(completed('match',101))).toThrow();
  expect(fresh.list('member-p1')).toEqual([{matchId:'match',completedAt:100,frames:20}]);
  expect(fresh.list('p1')).toEqual([]);expect(fresh.getFrame('match','p1',10)).toBeNull();
  for(const frame of [0,5,20,21])expect(fresh.getFrame('match','member-p2',frame)).toEqual(readMosaicArchive(a,'member-p2',frame));
});
test('failed replacement preserves original; erase drops member data and forbids retries, expiry is exact',()=>{
  const r=root();let t=100,fail=false;
  const s=new MosaicArchiveStore(r,{now:()=>t,beforeRename:()=>{if(fail)throw Error('interrupted');}});
  const a=completed();s.save(a);fail=true;expect(()=>s.erase('match')).toThrow('interrupted');
  expect(new MosaicArchiveStore(r,{now:()=>t}).list('member-p1')).toHaveLength(1);
  fail=false;expect(s.erase('match')).toBe(true);expect(s.erase('match')).toBe(false);expect(()=>s.save(a)).toThrow();
  expect(readFileSync(join(s.directory,'history.json'),'utf8')).not.toContain('member-p');
  s.save(completed('second'));t+=mosaicHistoryLifetimeMs;
  expect(s.list('member-p1')).toEqual([]);expect(s.getFrame('second','member-p1',0)).toBeNull();
  expect(s.prune()).toBe(2);expect(()=>s.save(a)).toThrow();
});
test('no silently accepted extra fields, duplicate keys, oversize or corrupted engine action',()=>{
  const s=new MosaicArchiveStore(root(),{now:()=>100});s.save(completed());const p=join(s.directory,'history.json'),b=readFileSync(p,'utf8');
  for(const bad of [b+' ',b.replace('"version":1','"version":1,"version":1'),b.replace('"kind":"saved"','"chat":"x","kind":"saved"'),
    b.replace('"actor":"p','"actor":"q'),' '.repeat(1024*1024+1)]){
    writeFileSync(p,bad);expect(()=>s.list('member-p1')).toThrow();expect(()=>s.stats('member-p1')).toThrow();expect(readFileSync(p,'utf8')).toBe(bad);
  }
});
test('private statistics count only retained verified completions, with ties as a subset of wins',()=>{
  let t=400;const r=root(), hooks={now:()=>t},s=new MosaicArchiveStore(r,hooks);
  const a=completed('first',100);
  expect(a.game.winners).toHaveLength(1);
  const winner=a.game.winners[0]!,loser=winner==='p1'?'p2':'p1';
  const players=[{id:'p1',name:'An'},{id:'p2',name:'Bé'}];
  const tie=createScenario("TIED_GAME",players);
  const seats=players.map(p=>({seatId:p.id,memberId:'member-'+p.id}));
  s.save(a);s.save(captureMosaicArchive('tied',200,tie,seats));
  s.save(captureMosaicArchive('unrelated',300,a.game,seats.map(x=>({...x,memberId:'other-'+x.memberId}))));
  expect(()=>captureMosaicArchive('partial',400,createGame(players,3),seats)).toThrow();
  const fresh=new MosaicArchiveStore(r,hooks);
  expect(fresh.stats('member-'+winner)).toEqual({played:2,won:2,sharedWins:1,firstMatch:100,completed:200});
  expect(fresh.stats('member-'+loser)).toEqual({played:2,won:1,sharedWins:1,firstMatch:100,completed:200});
  const empty={played:0,won:0,sharedWins:0,firstMatch:null,completed:null};
  expect(fresh.stats(winner)).toEqual(empty);expect(fresh.stats('outsider')).toEqual(empty);
  expect(fresh.erase('tied')).toBe(true);
  expect(fresh.stats('member-'+winner)).toEqual({played:1,won:1,sharedWins:0,firstMatch:100,completed:100});
  t=100+mosaicHistoryLifetimeMs;
  expect(fresh.stats('member-'+winner)).toEqual(empty);
});
