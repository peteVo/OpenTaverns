import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {ClubProviderTransactions,CLUB_PROVIDER_TTL_MS,MAX_CLUB_PROVIDER_TRANSACTIONS} from './club-provider-transaction.js';

const issuer='https://identity.example',callbackUrl='https://club.example/api/club/account/callback';
function setup(clock=()=>0){
 const store=new ClubProviderTransactions(issuer,callbackUrl,clock);
 const start=store.begin()!;
 const input={issuer,callbackUrl,state:start.authorization.state,browser:start.setCookie.split(';')[0]!.split('=')[1]!};
 return {store,start,input};
}
it('binds a one-shot S256 authorization-code transaction and nonce to the browser',()=>{
 const {store,start,input}=setup(),other=setup();
 expect(start.setCookie).toMatch(/^__Host-opentaverns-club-flow=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=300$/);
 expect(store.consume({...input,browser:other.input.browser})).toBeNull();
 const done=store.consume(input)!;
 expect(start.authorization).toEqual({response_type:'code',redirect_uri:callbackUrl,state:input.state,nonce:done.expectedNonce,
  code_challenge_method:'S256',code_challenge:createHash('sha256').update(done.codeVerifier,'ascii').digest('base64url')});
 expect(JSON.stringify(start.authorization)).not.toContain(done.codeVerifier);
 expect(done.clearCookie).toContain('Max-Age=0');expect(store.consume(input)).toBeNull();
});
it('pins exact issuer and callback; rejects unsafe config and never takes a redirect input',()=>{
 const {store,input}=setup();
 expect(store.consume({...input,issuer:issuer+'/'})).toBeNull();
 expect(store.consume({...input,callbackUrl:callbackUrl+'?next=https://other.example'})).toBeNull();
 expect(store.consume(input)?.redirectUri).toBe(callbackUrl);
 for(const bad of ['http://club.example','https://u@club.example/','https://club.example/#','https://club.example/?'])
  expect(()=>new ClubProviderTransactions(issuer,bad)).toThrow();
});
it('expires exactly at TTL, clears memory on restart and bounds pending capacity',()=>{
 let now=100;const {store,input}=setup(()=>now);
 expect(new ClubProviderTransactions(issuer,callbackUrl,()=>now).consume(input)).toBeNull();
 for(let i=1;i<MAX_CLUB_PROVIDER_TRANSACTIONS;i++)expect(store.begin()).not.toBeNull();
 expect(store.begin()).toBeNull();now+=CLUB_PROVIDER_TTL_MS;
 expect(store.consume(input)).toBeNull();expect(store.begin()).not.toBeNull();
});
