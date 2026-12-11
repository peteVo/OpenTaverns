import {createServer,type IncomingMessage,type Server} from 'node:http';
import {mkdtempSync,readFileSync,readdirSync,rmSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,test} from 'vitest';
import {localPartyHandler,readPartyPreviewKey} from './party-http';

const encoded=Buffer.alloc(32,3).toString('base64url');
const key=readPartyPreviewKey(true,'1',encoded)!;
async function body(req:IncomingMessage){
  let raw='';
  for await(const part of req)raw+=part;
  return JSON.parse(raw) as unknown;
}
async function host(dir:string,identity:Buffer|null) {
  const handler=localPartyHandler(dir,identity,'synthetic-admin-not-an-identity-key');
  const server=createServer((req,res)=>{void handler(req,res,new URL(req.url??'/','http://127.0.0.1'),body);});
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
    for(const suffix of ['/join','/launch'])expect((await fetch(base+path+suffix,{method:'POST',headers:{origin:base,cookie}})).status).toBe(404);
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
    expect((await fetch(base+'/api/parties',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status).toBe(404);
    expect((await create(base,{origin:'https://example.test'})).status).toBe(404);
    expect((await create(base,{'x-forwarded-host':'127.0.0.1'})).status).toBe(404);
    expect((await create(base,{'content-type':'text/plain'})).status).toBe(415);
    expect((await create(base,{}, {name:'Host',role:'player',memberId:'claimed-id'})).status).toBe(400);
    expect((await create(base,{cookie:'ot_session=bad'})).status).toBe(400);
    expect(readdirSync(join(dir,'parties'))).toEqual([]);
  }finally{await close(server);rmSync(dir,{recursive:true,force:true});}
});
