import { createHmac } from 'node:crypto';
import { chmodSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyAction,createGame,nextBotAction,project,restoreGame,serializeGame,type Game } from '@opentaverns/guildforge';
import { afterEach,expect,test } from 'vitest';
import { GuildforgeArchiveStore,guildforgeHistoryLifetimeMs } from './guildforge-archive-store';

const key=Buffer.alloc(32,74), dirs:string[]=[];
const root=()=>{const r=mkdtempSync(join(tmpdir(),'ot-guild-history-'));dirs.push(r);return r;};
afterEach(()=>{for(const r of dirs.splice(0))rmSync(r,{recursive:true,force:true});});
const roster=[
  {seatId:'original-0',name:'Anne',memberId:'frozen-human-first'},
  {seatId:'original-1',name:'Châu étienne',memberId:'frozen-human-second'},
  {seatId:'original-2',name:'Bot III',memberId:null},
  {seatId:'original-3',name:'Bot IV',memberId:null},
];
const saveFile=(s:GuildforgeArchiveStore)=>join(s.directory,'history.json');
function advance(game:Game,turns=Infinity){
  while(game.phase!=='GAME_OVER'&&game.revision<turns){
    const actor=game.active!;
    const choice=nextBotAction(project(game,actor),game.turn%2?'economy':'renown')!;
    game=applyAction(game,actor,choice);
    expect(game.revision).toBeLessThan(600);
  }
  return game;
}

test('restarts from the authenticated preturn roster and serves exact original-view frames after completion',()=>{
  let t=100;
  const r=root();let db=new GuildforgeArchiveStore(r,key,{now:()=>t});
  const seats=structuredClone(roster),a=db.begin('a',seats,42),b=db.begin('b',seats,43);
  const bytes=readFileSync(saveFile(db),'utf8'),manifest=JSON.parse(bytes);
  expect(bytes).not.toMatch(/frozen-human|token|cookie/);
  expect(manifest.index.entries[0].seats[0].memberId).not.toBe(manifest.index.entries[1].seats[0].memberId);
  expect(statSync(saveFile(db)).mode&0o777).toBe(0o600);expect(statSync(db.directory).mode&0o777).toBe(0o700);
  expect(db.list(roster[0]!.memberId!)).toEqual([]);
  expect(db.getFrame('a',roster[0]!.memberId!,0,'viewer')).toBeNull();
  seats[0]!.memberId='late-replacement';
  const middle=advance(a,41);
  db=new GuildforgeArchiveStore(r,key,{now:()=>t});t++;
  expect(()=>db.begin('a',seats,42)).toThrow('Guildforge history unavailable.');
  const terminal=advance(restoreGame(serializeGame(middle)));
  terminal.players[1]!.connected=false;
  expect(db.save('a',t,terminal)).toBe('saved');
  const g=db.generation;
  db=new GuildforgeArchiveStore(r,key,{now:()=>t});
  expect(db.save('a',t,terminal)).toBe('unchanged');expect(db.generation).toBe(g);
  expect(db.list(roster[0]!.memberId!)).toEqual([{matchId:'a',completedAt:t,frames:terminal.revision}]);
  expect(db.getFrame('b',roster[0]!.memberId!,0)).toBeNull();expect(b.phase).toBe('ACTION');
  for(const reference of [a,middle,terminal])for(const [i,p] of roster.entries()){
    if(!p.memberId)continue;
    const f=db.getFrame('a',p.memberId,reference.revision,'viewer')!,v=project(reference,p.seatId);
    expect(f.self).toEqual({seat:i,hand:v.self!.hand});expect(f.phase).toBe(v.phase);
    expect(f.players.map(row=>row.score)).toEqual(v.players.map(row=>row.score));
    expect(f.players.map(row=>row.played)).toEqual(v.players.map(row=>row.played));
    expect(db.getFrame('a',p.memberId,reference.revision)?.self).toBeNull();
    expect(JSON.stringify(f)).not.toMatch(/frozen-human|original-|"(?:seed|rng|steps|replay|deck|discard)":/);
  }
  for(const stranger of ['original-0','original-2','late-replacement','spectator',manifest.index.entries[0].seats[0].memberId]){
    expect(db.getFrame('a',stranger,0,'viewer')).toBeNull();expect(db.list(stranger)).toEqual([]);
  }
});

test('rejects unrecorded, foreign, unfinished, changed and stale terminal snapshots; no restart backfill',()=>{
  const r=root(),now=()=>100;const db=new GuildforgeArchiveStore(r,key,{now});
  const start=db.begin('a',roster,10),b=db.begin('b',roster,10);
  expect(()=>db.save('a',100,start)).toThrow();
  expect(()=>db.save('a',100,advance(b))).toThrow();
  expect(()=>db.save('c',100,advance(start))).toThrow();
  const legacy=advance(createGame(roster.map(s=>({id:s.seatId,name:s.name})),10));
  expect(legacy.replay).toBeUndefined();expect(()=>db.save('a',100,legacy)).toThrow();
  const valid=advance(start);
  const changed=structuredClone(valid);changed.players[0]!.name='Changed';
  expect(()=>db.save('a',100,changed)).toThrow();
  expect(()=>db.save('a',99,valid)).toThrow();
  expect(()=>db.save('a',101,valid)).toThrow();
  expect(db.save('a',100,valid)).toBe('saved');
  expect(db.save('a',100,valid)).toBe('unchanged');
  expect(new GuildforgeArchiveStore(r,key,{now}).generation).toBe(3);
});

test('an interrupted completion leaves the exact prior bytes recoverable, and saved history expires and can be erased',()=>{
  let t=100,fail=false;
  const r=root(),now=()=>t;const db=new GuildforgeArchiveStore(r,key,{now,beforeRename:()=>{if(fail)throw Error('interrupted');}});
  const a=advance(db.begin('a',roster,42));const b=advance(db.begin('b',roster,43));
  const pending=readFileSync(saveFile(db),'utf8');fail=true;
  expect(()=>db.save('a',100,a)).toThrow('interrupted');
  expect(readFileSync(saveFile(db),'utf8')).toBe(pending);
  const reopen=new GuildforgeArchiveStore(r,key,{now});
  expect(reopen.list(roster[0]!.memberId!)).toEqual([]);
  expect(reopen.save('a',100,a)).toBe('saved');
  expect(reopen.save('b',100,b)).toBe('saved');
  expect(reopen.erase('b')).toBe(true);
  expect(reopen.erase('b')).toBe(false);expect(reopen.getFrame('b',roster[0]!.memberId!,0)).toBeNull();
  expect(()=>reopen.begin('b',roster,43)).toThrow();expect(()=>reopen.save('b',100,b)).toThrow();
  t+=guildforgeHistoryLifetimeMs-1;expect(reopen.list(roster[0]!.memberId!)).toHaveLength(1);
  t++;expect(reopen.list(roster[0]!.memberId!)).toEqual([]);expect(reopen.getFrame('a',roster[0]!.memberId!,0)).toBeNull();
  t--;expect(()=>reopen.list(roster[0]!.memberId!)).toThrow('Guildforge history unavailable.');
  t++;expect(reopen.prune()).toBe(2);expect(reopen.prune()).toBe(0);
  expect(()=>reopen.save('a',100,a)).toThrow();
  expect(JSON.parse(readFileSync(saveFile(db),'utf8')).index.entries).toEqual([]);
});

test('rejects tampered bytes, wrong trust key, invalid file mode and validly signed recipes whose rules cannot reconstruct the game',()=>{
  const db=new GuildforgeArchiveStore(root(),key,{now:()=>100});
  db.save('a',100,advance(db.begin('a',roster,42)));
  const file=saveFile(db),bytes=readFileSync(file,'utf8'),member=roster[0]!.memberId!;
  expect(()=>new GuildforgeArchiveStore(join(db.directory,'..'),Buffer.alloc(32,73),{now:()=>100}).list(member)).toThrow();
  for(const bad of [bytes.replace('Châu','changed'),bytes+' ',bytes.replace('"index":','"unexpected":null,"index":')]){
    writeFileSync(file,bad);expect(()=>db.list(member)).toThrow('Guildforge history unavailable.');
  }
  const doc=JSON.parse(bytes);doc.index.entries[0].terminalDigest='0'.repeat(64);
  doc.mac=createHmac('sha256',key).update('OpenTaverns/GuildforgeHistory/v1\0').update(JSON.stringify(doc.index)).digest('hex');
  writeFileSync(file,JSON.stringify(doc)+'\n');
  expect(()=>db.getFrame('a',member,0,'viewer')).toThrow('Guildforge replay unavailable.');
  writeFileSync(file,bytes);chmodSync(file,0o644);expect(()=>db.list(member)).toThrow();
});

test('a process high-water mark or independently pinned generation rejects an authentic older backup',()=>{
  let t=100;
  const r=root(),db=new GuildforgeArchiveStore(r,key,{now:()=>t});
  db.save('a',t,advance(db.begin('a',roster,42)));
  const file=saveFile(db),old=readFileSync(file);
  t++;expect(db.erase('a')).toBe(true);const floor=db.generation;
  expect(db.list(roster[0]!.memberId!)).toEqual([]);
  writeFileSync(file,old);
  expect(()=>db.list(roster[0]!.memberId!)).toThrow('Guildforge history unavailable.');
  const anchored=new GuildforgeArchiveStore(r,key,{now:()=>t,minimumGeneration:()=>floor});
  expect(()=>anchored.getFrame('a',roster[0]!.memberId!,0)).toThrow('Guildforge history unavailable.');
  const explicitlyUnanchored=new GuildforgeArchiveStore(r,key,{now:()=>t});
  expect(explicitlyUnanchored.list(roster[0]!.memberId!)).toHaveLength(1);
});
