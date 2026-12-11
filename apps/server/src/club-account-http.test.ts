import type {IncomingMessage,ServerResponse} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {createClubAccountHttp} from './club-account-http.js';
import {ClubIdentityStore} from './club-identity-store.js';
import {ClubSessionStore} from './club-session-store.js';

const origin='https://club.example',host='club.example',prefix='/api/club/account';
const key=Buffer.alloc(32,42),subject={issuer:'synthetic',subject:'verified-user'};
const callback=vi.fn(async(target:string)=>({proof:target===prefix+'/callback?verified'?subject:null}));
const provider={origin,begin:()=>null,complete:callback};
let root:string;
function handler(){return createClubAccountHttp({origin,provider,identities:new ClubIdentityStore(root,key),sessions:new ClubSessionStore(root,key)})!;}
beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'ot-account-'));callback.mockClear();});
afterEach(()=>rmSync(root,{recursive:true,force:true}));
async function request(handle:ReturnType<typeof handler>,path:string,method='GET',headers:Record<string,string>={}){
 const output:Record<string,string[]>={};
 let body='';
 const res={statusCode:0,setHeader:(k:string,v:string|string[])=>{output[k]=Array.isArray(v)?v:[v];},end:(b:string)=>{body=b;}};
 const handled=await handle({url:path,method,headers:{host,...headers},socket:{encrypted:true}} as unknown as IncomingMessage,res as unknown as ServerResponse);
 return {handled,status:res.statusCode,body,headers:output};
}
it('has no account route by default and leaves guest endpoints and cookies alone',async()=>{
 expect(createClubAccountHttp()).toBeUndefined();
 expect((await request(handler(),'/api/session','GET',{cookie:'guest=keep'})).handled).toBe(false);
 expect((await request(handler(),prefix+'/self','GET',{cookie:'guest=keep'})).status).toBe(401);
});
it('only trusts an injected verifier; redirects only to the clean fixed path, never including a bearer',async()=>{
 const handle=handler();
 expect((await request(handle,prefix+'/callback?issuer=attacker&subject=user')).status).toBe(401);
 expect((await request(handle,prefix+'/callback?verified','POST')).status).toBe(404);
 const result=await request(handle,prefix+'/callback?verified');
 expect(result.status).toBe(303);expect(result.body).toBe('{}');expect(result.headers.Location).toEqual(['/']);
 expect(result.headers['Set-Cookie']?.[0]).toMatch(/^__Host-opentaverns-club=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400$/);
 expect(result.headers['Cache-Control']).toEqual(['no-store']);
});
it('resolves after restart, rejects foreign origins and forwards, and revokes only club cookie',async()=>{
 const issued=await request(handler(),prefix+'/callback?verified');
 const club=issued.headers['Set-Cookie']![0]!.split(';')[0]!,h=handler(),cookie=club+'; guest=keep';
 expect((await request(h,prefix+'/self','GET',{cookie})).body).toMatch(/^{"account":"[a-f0-9]{32}"}$/);
 expect((await request(h,prefix+'/self','GET',{cookie,origin:'https://evil.example'})).status).toBe(403);
 expect((await request(h,prefix+'/self','GET',{cookie,'x-forwarded-host':host})).status).toBe(403);
 expect((await request(h,prefix+'/logout','POST',{cookie})).status).toBe(403);
 const logout=await request(h,prefix+'/logout','POST',{cookie,origin});
 expect(logout.headers['Set-Cookie']?.[0]).toContain('Max-Age=0');expect(logout.headers['Set-Cookie']?.[0]).not.toContain('guest');
 expect((await request(handler(),prefix+'/self','GET',{cookie})).status).toBe(401);
});
