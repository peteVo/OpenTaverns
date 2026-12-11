import {createServer} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,test} from 'vitest';
import {fallbackAction} from '@opentaverns/mosaic';
import {AsyncMatchStore} from './async-match-store';
import {asyncMosaicHandler} from './async-mosaic-http';
test('real HTTP: private frozen seats, strict intentions, durable retries and one authorized catch-up',async()=>{
 const root=mkdtempSync(join(tmpdir(),'ot-mosaic-http-')),store=new AsyncMatchStore(root);
 const id='a'.repeat(48),path='/api/parties/'+id+'/async-mosaic',host='secret-one',guest='secret-two';
 let now=2500,open=true,ready=false;
 const handler=asyncMosaicHandler(store,req=>{
  const actor=req.headers['x-test-seat'];if(typeof actor!=='string')return;
  return {actor,host:actor===host,open,players:open?[{id:host,name:'Red',ready:true},{id:guest,name:'Blue',ready}]:[]};
 },()=>now);
 const server=createServer(async(req,res)=>{
  const found=await handler(req,res,new URL(req.url!,'http://localhost'),async r=>{let b='';for await(const chunk of r)b+=chunk;return JSON.parse(b);});
  if(!found){res.writeHead(404);res.end();}
 });
 try{
  await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const addr=server.address();if(!addr||typeof addr==='string')throw Error('port');
  const origin='http://127.0.0.1:'+addr.port;
  const call=(actor:string,body?:unknown,suffix='',extra:Record<string,string>={})=>fetch(origin+path+suffix,{method:body===undefined?'GET':'POST',
   headers:{'x-test-seat':actor,origin,'content-type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body)});
  expect((await call(guest,{turnHours:1})).status).toBe(404);
  expect((await call(host,{turnHours:1})).status).toBe(409);ready=true;
  expect((await call(host,{turnHours:1,actor:host})).status).toBe(400);
  expect((await call(host,{turnHours:1},'',{origin:'https://example.invalid'})).status).toBe(404);
  const started=await call(host,{turnHours:1});expect(started.status).toBe(201);
  const body=await started.text();expect(body).not.toMatch(/secret-one|secret-two|actionLog|receipts|seed|bag/);
  expect(JSON.parse(body)).toMatchObject({selfSeat:0,turnHours:1,deadlineAt:now+3600000,revision:0});
  expect((await call(host,{turnHours:24})).status).toBe(409);
  open=false;const s=store.read(id)!,q={matchId:id,expectedRevision:0,actionId:'first',action:fallbackAction(s.game)};
  expect((await call('outsider',q,'/move')).status).toBe(404);
  expect((await call(s.game.active!,{...q,action:{...q.action,clock:0}},'/move')).status).toBe(400);
  expect((await call(s.game.active!,q,'/move')).status).toBe(200);
  expect((await call(s.game.active!,q,'/move')).status).toBe(200);
  now+=9000000;expect((await call('outsider')).status).toBe(404);expect(store.read(id)?.game.revision).toBe(1);
  for(let i=0;i<2;i++)expect(await (await call(guest)).json()).toMatchObject({revision:2,selfSeat:1,deadlineAt:now+3600000});
  expect(new AsyncMatchStore(root).read(id)?.game.revision).toBe(2);
 }finally{await new Promise<void>(r=>{server.close(()=>r());server.closeAllConnections();});rmSync(root,{recursive:true,force:true});}
});
