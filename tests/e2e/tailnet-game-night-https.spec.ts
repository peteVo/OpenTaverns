import { chromium,expect,test,type Page } from '@playwright/test';
import { execFileSync,spawn,spawnSync,type ChildProcess } from 'node:child_process';
import { createHash,randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync } from 'node:fs';
import { request,type IncomingMessage } from 'node:http';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fallbackAction,type View } from '@opentaverns/mosaic';

const enabled=process.env.OPENTAVERNS_TAILNET_BROWSER_FIXTURE==='1'&&
  process.env.VITE_GAME_NIGHT_PREVIEW==='1'&&process.env.VITE_GAME_NIGHT_TAILNET==='1';
const host='game-night.example.ts.net',origin='https://'+host;
const call=(page:Page,path:string,body?:object)=>page.evaluate(async({path,body})=>{
  const r=await fetch(path,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  return {code:r.status,data:r.status===204?null:await r.json()};
},{path,body});

for (const sameLogin of [false,true]) test(sameLogin
  ? 'synthetic owner-only Game Night gives two browsers distinct seats and restores the second seat on reconnect'
  : 'synthetic private Game Night HTTPS and WebSocket rehearsal finishes, restarts and cold-restores a real Mosaic match',async()=>{
  test.skip(!enabled||process.platform!=='linux','Needs a separately built private preview, Linux, and openssl.');
  test.setTimeout(75000);
  const root=mkdtempSync(join(tmpdir(),'ot-tail-'));
  const pilot=join(root,'pilot'),tlsKey=join(root,'key'),cert=join(root,'cert');
  mkdirSync(pilot,{mode:0o700});
  let statePath=pilot;
  const socket=()=>join(statePath,'serve.sock');
  function digestTree(directory:string){
    const value=createHash('sha256');
    function visit(path:string,relative:string){
      for(const entry of readdirSync(path,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
        const file=join(path,entry.name), key=relative+'/'+entry.name;
        value.update(key).update('\0');
        if(entry.isDirectory())visit(file,key);
        else if(entry.isFile()) value.update(createHash('sha256').update(readFileSync(file)).digest());
        else throw Error('A stopped synthetic pilot must contain only regular files and directories.');
      }
    }
    visit(directory,'');
    return value.digest('hex');
  }
  const environment={PATH:process.env.PATH,OPENTAVERNS_TAILNET_PILOT:'1',OPENTAVERNS_TAILNET_DIR:pilot,
    OPENTAVERNS_TAILNET_HOST:host,OPENTAVERNS_TAILNET_LOGINS:sameLogin?'host@example.test':'host@example.test,player@example.test',
    OPENTAVERNS_PARTY_IDENTITY_KEY:randomBytes(32).toString('base64url')};
  let child:ChildProcess|undefined;
  let proxy:ReturnType<typeof createServer>|undefined;
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
  // The fake edge never trusts identity headers supplied by the app. It
  // assigns fixed synthetic identities for these browser contexts only.
  const logins:{[id:string]:string}={owner:'host@example.test',player:sameLogin?'host@example.test':'player@example.test'};
  const knownSessions=new Map<string,string>();
  function backendHeaders(req:IncomingMessage){
    const fixtureId=req.headers['x-fixture-person'];
    const session=(req.headers.cookie??'').match(/(?:^|; *)ot_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
    const declared=typeof fixtureId==='string'&&Object.hasOwn(logins,fixtureId)?logins[fixtureId]:undefined;
    if(declared&&session)knownSessions.set(session,declared);
    const login=declared??(fixtureId===undefined&&session?knownSessions.get(session):undefined)??'unknown@example.test';
    const headers=Object.fromEntries(Object.entries(req.headers).filter(([name])=>name!=='forwarded'&&
      name!=='x-fixture-person'&&!name.startsWith('tailscale-')&&!name.startsWith('x-forwarded-')));
    return {...headers,host:'localhost','x-forwarded-host':host,'x-forwarded-proto':'https','tailscale-user-login':login};
  }
  const start=async()=>{
    child=spawn(process.execPath,['apps/server/dist/index.js'],{env:{...environment,OPENTAVERNS_TAILNET_DIR:statePath},stdio:['ignore','pipe','inherit']});
    await expect.poll(()=>existsSync(socket()),{timeout:5000}).toBe(true);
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
    const mixed=spawnSync(process.execPath,['apps/server/dist/index.js','--check-tailnet-pilot'],{
      env:{...environment,OPENTAVERNS_TIDECALL_SCORECARD_PREVIEW:'1'},
      encoding:'utf8',timeout:5000,
    });
    expect(mixed.status).toBe(1);
    expect(mixed.stderr).toContain('no development or other preview flags');
    expect(readdirSync(pilot)).toEqual([]);

    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN='+host,
      '-addext','subjectAltName=DNS:'+host,'-keyout',tlsKey,'-out',cert],{stdio:'ignore',timeout:10000});
    await start();
    proxy=createServer({key:readFileSync(tlsKey),cert:readFileSync(cert)},(req,res)=>{
      if(req.headers.host!==host){res.writeHead(404).end();return;}
      const call=request({socketPath:socket(),method:req.method,path:req.url,headers:backendHeaders(req)},
        up=>{res.writeHead(up.statusCode??502,up.headers);up.pipe(res);});
      call.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
      req.pipe(call);
    });
    // Forward only the one fixture WebSocket path to the app's private
    // Unix socket. It is not a reusable proxy or a Tailscale service.
    proxy.on('upgrade',(req,incoming,head)=>{
      if(req.headers.host!==host||!/^\/ws\?table=[A-Z0-9]{6}$/.test(req.url??'')){incoming.destroy();return;}
      const upstream=request({socketPath:socket(),method:'GET',path:req.url,headers:backendHeaders(req)});
      upstream.once('error',()=>incoming.destroy());
      upstream.once('response',response=>{response.resume();incoming.destroy();});
      upstream.once('upgrade',(response,outgoing,buffer)=>{
        incoming.on('error',()=>outgoing.destroy());
        outgoing.on('error',()=>incoming.destroy());
        incoming.once('close',()=>outgoing.destroy());
        outgoing.once('close',()=>incoming.destroy());
        const headers=response.rawHeaders.flatMap((name,i)=>i%2?[]:[name+': '+response.rawHeaders[i+1]]);
        incoming.write('HTTP/1.1 101 Switching Protocols\r\n'+headers.join('\r\n')+'\r\n\r\n');
        if(buffer.length)incoming.write(buffer);
        if(head.length)outgoing.write(head);
        incoming.pipe(outgoing);outgoing.pipe(incoming);
      });
      upstream.end();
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
      const tab=await context.newPage();
      tab.setDefaultTimeout(9000);
      return tab;
    }));
    const [owner,player,outside]=tabs as [Page,Page,Page];
    expect((await outside.goto(origin+'/game-night'))?.status()).toBe(404);
    expect((await owner.goto(origin+'/game-night'))?.status()).toBe(200);
    await expect(owner.getByRole('heading',{name:'Game Night',exact:true})).toBeVisible();
    await owner.getByLabel('Display name').fill('Synthetic Host');
    await owner.getByRole('button',{name:'Host a party',exact:true}).last().tap();
    await expect(owner.getByRole('heading',{name:'At the table'})).toBeVisible();
    const partyId=new URL(owner.url()).pathname.split('/').at(-1)!,api='/api/parties/'+partyId;
    expect((await owner.context().cookies(origin)).find(c=>c.name==='ot_session')).toMatchObject({secure:true,httpOnly:true,domain:host,path:'/'});
    expect(await owner.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await player.goto(origin+'/game-night');
    expect((await call(player,api)).code).toBe(404);
    const invite=(await call(owner,api+'/invite',{})).data.invite;
    if(sameLogin){
      await player.getByRole('button',{name:'Join a party',exact:true}).first().tap();
      await player.getByLabel('Display name').fill('Synthetic Player');
      await player.getByLabel('Invitation code').fill(partyId+'.'+invite);
      await player.getByRole('button',{name:'Join a party',exact:true}).last().tap();
      await expect(player.getByRole('heading',{name:'At the table'})).toBeVisible();
    }else{
      expect((await call(player,api+'/join',{invite,name:'Synthetic Player',role:'player'})).code).toBe(200);
    }
    expect((await call(outside,api+'/join',{invite,name:'Denied Guest',role:'player'})).code).toBe(404);
    await expect(owner.locator('.night-party-roster').getByText('Synthetic Player',{exact:true})).toBeVisible();
    expect((await call(owner,'/api/tables',{gameId:'mosaic',name:'Not a pilot route'})).code).toBe(404);
    expect((await call(owner,api+'/blackout-recap')).code).toBe(404);
    expect((await call(owner,api+'/tidecall-scorecard')).code).toBe(404);

    await player.goto(origin+'/game-night/'+partyId);
    await owner.getByRole('button',{name:/^Mosaic/}).tap();
    await owner.getByRole('button',{name:'Mark ready',exact:true}).tap();
    await player.getByRole('button',{name:'Mark ready',exact:true}).tap();
    await owner.getByRole('button',{name:'Open the party table'}).tap();
    await owner.getByRole('link',{name:'Go to the game table'}).tap();
    await player.getByRole('link',{name:'Go to the game table'}).tap();
    await owner.getByRole('button',{name:'Begin Mosaic'}).tap();
    await expect(player.locator('.mx-game')).toBeVisible();
    const code=new URL(player.url()).pathname.split('/').at(-1)!,roomPath='/api/tables/'+code;
    expect((await call(outside,roomPath)).code).toBe(404);
    const initial=(await call(owner,roomPath)).data;
    const secondSeat=(await call(player,roomPath)).data.self;
    expect(secondSeat).toBeTruthy();
    expect(secondSeat).not.toBe(initial.self);
    // Drive actual authoritative turns through sockets from the two
    // authenticated browser contexts, using legal public-board placements.
    let secondMoved=false;
    for(let i=0;i<(sameLogin?2:20);i++){
      const actual=(await call(owner,roomPath)).data;
      const view=actual.game as View;
      expect(view.revision).toBe(i);
      const actor=view.active===initial.self?owner:player;
      const move=fallbackAction(view);
      await actor.evaluate(({code,matchId,revision,move})=>new Promise<void>((done,fail)=>{
        const ws=new WebSocket('/ws?table='+code),timer=setTimeout(()=>{ws.close();fail(Error('No move receipt'));},5000);
        ws.onopen=()=>ws.send(JSON.stringify({type:'GAME_ACTION',id:crypto.randomUUID(),matchId,expectedRevision:revision,action:move}));
        ws.onerror=()=>{clearTimeout(timer);fail(Error('Fixture WebSocket failed'));};
        ws.onmessage=event=>{
          const message=JSON.parse(event.data);
          if(message.type==='ACTION_REJECTED'){clearTimeout(timer);ws.close();fail(Error(message.error));}
          if(message.type==='STATE'&&message.state.game.revision>revision){clearTimeout(timer);ws.close();done();}
        };
      }),{code,matchId:initial.matchId,revision:view.revision,move});
      if(actor===player){secondMoved=true;if(sameLogin)break;}
    }
    expect(secondMoved).toBe(true);
    if(sameLogin){
      const before=(await call(player,roomPath)).data;
      expect(before.game.revision).toBeGreaterThan(0);
      await player.reload();
      await expect(player.locator('.mx-game')).toBeVisible();
      await expect.poll(async()=>{
        const after=(await call(player,roomPath)).data;
        return {seat:after.self,revision:after.game.revision,
          connected:after.game.players.find((seat:View['players'][number])=>seat.id===secondSeat)?.connected};
      }).toEqual({seat:secondSeat,revision:before.game.revision,connected:true});
      expect((await call(outside,roomPath)).code).toBe(404);
      return;
    }
    const final=(await call(owner,roomPath)).data.game as View;
    expect(final.phase).toBe('GAME_OVER');
    await owner.getByRole('link',{name:'Back to Game Night'}).tap();
    await player.getByRole('link',{name:'Back to Game Night'}).tap();
    const results=(await call(owner,api)).data.history;
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({gameId:'mosaic',result:{type:'players',
      winners:final.winners.map(id=>final.players.find(p=>p.id===id)!.name)}});
    await stop();
    expect(existsSync(socket())).toBe(false);
    await start();
    await owner.reload();
    await expect(owner.locator('.night-party-roster').getByText('Synthetic Player',{exact:true})).toBeVisible();
    const restored=(await call(player,api)).data;
    expect(restored.members).toHaveLength(2);
    expect(restored.history).toEqual(results);
    expect((await call(outside,api)).code).toBe(404);

    // Cold copy only after the writer and its socket are gone. Use two
    // separate directories so a write on the restore cannot alter the backup.
    await stop();
    expect(existsSync(socket())).toBe(false);
    const backup=join(root,'cold-copy'), restoredPath=join(root,'restored');
    const before=digestTree(pilot);
    cpSync(pilot,backup,{recursive:true,errorOnExist:true,force:false});
    cpSync(backup,restoredPath,{recursive:true,errorOnExist:true,force:false});
    expect(digestTree(backup)).toBe(before);
    expect(digestTree(restoredPath)).toBe(before);
    statePath=restoredPath;
    await start();
    const copied=(await call(player,api)).data;
    expect(copied.history).toEqual(results);
    expect(copied.members).toHaveLength(2);
    expect((await call(outside,api)).code).toBe(404);
    expect((await call(player,api+'/command',{type:'ready',epoch:copied.epoch,version:copied.self.readyVersion,ready:true})).code).toBe(200);
    await stop();
    expect(digestTree(restoredPath)).not.toBe(before);
    expect(digestTree(pilot)).toBe(before);
    expect(digestTree(backup)).toBe(before);

  }finally{
    await browser?.close();
    if(proxy){const started=proxy;await new Promise<void>(resolve=>{started.close(()=>resolve());started.closeAllConnections();});}
    await stop();
    rmSync(root,{recursive:true,force:true});
  }
});
