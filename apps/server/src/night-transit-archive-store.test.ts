import { createHmac } from 'node:crypto';
import { mkdtempSync,readFileSync,rmSync,statSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyAction,createGame,legalShadowMoves,project,timeoutAction,type Game,type Move } from '@opentaverns/night-transit';
import { nextBotAction } from '@opentaverns/night-transit/simulate';
import { afterEach,expect,test } from 'vitest';
import { NightTransitArchiveStore,nightHistoryLifetimeMs } from './night-transit-archive-store';

const roots:string[]=[];
const root=()=>{const r=mkdtempSync(join(tmpdir(),'ot-night-history-'));roots.push(r);return r;};
afterEach(()=>{for(const r of roots.splice(0))rmSync(r,{recursive:true,force:true});});
const s=[{id:'secret-seat-a',name:'Shadow'},{id:'secret-seat-b',name:'Châu'}, {id:'secret-seat-c',name:'Bot'}];
const members=[{seatId:s[0]!.id,memberId:'frozen-member-a'},{seatId:s[1]!.id,memberId:'frozen-member-b'}, {seatId:s[2]!.id,memberId:null}];
const key=Buffer.alloc(32,23),begin=()=>createGame(s,42);
function finish(opening:Game){
  let g=opening;
  const detective=s[1]!.id;
  g=applyAction(g,detective,{type:'TEAM_NOTE',revision:0,text:'private-team-text'});
  g=applyAction(g,detective,{type:'UPDATE_NOTES',revision:0,text:'private-member-text'});
  g=applyAction(g,detective,{type:'TEAM_PING',revision:0,station:17,kind:'SUSPECT'});
  const first=legalShadowMoves(g.shadow.station,g.agents)[0]!;
  const second=legalShadowMoves(first.to,g.agents)[0]!;
  g=applyAction(g,g.active!,{type:'SHADOW_DOUBLE_MOVE',revision:0,moves:[{...first,veil:true},{...second,veil:false}] as [Move,Move]});
  const firstTurn=g;
  g=applyAction(g,'@system',timeoutAction(g));
  const timeout=g;
  while(g.phase!=='GAME_OVER'){
    const actor=g.active!,choice=nextBotAction(project(g,actor),actor)!;
    g=applyAction(g,actor,choice);
    expect(g.revision).toBeLessThanOrEqual(120);
  }
  g.players[0]!.connected=false;
  return {firstTurn,timeout,terminal:g};
}

test('replays the exact completed game across restart without preserving notes, pings or Shadow truth in frames',()=>{
  let t=100;
  const r=root();let db=new NightTransitArchiveStore(r,key,{now:()=>t});
  const opening=begin(),seal=db.arm('match',opening,members);
  const g=finish(opening);
  expect(project(g.terminal,null).truth).not.toBeNull(); // The ordinary postgame route does expose truth.
  expect(g.terminal.notes[s[1]!.id]).toBe('private-member-text');
  expect(db.list(members[1]!.memberId!)).toEqual([]);
  db=new NightTransitArchiveStore(r,key,{now:()=>t});t++;
  expect(db.save('match',t,JSON.parse(JSON.stringify(g.terminal)),members,JSON.parse(JSON.stringify(seal)))).toBe('saved');
  const bytes=readFileSync(join(db.directory,'history.json'),'utf8');
  expect(bytes).not.toMatch(/frozen-member|private-team-text|private-member-text|TEAM_PING|TEAM_NOTE|UPDATE_NOTES|teamRevision|pings|"notes":/);
  expect(statSync(join(db.directory,'history.json')).mode&0o777).toBe(0o600);
  expect(statSync(db.directory).mode&0o777).toBe(0o700);
  db=new NightTransitArchiveStore(r,key,{now:()=>t});
  expect(db.save('match',t,g.terminal,[...members].reverse(),seal)).toBe('unchanged');
  for(const reference of [opening,g.firstTurn,g.timeout,g.terminal]){
    const a=db.getFrame('match',members[0]!.memberId!,reference.revision)!;
    expect(a).toEqual(db.getFrame('match',members[1]!.memberId!,reference.revision));
    expect(a.agents.map(x=>x.station)).toEqual(reference.agents.map(x=>x.station));
    expect(a).toMatchObject({frame:reference.revision,step:reference.step,winner:reference.winner,reason:reference.reason});
    const text=JSON.stringify(a);
    expect(text).not.toMatch(/secret-seat|frozen-member|private-|"(?:seed|rng|actionLog|shadowLocation|self|truth|team|shadow|pings|notes|occupied)":/);
    const shadows=a.events.filter(e=>e.type==='SHADOW');
    expect(shadows.map(e=>e.sighting)).toEqual(reference.events.filter(e=>e.type==='SHADOW').map(e=>e.sighting));
    for(const e of shadows)expect(Object.keys(e).sort()).toEqual(['clue','double','id','seat','sighting','step','type','veil']);
  }
  expect(db.getFrame('match',members[1]!.memberId!,1)?.events[0]).toMatchObject({type:'SHADOW',veil:true,double:true,clue:'Unknown',sighting:null});
  expect(db.list(members[0]!.memberId!)).toEqual([{matchId:'match',completedAt:t,frames:g.terminal.revision}]);
  for(const outsider of ['spectator','secret-seat-c','late-seat',''])
    expect(db.getFrame('match',outsider,0)).toBeNull();
  expect(db.getFrame('match',members[0]!.memberId!,g.terminal.revision+1)).toBeNull();
  expect(db.getFrame('other',members[0]!.memberId!,0)).toBeNull();
});

test('rejects view-only, late-roster and nonauthoritative terminals and discards altered hidden actions',()=>{
  const db=new NightTransitArchiveStore(root(),key,{now:()=>100});
  const opening=begin(),seal=db.arm('a',opening,members),{firstTurn,terminal}=finish(opening);
  expect(()=>db.arm('a',firstTurn,members)).toThrow();
  expect(()=>db.save('a',100,firstTurn,members,seal)).toThrow();
  expect(()=>db.save('b',100,terminal,members,seal)).toThrow();
  expect(()=>db.save('a',100,terminal,[{...members[0]!,memberId:'late-seat'},...members.slice(1)],seal)).toThrow();
  expect(()=>db.save('a',100,terminal,members,{...seal,binding:'0'.repeat(64)})).toThrow();
  const changed=structuredClone(terminal);
  const step=changed.actionLog.find(e=>e.action.type==='SHADOW_DOUBLE_MOVE')!.action;
  if(step.type==='SHADOW_DOUBLE_MOVE')step.moves[0].veil=false;
  expect(()=>db.save('a',100,changed,members,seal)).toThrow();
  expect(db.getFrame('a',members[0]!.memberId!,0)).toBeNull();
  expect(db.save('a',100,terminal,members,seal)).toBe('saved');
});

test('interrupted writes, exact retention, authenticated tombstones and corrupt snapshot denial',()=>{
  let t=100,fail=false;
  const r=root(),now=()=>t;const db=new NightTransitArchiveStore(r,key,{now,beforeRename:()=>{if(fail)throw Error('interrupted');}});
  const opening=begin(),{terminal}=finish(opening),a=db.arm('a',opening,members),b=db.arm('b',opening,members);
  db.save('a',100,terminal,members,a);
  const f=join(db.directory,'history.json'),bytes=readFileSync(f,'utf8');
  fail=true;expect(()=>db.save('b',100,terminal,members,b)).toThrow('interrupted');
  expect(readFileSync(f,'utf8')).toBe(bytes);
  fail=false;db.save('b',100,terminal,members,b);expect(db.erase('b')).toBe(true);
  expect(db.erase('b')).toBe(false);expect(()=>db.save('b',100,terminal,members,b)).toThrow();
  const strong=readFileSync(f,'utf8');
  expect(JSON.parse(strong).manifest.items[1]).toEqual({kind:'removed',matchId:'b',completedAt:100});
  const strangerKey=new NightTransitArchiveStore(r,Buffer.alloc(32,24),{now});
  expect(()=>strangerKey.list(members[0]!.memberId!)).toThrow();
  writeFileSync(f,strong+' ');expect(()=>db.list(members[0]!.memberId!)).toThrow();
  const forged=JSON.parse(strong);forged.manifest.items[0].terminalDigest='0'.repeat(64);
  forged.mac=createHmac('sha256',key).update('OpenTaverns/NightTransitHistory/v1/manifest\0').update(JSON.stringify(forged.manifest)).digest('hex');
  writeFileSync(f,JSON.stringify(forged)+'\n');expect(()=>db.getFrame('a',members[0]!.memberId!,0)).toThrow();
  writeFileSync(f,strong);
  t+=nightHistoryLifetimeMs-1;expect(db.list(members[0]!.memberId!)).toHaveLength(1);
  t++;expect(db.getFrame('a',members[0]!.memberId!,0)).toBeNull();
  expect(db.prune()).toBe(2);expect(db.prune()).toBe(0);
  expect(()=>db.save('a',100,terminal,members,a)).toThrow();
});
