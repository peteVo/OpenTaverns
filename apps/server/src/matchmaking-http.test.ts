import {createServer,request,type Server} from 'node:http';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,beforeEach,expect,test} from 'vitest';
import {fallbackAction} from '@opentaverns/mosaic';
import {ClubSessionStore} from './club-session-store';
import {createMatchmakingHttp} from './matchmaking-http';
import type {openMatchedRoomForSession} from './matchmaking-room';
import {MatchmakingStore} from './matchmaking-store';
import {TableStore} from './storage';

const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32),uninvited='d'.repeat(32);
const pool={game:'mosaic',seats:2,mode:'live',rules:'standard'};
const prefix='/api/club/matchmaking',cookie='__Host-opentaverns-club';
type Opening=NonNullable<ReturnType<typeof openMatchedRoomForSession>>;
type Queue={phase:string;enrollment?:string;reservation?:string;expiresAt?:number;accepted?:boolean};
let root:string, owner:TableStore<{code:string}>, sessions:ClubSessionStore, store:MatchmakingStore;
let server:Server|null, origin:string, now:number, allowed:Set<string>, blocked:Set<string>;
let ta:string,tb:string,tc:string,td:string;
let onSessionRead:((account:string|null)=>void)|undefined;
const sessionStore=()=>new ClubSessionStore(root,Buffer.alloc(32,4),()=>1_000_000);
const resolved={resolve(token:string){const result=sessions.resolve(token);onSessionRead?.(result);return result;}};
const leave=async()=>{
  if(!server)return;
  const prev=server;server=null;
  await new Promise<void>(resolve=>{prev.close(()=>resolve());prev.closeAllConnections();});
};
const start=async()=>{
  const adapter:{handler?:ReturnType<typeof createMatchmakingHttp>}={};
  server=createServer(async(req,res)=>{
    if(!await adapter.handler?.(req,res)){res.writeHead(418);res.end();}
  });
  const s=server;
  await new Promise<void>((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
  const address=s.address();if(!address||typeof address==='string')throw Error('Missing fixture port.');
  origin='http://127.0.0.1:'+address.port;
  adapter.handler=createMatchmakingHttp({ingress:{mode:'isolated-loopback-test',origin},store,sessions:resolved,
    allowAccount:account=>allowed.has(account),pairPolicy:(u,v)=>!blocked.has(u+':'+v),clock:()=>now});
};
const restart=async()=>{
  await leave();owner.close();owner=new TableStore(root);store=new MatchmakingStore(root);sessions=sessionStore();await start();
};
const call=(token:string,path:string,body?:unknown,override:Record<string,string>={},rawBody=false)=>
  fetch(origin+prefix+path,{method:body===undefined?'GET':'POST',
    headers:{cookie:cookie+'='+token,...(body===undefined?{}:{origin,'content-type':'application/json'}),...override},
    body:body===undefined?undefined:rawBody?String(body):JSON.stringify(body)});
const queue=async(token:string,body?:unknown)=>{
  const response=await call(token,'/queue',body);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return await response.json() as Queue;
};
const joinBoth=async()=>{
  expect((await queue(ta,{type:'join',pool})).phase).toBe('waiting');
  const second=await queue(tb,{type:'join',pool});
  expect(second.phase).toBe('reserved');
  expect((await queue(ta)).reservation).toBe(second.reservation);
  return second.reservation!;
};
beforeEach(async()=>{
  root=mkdtempSync(join(tmpdir(),'ot-match-http-'));
  owner=new TableStore(root);store=new MatchmakingStore(root);sessions=sessionStore();
  ta=sessions.issue(a).token;tb=sessions.issue(b).token;tc=sessions.issue(c).token;td=sessions.issue(uninvited).token;
  now=1;allowed=new Set([a,b,c]);blocked=new Set();onSessionRead=undefined;await start();
});
afterEach(async()=>{await leave();owner?.close();if(root)rmSync(root,{recursive:true,force:true});});

test('two actual private clients finish all 20 real turns, resume after restart, and receive no private identifiers',async()=>{
  const reservation=await joinBoth();
  const accept={type:'accept',reservation};
  expect((await queue(tc,accept)).phase).toBe('idle');
  expect((await queue(ta,accept)).accepted).toBe(true);
  expect(await (await call(ta,'/rooms')).json()).toEqual({matches:[]});
  expect((await queue(tb,accept)).phase).toBe('idle');
  expect(await (await call(tb,'/rooms')).json()).toEqual({matches:[reservation]});
  expect(await (await call(tc,'/rooms')).json()).toEqual({matches:[]});
  const path='/rooms/'+reservation;
  expect((await call(tc,path)).status).toBe(404);
  const movePath=path+'/move';
  let firstMove:unknown,firstToken='';
  for(let i=0;i<20;i++){
    now++;
    if(i===2||i===10)await restart();
    const p=await (await call(ta,path)).json() as Opening;
    const player=p.seat===p.opening.active?ta:tb;
    const q={match:reservation,expectedRevision:i,actionId:'turn-'+i,action:fallbackAction(p.opening)};
    expect(p.opening.revision).toBe(i);
    if(i===0){
      expect((await call(tc,movePath,q)).status).toBe(404);
      expect((await call(player===ta?tb:ta,movePath,q)).status).toBe(404);
      firstMove=q;firstToken=player;
    }
    const result=await call(player,movePath,q);
    expect(result.status).toBe(200);expect(await result.json()).toEqual({match:reservation,actionId:'turn-'+i,revision:i+1});
  }
  await restart();
  const final=await (await call(ta,path)).text();
  const parsed=JSON.parse(final) as Opening;
  expect(parsed.opening).toMatchObject({revision:20,phase:'GAME_OVER'});
  expect(parsed.opening.standings).toHaveLength(2);
  for(const key of [a,b,ta,tb,'"rng"','"bag"','"seed"','"actionLog"','"moves"'])expect(final).not.toContain(key);
  expect(await (await call(firstToken,movePath,firstMove)).json()).toEqual({match:reservation,actionId:'turn-0',revision:1});
  blocked.add(b+':'+a); // a block in one direction seals both sides
  expect((await call(ta,path)).status).toBe(404);
  expect(await (await call(tb,'/rooms')).json()).toEqual({matches:[]});
  expect((await call(firstToken,movePath,firstMove)).status).toBe(404);
  blocked.clear();sessions.revokeSelf(firstToken);
  expect((await call(firstToken,movePath,firstMove)).status).toBe(404);
  expect(owner.load()).toEqual([]);
});

test('exact boundaries, wrong methods and strict JSON fail closed; an uninvolved valid session does not get pilot access',async()=>{
  const join={type:'join',pool};
  expect(createMatchmakingHttp()).toBeUndefined();
  expect(()=>createMatchmakingHttp({ingress:{mode:'direct-https',origin},store,sessions:resolved,allowAccount:()=>true,pairPolicy:()=>true})).toThrow();
  for(const [path,body,headers] of [
    ['/queue',join,{origin:'https://outside.invalid'}],['/queue',join,{origin:''}],['/queue?track=1',join,{}],
    ['/queue',undefined,{'sec-fetch-site':'cross-site'}],['/rooms',undefined,{'sec-fetch-site':'same-site'}],
    ['/queue',join,{'x-forwarded-host':'127.0.0.1'}],['/queue',join,{forwarded:'host=127.0.0.1'}],
    ['/queue',join,{cookie:'ot_session='+ta}],['/queue',join,{cookie:cookie+'='+ta+'; '+cookie+'='+ta}],
  ] as const){
    const r=await call(ta,path,body,headers);expect(r.status).toBe(404);expect(r.headers.get('cache-control')).toBe('no-store');
  }
  expect((await call(td,'/queue',join)).status).toBe(404);
  expect((await call(ta,'/rooms',join)).status).toBe(404);
  for(const bad of [{...join,account:a},{...join,pool:{...pool,mode:'async'}},{type:'join',pool:{...pool,seats:3}},{...join,extra:'a'.repeat(3000)}]){
    expect((await call(ta,'/queue',bad)).status).toBe(400);
  }
  const duplicated=JSON.stringify(join).replace('{"type":"join"','{"type":"leave","type":"join"');
  expect((await call(ta,'/queue',duplicated,{},true)).status).toBe(400);
  expect((await call(ta,'/queue',join,{'content-type':'text/plain'})).status).toBe(400);
  expect((await call(ta,'/queue',join,{'content-encoding':'gzip'})).status).toBe(400);
  const duplicateOrigin=await new Promise<number>((resolve,reject)=>{
    const u=new URL(origin),json=JSON.stringify(join);
    const req=request(origin+prefix+'/queue',{method:'POST',headers:['Host',u.host,'Origin',origin,'Origin',origin,
      'Cookie',cookie+'='+ta,'Content-Type','application/json','Content-Length',String(Buffer.byteLength(json))]},r=>{r.resume();resolve(r.statusCode!);});
    req.once('error',reject);req.end(json);
  });
  expect(duplicateOrigin).toBe(404);
  expect((await queue(ta)).phase).toBe('idle');
  expect((await fetch(origin+'/api/tables')).status).toBe(418);
});

test('cancel, invitation timeout and removal from the pilot while a body is in flight do not create a room',async()=>{
  const first=await joinBoth(),held=await queue(ta,{type:'accept',reservation:first});
  expect(held.accepted).toBe(true);
  await queue(ta,{type:'leave',enrollment:held.enrollment});
  expect((await queue(tb,{type:'accept',reservation:first})).phase).toBe('idle');
  const second=await joinBoth(),offer=await queue(ta);
  expect(offer.reservation).toBe(second);
  now=offer.expiresAt!;
  expect((await queue(tb,{type:'accept',reservation:second})).phase).toBe('idle');
  expect(await (await call(tb,'/rooms')).json()).toEqual({matches:[]});
  const before=readFileSync(join(store.directory,'state.json'));
  const early=new Promise<void>(resolve=>{onSessionRead=(account)=>{if(account===a){onSessionRead=undefined;resolve();}};});
  let pending:ReturnType<typeof request>;
  const complete=new Promise<number>((resolve,reject)=>{
    const json=JSON.stringify({type:'join',pool});
    pending=request(origin+prefix+'/queue',{method:'POST',headers:{origin,cookie:cookie+'='+ta,
      'content-type':'application/json','content-length':Buffer.byteLength(json)}},r=>{r.resume();resolve(r.statusCode!);});
    pending.once('error',reject);
    pending.write(json.slice(0,5));
    void early.then(()=>{allowed.delete(a);pending.end(json.slice(5));});
  });
  expect(await complete).toBe(404);
  expect(readFileSync(join(store.directory,'state.json'))).toEqual(before);
});
