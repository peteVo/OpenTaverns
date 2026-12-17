import {chmodSync,lstatSync,mkdtempSync,readFileSync,readdirSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import type {IncomingMessage,Server} from 'node:http';
import type {Socket} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,test} from 'vitest';
import {localPartyHandler,privatePartyOrigin,readPartyPreviewKey,resolvePartyIdentityKey} from './party-http';

const encoded=Buffer.alloc(32,3).toString('base64url');
const key=readPartyPreviewKey(true,'1',encoded)!;
import {createServer as createHttpServer} from 'node:http';
async function body(req:IncomingMessage){
  let raw='';
  for await(const part of req)raw+=part;
  return JSON.parse(raw) as unknown;
}
async function host(dir:string,identity:Buffer|null) {
  const handler=localPartyHandler(dir,identity,'synthetic-admin-not-an-identity-key');
  const server=createHttpServer((req,res)=>{void handler(req,res,new URL(req.url??'/','http://127.0.0.1'),body);});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=(server.address() as {port:number}).port;
  return {server,base:'http://127.0.0.1:'+port};
}
const close=(server:Server)=>new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
const create=(base:string,extra:Record<string,string>={},value:unknown={name:'Host',role:'player'})=>fetch(base+'/api/parties',{
  method:'POST',headers:{origin:base,'content-type':'application/json',...extra},body:JSON.stringify(value),
});

test('preview ignores production and defaults; disabled route does not create persistence or a cookie',async()=>{
  expect(readPartyPreviewKey(false,'1',encoded)).toBeNull();
  expect(readPartyPreviewKey(true,undefined,encoded)).toBeNull();
  expect(()=>readPartyPreviewKey(true,'1',encoded+'=')).toThrow(/dedicated/);
  const dir=mkdtempSync(join(tmpdir(),'ot-party-off-'));
  const {server,base}=await host(dir,null);
  try{
    const response=await create(base);
    expect(response.status).toBe(404);
    expect(response.headers.has('set-cookie')).toBe(false);
    expect((await fetch(base+'/api/parties')).status).toBe(404);
    expect(readdirSync(dir)).toEqual([]);
  }finally{await close(server);rmSync(dir,{recursive:true,force:true});}
});

test('member-only snapshots survive restart; nonmembers, missing parties and unsupported actions remain private',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-party-on-'));
  let current=await host(dir,key);
  try{
    const {base}=current;
    const created=await create(base);
    expect(created.status).toBe(201);
    expect(created.headers.get('cache-control')).toBe('no-store');
    const header=created.headers.get('set-cookie')!;
    expect(header).toMatch(/HttpOnly; SameSite=Lax/);
    const cookie=header.split(';',1)[0]!;
    const projected=await created.json();
    expect(projected.members).toHaveLength(1);
    expect(projected.self.id).toBe(projected.hostId);
    expect(projected.launch).toBeNull();
    const path='/api/parties/'+projected.id;
    const saved=readFileSync(join(dir,'parties',projected.id+'.json'),'utf8');
    expect(saved).not.toContain(cookie.split('=')[1]);
    expect(saved).not.toContain(encoded);
    expect(JSON.stringify(projected)).not.toContain(cookie.split('=')[1]);
    const outsiders=[{}, {cookie:'ot_session='+Buffer.alloc(32,4).toString('base64url')},{cookie:cookie+'; '+cookie}];
    for(const headers of outsiders) {
      const result=await fetch(base+path,{headers:headers as Record<string,string>});
      expect(result.status).toBe(404);
      expect(await result.json()).toEqual({error:'Party not found.'});
      expect(result.headers.has('set-cookie')).toBe(false);
    }
    const missing=await fetch(base+'/api/parties/'+'fd'.repeat(24),{headers:{cookie}});
    expect(await missing.json()).toEqual({error:'Party not found.'});
    expect((await fetch(base+path+'/launch',{method:'POST',headers:{origin:base,cookie}})).status).toBe(404);
    expect((await fetch(base+path+'?unexpected=1',{headers:{cookie}})).status).toBe(404);
    const second=await create(base,{cookie});
    expect(second.status).toBe(201);
    expect(second.headers.has('set-cookie')).toBe(false);
    expect((await second.json()).self.id).not.toBe(projected.self.id);
    await close(current.server);
    current=await host(dir,Buffer.from(key));
    const restored=await fetch(current.base+path,{headers:{cookie}});
    expect(restored.status).toBe(200);
    expect(await restored.json()).toEqual(projected);
    expect(restored.headers.has('set-cookie')).toBe(false);
    expect(()=>localPartyHandler(dir, Buffer.alloc(32,8),'synthetic-admin')).toThrow(/does not match/);
    expect(readFileSync(join(dir,'party-identity-v1')).equals(key)).toBe(false);
    unlinkSync(join(dir,'party-identity-v1'));
    expect(()=>localPartyHandler(dir,key,'synthetic-admin')).toThrow(/unavailable/);
  }finally{await close(current.server);rmSync(dir,{recursive:true,force:true});}
});

test('creation requires exact browser origin, direct loopback, and a narrow body',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-party-boundary-'));
  const {server,base}=await host(dir,key);
  try{
    const available=await fetch(base+'/api/parties');
    expect(available.status).toBe(204);
    expect(available.headers.get('cache-control')).toBe('no-store');
    expect(available.headers.has('set-cookie')).toBe(false);
    expect(await available.text()).toBe('');
    expect((await fetch(base+'/api/parties',{headers:{origin:'https://example.test'}})).status).toBe(404);
    expect((await fetch(base+'/api/parties',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status).toBe(404);
    expect((await create(base,{origin:'https://example.test'})).status).toBe(404);
    expect((await create(base,{'x-forwarded-host':'127.0.0.1'})).status).toBe(404);
    expect((await create(base,{'content-type':'text/plain'})).status).toBe(415);
    expect((await create(base,{}, {name:'Host',role:'player',memberId:'claimed-id'})).status).toBe(400);
    expect((await create(base,{cookie:'ot_session=bad'})).status).toBe(400);
    expect(readdirSync(join(dir,'parties'))).toEqual([]);
  }finally{await close(server);rmSync(dir,{recursive:true,force:true});}
});

test('private party members can vote and ready, and host transfer invalidates old invitations and stale commands',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-party-commands-'));
  const {server,base}=await host(dir,key);
  const post=(path:string,data:object,cookie?:string)=>fetch(base+path,{
    method:'POST',headers:{origin:base,'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data),
  });
  const session=(res:Response)=>res.headers.get('set-cookie')!.split(';',1)[0]!;
  try{
    const created=await create(base);
    const original=await created.json();
    const hostCookie=session(created), path='/api/parties/'+original.id;
    const invitation=await post(path+'/invite',{},hostCookie);
    expect(invitation.status).toBe(201);
    const {invite}=await invitation.json();
    const joined=await post(path+'/join',{invite,name:'Friend',role:'player'});
    expect(joined.status).toBe(200);
    const guestCookie=session(joined), guest=await joined.json();
    const command=(data:object,cookie=guestCookie)=>post(path+'/command',data,cookie);
    const epoch=guest.epoch;
    expect((await command({type:'vote',epoch,version:0,gameId:'mosaic',actorId:original.hostId})).status).toBe(400);
    expect((await command({type:'vote',epoch,version:0,gameId:'mosaic'},'ot_session='+Buffer.alloc(32,27).toString('base64url'))).status).toBe(404);
    const voted=await command({type:'vote',epoch,version:0,gameId:'mosaic'});
    expect(voted.status).toBe(200);
    expect((await voted.json()).self.vote).toBe('mosaic');
    const ready=await command({type:'ready',epoch,version:0,ready:true});
    expect(ready.status).toBe(200);
    expect((await ready.json()).members[1].ready).toBe(true);
    const hostView=await (await fetch(base+path,{headers:{cookie:hostCookie}})).json();
    expect(hostView.self.vote).toBeNull();
    expect(hostView.members[1]).not.toHaveProperty('vote');
    expect(hostView.tally).toContainEqual({gameId:'mosaic',votes:1});
    expect((await command({type:'launch',epoch,revision:hostView.revision,requestId:'synthetic'},hostCookie)).status).toBe(400);
    expect((await command({type:'transfer-host',epoch,memberId:guest.self.id})).status).toBe(409);
    const transfer=await command({type:'transfer-host',epoch,memberId:guest.self.id},hostCookie);
    expect(transfer.status).toBe(200);
    const moved=await transfer.json();
    expect(moved.hostId).toBe(guest.self.id);
    expect(moved.members.every((member:{ready:boolean})=>!member.ready)).toBe(true);
    expect((await command({type:'ready',epoch,version:0,ready:true})).status).toBe(409);
    expect((await post(path+'/invite',{},hostCookie)).status).toBe(404);
    expect((await post(path+'/join',{invite,name:'Late',role:'spectator'})).status).toBe(404);
    expect((await command({type:'leave',epoch:moved.epoch},hostCookie)).status).toBe(204);
    expect((await fetch(base+path,{headers:{cookie:hostCookie}})).status).toBe(404);
    const active=await (await fetch(base+path,{headers:{cookie:guestCookie}})).json();
    expect(active.members).toHaveLength(1);
    expect((await command({type:'dissolve',epoch:active.epoch})).status).toBe(204);
    expect((await fetch(base+path,{headers:{cookie:guestCookie}})).status).toBe(404);
  }finally{await close(server);rmSync(dir,{recursive:true,force:true});}
});

test('resolvePartyIdentityKey persists a dedicated private key and refuses unsafe fallbacks',()=>{
  const adminKey=Buffer.alloc(32,9).toString('base64url');
  const dir=mkdtempSync(join(tmpdir(),'ot-party-key-'));
  try{
    expect(resolvePartyIdentityKey(dir,adminKey,{disabled:true})).toBeNull();
    expect(readdirSync(dir)).toEqual([]);
    const generated=resolvePartyIdentityKey(dir,adminKey,{disabled:false})!;
    expect(generated.length).toBe(32);
    expect(lstatSync(join(dir,'party-identity-key')).mode&0o777).toBe(0o600);
    expect(resolvePartyIdentityKey(dir,adminKey,{disabled:false})!.equals(generated)).toBe(true);
    const sameAdmin=Buffer.from(adminKey,'base64url');
    expect(()=>localPartyHandler(dir,sameAdmin,adminKey)).toThrow(/identity key/);
    const externalDir=mkdtempSync(join(tmpdir(),'ot-party-ext-'));
    try{
      writeFileSync(join(externalDir,'party-identity-v1'),Buffer.alloc(32,5),{mode:0o600});
      expect(()=>resolvePartyIdentityKey(externalDir,adminKey,{disabled:false})).toThrow(/OPENTAVERNS_PARTY_IDENTITY_KEY/);
    }finally{rmSync(externalDir,{recursive:true,force:true});}
    expect(()=>resolvePartyIdentityKey(dir,adminKey,{disabled:false,configuredKey:'short'})).toThrow(/32-byte/);
    const symlink=join(dir,'bad');
    chmodSync(join(dir,'party-identity-key'),0o600);
    expect(symlink).toBeTruthy();
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('privatePartyOrigin permits loopback and private LAN origins while blocking proxies and public hosts',()=>{
  const makeReq=(socket:{remoteAddress?:string;localAddress?:string;localPort?:number},headers:Record<string,string>)=>
    ({socket:socket as Socket,headers}) as unknown as IncomingMessage;
  const prodOrigin=privatePartyOrigin(false);
  const devOrigin=privatePartyOrigin(true);
  expect(prodOrigin(makeReq({remoteAddress:'127.0.0.1',localAddress:'127.0.0.1',localPort:3000},{host:'127.0.0.1:3000'}))).toBe('http://127.0.0.1:3000');
  expect(prodOrigin(makeReq({remoteAddress:'::ffff:127.0.0.1',localAddress:'::ffff:127.0.0.1',localPort:3000},{host:'localhost:3000'}))).toBe('http://localhost:3000');
  expect(prodOrigin(makeReq({remoteAddress:'::1',localAddress:'::1',localPort:3000},{host:'[::1]:3000','sec-fetch-site':'same-origin'}))).toBe('http://[::1]:3000');
  expect(prodOrigin(makeReq({remoteAddress:'192.168.1.42',localAddress:'192.168.1.10',localPort:3000},{host:'192.168.1.10:3000'}))).toBe('http://192.168.1.10:3000');
  expect(prodOrigin(makeReq({remoteAddress:'10.0.0.8',localAddress:'10.0.0.2',localPort:3000},{host:'clubbox.local:3000'}))).toBe('http://clubbox.local:3000');
  expect(prodOrigin(makeReq({remoteAddress:'203.0.113.5',localAddress:'192.168.1.10',localPort:3000},{host:'192.168.1.10:3000'}))).toBeUndefined();
  expect(prodOrigin(makeReq({remoteAddress:'192.168.1.42',localAddress:'192.168.1.10',localPort:3000},{host:'evil.example:3000'}))).toBeUndefined();
  expect(prodOrigin(makeReq({remoteAddress:'127.0.0.1',localAddress:'127.0.0.1',localPort:3000},{host:'127.0.0.1:3000','x-forwarded-host':'localhost:5173'}))).toBeUndefined();
  expect(prodOrigin(makeReq({remoteAddress:'127.0.0.1',localAddress:'127.0.0.1',localPort:3000},{host:'127.0.0.1:3000','sec-fetch-site':'cross-site'}))).toBeUndefined();
  expect(devOrigin(makeReq({remoteAddress:'127.0.0.1',localAddress:'127.0.0.1',localPort:3000},{host:'localhost:3000','x-forwarded-host':'localhost:5173','x-forwarded-proto':'http','x-forwarded-port':'5173','x-forwarded-for':'127.0.0.1'}))).toBe('http://localhost:5173');
  expect(devOrigin(makeReq({remoteAddress:'127.0.0.1',localAddress:'127.0.0.1',localPort:3000},{host:'localhost:3000','x-forwarded-host':'localhost:3000'}))).toBeUndefined();
  expect(devOrigin(makeReq({remoteAddress:'127.0.0.1',localAddress:'127.0.0.1',localPort:3000},{host:'localhost:3000','x-forwarded-host':'evil.example','x-forwarded-proto':'http','x-forwarded-port':'5173','x-forwarded-for':'127.0.0.1'}))).toBeUndefined();
});
