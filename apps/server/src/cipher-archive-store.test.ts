import { createHmac } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyAction, createFixture, legalClue, nextBotAction, project, type Game } from '@opentaverns/cipher';
import { afterEach, expect, test } from 'vitest';
import { captureCipherArchive, readCipherArchive } from './cipher-archive';
import { CipherArchiveStore, cipherHistoryLifetimeMs } from './cipher-archive-store';

const key=Buffer.alloc(32,7), dirs:string[]=[];
const root=()=>{const r=mkdtempSync(join(tmpdir(),'ot-cipher-history-'));dirs.push(r);return r;};
afterEach(()=>{for(const r of dirs.splice(0))rmSync(r,{recursive:true,force:true});});
const seats=Array.from({length:6},(_,i)=>({seatId:'seat-'+i,memberId:'member-'+i}));
function fixture(locale:'vi'|'de',allBots=false) {
  const opening=createFixture(seats.map(({seatId},i)=>({id:seatId,name:i===0?'Linh Nguyễn Ä 🐈':'Player '+i})),42,4,locale);
  let g=opening;
  if(allBots){
    g=applyAction(g,'@system',{type:'TIMEOUT',revision:0});
    while(g.phase!=='GAME_OVER'){
      const player=g.players.find(p=>p.team===g.active && p.master===(g.phase==='CLUE'))!;
      const chosen=nextBotAction(project(g,player.id))!;
      g=applyAction(g,player.id,chosen);
    }
  } else {
    const master=g.players.find(p=>p.team===g.active&&p.master)!,guesser=g.players.find(p=>p.team===g.active&&!p.master)!;
    const word=['glimmer','zephyr','peculiar'].find(w=>legalClue(g.words,w))!;
    g=applyAction(g,master.id,{type:'CLUE',revision:0,word,count:1});
    g=applyAction(g,guesser.id,{type:'GUESS',revision:1,cell:g.key.indexOf('trap')});
  }
  g.players[0]!.connected=false;
  return {opening,end:g};
}

test('reopen real terminal Cipher and retain exactly the frozen viewer frames and metadata',()=>{
  const r=root();const now=()=>200;
  let store=new CipherArchiveStore(r,key,{now});
  const games=[fixture('de').end,fixture('vi',true).end];
  games.forEach((g,i)=>expect(store.save('g'+i,100+i,g,seats)).toBe('saved'));
  const file=join(store.directory,'history.json'),bytes=readFileSync(file,'utf8');
  expect(bytes).not.toMatch(/"connected"|"winner"|"revealed"|"phase"|"clue":/);
  expect(statSync(file).mode&0o777).toBe(0o600);expect(statSync(store.directory).mode&0o777).toBe(0o700);
  store=new CipherArchiveStore(r,key,{now});
  for(const [i,g] of games.entries()){
    const archived=captureCipherArchive('g'+i,100+i,g,seats);
    expect(store.save('g'+i,100+i,g,[...seats].reverse())).toBe('unchanged');
    for(const seat of seats)for(const mode of ['viewer','public'] as const)for(const frame of [0,1,g.revision]){
      const x=store.getFrame('g'+i,seat.memberId,frame,mode);
      expect(x).toEqual(readCipherArchive(archived,seat.memberId,frame,mode));
      expect(x?.players[0]?.name).toBe('Linh Nguyễn Ä 🐈');
      if(mode==='viewer'&&g.players.find(p=>p.id===seat.seatId)?.master)expect(x?.self?.key).toEqual(g.key);
      else expect(x?.self?.key??null).toBeNull();
      expect(JSON.stringify(x)).not.toMatch(/"actor"|"log"|member-|seat-/);
    }
  }
  expect(readFileSync(file,'utf8')).toBe(bytes);
  expect(store.list('member-2')).toEqual(games.map((g,i)=>({matchId:'g'+i,completedAt:100+i,frames:g.revision})).reverse());
  for(const id of ['spectator','seat-1','outsider']){
    expect(store.list(id)).toEqual([]);expect(store.getFrame('g0',id,0,'viewer')).toBeNull();
  }
  for(const frame of [-1,0.5,games[0]!.revision+1])expect(store.getFrame('g0','member-0',frame)).toBeNull();
});

test('reject mismatched captures, interrupted writes, stale retries and honor exact expiry and erasure',()=>{
  const r=root();let t=100,fail=false;
  const s=new CipherArchiveStore(r,key,{now:()=>t,beforeRename:()=>{if(fail)throw Error('interrupted');}});
  const {opening,end}=fixture('de');
  for(const invalid of [opening,{...end,reason:'turn-limit'} as Game])expect(()=>s.save('g',100,invalid,seats)).toThrow();
  for(const changedPlayers of [
    end.players.map((p,i)=>i===0?{...p,master:false}:p),
    [...end.players.slice(1),end.players[0]!],
  ])expect(()=>s.save('g',100,{...end,players:changedPlayers},seats)).toThrow();
  expect(()=>s.save('g',100,end,[...seats.slice(1),seats[1]!])).toThrow();
  expect(()=>s.save('g',101,end,seats)).toThrow();s.save('g',100,end,seats);
  expect(()=>s.save('g',99,end,seats)).toThrow();
  const file=join(s.directory,'history.json'),bytes=readFileSync(file,'utf8');
  fail=true;expect(()=>s.erase('g')).toThrow('interrupted');expect(readFileSync(file,'utf8')).toBe(bytes);
  fail=false;expect(s.erase('g')).toBe(true);
  const reopened=new CipherArchiveStore(r,key,{now:()=>t});
  expect(reopened.erase('g')).toBe(false);expect(reopened.getFrame('g','member-0',0)).toBeNull();
  expect(()=>reopened.save('g',100,end,seats)).toThrow();
  expect(readFileSync(file,'utf8')).not.toMatch(/member-|"key"|"words"|"log"/);
  reopened.save('second',100,end,seats);t=100+cipherHistoryLifetimeMs-1;expect(reopened.list('member-0')).toHaveLength(1);
  t++;expect(reopened.list('member-0')).toEqual([]);expect(reopened.getFrame('second','member-0',0,'viewer')).toBeNull();
  expect(reopened.prune()).toBe(2);expect(()=>reopened.save('second',100,end,seats)).toThrow();
});

test('requires a safe integer completion instant even at the upper time bound',()=>{
  const now=Number.MAX_SAFE_INTEGER;
  const s=new CipherArchiveStore(root(),key,{now:()=>now});
  const {end}=fixture('de');
  for(const bad of [NaN,Infinity,-1,now+1,99.5])expect(()=>s.save('g',bad,end,seats)).toThrow();
  expect(s.save('g',now,end,seats)).toBe('saved');
  expect(s.getFrame('g','member-0',0)?.completedAt).toBe(now);
});

test('binding changes, key mismatch, future rules, noncanonical data and changed terminal replay fail closed',()=>{
  const r=root(),s=new CipherArchiveStore(r,key,{now:()=>100});s.save('g',100,fixture('de').end,seats);
  const f=join(s.directory,'history.json'),bytes=readFileSync(f,'utf8');
  expect(()=>new CipherArchiveStore(r,Buffer.alloc(32,8),{now:()=>100}).list('member-0')).toThrow('Cipher history unavailable.');
  for(const bad of [bytes.replace('member-0','stranger'),bytes.replace('"rules":1','"rules":2'),bytes+' ',bytes.replace('"version":1','"version":1,"version":1')]){
    writeFileSync(f,bad);expect(()=>s.getFrame('g','stranger',0,'viewer')).toThrow('Cipher history unavailable.');
    expect(()=>s.list('member-0')).toThrow('Cipher history unavailable.');
  }
  // An authentic saved recipe still cannot be served if replay semantics diverge
  // from the original authoritative terminal match (here injected as a bad digest).
  const doc=JSON.parse(bytes);doc.index.entries[0].terminalDigest='0'.repeat(64);
  doc.mac=createHmac('sha256',key).update('OpenTaverns/CipherHistory/v1\0').update(JSON.stringify(doc.index)).digest('hex');
  writeFileSync(f,JSON.stringify(doc)+'\n');
  expect(()=>s.getFrame('g','member-0',0,'viewer')).toThrow();expect(()=>s.list('member-0')).toThrow();
  writeFileSync(f,bytes);chmodSync(f,0o644);expect(()=>s.list('member-0')).toThrow();
});
