import { chromium,expect,test,type Page } from '@playwright/test';
import { execFileSync,spawn,type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const enabled=process.env.OPENTAVERNS_TAILNET_BROWSER_FIXTURE==='1'&&
  process.env.VITE_GAME_NIGHT_PREVIEW==='1'&&process.env.VITE_GAME_NIGHT_TAILNET==='1';
const host='game-night.example.ts.net',origin='https://'+host;
const call=(page:Page,path:string,body?:object)=>page.evaluate(async({path,body})=>{
  const r=await fetch(path,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  return {code:r.status,data:r.status===204?null:await r.json()};
},{path,body});

test('synthetic private Game Night HTTPS browser rehearsal keeps access narrow and restores the same party',async()=>{
  test.skip(!enabled||process.platform!=='linux','Needs a separately built private preview, Linux, and openssl.');
  test.setTimeout(45000);
  const root=mkdtempSync(join(tmpdir(),'ot-tail-'));
  const pilot=join(root,'pilot'),socket=join(pilot,'serve.sock'),tlsKey=join(root,'key'),cert=join(root,'cert');
  mkdirSync(pilot,{mode:0o700});
  const environment={PATH:process.env.PATH,OPENTAVERNS_TAILNET_PILOT:'1',OPENTAVERNS_TAILNET_DIR:pilot,
    OPENTAVERNS_TAILNET_HOST:host,OPENTAVERNS_TAILNET_LOGINS:'host@example.test,player@example.test',
    OPENTAVERNS_PARTY_IDENTITY_KEY:randomBytes(32).toString('base64url')};
  let child:ChildProcess|undefined;
  let proxy:ReturnType<typeof createServer>|undefined;
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
  const start=async()=>{
    child=spawn(process.execPath,['apps/server/dist/index.js'],{env:environment,stdio:['ignore','pipe','inherit']});
    await expect.poll(()=>existsSync(socket),{timeout:5000}).toBe(true);
  };
  const stop=async()=>{
    if(!child||child.exitCode!==null||child.signalCode!==null)return;
    const exited=once(child,'exit');
    child.kill();
    await exited;
  };
  try{
    const preflight=execFileSync(process.execPath,['apps/server/dist/index.js','--check-tailnet-pilot'],{env:environment,encoding:'utf8',timeout:5000});
    expect(preflight).toContain('Nothing was started or written');
    expect(readdirSync(pilot)).toEqual([]);
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN='+host,
      '-addext','subjectAltName=DNS:'+host,'-keyout',tlsKey,'-out',cert],{stdio:'ignore',timeout:10000});
    await start();
    proxy=createServer({key:readFileSync(tlsKey),cert:readFileSync(cert)},(req,res)=>{
      if(req.headers.host!==host){res.writeHead(404).end();return;}
      const identity=req.headers['x-fixture-person'];
      const headers=Object.fromEntries(Object.entries(req.headers).filter(([name])=>name!=='forwarded'&&
        name!=='x-fixture-person'&&!name.startsWith('tailscale-')&&!name.startsWith('x-forwarded-')));
      const call=request({socketPath:socket,method:req.method,path:req.url,headers:{
        ...headers,host:'localhost','x-forwarded-host':host,'x-forwarded-proto':'https',
        'tailscale-user-login':identity==='owner'?'host@example.test':identity==='player'?'player@example.test':'unknown@example.test',
      }},up=>{res.writeHead(up.statusCode??502,up.headers);up.pipe(res);});
      call.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
      req.pipe(call);
    });
    proxy.listen(0,'127.0.0.1');await once(proxy,'listening');
    const port=(proxy.address() as AddressInfo).port;
    browser=await chromium.launch({executablePath:process.env.OPENTAVERNS_BROWSER_PATH,
      channel:process.env.OPENTAVERNS_BROWSER_PATH?undefined:'msedge',
      args:['--no-proxy-server','--host-resolver-rules=MAP '+host+':443 127.0.0.1:'+port]});
    const tabs=await Promise.all(['owner','player','unlisted'].map(async identity=>{
      const context=await browser!.newContext({ignoreHTTPSErrors:true,extraHTTPHeaders:{'x-fixture-person':identity},
        viewport:{width:320,height:760},hasTouch:true,isMobile:true});
      await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      return context.newPage();
    }));
    const [owner,player,outside]=tabs as [Page,Page,Page];
    expect((await outside.goto(origin+'/game-night'))?.status()).toBe(404);
    expect((await owner.goto(origin+'/game-night'))?.status()).toBe(200);
    await owner.getByLabel('Display name').fill('Synthetic Host');
    await owner.getByRole('button',{name:'Host a party',exact:true}).last().tap();
    await expect(owner.getByRole('heading',{name:'At the table'})).toBeVisible();
    const partyId=new URL(owner.url()).pathname.split('/').at(-1)!,api='/api/parties/'+partyId;
    expect((await owner.context().cookies(origin)).find(c=>c.name==='ot_session')).toMatchObject({secure:true,httpOnly:true,domain:host,path:'/'});
    expect(await owner.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await player.goto(origin+'/game-night');
    expect((await call(player,api)).code).toBe(404);
    const invite=(await call(owner,api+'/invite',{})).data.invite;
    expect((await call(player,api+'/join',{invite,name:'Synthetic Player',role:'player'})).code).toBe(200);
    expect((await call(outside,api+'/join',{invite,name:'Denied Guest',role:'player'})).code).toBe(404);
    await expect(owner.locator('.night-party-roster').getByText('Synthetic Player',{exact:true})).toBeVisible();
    expect((await call(owner,'/api/tables',{gameId:'mosaic',name:'Not a pilot route'})).code).toBe(404);
    expect((await call(owner,api+'/blackout-recap')).code).toBe(404);

    await stop();
    expect(existsSync(socket)).toBe(false);
    await start();
    await owner.reload();
    await expect(owner.locator('.night-party-roster').getByText('Synthetic Player',{exact:true})).toBeVisible();
    expect((await call(player,api)).data.members).toHaveLength(2);
    expect((await call(outside,api)).code).toBe(404);
  }finally{
    await browser?.close();
    if(proxy){const started=proxy;await new Promise<void>(resolve=>{started.close(()=>resolve());started.closeAllConnections();});}
    await stop();
    rmSync(root,{recursive:true,force:true});
  }
});
