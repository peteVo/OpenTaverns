import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it,vi} from 'vitest';
import {createClubAccountData} from './club-account-data.js';
import {TableStore} from './storage.js';
import {createClubAccountHttp} from './club-account-http.js';
import {ClubIdentityStore} from './club-identity-store.js';
import {createClubOidcProvider,createClubOidcRevocationProvider} from './club-oidc-provider.js';
import {CLUB_REVOCATION_CONFIRM_MS,createClubSessionReauth} from './club-session-reauth.js';
import {ClubSessionStore} from './club-session-store.js';

const issuer='https://issuer.example',origin='https://club.example',base='/api/club/account';
const pins={issuer,callbackUrl:origin+base+'/callback',clientId:'synthetic-club',
 authorizationEndpoint:issuer+'/authorize',tokenEndpoint:issuer+'/token',jwksUri:issuer+'/keys'};
const key=generateKeyPairSync('rsa',{modulusLength:2048}),other=generateKeyPairSync('rsa',{modulusLength:2048});
const pub={...key.publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
const b64=(o:object)=>Buffer.from(JSON.stringify(o)).toString('base64url');
function fixture(options:{claims?:Record<string,unknown>;wrongKey?:boolean;tokenResponse?:()=>Response;jwksResponse?:()=>Response;reauth?:boolean;authTime?:(now:number)=>number}={}){
 const path=base+(options.reauth?'/revoke/callback':'/callback');
 const selected={...pins,callbackUrl:origin+path};
 let auth:URL;
 const calls:string[]=[];
 const transport=vi.fn(async(url:string,init:RequestInit)=>{
  calls.push(init.method+' '+url);
  expect(init.redirect).toBe('error');expect(init.credentials).toBe('omit');expect(init.signal).toBeInstanceOf(AbortSignal);
  if(url===pins.tokenEndpoint&&init.method==='POST'){
   const body=init.body as URLSearchParams;
   expect(body.get('client_id')).toBe(pins.clientId);expect(body.get('code')).toBe('test-code');
   expect(body.get('grant_type')).toBe('authorization_code');expect(body.get('redirect_uri')).toBe(selected.callbackUrl);
   expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url')).toBe(auth.searchParams.get('code_challenge'));
   if(options.tokenResponse)return options.tokenResponse();
   const now=Math.floor(Date.now()/1000);
   const payload=b64({alg:'RS256',kid:'fixture'})+'.'+b64({iss:issuer,aud:pins.clientId,sub:'synthetic-private-sub',
    exp:now+60,iat:now,auth_time:options.authTime?.(now),nonce:auth.searchParams.get('nonce'),email:'not-for-storage@example.invalid',...options.claims});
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
 const revocation=options.reauth?createClubOidcRevocationProvider(selected,transport):undefined;
 const start=(location:string,cookieHeader:string)=>{
  auth=new URL(location);const cookie=cookieHeader.split(';',1)[0]!;
  const params=new URLSearchParams({iss:issuer,state:auth.searchParams.get('state')!,code:'test-code'});
  return {target:path+'?'+params,cookie};
 };
 const begin=()=>{const r=provider.begin()!;return start(r.location,r.setCookie);};
 return {provider,revocation,calls,start,begin};
}
async function accountRequest(handle:NonNullable<ReturnType<typeof createClubAccountHttp>>,url:string,method:string,headers:Record<string,string>={},encrypted=true,rawHeaders:string[]=[]){
 const out:Record<string,string|string[]>={};
 const res={statusCode:0,setHeader:(k:string,v:string|string[])=>{out[k]=v;},end:vi.fn()};
 await handle({url,method,headers:{host:'club.example',...headers},rawHeaders,socket:{encrypted}} as unknown as IncomingMessage,res as unknown as ServerResponse);
 return {status:res.statusCode,out,body:res.end.mock.calls[0]?.[0]};
}
it('uses exact synthetic endpoints and real RS256, nonce, S256 and state checks through the account entry point',async()=>{
 const root=mkdtempSync(join(tmpdir(),'ot-oidc-'));
 try{
  const {provider,calls,start}=fixture();
  const keyBytes=Buffer.alloc(32,5);
  const handle=createClubAccountHttp({origin,provider,identities:new ClubIdentityStore(root,keyBytes),sessions:new ClubSessionStore(root,keyBytes)})!;
  const req=accountRequest.bind(null,handle);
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
it('reopens authenticated exports and preserves independent sign-ins through verified session revocation',async()=>{
 const root=mkdtempSync(join(tmpdir(),'ot-oidc-lifecycle-'));
 let writer:TableStore<{code:string}>|undefined;
 try{
  const open=()=>{
   writer=new TableStore(root,'synthetic-lock-admin-key-not-for-production');
   const identities=new ClubIdentityStore(root,Buffer.alloc(32,5)),sessions=new ClubSessionStore(root,Buffer.alloc(32,6));
   const alice=fixture(),bob=fixture({claims:{sub:'synthetic-other-sub'}});
   const req=(f:typeof alice,path:string,method:string,headers:Record<string,string>)=>
    accountRequest(createClubAccountHttp({origin,provider:f.provider,identities,sessions})!,path,method,headers);
   const signIn=async(f:typeof alice)=>{
    const started=await req(f,base+'/start','POST',{origin});
    expect(started.status).toBe(303);
    const flow=f.start(started.out.Location as string,(started.out['Set-Cookie'] as string[])[0]!);
    const completed=await req(f,flow.target,'GET',{cookie:flow.cookie});
    expect(completed.status).toBe(303);
    return (completed.out['Set-Cookie'] as string[]).find(value=>value.startsWith('__Host-opentaverns-club='))!.split(';')[0]!;
   };
   return {alice,bob,signIn,exportAs:(cookie:string)=>req(alice,base+'/export','POST',{origin,cookie}),
    accountData:createClubAccountData(identities,sessions)};
  };
  let local=open();
  writer!.save({code:'ABC123'});
  const guestBefore=readFileSync(join(root,'ABC123.json'));
  const current=await local.signIn(local.alice),other=await local.signIn(local.alice),unrelated=await local.signIn(local.bob);
  expect(current).not.toBe(other);
  writer!.close();
  local=open();
  const currentExport=await local.exportAs(current),unrelatedExport=await local.exportAs(unrelated);
  expect(currentExport.status).toBe(200);expect(unrelatedExport.status).toBe(200);
  expect(currentExport.out['Cache-Control']).toBe('no-store');
  const self=JSON.parse(currentExport.body),independent=JSON.parse(unrelatedExport.body);
  expect(self).toMatchObject({scope:'club-identity-and-active-sessions',linkedSignIns:1,
   sessions:[{current:true,expiresAt:expect.any(Number)},{current:false,expiresAt:expect.any(Number)}]});
  expect(independent.account).not.toBe(self.account);
  for(const value of [current,other,unrelated])expect(currentExport.body).not.toContain(value.split('=')[1]);
  expect(currentExport.body).not.toContain(independent.account);
  const proof=async(f:typeof local.alice)=>{
   const flow=f.begin(),checked=await f.provider.complete(flow.target,flow.cookie);
   expect(checked.proof).not.toBeNull();
   expect(await f.provider.complete(flow.target,flow.cookie)).toEqual({proof:null});
   return checked.proof!;
  };
  // Exercise the trusted service only. No reauthentication/revocation route is mounted.
  const token=current.split('=')[1]!;
  expect(local.accountData.revokeSessions(token,await proof(local.bob),'all')).toBeNull();
  expect((await local.exportAs(other)).status).toBe(200);
  expect(local.accountData.revokeSessions(token,await proof(local.alice),'others')).toEqual({removed:1,currentSignedOut:false});
  writer!.close();local=open();
  expect((await local.exportAs(other)).status).toBe(401);
  expect(JSON.parse((await local.exportAs(current)).body)).toEqual({...self,sessions:self.sessions.slice(0,1)});
  expect(local.accountData.revokeSessions(token,await proof(local.alice),'all')).toEqual({removed:1,currentSignedOut:true});
  writer!.close();local=open();
  expect((await local.exportAs(current)).status).toBe(401);
  expect((await local.exportAs(other)).status).toBe(401);
  expect(JSON.parse((await local.exportAs(unrelated)).body)).toEqual(independent);
  expect(readFileSync(join(root,'ABC123.json'))).toEqual(guestBefore);
  const newSignIn=await local.signIn(local.alice);
  expect(JSON.parse((await local.exportAs(newSignIn)).body).account).toBe(self.account);
 }finally{writer?.close();rmSync(root,{recursive:true,force:true});}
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

function revocationFixture(options:Parameters<typeof fixture>[0]={},clock:()=>number=Date.now){
 const root=mkdtempSync(join(tmpdir(),'ot-reauth-'));
 const writer=new TableStore(root,'synthetic-lock-admin-key-not-for-production');
 const identities=new ClubIdentityStore(root,Buffer.alloc(32,5)),sessions=new ClubSessionStore(root,Buffer.alloc(32,6));
 const alice=identities.create({issuer,subject:'synthetic-private-sub'})!;
 const bob=identities.create({issuer,subject:'synthetic-other-sub'})!;
 const session=sessions.issue(alice).token,other=sessions.issue(alice).token,unrelated=sessions.issue(bob).token;
 const f=fixture({reauth:true,authTime:now=>now,...options});
 const reauth=createClubSessionReauth(identities,sessions,f.revocation!,clock);
 const start=(scope:'others'|'all'='others')=>{
  const began=reauth.begin(session,scope)!;
  return {...f.start(began.location,began.setCookie),...began};
 };
 return {root,close:()=>{writer.close();rmSync(root,{recursive:true,force:true});},f,identities,sessions,reauth,start,session,other,unrelated};
}

it('reauthenticates in the originating browser and revokes only after a one-use confirmation of the original scope',async()=>{
 const x=revocationFixture();
 try{
  const {f,reauth,session,other,unrelated,sessions}=x;
  const before=readFileSync(join(x.root,'club-sessions-v1.json'));
  expect(reauth.begin('not-a-session','all')).toBeNull();
  const first=x.start(),url=new URL(first.location);
  expect(url.searchParams.get('prompt')).toBe('login');expect(url.searchParams.get('max_age')).toBe('0');
  expect(url.searchParams.get('redirect_uri')).toBe(origin+base+'/revoke/callback');
  expect(first.setCookie).toMatch(/^__Host-opentaverns-club-revoke-flow=.*; Path=\/; Secure; HttpOnly; SameSite=Lax;/);
  const alternate=f.revocation!.begin('1'.repeat(64),'all')!.setCookie.split(';')[0]!;
  expect((await reauth.complete(session,first.target,alternate)).confirmation).toBeNull();
  expect((await reauth.complete(other,first.target,first.cookie)).confirmation).toBeNull();
  expect((await reauth.complete(session,first.target,first.cookie+'; '+first.cookie)).confirmation).toBeNull();
  expect(await f.provider.complete(first.target,first.cookie)).toEqual({proof:null});
  expect(f.calls).toHaveLength(0);
  const {confirmation,clearCookie}=await reauth.complete(session,first.target,first.cookie);
  expect(confirmation?.scope).toBe('others');expect(clearCookie).toContain('Max-Age=0');
  expect((await reauth.complete(session,first.target,first.cookie)).confirmation).toBeNull();
  const ticket=confirmation!.ticket;
  expect(reauth.confirm(session,ticket,'all')).toBeNull();
  expect(reauth.confirm(other,ticket,'others')).toBeNull();
  expect(readFileSync(join(x.root,'club-sessions-v1.json'))).toEqual(before);
  expect(reauth.confirm(session,ticket,'others')).toEqual({removed:1,currentSignedOut:false});
  expect(reauth.confirm(session,ticket,'others')).toBeNull();
  expect(sessions.resolve(other)).toBeNull();
  expect(sessions.resolve(session)).not.toBeNull();
  const second=x.start('all'),all=(await reauth.complete(session,second.target,second.cookie)).confirmation!;
  expect(reauth.confirm(session,all.ticket,'all')).toEqual({removed:1,currentSignedOut:true});
  const reopened=new ClubSessionStore(x.root,Buffer.alloc(32,6));
  expect(reopened.resolve(session)).toBeNull();
  expect(reopened.resolve(unrelated)).not.toBeNull();
 }finally{x.close();}
});

it.each([
 ['missing authentication time despite fresh issuance',{authTime:undefined}],
 ['earlier authentication',{authTime:(now:number)=>now-20}],
 ['future authentication',{authTime:(now:number)=>now+5}],
 ['fractional authentication',{authTime:(now:number)=>now-.5}],
 ['unbound subject',{claims:{sub:'unknown-private-subject'}}],
 ['wrong account',{claims:{sub:'synthetic-other-sub'}}],
 ['invalid signature',{wrongKey:true}],
] as const)('does not prepare revocation for %s',async(_name,options)=>{
 const x=revocationFixture(options);
 try{
  const before=readFileSync(join(x.root,'club-sessions-v1.json')),flow=x.start('all');
  expect((await x.reauth.complete(x.session,flow.target,flow.cookie)).confirmation).toBeNull();
  expect(readFileSync(join(x.root,'club-sessions-v1.json'))).toEqual(before);
 }finally{x.close();}
});

it('expires confirmations at the exact boundary, drops them on restart, and rechecks the live session',async()=>{
 let now=Date.now();
 const x=revocationFixture({},()=>now);
 try{
  async function prepare(){
   const flow=x.start(),done=await x.reauth.complete(x.session,flow.target,flow.cookie);
   expect(done.confirmation).not.toBeNull();return done.confirmation!.ticket;
  }
  const expired=await prepare();
  now+=CLUB_REVOCATION_CONFIRM_MS;
  expect(x.reauth.confirm(x.session,expired,'others')).toBeNull();
  const ticket=await prepare();
  const fresh=createClubSessionReauth(x.identities,x.sessions,x.f.revocation!,()=>now);
  expect(fresh.confirm(x.session,ticket,'others')).toBeNull();
  expect(x.sessions.revokeSelf(x.session)).toBe(true);
  expect(x.reauth.confirm(x.session,ticket,'others')).toBeNull();
  expect(x.sessions.resolve(x.other)).not.toBeNull();
 }finally{x.close();}
});

it('accepts a signed authentication after the flow starts but still refuses a confirmation at the flow deadline',async()=>{
 vi.useFakeTimers({toFake:['Date']});
 vi.setSystemTime(new Date('2026-12-14T08:30:00Z'));
 const x=revocationFixture({authTime:now=>now-3});
 try{
  const flow=x.start();
  vi.setSystemTime(new Date('2026-12-14T08:34:59Z'));
  const accepted=(await x.reauth.complete(x.session,flow.target,flow.cookie)).confirmation;
  expect(accepted).not.toBeNull();
  vi.setSystemTime(new Date('2026-12-14T08:35:00Z'));
  expect(x.reauth.confirm(x.session,accepted!.ticket,'others')).toBeNull();
  expect(x.sessions.resolve(x.other)).not.toBeNull();
 }finally{x.close();vi.useRealTimers();}
});

it('does not expose revocation through the existing account adapter',async()=>{
 const x=revocationFixture();
 try{
  const handle=createClubAccountHttp({origin,provider:x.f.provider,identities:x.identities,sessions:x.sessions})!;
  const cookie='__Host-opentaverns-club='+x.session;
  for(const [suffix,method] of [['/revoke/others/start','POST'],['/revoke/callback?code=unused','GET'],['/revoke/all/confirm','POST']]){
   const res=await accountRequest(handle,base+suffix,method!,{origin,cookie});
   expect(res.status).toBe(404);
  }
  expect(x.f.calls).toHaveLength(0);
  expect(x.sessions.resolve(x.other)).not.toBeNull();
 }finally{x.close();}
});


it('prepares HTTPS revocation without changing sessions and requires an explicit scoped POST',async()=>{
 const x=revocationFixture();
 try{
  const {f,identities,sessions,session,other,unrelated}=x;
  const handle=createClubAccountHttp({origin,provider:f.provider,revocation:f.revocation,identities,sessions})!;
  const root=base+'/revoke';
  const user='__Host-opentaverns-club='+session, different='__Host-opentaverns-club='+other;
  const cookiePrefix='__Host-opentaverns-club-revoke-confirm=';
  const action=(path:string,cookie=user,headers:Record<string,string>={},encrypted=true)=>
   accountRequest(handle,root+path,'POST',{origin,cookie,...headers},encrypted);
  const begin=async(scope:'others'|'all')=>{
   const opened=await action('/'+scope+'/start');
   expect(opened.status).toBe(303);
   expect(opened.out['Set-Cookie']?.[1]).toContain(cookiePrefix+';');
   const flow=f.start(String(opened.out.Location),opened.out['Set-Cookie']![0]!);
   const completed=await accountRequest(handle,flow.target,'GET',{cookie:user+'; '+flow.cookie});
   expect(completed.status).toBe(200);
   expect(completed.out).toMatchObject({'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
    'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
   expect(completed.out.Location).toBeUndefined();
   expect(JSON.parse(completed.body)).toEqual({scope,confirmationRequired:true});
   const proof=(completed.out['Set-Cookie'] as string[]).find(c=>c.startsWith(cookiePrefix))!;
   expect(proof).toMatch(/^[^=]+=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=60$/);
   const value=proof.split(';')[0]!;
   expect(completed.body).not.toContain(value.slice(cookiePrefix.length));
   expect(sessions.resolve(session)).not.toBeNull();
   return value;
  };
  expect((await action('/others/start',user,{origin:'https://other.invalid'})).status).toBe(403);
  expect((await action('/others/start',user,{},false)).status).toBe(403);
  expect((await action('/others/start','guest=active')).status).toBe(401);
  expect(f.calls).toHaveLength(0);
  const others=await begin('others'), both=user+'; '+others;
  expect(sessions.resolve(other)).not.toBeNull();
  expect((await accountRequest(handle,root+'/others/confirm','GET',{cookie:both})).status).toBe(404);
  expect((await action('/others/confirm',both,{origin:'https://other.invalid'})).status).toBe(403);
  expect((await action('/others/confirm',both,{'sec-fetch-site':'same-site'})).status).toBe(403);
  expect((await action('/others/confirm',both,{'content-length':'1'})).status).toBe(400);
  expect((await action('/others/confirm',both+'; '+others)).status).toBe(403);
  expect((await action('/others/confirm',different+'; '+others)).status).toBe(401);
  expect((await action('/all/confirm',both)).status).toBe(401);
  expect(sessions.resolve(other)).not.toBeNull();

  const revoked=await action('/others/confirm',both);
  expect(JSON.parse(revoked.body)).toEqual({removed:1,currentSignedOut:false});
  expect(revoked.out['Set-Cookie']).toEqual([cookiePrefix+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0']);
  expect(sessions.resolve(other)).toBeNull();
  expect(sessions.resolve(unrelated)).not.toBeNull();
  expect((await action('/others/confirm',both)).status).toBe(401);
  const all=await begin('all');
  const loggedOut=await action('/all/confirm',user+'; '+all);
  expect(JSON.parse(loggedOut.body)).toEqual({removed:1,currentSignedOut:true});
  expect(loggedOut.out['Set-Cookie']?.[1]).toMatch(/^__Host-opentaverns-club=;.*Max-Age=0$/);
  expect(sessions.resolve(session)).toBeNull();
  expect(sessions.resolve(unrelated)).not.toBeNull();
 }finally{x.close();}
});
