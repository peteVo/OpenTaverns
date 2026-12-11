import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it,vi} from 'vitest';
import {createClubAccountHttp} from './club-account-http.js';
import {ClubIdentityStore} from './club-identity-store.js';
import {createClubOidcProvider} from './club-oidc-provider.js';
import {ClubSessionStore} from './club-session-store.js';

const issuer='https://issuer.example',origin='https://club.example',base='/api/club/account';
const pins={issuer,callbackUrl:origin+base+'/callback',clientId:'synthetic-club',
 authorizationEndpoint:issuer+'/authorize',tokenEndpoint:issuer+'/token',jwksUri:issuer+'/keys'};
const key=generateKeyPairSync('rsa',{modulusLength:2048}),other=generateKeyPairSync('rsa',{modulusLength:2048});
const pub={...key.publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
const b64=(o:object)=>Buffer.from(JSON.stringify(o)).toString('base64url');
function fixture(options:{claims?:Record<string,unknown>;wrongKey?:boolean;tokenResponse?:()=>Response;jwksResponse?:()=>Response}={}){
 let auth:URL;
 const calls:string[]=[];
 const transport=vi.fn(async(url:string,init:RequestInit)=>{
  calls.push(init.method+' '+url);
  expect(init.redirect).toBe('error');expect(init.credentials).toBe('omit');expect(init.signal).toBeInstanceOf(AbortSignal);
  if(url===pins.tokenEndpoint&&init.method==='POST'){
   const body=init.body as URLSearchParams;
   expect(body.get('client_id')).toBe(pins.clientId);expect(body.get('code')).toBe('test-code');
   expect(body.get('grant_type')).toBe('authorization_code');expect(body.get('redirect_uri')).toBe(pins.callbackUrl);
   expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url')).toBe(auth.searchParams.get('code_challenge'));
   if(options.tokenResponse)return options.tokenResponse();
   const now=Math.floor(Date.now()/1000);
   const payload=b64({alg:'RS256',kid:'fixture'})+'.'+b64({iss:issuer,aud:pins.clientId,sub:'synthetic-private-sub',
    exp:now+60,iat:now,nonce:auth.searchParams.get('nonce'),email:'not-for-storage@example.invalid',...options.claims});
   const signature=sign('RSA-SHA256',Buffer.from(payload),options.wrongKey?other.privateKey:key.privateKey).toString('base64url');
   return Response.json({access_token:'not-for-storage-access-token',refresh_token:'not-for-storage-refresh-token',
    token_type:'Bearer',id_token:payload+'.'+signature});
  }
  if(url===pins.jwksUri&&init.method==='GET'){
   expect(init.body).toBeUndefined();return options.jwksResponse?.()??Response.json({keys:[pub]});
  }
  throw Error('Unexpected synthetic transport destination.');
 });
 const provider=createClubOidcProvider(pins,transport);
 const start=(location:string,cookieHeader:string)=>{
  auth=new URL(location);const cookie=cookieHeader.split(';',1)[0]!;
  const params=new URLSearchParams({iss:issuer,state:auth.searchParams.get('state')!,code:'test-code'});
  return {target:base+'/callback?'+params,cookie};
 };
 const begin=()=>{const r=provider.begin()!;return start(r.location,r.setCookie);};
 return {provider,calls,start,begin};
}
it('uses exact synthetic endpoints and real RS256, nonce, S256 and state checks through the account entry point',async()=>{
 const root=mkdtempSync(join(tmpdir(),'ot-oidc-'));
 try{
  const {provider,calls,start}=fixture();
  const keyBytes=Buffer.alloc(32,5);
  const handle=createClubAccountHttp({origin,provider,identities:new ClubIdentityStore(root,keyBytes),sessions:new ClubSessionStore(root,keyBytes)})!;
  async function req(url:string,method:string,headers:Record<string,string>={},encrypted=true,rawHeaders:string[]=[]){
   const out:Record<string,string|string[]>={};
   const res={statusCode:0,setHeader:(k:string,v:string|string[])=>{out[k]=v;},end:vi.fn()};
   await handle({url,method,headers:{host:'club.example',...headers},rawHeaders,socket:{encrypted}} as unknown as IncomingMessage,res as unknown as ServerResponse);
   return {status:res.statusCode,out,body:res.end.mock.calls[0]?.[0]};
  }
  expect((await req(base+'/start','GET',{origin})).status).toBe(404);
  expect((await req(base+'/start','POST')).status).toBe(403);
  expect((await req(base+'/start','POST',{origin},false)).status).toBe(403);
  expect((await req(base+'/start','POST',{origin},true,['Host','club.example','Host','club.example'])).status).toBe(403);
  const began=await req(base+'/start','POST',{origin});
  expect(began.status).toBe(303);
  const auth=new URL(began.out.Location as string);
  expect(auth.origin+auth.pathname).toBe(pins.authorizationEndpoint);
  expect(auth.searchParams.get('scope')).toBe('openid');expect(auth.searchParams.get('code_challenge_method')).toBe('S256');
  const {cookie,target}=start(auth.href,(began.out['Set-Cookie'] as string[])[0]!);
  const cb=await req(target,'GET',{cookie:'guest=keep; '+cookie});
  expect(cb.status).toBe(303);expect(cb.out.Location).toBe('/');expect(cb.body).toBe('{}');
  const cookies=cb.out['Set-Cookie'] as string[];
  expect(cookies[0]).toContain('Max-Age=0');expect(cookies[1]).toMatch(/^__Host-opentaverns-club=[a-f0-9]{64};/);
  expect(cookies.join(';')).not.toContain('guest=');expect(cb.out['Cache-Control']).toBe('no-store');
  const account=await req(base+'/self','GET',{cookie:cookies[1]!.split(';')[0]!});
  expect(account.body).toMatch(/^{"account":"[a-f0-9]{32}"}$/);
  expect((await req(target,'GET',{cookie})).status).toBe(401);
  expect(calls).toEqual(['POST '+pins.tokenEndpoint,'GET '+pins.jwksUri]);
  for(const name of readdirSync(root))expect(readFileSync(join(root,name),'utf8')).not.toMatch(/synthetic-private-sub|not-for-storage|issuer\.example|test-code/);
 }finally{rmSync(root,{recursive:true,force:true});}
});
it.each([
 ['signature',{wrongKey:true}],['issuer',{claims:{iss:'https://different.example'}}],['audience',{claims:{aud:'other'}}],
 ['different authorized party',{claims:{azp:'other'}}],['multiple audiences',{claims:{aud:['synthetic-club','other'],azp:'synthetic-club'}}],
 ['future issue time',{claims:{iat:4_000_000_000}}],['expired',{claims:{exp:1}}],['nonce',{claims:{nonce:'different'}}],['missing sub',{claims:{sub:''}}],
 ['redirect',{tokenResponse:()=>Response.redirect('https://different.example')}],
 ['oversized body',{tokenResponse:()=>new Response(' '.repeat(65537),{headers:{'content-type':'application/json'}})}],
 ['invalid keyset',{jwksResponse:()=>Response.json({keys:[]})}],
] as const)('rejects invalid %s and permanently consumes the matching transaction',async(_name,options)=>{
 const f=fixture(options),{target,cookie}=f.begin();const first=await f.provider.complete(target,cookie);
 expect(first.proof).toBeNull();expect(first.clearCookie).toContain('Max-Age=0');
 const calls=f.calls.length;expect(calls).toBeGreaterThan(0);
 expect(await f.provider.complete(target,cookie)).toEqual({proof:null});expect(f.calls).toHaveLength(calls);
});
it('rejects ambiguous callbacks, wrong browser, unexpected response fields and incorrect issuer without token exchange',async()=>{
 const f=fixture(),{target,cookie}=f.begin(),other=f.begin();
 for(const [path,cookies] of [[target+'&code=other',cookie],[target+'&state=other',cookie],[target+'&extra=x',cookie],
  [target.replace('/callback','/./callback'),cookie],[target,cookie+'; '+cookie],[target,other.cookie],
  [target+'#x',cookie],[target.replace('state=','state=nope'),cookie]]){
  expect(await f.provider.complete(path!,cookies!)).toEqual({proof:null});
 }
 expect((await f.provider.complete(target.replace('issuer.example','different.example'),cookie)).clearCookie).toContain('Max-Age=0');
 expect(f.calls).toEqual([]);
});
it('cannot discover or use accidental/third-party endpoints via configuration',()=>{
 for(const bad of [{tokenEndpoint:'http://issuer.example/token'},{jwksUri:'https://different.example/key'},{jwksUri:pins.tokenEndpoint},
  {authorizationEndpoint:issuer+'/auth?next=x'},{callbackUrl:origin+'/other'}]){
  expect(()=>createClubOidcProvider({...pins,...bad},vi.fn())).toThrow();
 }
});

it('cancels a stalled token body even when the injected stream ignores the abort signal',async()=>{
 const ac=new AbortController(),cancel=vi.fn();
 const timeout=vi.spyOn(AbortSignal,'timeout').mockReturnValue(ac.signal);
 try{
  const f=fixture({tokenResponse:()=>new Response(new ReadableStream({
   pull(){setTimeout(()=>ac.abort(),10);return new Promise<void>(()=>{});},cancel,
  }),{headers:{'content-type':'application/json'}})});
  const {target,cookie}=f.begin();const result=await f.provider.complete(target,cookie);
  expect(result.proof).toBeNull();expect(result.clearCookie).toContain('Max-Age=0');
  expect(timeout).toHaveBeenCalledWith(5000);expect(cancel).toHaveBeenCalledOnce();
  expect(f.calls).toEqual(['POST '+pins.tokenEndpoint]);
 }finally{timeout.mockRestore();}
});
it('bounds concurrent code exchanges while rejecting duplicate or unconsumed authority',async()=>{
 const gates:Array<()=>void>=[];
 const provider=createClubOidcProvider(pins,()=>new Promise(resolve=>gates.push(()=>resolve(Response.json({})))));
 function exchange(){
  const start=provider.begin()!,auth=new URL(start.location);
  const target=base+'/callback?'+new URLSearchParams({iss:issuer,code:'synthetic',state:auth.searchParams.get('state')!});
  return provider.complete(target,start.setCookie.split(';')[0]!);
 }
 const pending=Array.from({length:8},exchange);
 expect((await exchange()).proof).toBeNull();
 await vi.waitFor(()=>expect(gates.length).toBe(8));
 for(const finish of gates)finish();
 expect((await Promise.all(pending)).every(x=>x.proof===null)).toBe(true);
 const last=exchange();await vi.waitFor(()=>expect(gates.length).toBe(9));gates[8]!();
 expect((await last).proof).toBeNull();
});
