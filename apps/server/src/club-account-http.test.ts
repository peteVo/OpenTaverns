import type {IncomingMessage,ServerResponse} from 'node:http';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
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
async function request(handle:ReturnType<typeof handler>,path:string,method='GET',headers:Record<string,string>={},
 {encrypted=true,rawHeaders}:{encrypted?:boolean;rawHeaders?:string[]}={}){
 const output:Record<string,string[]>={};
 let body='';
 const res={statusCode:0,setHeader:(k:string,v:string|string[])=>{output[k]=Array.isArray(v)?v:[v];},end:(b:string)=>{body=b;}};
 const handled=await handle({url:path,method,headers:{host,...headers},rawHeaders:rawHeaders??Object.entries({host,...headers}).flat(),socket:{encrypted}} as unknown as IncomingMessage,res as unknown as ServerResponse);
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
it('returns only fresh session-owned metadata over the exact HTTPS export, without sign-in or writes',async()=>{
 const identities=new ClubIdentityStore(root,key),sessions=new ClubSessionStore(root,key,()=>100);
 const alice=identities.create(subject),bob=identities.create({...subject,subject:'other account'});
 const aliceFirst=sessions.issue(alice),aliceOther=sessions.issue(alice),bobOnly=sessions.issue(bob);
 const h=createClubAccountHttp({origin,provider,identities,sessions})!;
 writeFileSync(join(root,'guest-synthetic'),'unchanged');
 const snapshot=()=>Object.fromEntries(readdirSync(root).map(f=>[f,readFileSync(join(root,f),'utf8')]));
 const snapshotBefore=snapshot(),path=prefix+'/export';
 const own={origin,'sec-fetch-site':'same-origin','content-length':'0',cookie:'__Host-opentaverns-club='+aliceFirst.token+'; guest=keep'};
 const exported=await request(h,path,'POST',own);
 expect(exported.status).toBe(200);
 expect(JSON.parse(exported.body)).toEqual({version:1,scope:'club-identity-and-active-sessions',account:alice,linkedSignIns:1,
  sessions:[{current:true,expiresAt:aliceFirst.expiresAt},{current:false,expiresAt:aliceOther.expiresAt}]});
 expect(exported.headers).toEqual({'Cache-Control':['no-store'],'Referrer-Policy':['no-referrer'],'Content-Type':['application/json; charset=utf-8'],
  'Cross-Origin-Resource-Policy':['same-origin'],'X-Content-Type-Options':['nosniff']});
 expect(exported.body).not.toContain(aliceFirst.token);
 expect(exported.body).not.toContain(subject.subject);
 expect(exported.body).not.toContain(bob);
 const bobExport=await request(h,path,'POST',{origin,cookie:'__Host-opentaverns-club='+bobOnly.token});
 expect(JSON.parse(bobExport.body)).toEqual({version:1,scope:'club-identity-and-active-sessions',account:bob,linkedSignIns:1,
  sessions:[{current:true,expiresAt:bobOnly.expiresAt}]});
 expect(snapshot()).toEqual(snapshotBefore);
 expect(callback).not.toHaveBeenCalled();
});
it('refuses guest, foreign, ambiguous, expired and noncanonical export requests',async()=>{
 const identities=new ClubIdentityStore(root,key);let now=100;
 const sessions=new ClubSessionStore(root,key,()=>now),alice=identities.create(subject),s=sessions.issue(alice);
 const h=createClubAccountHttp({origin,provider,identities,sessions})!;
 const path=prefix+'/export',cookie='__Host-opentaverns-club='+s.token,allowed={cookie,origin};
 for(const [headers,status] of [
  [{origin,cookie:'guest='+s.token},401],
  [{origin,cookie:'__Host-opentaverns-club='+alice},401],
  [{cookie},403],
  [{cookie,origin:'https://evil.example'},403],
  [{cookie,origin:'null'},403],
  [{...allowed,'sec-fetch-site':'same-site'},403],
  [{...allowed,'x-forwarded-host':'club.example'},403],
  [{...allowed,cookie:cookie+'; '+cookie},403],
  [{...allowed,'content-length':'1'},400],
  [{...allowed,'transfer-encoding':'chunked'},400],
 ] as const){
  const r=await request(h,path,'POST',headers);expect([r.status,r.body]).toEqual([status,'{}']);
 }
 for(const opts of [{encrypted:false},{rawHeaders:['Host',host,'Origin',origin,'origin',origin,'Cookie',cookie]},
  {rawHeaders:['Host',host,'Origin',origin,'Cookie',cookie,'cookie',cookie]}]){
  const r=await request(h,path,'POST',allowed,opts);expect([r.status,r.body]).toEqual([403,'{}']);
 }
 for(const [url,method] of [[path,'GET'],[path,'OPTIONS'],[path+'?account='+alice,'POST'],[path+'/','POST']] as const){
  const r=await request(h,url,method,allowed);expect([r.status,r.body]).toEqual([404,'{}']);
 }
 now=s.expiresAt;
 const expired=await request(h,path,'POST',allowed);expect([expired.status,expired.body]).toEqual([401,'{}']);
 expect(callback).not.toHaveBeenCalled();
});
