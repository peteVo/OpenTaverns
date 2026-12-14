import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request, type IncomingHttpHeaders } from 'node:http';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { readTailnetPilot } from './tailnet-pilot';

const host = 'game-night.example.ts.net';
const origin = 'https://' + host;
const pilotKey = Buffer.alloc(32, 99).toString('base64url');
const fixtureEnv = {
  OPENTAVERNS_TAILNET_PILOT: '1', OPENTAVERNS_TAILNET_HOST: host,
  OPENTAVERNS_TAILNET_LOGINS: 'host@example.test,guest@example.test,other@example.test',
  OPENTAVERNS_PARTY_IDENTITY_KEY: pilotKey,
};
type FixtureBody = {id?:string; invite?:string; epoch?:number; revision?:number; roomCode?:string};
const dir = resolve('.test-data');

test('pilot configuration is inert by default and rejects unsafe state or options', () => {
  expect(readTailnetPilot({}, false)).toBeNull();
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'ot-tailcfg-'));
  const env = {...fixtureEnv, OPENTAVERNS_TAILNET_DIR:root};
  try {
    expect(() => readTailnetPilot(env, true)).toThrow();
    for (const extra of [
      {OPENTAVERNS_TAILNET_HOST:'wrong.example.com'},
      {OPENTAVERNS_TAILNET_LOGINS:'host@example.test,*'},
      {OPENTAVERNS_TAILNET_LOGINS:'host@example.test,host@example.test'},
      {OPENTAVERNS_DATA_DIR:root},
      {OPENTAVERNS_ASYNC_MOSAIC_PREVIEW:'1'},
    ]) expect(() => readTailnetPilot({...env,...extra}, false)).toThrow();
    writeFileSync(join(root, 'unrelated'), 'leave untouched', {mode:0o600});
    expect(() => readTailnetPilot(env,false)).toThrow();
    expect(existsSync(join(root, 'state'))).toBe(false);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('read-only pilot configuration checks leave empty and stopped directories unchanged', () => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'ot-tailcheck-'));
  const env = {...fixtureEnv, OPENTAVERNS_TAILNET_DIR:root};
  try {
    expect(readTailnetPilot(env,false,'check')?.dataPath).toBe(join(root,'state'));
    expect(readdirSync(root)).toEqual([]);
    const current=readTailnetPilot(env,false)!;
    const saved=join(current.dataPath,'sample.json');
    writeFileSync(saved,'sample state');
    expect(readTailnetPilot(env,false,'check')).not.toBeNull();
    expect(readdirSync(current.dataPath)).toEqual(['sample.json']);
    const lock=join(current.dataPath,'server.lock');
    writeFileSync(lock,'do not remove');
    expect(()=>readTailnetPilot(env,false,'check')).toThrow('server lock');
    expect(readFileSync(lock,'utf8')).toBe('do not remove');
    expect(readFileSync(saved,'utf8')).toBe('sample state');
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('the private Unix listener serves only admitted Game Night clients and preserves seats on restart', async () => {
  mkdirSync(dir,{recursive:true});
  const workspace = mkdtempSync(join(dir,'tailnet-'));
  // Linux limits Unix socket paths. Keep only the bundle in the checkout so
  // it can resolve dependencies, and put the synthetic pilot data in a short path.
  const root = mkdtempSync(join(realpathSync(tmpdir()),'ot-tailnet-'));
  const socketPath = join(root, 'serve.sock');
  const bundle = join(workspace, 'server.mjs');
  let child:ChildProcess|undefined;
  const sockets = new Set<WebSocket>();
  const login = {host:'host@example.test',guest:'guest@example.test',other:'other@example.test'};
  const headers = (identity:string, cookie='') => ({
    host:'localhost', 'x-forwarded-host':host, 'x-forwarded-proto':'https', 'tailscale-user-login':identity,
    'sec-fetch-site':'same-origin', origin, ...(cookie?{cookie}:{}),
  });
  async function stop() {
    for(const ws of sockets) ws.terminate();
    sockets.clear();
    if(child?.exitCode===null && child.signalCode===null){const exited=once(child,'exit');child.kill();await exited;}
  }
  async function start() {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([name])=>!name.startsWith('OPENTAVERNS_')));
    child=spawn(process.execPath,[bundle],{
      env:{...clean,...fixtureEnv,OPENTAVERNS_TAILNET_DIR:root},
      stdio:['ignore','pipe','inherit'],
    });
    let ready=false;
    child.stdout!.on('data',data=>{if(data.toString().includes('pilot listening'))ready=true;});
    for(let i=0;i<100&&!ready;i++){if(child.exitCode!==null)break;await delay(30);}
    expect(ready).toBe(true);
    expect(lstatSync(socketPath).isSocket()).toBe(true);
    expect(lstatSync(root).mode&0o777).toBe(0o700);
  }
  function call(path:string,identity=login.host,cookie='',data?:object,extra:IncomingHttpHeaders={}){
    return new Promise<{status:number; cookie:string; headers:IncomingHttpHeaders; data:FixtureBody}>((resolve,reject)=>{
      const req=request({socketPath,path,method:data?'POST':'GET',headers:{
        ...headers(identity,cookie),...(data?{'content-type':'application/json'}:{}),...extra,
      }},res=>{
        let output='';
        res.setEncoding('utf8');
        res.on('data',s=>{output+=s;});
        res.on('error',reject);
        res.on('end',()=>{try{resolve({status:res.statusCode!,cookie:res.headers['set-cookie']?.[0]?.split(';')[0]??'',headers:res.headers,
          data:output&&res.headers['content-type']?.includes('json')?JSON.parse(output):{}});}catch(e){reject(e);}});
      });
      req.on('error',reject);
      req.end(data&&JSON.stringify(data));
    });
  }
  function connect(code:string,identity:string,cookie='',extra:IncomingHttpHeaders={}){
    const ws=new WebSocket('ws://'+host+'/ws?table='+code,{
      createConnection:()=>createConnection(socketPath),
      headers:{...headers(identity,cookie),...extra},
    });
    sockets.add(ws);
    return once(ws,'message').then(([data])=>JSON.parse(data.toString()).state);
  }
  try {
    await build({entryPoints:['apps/server/src/index.ts'],bundle:true,platform:'node',format:'esm',
      external:['ws','zod','cookie'],outfile:bundle});
    const check = (env:NodeJS.ProcessEnv, extra:string[]=[]) =>
      spawnSync(process.execPath,[bundle,'--check-tailnet-pilot',...extra],{env,encoding:'utf8',timeout:5000});
    const clean = Object.fromEntries(Object.entries(process.env).filter(([name])=>!name.startsWith('OPENTAVERNS_')));
    const checkEnv = {...clean,...fixtureEnv,OPENTAVERNS_TAILNET_DIR:root};
    const passed = check(checkEnv);
    expect(passed.status,passed.stderr).toBe(0);
    expect(passed.stdout).toContain('Nothing was started or written');
    for(const secret of [pilotKey,fixtureEnv.OPENTAVERNS_TAILNET_LOGINS,root,host])expect(passed.stdout+passed.stderr).not.toContain(secret);
    const ordinaryDir=join(workspace,'ordinary-data');
    expect(check({...clean,OPENTAVERNS_DATA_DIR:ordinaryDir},['--loopback','--port=0']).status).toBe(1);
    expect(existsSync(ordinaryDir)).toBe(false);
    expect(check(checkEnv,['--development']).status).toBe(1);
    expect(check({...checkEnv,OPENTAVERNS_PARTY_IDENTITY_KEY:'wrong'}).status).toBe(1);
    expect(readdirSync(root)).toEqual([]);
    await start();
    expect(await call('/api/parties')).toMatchObject({status:204,headers:{'x-opentaverns-party-tailnet':'1'}});
    for(const [identity,extra] of [
      ['',{}],['unlisted@example.test',{}],[login.host,{'x-forwarded-proto':'http'}],
      [login.host,{'x-forwarded-host':'wrong.example'}],[login.host,{origin:'https://wrong.example'}],
      [login.host,{'sec-fetch-site':'cross-site'}],[login.host,{forwarded:'proto=https'}],
      [login.host,{'tailscale-user-login':[login.host,login.host]}],
    ] as const) expect((await call('/api/parties',identity,'',undefined,extra as IncomingHttpHeaders)).status).toBe(404);
    for (const path of ['/manage','/api/admin/tables','/api/debug/tables/AAAAAA','/api/tables','/api/async-mosaic/queue','/assets/../manage'])
      expect((await call(path)).status).toBe(404);
    const created = await call('/api/parties',login.host,'',{name:'Host',role:'player'});
    expect(created.status).toBe(201);
    expect(created.headers['set-cookie']?.[0]).toMatch(/; HttpOnly; Secure; SameSite=Lax/);
    const party = '/api/parties/'+created.data.id;
    const issued = await call(party+'/invite',login.host,created.cookie,{});
    const guest = await call(party+'/join',login.guest,'',{name:'Guest',role:'player',invite:issued.data.invite});
    expect(guest.status).toBe(200);
    const epoch = guest.data.epoch;
    expect((await call(party+'/command',login.host,created.cookie,{type:'vote',epoch,version:0,gameId:'mosaic'})).status).toBe(200);
    for(const player of [[login.host,created.cookie],[login.guest,guest.cookie]] as const)
      expect((await call(party+'/command',...player,{type:'ready',epoch,version:0,ready:true})).status).toBe(200);
    const revision = (await call(party,login.host,created.cookie)).data.revision;
    const launched = await call(party+'/launch',login.host,created.cookie,{epoch,revision,requestId:'private-launch'});
    expect(launched.status).toBe(200);
    const code = launched.data.roomCode as string;
    const table = '/api/tables/'+code;
    expect((await call(table,login.other)).status).toBe(404);
    expect((await call(table,'unlisted@example.test',guest.cookie)).status).toBe(404);
    await expect(connect(code,login.other)).rejects.toThrow();
    await expect(connect(code,login.guest,guest.cookie,{origin:'https://wrong.example'})).rejects.toThrow();
    const hostSeat = await connect(code,login.host,created.cookie);
    const guestSeat = await connect(code,login.guest,guest.cookie);
    expect(hostSeat.inviteUrl).toBe(origin+'/t/'+code);
    expect(guestSeat.self).toBeTruthy();
    expect(guestSeat.self).not.toBe(hostSeat.self);
    expect((await call(table+'/start',login.host,created.cookie,{})).status).toBe(200);
    await stop();
    expect(existsSync(socketPath)).toBe(false);
    await start();
    expect((await connect(code,login.guest,guest.cookie))).toMatchObject({self:guestSeat.self,gameId:'mosaic'});
    expect((await call(table,login.other)).status).toBe(404);
  } finally {
    await stop();
    rmSync(workspace,{recursive:true,force:true});
    rmSync(root,{recursive:true,force:true});
  }
}, 30_000);
