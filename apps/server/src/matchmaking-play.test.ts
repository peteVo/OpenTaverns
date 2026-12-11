import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fallbackAction } from '@opentaverns/mosaic';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ClubSessionStore } from './club-session-store';
import { listMatchedRoomsForSession, moveMatchedRoomForSession, openMatchedRoomForSession, roomLifetime } from './matchmaking-room';
import { MatchmakingStore } from './matchmaking-store';
import { TableStore } from './storage';

const pool={game:'mosaic',seats:2,mode:'live',rules:'standard'} as const;
const a='a'.repeat(32),b='b'.repeat(32),outsider='c'.repeat(32),match='3'.repeat(32),yes=()=>true;
let root:string, owner:TableStore<{code:string}>, sessions:ClubSessionStore, ta:string,tb:string,tc:string,sessionClock:number;
const store=()=>new MatchmakingStore(root);
const restart=()=>{owner.close();owner=new TableStore(root);sessions=sessionStore();};
const sessionStore=()=>new ClubSessionStore(root,Buffer.alloc(32,3),()=>sessionClock);
const view=(token:string,now=6,permits=yes)=>openMatchedRoomForSession(store(),sessions,token,match,now,permits);
const submit=(token:string,move:unknown,now=6,permits=yes)=>moveMatchedRoomForSession(store(),sessions,token,move,now,permits);
const stateFile=()=>join(store().directory,'state.json');
beforeEach(()=>{
  root=mkdtempSync(join(tmpdir(),'ot-matched-play-'));owner=new TableStore(root);sessionClock=10_000;sessions=sessionStore();
  ta=sessions.issue(a).token;tb=sessions.issue(b).token;tc=sessions.issue(outsider).token;
  const s=store();
  s.command(a,{type:'join',enrollment:'1'.repeat(32),issuedAt:1,pool},1,yes);
  s.command(b,{type:'join',enrollment:'2'.repeat(32),issuedAt:1,pool},1,yes);
  s.reserve(2,match,yes);
  s.command(a,{type:'accept',reservation:match},3,yes);
  s.command(b,{type:'accept',reservation:match},4,yes);
  s.materialize(match,5,yes);
});
afterEach(()=>{owner.close();rmSync(root,{recursive:true,force:true});});

function proposed(actionId='turn-0',now=6){
  const first=view(ta,now)!;
  const token=first.seat===first.opening.active?ta:tb;
  return {token,other:token===ta?tb:ta,q:{match,actionId,expectedRevision:first.opening.revision,action:fallbackAction(first.opening)}};
}

test('two sessions complete a real 20-turn match; replay and exact receipts survive restarts',()=>{
  const first=proposed();
  expect(JSON.parse(readFileSync(stateFile(),'utf8')).version).toBe(2);
  const bytes=readFileSync(stateFile());
  expect(submit(first.other,first.q)).toBeNull();
  expect(submit(tc,first.q)).toBeNull();
  expect(readFileSync(stateFile())).toEqual(bytes);
  const firstReceipt=submit(first.token,first.q);
  expect(firstReceipt).toEqual({match,actionId:'turn-0',revision:1});

  for(let i=1;i<20;i++){
    const now=6+i;
    if(i===2||i===10)restart();
    const {token,q}=proposed('turn-'+i,now);
    expect(q.expectedRevision).toBe(i);
    expect(submit(token,q,now)).toEqual({match,actionId:'turn-'+i,revision:i+1});
  }
  restart();
  const finished=view(ta,26)!;
  expect(finished.opening).toEqual(view(tb,26)!.opening);
  expect(finished.opening).toMatchObject({phase:'GAME_OVER',revision:20,active:null});
  expect(finished.opening.standings).toHaveLength(2);
  expect(finished.opening.players.every(p=>p.turns===10&&!p.connected)).toBe(true);
  expect(submit(first.token,first.q,26)).toEqual(firstReceipt);
  expect(submit(first.token,{...first.q,actionId:'old-but-different'},26)).toBeNull();
  expect(JSON.parse(readFileSync(stateFile(),'utf8')).version).toBe(3);
  const publicJson=JSON.stringify(finished);
  for(const field of [a,b,ta,tb,'"seed"','"rng"','"bag"','"actionLog"','"moves"','"actionId"'])expect(publicJson).not.toContain(field);
  expect(owner.load()).toEqual([]);
});

test('wrong fence, stale turn, altered duplicate, illegal move and extra input do not change bytes',()=>{
  const {token,q}=proposed();
  const bytes=readFileSync(stateFile());
  for(const bad of [{...q,expectedRevision:1},{...q,action:{...q.action,revision:1}},
    {...q,action:{...q.action,offer:'unavailable'}},{...q,action:{type:'TIMEOUT'}},
    {...q,seat:'seat-1'},{...q,actionId:'x\n'},null]){
    expect(submit(token,bad)).toBeNull();
    expect(readFileSync(stateFile())).toEqual(bytes);
  }
  const receipt=submit(token,q);
  const later=proposed('next',7);
  expect(submit(later.token,later.q,7)).not.toBeNull();
  const next=readFileSync(stateFile());
  expect(submit(token,{...q,action:{...q.action,offer:'different'}},7)).toBeNull();
  expect(submit(token,{...q,actionId:'not-a-retry'},7)).toBeNull();
  expect(submit(token,q,7)).toEqual(receipt);
  expect(readFileSync(stateFile())).toEqual(next);
});

test('unavailable policy, revocation and expiry freeze new moves and old receipts as well as reads',()=>{
  const first=proposed();
  expect(submit(first.token,first.q)).not.toBeNull();
  const next=proposed('next',7);
  const bytes=readFileSync(stateFile()),blocked=()=>false;
  expect(submit(next.token,next.q,7,blocked)).toBeNull();
  expect(submit(first.token,first.q,7,blocked)).toBeNull();
  expect(submit(next.token,next.q,7,()=>{throw Error('offline');})).toBeNull();
  expect(view(next.token,7,blocked)).toBeNull();
  expect(listMatchedRoomsForSession(store(),sessions,next.token,7,blocked)).toEqual([]);
  expect(submit(next.token,next.q,5+roomLifetime)).toBeNull();
  sessions.revokeSelf(first.token);
  expect(submit(first.token,first.q,7)).toBeNull();
  expect(view(first.token,7)).toBeNull();
  sessionClock+=24*60*60*1000;
  expect(submit(next.token,next.q,7)).toBeNull();
  expect(readFileSync(stateFile())).toEqual(bytes);
});

test('pre-rename failure leaves no receipt; retry after restart commits once; damaged replay denies data',()=>{
  const first=proposed(),bytes=readFileSync(stateFile());
  const interrupted=new MatchmakingStore(root,{beforeRename(){throw Error('interrupted synthetic write');}});
  expect(moveMatchedRoomForSession(interrupted,sessions,first.token,first.q,6,yes)).toBeNull();
  expect(readFileSync(stateFile())).toEqual(bytes);
  restart();expect(view(first.token)?.opening.revision).toBe(0);
  expect(submit(first.token,first.q)).toEqual({match,actionId:first.q.actionId,revision:1});
  restart();expect(view(first.token)?.opening.revision).toBe(1);
  const state=JSON.parse(readFileSync(stateFile(),'utf8'));
  state.rooms[0].moves[0].action.offer='impossible';
  writeFileSync(stateFile(),JSON.stringify(state)+'\n');
  expect(view(first.token)).toBeNull();
  expect(listMatchedRoomsForSession(store(),sessions,first.token,6,yes)).toEqual([]);
  expect(submit(first.token,first.q)).toBeNull();
});

test('after expiry pruning the last played room returns to opening-only format and never admits its old receipt',()=>{
  const first=proposed();
  expect(submit(first.token,first.q)).not.toBeNull();
  const boundary=5+roomLifetime;
  expect(submit(first.token,first.q,boundary)).toBeNull();
  store().materialize(match,boundary,yes);
  const state=JSON.parse(readFileSync(stateFile(),'utf8'));
  expect(state).toMatchObject({version:2,rooms:[]});
  restart();
  expect(submit(first.token,first.q,boundary)).toBeNull();
  expect(owner.load()).toEqual([]);
});
