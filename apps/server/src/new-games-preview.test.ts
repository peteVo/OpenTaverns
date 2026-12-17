import {afterAll,beforeAll,expect,test} from 'vitest';
import {build} from 'esbuild';
import {spawn,type ChildProcess} from 'node:child_process';
import {once} from 'node:events';
import {chmodSync,cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import * as cipher from '@opentaverns/cipher';
import * as guild from '@opentaverns/guildforge';
import {cipherHistoryLifetimeMs} from './cipher-archive-store';
import {guildforgeHistoryLifetimeMs} from './guildforge-archive-store';

const root=resolve('.test-data');mkdirSync(root,{recursive:true});
const directory=mkdtempSync(resolve(root,'new-games-'));
const clockModule=resolve(directory,'fixture-clock.mjs'),clockFile=resolve(directory,'fixture-clock');
writeFileSync(clockModule,"import {readFileSync} from 'node:fs'; Date.now=()=>Number(readFileSync(process.env.REPLAY_FIXTURE_CLOCK,'utf8'));\n");
function fixtureTime(ms:number){
  writeFileSync(clockFile+'.next',String(ms));
  renameSync(clockFile+'.next',clockFile);
}
let child:ChildProcess|undefined,base:string;
const sockets=new Set<WebSocket>();
async function start(development:boolean,enabled:boolean,replay=false,dataDir=directory,replayKey=Buffer.alloc(32,43).toString('base64url'),guildReplay=false,useClock=false,legacyPreview=development&&enabled){
  const lease=createServer();lease.listen(0,'127.0.0.1');await once(lease,'listening');
  const port=(lease.address() as {port:number}).port;await new Promise<void>(r=>lease.close(()=>r()));
  base='http://127.0.0.1:'+port;
  child=spawn(process.execPath,[...(useClock?['--import',clockModule]:[]),resolve(directory,'server.mjs'),'--port='+port,...(development?['--development']:[])],{
    env:{...process.env,REPLAY_FIXTURE_CLOCK:clockFile,OPENTAVERNS_DATA_DIR:dataDir,OPENTAVERNS_ADMIN_KEY:'synthetic-preview-test-only-000000000000',OPENTAVERNS_PARTY_LOCAL_PREVIEW:'',OPENTAVERNS_DISABLE_NEW_GAMES:enabled?'0':'1',OPENTAVERNS_NEW_GAMES_PREVIEW:legacyPreview?'1':'0',OPENTAVERNS_CIPHER_REPLAY_PREVIEW:replay?'1':'0',OPENTAVERNS_CIPHER_REPLAY_KEY:replayKey,OPENTAVERNS_GUILDFORGE_REPLAY_PREVIEW:guildReplay?'1':'0',OPENTAVERNS_GUILDFORGE_REPLAY_KEY:Buffer.alloc(32,45).toString('base64url')},stdio:'ignore'});
  await expect.poll(async()=>{if(child?.exitCode!==null)throw Error('Server exited.');try{return(await fetch(base+'/health')).ok;}catch{return false;}},{timeout:10000}).toBe(true);
}
async function stop(){if(child?.exitCode===null){const exited=once(child,'exit');child.kill();await exited;}for(const ws of sockets)ws.terminate();sockets.clear();}
async function api(path:string,cookie='',data?:object){
  const response=await fetch(base+path,{method:data?'POST':'GET',headers:{cookie,...(data?{'content-type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});
  return {response,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]??cookie};
}
async function wire(code:string,cookie:string){
  const ws=new WebSocket(base.replace('http','ws')+'/ws?table='+code,{headers:{cookie}});sockets.add(ws);await once(ws,'message');return ws;
}
async function act(ws:WebSocket,matchId:string,expectedRevision:number,action:object,id=crypto.randomUUID(),ackOnly=false){
 const next=new Promise<{type:string}>(resolve=>{
   const receive=(bytes:Buffer)=>{const message=JSON.parse(bytes.toString());if(message.type==='STATE' && (ackOnly||message.state.game.revision<=expectedRevision))return;
     ws.off('message',receive);resolve(message);};
   ws.on('message',receive);
 });ws.send(JSON.stringify({type:'GAME_ACTION',id,matchId,expectedRevision,action}));return next;
}
// Copy only the stopped synthetic table and its authenticated private archive.
async function verifyIdleRetention(game:'cipher'|'guildforge',code:string,matchId:string,cookie:string){
  const copy=mkdtempSync(resolve(root,'new-games-retention-'));
  const table=code+'.json',archive=game+'-history';
  const originalTable=readFileSync(resolve(directory,table));
  const originalArchive=readFileSync(resolve(directory,archive,'history.json'));
  try{
    cpSync(resolve(directory,table),resolve(copy,table));
    cpSync(resolve(directory,archive),resolve(copy,archive),{recursive:true});
    chmodSync(resolve(copy,archive),0o700);chmodSync(resolve(copy,archive,'history.json'),0o600);
    const file=resolve(copy,archive,'history.json');
    const entries=()=>JSON.parse(readFileSync(file,'utf8')).index.entries as Array<{matchId:string;completedAt:number}>;
    const record=()=>entries().find(e=>e.matchId===matchId);
    const expiry=record()!.completedAt+(game==='cipher'?cipherHistoryLifetimeMs:guildforgeHistoryLifetimeMs);
    const url='/api/previews/'+game+'-replay/'+code+'/'+matchId+'/0';
    const frame=()=>fetch(base+url,{headers:{cookie,origin:base}});
    const enabled=()=>start(true,true,game==='cipher',copy,undefined,game==='guildforge',true);
    fixtureTime(expiry-1);
    await enabled();
    expect((await frame()).status).toBe(200);
    fixtureTime(expiry);
    expect((await frame()).status).toBe(404);
    expect(record()).toBeDefined();
    fixtureTime(expiry+5*60_000);
    // Read the file, not the browser-facing API, while the process sweeps.
    await expect.poll(()=>!!record(),{timeout:4000}).toBe(false);
    await stop();
    expect(readFileSync(resolve(copy,table))).toEqual(originalTable);
    await enabled();
    expect((await frame()).status).toBe(404);
    expect((await api('/api/tables/'+code,cookie)).data.game.phase).toBe('GAME_OVER');
    expect(record()).toBeUndefined();
    await stop();
    expect(readFileSync(resolve(directory,table))).toEqual(originalTable);
    expect(readFileSync(resolve(directory,archive,'history.json'))).toEqual(originalArchive);
  }finally{await stop();rmSync(copy,{recursive:true,force:true});}
}

beforeAll(async()=>{await build({entryPoints:['apps/server/src/index.ts'],bundle:true,platform:'node',format:'esm',external:['ws','zod','cookie'],outfile:resolve(directory,'server.mjs')});});
afterAll(async()=>{await stop();rmSync(directory,{recursive:true,force:true});});

test.each(['cipher','guildforge'] as const)('%s runs in normal production mode, fences actions and seals tables on rollback',async gameId=>{
 try{
  await start(false,true);
  const capabilities=await api('/api/capabilities');expect(capabilities.data.games).toContain(gameId);expect(capabilities.response.headers.get('cache-control')).toBe('no-store');expect(capabilities.cookie).toBe('');
  expect((await api('/api/previews/new-games')).data).toEqual({enabled:false});
  expect((await api('/api/tables','',{name:'Host',gameId,seed:1})).response.ok).toBe(false);
  const owner=await api('/api/tables','',{gameId,name:'Host',...(gameId==='cipher'?{cipherLocale:'vi'}:{})});expect(owner.response.status).toBe(201);
  const code=owner.data.code,path='/api/tables/'+code;
  const cookies=[owner.cookie];for(let i=1;i<(gameId==='cipher'?4:2);i++)cookies.push((await api(path+'/join','',{name:'Player '+i})).cookie);
  const spectator=(await api(path+'/join','',{name:'Viewer',spectator:true})).cookie;
  const connections=[];for(const c of cookies)connections.push(await wire(code,c));
  const started=await api(path+'/start',owner.cookie,{});expect(started.response.ok).toBe(true);const match=started.data.matchId;
  const views=await Promise.all(cookies.map(async c=>(await api(path,c)).data.game));
  const idx=views.findIndex(v=>gameId==='cipher'?!!cipher.nextBotAction(v):!!guild.nextBotAction(v));expect(idx).toBeGreaterThanOrEqual(0);
  const action=(gameId==='cipher'?cipher.nextBotAction(views[idx]):guild.nextBotAction(views[idx]))!;
  const publicView=(await api(path,spectator)).data.game;expect(publicView.self).toBeNull();
  if(gameId==='cipher'){expect(publicView.locale).toBe('vi');expect(publicView.cells.every((c:{mark:unknown})=>c.mark===null)).toBe(true);expect(views.filter(v=>Array.isArray(v.self.key))).toHaveLength(2);}
  else {expect(publicView.players.every((p:object)=>!('hand' in p)&&!('deck' in p))).toBe(true);expect(views[idx].self.hand).toHaveLength(5);}
  expect((await api('/api/debug/tables/'+code,owner.cookie)).response.status).toBe(404);
  const ws=connections[idx]!,retry=crypto.randomUUID();
  expect((await act(ws,'previous',0,action)).type).toBe('ACTION_REJECTED');
  expect((await act(ws,match,1,action)).type).toBe('ACTION_REJECTED');
  expect((await act(ws,match,0,{...action,extra:true})).type).toBe('ACTION_REJECTED');
  expect((await act(ws,match,0,{type:'TIMEOUT',revision:0})).type).toBe('ACTION_REJECTED');
  expect((await act(ws,match,0,action,retry)).type).toBe('STATE');
  expect((await act(ws,match,0,action,retry,true)).type).toBe('ACTION_ACK');
  const after=(await api(path,cookies[idx])).data;
  await stop();await start(false,false);
  expect((await api('/api/capabilities')).data.games).not.toContain(gameId);
  expect((await api('/api/previews/new-games')).data).toEqual({enabled:false});
  expect((await api(path,cookies[idx])).response.ok).toBe(false);expect((await api('/api/tables','',{name:'Host',gameId})).response.status).toBe(404);
  await stop();await start(false,true);
  const restored=(await api(path,cookies[idx])).data;
  expect(restored.matchId).toBe(match);expect(restored.game.self).toEqual(after.game.self);expect(restored.game.revision).toBe(1);
  const reconnected=await wire(code,cookies[idx]!);expect((await act(reconnected,match,0,action,retry,true)).type).toBe('ACTION_ACK');
 }finally{await stop();}
},35000);

test.each(['cipher','guildforge'] as const)('%s bots finish and rematch in normal mode without leaking host-only state',async gameId=>{
 try{
  await start(false,true);const owner=await api('/api/tables','',{name:'Director',gameId,hostOnly:true}),path='/api/tables/'+owner.data.code;
  for(let i=0;i<(gameId==='cipher'?4:2);i++)expect((await api(path+'/bots',owner.cookie,{})).response.ok).toBe(true);
  const started=await api(path+'/start',owner.cookie,{});expect(started.response.ok).toBe(true);
  let state=started.data;for(let i=0;i<800&&state.game.phase!=='GAME_OVER';i++){await delay(60);state=(await api(path,owner.cookie)).data;}
  expect(state.game.phase).toBe('GAME_OVER');expect(state.game.self).toBeNull();
  if(gameId==='cipher'){
    expect(state.cipherReplayAvailable).toBeUndefined();
    expect((await api('/api/previews/cipher-replay/'+owner.data.code+'/'+started.data.matchId+'/0',owner.cookie)).response.status).toBe(404);
  }
  const next=await api(path+'/rematch',owner.cookie,{});expect(next.response.ok).toBe(true);expect(next.data.matchId).not.toBe(started.data.matchId);expect(next.data.game.revision).toBe(0);
 }finally{await stop();}
},60000);

test('Cipher replay admits only frozen human roles after terminal save, backup restore and rollback',async()=>{
  const restore=mkdtempSync(resolve(root,'new-games-restore-'));
  try{
    await start(true,true,true);
    const owner=await api('/api/tables','',{gameId:'cipher',name:'Host',cipherLocale:'de'});
    const code=owner.data.code,path='/api/tables/'+code;
    const guests=[owner.cookie];
    for(let i=1;i<4;i++)guests.push((await api(path+'/join','',{name:'Player '+i})).cookie);
    const watcher=(await api(path+'/join','',{name:'Watcher',spectator:true})).cookie;
    const clients=[];
    for(const c of guests)clients.push(await wire(code,c));
    const started=await api(path+'/start',owner.cookie,{});
    expect(started.response.status).toBe(200);
    const match=started.data.matchId, replay='/api/previews/cipher-replay/'+code+'/'+match+'/';
    const denied=await api(replay+'0',guests[0]);
    expect(denied.response.status).toBe(404);
    expect(started.data.cipherReplayAvailable).toBeUndefined();
    const views=await Promise.all(guests.map(async c=>(await api(path,c)).data.game as cipher.View));
    const master=views.findIndex(v=>v.self?.master&&v.self.team===v.active);
    const guesser=views.findIndex(v=>v.self&&!v.self.master&&v.self.team===v.active);
    expect(master).toBeGreaterThanOrEqual(0);
    expect(guesser).toBeGreaterThanOrEqual(0);
    const opening=views[master]!;
    const clue=['Xylophon','Kaleidoskop','Walnuss'].find(word=>cipher.legalClue(opening.cells.map(c=>c.word),word))!;
    expect((await act(clients[master]!,match,0,{type:'CLUE',revision:0,word:clue,count:1})).type).toBe('STATE');
    const trap=opening.self!.key!.indexOf('trap');
    expect((await act(clients[guesser]!,match,1,{type:'GUESS',revision:1,cell:trap})).type).toBe('STATE');
    const first=await api(replay+'0',guests[master]);
    expect(first.response.status).toBe(200);
    expect((await api(path,guests[master])).data.cipherReplayAvailable).toBe(true);
    expect((await api(path,watcher)).data.cipherReplayAvailable).toBeUndefined();
    expect(first.response.headers.get('cache-control')).toBe('no-store');
    expect(first.response.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    expect(first.data).toMatchObject({matchId:match,frame:0,frames:2,locale:'de',self:{master:true,key:opening.self!.key}});
    const finish=await api(replay+'2',guests[guesser]);
    expect(finish.response.status).toBe(200);
    expect(finish.data).toMatchObject({frame:2,phase:'GAME_OVER',reason:'trap',self:{master:false,key:null}});
    expect(finish.data.cells.filter((c:{mark:string|null})=>c.mark!==null)).toHaveLength(1);
    expect(JSON.stringify(finish.data)).not.toMatch(/"log"|"seed"|"token"|"memberId"|"actor"/);
    const late=(await api(path+'/join','',{name:'Late Guest'})).cookie;
    for(const [suffix,token] of [['1',''],['1',watcher],['1',late],['00',guests[master]],['3',guests[master]],['1?role=master',guests[master]],['1',guests[master]+'; '+guests[master]]] as const){
      const hidden=await api(replay+suffix,token);
      expect([hidden.response.status,hidden.data]).toEqual([404,denied.data]);
      expect(hidden.response.headers.get('set-cookie')).toBeNull();
    }
    const foreign=await fetch(base+replay+'1',{headers:{cookie:guests[master]!,origin:'https://example.invalid'}});
    expect(foreign.status).toBe(404);
    await stop();await start(true,true,false);
    expect((await api(replay+'0',guests[master])).response.status).toBe(404);
    expect((await api(path,guests[master])).data.cipherReplayAvailable).toBeUndefined();
    await stop();
    // Simulate process loss after table persistence but before archive creation.
    unlinkSync(resolve(directory,'cipher-history','history.json'));
    await start(true,true,true);
    expect((await api(replay+'0',guests[master])).data).toEqual(first.data);
    expect((await api(replay+'2',guests[guesser])).data).toEqual(finish.data);
    await stop();
    expect(existsSync(resolve(directory,'server.lock'))).toBe(false);
    const regular=code+'.json',archive='cipher-history';
    const originalTable=readFileSync(resolve(directory,regular));
    const originalHistory=readFileSync(resolve(directory,archive,'history.json'));
    // Restore only the stopped synthetic fixture into a fresh private directory.
    cpSync(resolve(directory,regular),resolve(restore,regular),{errorOnExist:true,force:false});
    cpSync(resolve(directory,archive),resolve(restore,archive),{recursive:true,errorOnExist:true,force:false});
    chmodSync(resolve(restore,archive),0o700);chmodSync(resolve(restore,archive,'history.json'),0o600);
    await start(true,true,true,restore,Buffer.alloc(32,44).toString('base64url'));
    expect((await api(path,guests[master])).data.matchId).toBe(match);
    expect((await api(replay+'0',guests[master])).response.status).toBe(404);
    await stop();
    await start(true,true,true,restore);
    expect((await api(path,guests[master])).data.matchId).toBe(match);
    expect((await api(replay+'0',guests[master])).data).toEqual(first.data);
    expect((await api(replay+'2',guests[guesser])).data).toEqual(finish.data);
    expect((await api(replay+'0',watcher)).response.status).toBe(404);
    for(const c of guests)await wire(code,c);
    const rematch=await api(path+'/rematch',owner.cookie,{});
    expect(rematch.response.status).toBe(200);
    expect(rematch.data.matchId).not.toBe(match);
    expect((await api(replay+'0',guests[master])).response.status).toBe(404);
    expect(readFileSync(resolve(directory,regular))).toEqual(originalTable);
    expect(readFileSync(resolve(directory,archive,'history.json'))).toEqual(originalHistory);
    await stop();await verifyIdleRetention('cipher',code,match,guests[master]!);
  }finally{await stop();rmSync(restore,{recursive:true,force:true});}
},35000);

test('Guildforge replay restores each original seat’s own hand and stays sealed across rollback',async()=>{
  const ready=(enabled:boolean)=>start(true,true,false,directory,undefined,enabled);
  async function frame(path:string,cookie:string,origin=base){
    const res=await fetch(base+path,{headers:{cookie,origin}});
    return {status:res.status,data:await res.json(),cache:res.headers.get('cache-control')};
  }
  try{
    await ready(true);
    const host=await api('/api/tables','',{gameId:'guildforge',name:'Host'});
    const code=host.data.code, path='/api/tables/'+code;
    const guest=(await api(path+'/join','',{name:'Reader'})).cookie;
    const watcher=(await api(path+'/join','',{name:'Watcher',spectator:true})).cookie;
    const seats=[host.cookie,guest], wires=[];
    for(const c of seats)wires.push(await wire(code,c));
    const begun=await api(path+'/start',host.cookie,{});
    expect(begun.response.status).toBe(200);
    const match=begun.data.matchId, replay='/api/previews/guildforge-replay/'+code+'/'+match+'/';
    const initial=await Promise.all(seats.map(async c=>(await api(path,c)).data as {self:string;game:guild.View}));
    expect((await frame(replay+'0',seats[0]!)).status).toBe(404);
    for(let n=0;n<48;n++){
      const table=(await api(path,host.cookie)).data as {game:guild.View};
      const index=initial.findIndex(({self})=>self===table.game.active);
      expect(index).toBeGreaterThanOrEqual(0);
      expect((await act(wires[index]!,match,n,{type:n%2?'END':'MARKET',revision:n})).type).toBe('STATE');
    }
    const first=await frame(replay+'0',seats[0]!);
    const second=await frame(replay+'0',seats[1]!);
    expect(first).toMatchObject({status:200,cache:'no-store',data:{frame:0,frames:48,self:{seat:0,hand:initial[0]!.game.self!.hand}}});
    expect(second).toMatchObject({status:200,data:{frame:0,frames:48,self:{seat:1,hand:initial[1]!.game.self!.hand}}});
    expect(first.data.players).toEqual(second.data.players);
    expect(JSON.stringify(first.data)).not.toMatch(/"deck"|"discard"|"seed"|"rng"|"replay"|"memberId"|"actionId"/);
    expect((await api(path,seats[0])).data.guildforgeReplayAvailable).toBe(true);
    expect((await api(path,watcher)).data.guildforgeReplayAvailable).toBeUndefined();
    const final=await frame(replay+'48',seats[0]!);
    expect(final.data).toMatchObject({phase:'GAME_OVER',round:12,winners:[0,1]});
    for(const c of ['',watcher,guest+'; '+guest])expect((await frame(replay+'0',c)).status).toBe(404);
    expect((await frame(replay+'0',host.cookie,'https://example.invalid')).status).toBe(404);
    await stop();await ready(false);
    expect((await api(path,host.cookie)).data.game.phase).toBe('GAME_OVER');
    expect((await frame(replay+'0',host.cookie)).status).toBe(404);
    await stop();await ready(true);
    expect(await frame(replay+'0',seats[0]!)).toEqual(first);
    expect(await frame(replay+'0',seats[1]!)).toEqual(second);
    await stop();await verifyIdleRetention('guildforge',code,match,seats[0]!);
    await ready(true);
    for(const c of seats)await wire(code,c);
    expect((await api(path+'/rematch',host.cookie,{})).response.ok).toBe(true);
    expect((await frame(replay+'0',host.cookie)).status).toBe(404);
  }finally{await stop();}
},35000);
