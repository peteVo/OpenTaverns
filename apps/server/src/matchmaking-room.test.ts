import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fallbackAction } from '@opentaverns/mosaic';
import { TableStore } from './storage';
import { MatchmakingStore } from './matchmaking-store';
import { ClubSessionStore } from './club-session-store';
import { listMatchedRoomsForSession, openMatchedRoomForSession, pairAllowed, roomLifetime } from './matchmaking-room';

const pool = { game: 'mosaic', seats: 2, mode: 'live', rules: 'standard' } as const;
const a='a'.repeat(32), b='b'.repeat(32), c='c'.repeat(32), reservation='3'.repeat(32);
const yes=()=>true;
let root:string, owner:TableStore<{code:string}>;
const open=()=>new MatchmakingStore(root);
const restart=()=>{ owner.close(); owner=new TableStore(root); return open(); };
beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'ot-matched-room-'));owner=new TableStore(root);});
afterEach(()=>{owner.close();rmSync(root,{recursive:true,force:true});});
function offer(){
  const s=open();
  s.command(a,{type:'join',enrollment:'1'.repeat(32),issuedAt:1,pool},1,yes);
  s.command(b,{type:'join',enrollment:'2'.repeat(32),issuedAt:1,pool},1,yes);
  s.reserve(2,reservation,yes);
  s.command(a,{type:'accept',reservation},3,yes);
}
function accept(){open().command(b,{type:'accept',reservation},4,yes);}
const file=()=>join(open().directory,'state.json');

test('only two accepted players can reopen the same genuine Mosaic opening after restart',()=>{
  offer();open().materialize(reservation,3,yes);
  expect(open().admitOpening(a,reservation,3,yes)).toBeNull();accept();
  open().materialize(reservation,5,yes);
  expect(open().pending()).toEqual([]);
  const first=open().admitOpening(a,reservation,5,yes)!;
  const before=readFileSync(file());
  restart().materialize(reservation,5,yes);
  expect(readFileSync(file())).toEqual(before);
  const second=restart().admitOpening(b,reservation,6,yes)!;
  expect(first.seat).not.toBe(second.seat);expect(first.opening).toEqual(second.opening);
  expect(first.opening.players.every(p=>!p.connected)).toBe(true);
  expect(fallbackAction(first.opening).type).toBe('DRAFT_AND_PLACE');
  const body=JSON.stringify(second);
  for(const key of [a,b,'"seed"','"rng"','"bag"','"actionLog"','"accounts"']) expect(body).not.toContain(key);
  expect(open().admitOpening(c,reservation,6,yes)).toBeNull();
  expect(open().admitOpening(a,'4'.repeat(32),6,yes)).toBeNull();
  expect(owner.load()).toEqual([]); // old servers never open these via six-character table codes
});

test('bilateral block or missing policy seals an opening; timestamp and retention boundaries',()=>{
  const deny=(from:string,to:string)=>!(from===b&&to===a);
  offer();accept();
  open().materialize(reservation,5,deny);expect(open().pending()).toHaveLength(1);
  open().materialize(reservation,6,()=>{throw Error('policy unavailable');});expect(open().pending()).toHaveLength(1);
  open().materialize(reservation,7,yes);
  expect(open().admitOpening(a,reservation,8,deny)).toBeNull();
  expect(open().admitOpening(b,reservation,8,()=>{throw Error('unavailable');})).toBeNull();
  expect(open().admitOpening(a,reservation,6,yes)).toBeNull();
  expect(open().admitOpening(a,reservation,7+roomLifetime-1,yes)).not.toBeNull();
  expect(open().admitOpening(a,reservation,7+roomLifetime,yes)).toBeNull();
  open().materialize(reservation,7+roomLifetime,yes);
  expect(JSON.parse(readFileSync(file(),'utf8')).rooms).toEqual([]);
});

test('failure before atomic settlement preserves the intent but not a half-created room; exact expiry refuses stale intent',()=>{
  offer();accept();
  const fail=new MatchmakingStore(root,{beforeRename(){throw Error('interrupted');}});
  expect(()=>fail.materialize(reservation,5,yes)).toThrow('interrupted');
  expect(restart().admitOpening(a,reservation,5,yes)).toBeNull();expect(open().pending()).toHaveLength(1);
  open().materialize(reservation,34,yes);
  expect(open().pending()).toEqual([]);expect(open().admitOpening(a,reservation,34,yes)).toBeNull();
});

test('canonical legacy outbox is readable but undated intentions cannot authorize a new room',()=>{
  const state={version:1,clock:4,queue:[],offers:[],intents:[{id:reservation,accounts:[a,b],pool}],receipts:[]};
  writeFileSync(file(),JSON.stringify(state)+'\n',{mode:0o600});
  restart().materialize(reservation,5,yes);
  expect(open().pending()).toEqual(state.intents);expect(open().admitOpening(a,reservation,5,yes)).toBeNull();
  open().acknowledge(6,reservation);expect(open().pending()).toEqual([]);
});

test('server-side session lookup admits only the two frozen identities and revocation immediately seals re-entry',()=>{
  let t=10_000;const sessions=new ClubSessionStore(root,Buffer.alloc(32,7),()=>t);
  const ta=sessions.issue(a).token,tb=sessions.issue(b).token,tc=sessions.issue(c).token;
  offer();accept();open().materialize(reservation,5,yes);
  const read=(token:string)=>openMatchedRoomForSession(open(),sessions,token,reservation,10,yes);
  expect(read(a)).toBeNull();expect(read(tc)).toBeNull();expect(read(ta)?.seat).toBe('seat-1');
  expect(read(tb)?.seat).toBe('seat-2');restart();
  expect(sessions.revokeSelf(ta)).toBe(true);expect(read(ta)).toBeNull();expect(read(tb)?.seat).toBe('seat-2');
  t+=24*60*60*1000;expect(read(tb)).toBeNull();
});

test('session resume discovers already-settled own openings only, under fresh policy and original expiry',()=>{
  let t=10_000;const sessions=new ClubSessionStore(root,Buffer.alloc(32,8),()=>t);
  const ta=sessions.issue(a).token,tb=sessions.issue(b).token,tc=sessions.issue(c).token;
  offer();accept();
  const resume=(token:string,now=5,policy:(u:string,v:string)=>boolean=yes)=>listMatchedRoomsForSession(open(),sessions,token,now,policy);
  expect(resume(ta)).toEqual([]);
  open().materialize(reservation,5,yes);
  expect(open().pending()).toEqual([]);
  restart();
  expect(resume(ta)).toEqual([reservation]);expect(resume(tb)).toEqual([reservation]);expect(resume(tc)).toEqual([]);
  expect(resume(ta,5,(u,v)=>!(u===b&&v===a))).toEqual([]);
  expect(resume(tb,5,()=>{throw Error('policy unavailable');})).toEqual([]);
  expect(resume(ta,roomLifetime+4)).toEqual([reservation]);
  expect(resume(ta,roomLifetime+5)).toEqual([]);
  sessions.revokeSelf(ta);expect(resume(ta)).toEqual([]);
  t+=24*60*60*1000;expect(resume(tb)).toEqual([]);
});

test('return list is bounded and sorted newest first without preventing later opt-ins',()=>{
  const sessions=new ClubSessionStore(root,Buffer.alloc(32,8),()=>10_000),token=sessions.issue(a).token;
  const handle=(n:number)=>n.toString(16).padStart(32,'0');
  for(let n=0;n<10;n++){
    const s=open(),now=1+n*40,key=handle(30+n);
    s.command(a,{type:'join',enrollment:handle(3*n),issuedAt:now,pool},now,yes);
    s.command(b,{type:'join',enrollment:handle(3*n+1),issuedAt:now,pool},now,yes);
    s.reserve(now,key,yes);
    s.command(a,{type:'accept',reservation:key},now,yes);
    s.command(b,{type:'accept',reservation:key},now,yes);
    s.materialize(key,now,yes);
  }
  expect(listMatchedRoomsForSession(restart(),sessions,token,362,yes)).toEqual(
    [39,38,37,36,35,34,33,32].map(handle));
});

test('malformed direct handles, account, sessions and clock are denied without reading private policy',()=>{
  offer();accept();open().materialize(reservation,5,yes);
  const s=open(), bytes=readFileSync(file());
  const malformed=[null,{},[], 'a'.repeat(31), 'a'.repeat(31)+'\n'] as unknown as string[];
  let resolved=0, policyReads=0;
  const fakeSessions={resolve(){resolved++;return a;}},
    policy=()=>{policyReads++;return true;},bearer='1'.repeat(64);
  for(const bad of malformed){
    expect(s.admitOpening(bad,reservation,5,policy)).toBeNull();
    expect(s.admitOpening(a,bad,5,policy)).toBeNull();
    expect(s.readyOpenings(bad,5,policy)).toEqual([]);
    expect(openMatchedRoomForSession(s,fakeSessions,bearer,bad,5,policy)).toBeNull();
    expect(listMatchedRoomsForSession(s,fakeSessions,bad,5,policy)).toEqual([]);
    s.materialize(bad,10,policy);
  }
  for(const badTime of [NaN,Infinity,-1,5.5,Number.MAX_SAFE_INTEGER]){
    s.materialize(reservation,badTime,policy);
    expect(openMatchedRoomForSession(s,fakeSessions,bearer,reservation,badTime,policy)).toBeNull();
    expect(listMatchedRoomsForSession(s,fakeSessions,bearer,badTime,policy)).toEqual([]);
  }
  expect(listMatchedRoomsForSession(s,{resolve:()=>null},bearer,5,policy)).toEqual([]);
  expect(listMatchedRoomsForSession(s,{resolve:()=>[] as unknown as string},bearer,5,policy)).toEqual([]);
  expect(pairAllowed(null as unknown as [string,string],policy)).toBe(false);
  expect(resolved).toBe(0);
  expect(policyReads).toBe(0);
  expect(readFileSync(file())).toEqual(bytes);
});
