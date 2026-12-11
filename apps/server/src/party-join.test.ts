import {createServer,type IncomingMessage} from 'node:http';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,test} from 'vitest';
import {localPartyHandler} from './party-http';
import {maxPartyInviteSeconds} from './party-invite';

const key=Buffer.alloc(32,23);
async function body(req:IncomingMessage){
  let raw='';
  for await(const part of req)raw+=part;
  return JSON.parse(raw) as unknown;
}
async function start(dir:string){
  let now=Math.floor(Date.now()/1000);
  const handler=localPartyHandler(dir,key,'synthetic-admin-only',()=>now);
  const server=createServer((req,res)=>{void handler(req,res,new URL(req.url??'/','http://127.0.0.1'),body);});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address();
  if(!address||typeof address==='string')throw Error('Missing local port.');
  const base='http://127.0.0.1:'+address.port;
  return {
    setTime:(epochSeconds:number)=>{now=epochSeconds;},
    post:(path:string,data:unknown,cookie='',origin=base)=>fetch(base+path,{method:'POST',
      headers:{'content-type':'application/json',origin,...(cookie?{cookie}:{})},body:JSON.stringify(data)}),
    stop:()=>new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve())),
  };
}
async function withParty(run:(s:Awaited<ReturnType<typeof start>>,dir:string,path:string,host:string,restart:()=>Promise<Awaited<ReturnType<typeof start>>>)=>Promise<void>){
  const dir=mkdtempSync(join(tmpdir(),'ot-invite-'));
  let s=await start(dir);
  const restart=async()=>{await s.stop();s=await start(dir);return s;};
  try{
    const r=await s.post('/api/parties',{name:'Host',role:'player'});
    expect(r.status).toBe(201);
    const cookie=r.headers.get('set-cookie')!.split(';')[0]!;
    const path='/api/parties/'+(await r.json()).id;
    await run(s,dir,path,cookie,restart);
  }finally{await s.stop();rmSync(dir,{recursive:true,force:true});}
}
const admission=(invite:string,name='Guest',role='player')=>({invite,name,role});
const noCredential=(r:Response,status:number)=>{
  expect(r.status).toBe(status);
  expect(r.headers.has('set-cookie')).toBe(false);
};

test('a guest can join, retry and reopen without changing the saved identity or roster role',async()=>{
  await withParty(async(s,dir,path,host,restart)=>{
    const issued=await s.post(path+'/invite',{},host);
    expect(issued.status).toBe(201);
    expect(issued.headers.get('cache-control')).toBe('no-store');
    const {invite,expiresAt}=await issued.json();
    expect(typeof invite).toBe('string');
    expect(expiresAt).toBeGreaterThan(Math.floor(Date.now()/1000));
    expect(expiresAt).toBeLessThanOrEqual(Math.floor(Date.now()/1000)+maxPartyInviteSeconds);
    const guest=await s.post(path+'/join',admission(invite));
    expect(guest.status).toBe(200);
    const cookie=guest.headers.get('set-cookie')!.split(';')[0]!;
    expect(cookie).toMatch(/^ot_session=[a-zA-Z0-9_-]{43}$/);
    const projected=await guest.json();
    expect(projected.members).toHaveLength(2);
    expect(projected.self.role).toBe('player');
    const duplicate=await s.post(path+'/join',admission(invite,'Changed','spectator'),cookie);
    noCredential(duplicate,200);
    expect(await duplicate.json()).toEqual(projected);
    s=await restart();
    const next=await s.post(path+'/join',admission(invite,'Watcher','spectator'));
    expect(next.status).toBe(200);
    const updated=await next.json();
    expect(updated.members).toHaveLength(3);
    expect(updated.self.role).toBe('spectator');
    const raw=readFileSync(join(dir,'parties',updated.id+'.json'),'utf8');
    for(const secret of [invite,cookie.slice('ot_session='.length),host.slice('ot_session='.length)])expect(raw).not.toContain(secret);
    expect(JSON.stringify(updated)).not.toContain(invite);
    noCredential(await s.post(path+'/launch',{},host),404);
  });
});

test('host rotation survives restart; unauthorized callers cannot issue and rejected admission never mints a cookie',async()=>{
  await withParty(async(s,_dir,path,host,restart)=>{
    noCredential(await s.post(path+'/invite',{}),404);
    noCredential(await s.post(path+'/invite',{},host,'http://invalid.example'),404);
    const first=await (await s.post(path+'/invite',{},host)).json();
    const member=await s.post(path+'/join',admission(first.invite));
    expect(member.status).toBe(200);
    const memberCookie=member.headers.get('set-cookie')!.split(';')[0]!;
    noCredential(await s.post(path+'/invite',{},memberCookie),404);
    const second=await (await s.post(path+'/invite',{},host)).json();
    expect(second.invite).not.toBe(first.invite);
    s=await restart();
    noCredential(await s.post(path+'/join',admission(first.invite)),404);
    noCredential(await s.post('/api/parties/'+'00'.repeat(24)+'/join',admission(second.invite)),404);
    noCredential(await s.post(path+'/join',{...admission(second.invite),actorId:'untrusted'}),400);
    s.setTime(second.expiresAt);
    noCredential(await s.post(path+'/join',admission(second.invite)),404);
  });
});
