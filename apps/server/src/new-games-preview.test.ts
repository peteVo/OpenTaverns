import {afterAll,beforeAll,expect,test} from 'vitest';
import {build} from 'esbuild';
import {spawn,type ChildProcess} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import * as cipher from '@opentaverns/cipher';
import * as guild from '@opentaverns/guildforge';

const root=resolve('.test-data');mkdirSync(root,{recursive:true});
const directory=mkdtempSync(resolve(root,'new-games-'));
let child:ChildProcess|undefined,base:string;
const sockets=new Set<WebSocket>();
async function start(development:boolean,enabled:boolean){
  const lease=createServer();lease.listen(0,'127.0.0.1');await once(lease,'listening');
  const port=(lease.address() as {port:number}).port;await new Promise<void>(r=>lease.close(()=>r()));
  base='http://127.0.0.1:'+port;
  child=spawn(process.execPath,[resolve(directory,'server.mjs'),'--port='+port,...(development?['--development']:[])],{
    env:{...process.env,OPENTAVERNS_DATA_DIR:directory,OPENTAVERNS_ADMIN_KEY:'synthetic-preview-test-only-000000000000',OPENTAVERNS_PARTY_LOCAL_PREVIEW:'',OPENTAVERNS_NEW_GAMES_PREVIEW:enabled?'1':'0'},stdio:'ignore'});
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
beforeAll(async()=>{await build({entryPoints:['apps/server/src/index.ts'],bundle:true,platform:'node',format:'esm',external:['ws','zod','cookie'],outfile:resolve(directory,'server.mjs')});});
afterAll(async()=>{await stop();rmSync(directory,{recursive:true,force:true});});

test.each(['cipher','guildforge'] as const)('%s requires explicit opt-in, fences actions and retains private state across rollback',async gameId=>{
 try{
  await start(true,true);
  const capabilities=await api('/api/previews/new-games');expect(capabilities.data).toEqual({enabled:true});expect(capabilities.response.headers.get('cache-control')).toBe('no-store');expect(capabilities.cookie).toBe('');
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
  for(const [dev,flag] of [[true,false],[false,true]] as const){
    await stop();await start(dev,flag);expect((await api('/api/previews/new-games')).data).toEqual({enabled:false});
    expect((await api(path,cookies[idx])).response.ok).toBe(false);expect((await api('/api/tables','',{name:'Host',gameId})).response.status).toBe(404);
  }
  await stop();await start(true,true);
  const restored=(await api(path,cookies[idx])).data;
  expect(restored.matchId).toBe(match);expect(restored.game.self).toEqual(after.game.self);expect(restored.game.revision).toBe(1);
  const reconnected=await wire(code,cookies[idx]!);expect((await act(reconnected,match,0,action,retry,true)).type).toBe('ACTION_ACK');
 }finally{await stop();}
},35000);

test.each(['cipher','guildforge'] as const)('%s bots can finish and rematch without leaking host-only private state',async gameId=>{
 try{
  await start(true,true);const owner=await api('/api/tables','',{name:'Director',gameId,hostOnly:true}),path='/api/tables/'+owner.data.code;
  for(let i=0;i<(gameId==='cipher'?4:2);i++)expect((await api(path+'/bots',owner.cookie,{})).response.ok).toBe(true);
  const started=await api(path+'/start',owner.cookie,{});expect(started.response.ok).toBe(true);
  let state=started.data;for(let i=0;i<800&&state.game.phase!=='GAME_OVER';i++){await delay(60);state=(await api(path,owner.cookie)).data;}
  expect(state.game.phase).toBe('GAME_OVER');expect(state.game.self).toBeNull();
  const next=await api(path+'/rematch',owner.cookie,{});expect(next.response.ok).toBe(true);expect(next.data.matchId).not.toBe(started.data.matchId);expect(next.data.game.revision).toBe(0);
 }finally{await stop();}
},60000);
