import { expect,test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash,generateKeyPairSync,sign } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createClubAccountHttp } from '../../apps/server/src/club-account-http';
import { ClubIdentityStore } from '../../apps/server/src/club-identity-store';
import { createClubOidcProvider,createClubOidcRevocationProvider } from '../../apps/server/src/club-oidc-provider';
import { ClubSessionStore } from '../../apps/server/src/club-session-store';
import { TableStore } from '../../apps/server/src/storage';

const fixtureEnabled=process.env.OPENTAVERNS_CLUB_HTTPS_FIXTURE==='1';
const base='/api/club/account', clientId='browser-fixture';
const sessionName='__Host-opentaverns-club', ticketName=sessionName+'-revoke-confirm';
const encode=(value:object)=>Buffer.from(JSON.stringify(value)).toString('base64url');

test('synthetic cross-site reauthentication sets a real browser confirmation cookie without revoking early',async({browser})=>{
  test.skip(!fixtureEnabled,'Needs an opt-in isolated TLS fixture and openssl.');
  const root=mkdtempSync(join(tmpdir(),'ot-club-tls-'));
  const writer=new TableStore(root,'fixture-admin-key-not-for-production');
  const cert=join(root,'tls-cert.pem'), tlsKey=join(root,'tls-key.pem');
  let server:ReturnType<typeof createServer>|undefined;
  const context=await browser.newContext({ignoreHTTPSErrors:true});
  try{
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN=127.0.0.1',
      '-addext','subjectAltName=IP:127.0.0.1,DNS:localhost','-keyout',tlsKey,'-out',cert],{stdio:'ignore',timeout:10000});
    const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
    const jwk={...publicKey.export({format:'jwk'}),kid:'browser-fixture',alg:'RS256',use:'sig'};
    const identities=new ClubIdentityStore(root,Buffer.alloc(32,19)),sessions=new ClubSessionStore(root,Buffer.alloc(32,128));
    let issuer:string,origin:string, auth:URL|undefined;
    let current:ReturnType<ClubSessionStore['issue']>;
    let account:ReturnType<typeof createClubAccountHttp>;
    const callbackSites:string[]=[];
    const form=(scope:string)=>`<form method="post" action="${base}/revoke/${scope}/start"><button>Prepare ${scope}</button></form>`;
    server=createServer({key:readFileSync(tlsKey),cert:readFileSync(cert)},async (req,res)=>{
      if(req.headers.host===new URL(issuer).host&&req.url?.startsWith('/authorize?')){
        auth=new URL(issuer+req.url);
        if(auth.searchParams.get('redirect_uri')!==origin+base+'/revoke/callback'||auth.searchParams.get('prompt')!=='login'){
          res.statusCode=400;res.end();return;
        }
        res.writeHead(302,{location:origin+base+'/revoke/callback?'+new URLSearchParams({
          iss:issuer,state:auth.searchParams.get('state')!,code:'browser-code',
        })});
        res.end();return;
      }
      if(req.url?.startsWith(base+'/revoke/callback?'))callbackSites.push(String(req.headers['sec-fetch-site']));
      if(await account?.(req,res))return;
      if(req.url==='/fixture'||req.url==='/controls'){
        res.setHeader('content-type','text/html; charset=utf-8');
        res.setHeader('cache-control','no-store');
        if(req.url==='/fixture')res.setHeader('set-cookie',[
          `${sessionName}=${current.token}; Path=/; Secure; HttpOnly; SameSite=Lax`, 'fixture-guest=kept; Path=/; Secure; SameSite=Lax',
        ]);
        res.end('<!doctype html><meta charset="utf-8">'+form('others')+form('all'));
        return;
      }
      res.statusCode=404;res.end();
    });
    server.listen(0,'127.0.0.1');await once(server,'listening');
    const port=(server.address() as AddressInfo).port;
    origin='https://127.0.0.1:'+port;
    issuer='https://localhost:'+port;
    const owner=identities.create({issuer,subject:'fixture-owner'}),other=identities.create({issuer,subject:'fixture-other'});
    current=sessions.issue(owner);
    const otherDevice=sessions.issue(owner),unrelated=sessions.issue(other);
    const pins={issuer,callbackUrl:origin+base+'/callback',authorizationEndpoint:issuer+'/authorize',
      tokenEndpoint:issuer+'/token',jwksUri:issuer+'/keys',clientId};
    const transport=async(url:string,options:RequestInit)=>{
      if(url===pins.jwksUri&&options.method==='GET')return Response.json({keys:[jwk]});
      expect(url).toBe(pins.tokenEndpoint);expect(options.method).toBe('POST');
      const body=options.body as URLSearchParams;
      expect(body.get('code')).toBe('browser-code');
      expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url')).toBe(auth?.searchParams.get('code_challenge'));
      const now=Math.floor(Date.now()/1000);
      const input=encode({alg:'RS256',kid:jwk.kid})+'.'+encode({iss:issuer,aud:clientId,sub:'fixture-owner',
        iat:now,exp:now+60,auth_time:now,nonce:auth?.searchParams.get('nonce')});
      return Response.json({access_token:'unused-fixture-token',token_type:'Bearer',
        id_token:input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url')});
    };
    account=createClubAccountHttp({origin,identities,sessions,provider:createClubOidcProvider(pins,transport),
      revocation:createClubOidcRevocationProvider({...pins,callbackUrl:origin+base+'/revoke/callback'},transport)});
    const page=await context.newPage();
    await page.goto(origin+'/fixture');
    const prepare=async(scope:'others'|'all')=>{
      await page.getByRole('button',{name:'Prepare '+scope}).click();
      await expect(page).toHaveURL(new RegExp(base+'/revoke/callback\\?'));
      await expect(page.locator('body')).toContainText('"confirmationRequired":true');
      const ticket=(await context.cookies(origin)).find(c=>c.name===ticketName)!;
      expect(ticket).toMatchObject({httpOnly:true,secure:true,sameSite:'Strict',path:'/'});
      await expect(page.locator('body')).not.toContainText(ticket.value);
      expect(await page.evaluate(()=>document.cookie)).not.toContain(ticketName);
      expect(sessions.resolve(current.token)).toBe(owner);
    };
    const confirm=(scope:'others'|'all')=>page.evaluate(async({base,scope})=>{
      const response=await fetch(base+'/revoke/'+scope+'/confirm',{method:'POST'});
      return {code:response.status,body:await response.json()};
    },{base,scope});

    await prepare('others');
    expect(sessions.resolve(otherDevice.token)).toBe(owner);
    expect((await confirm('all')).code).toBe(401);
    expect(await confirm('others')).toEqual({code:200,body:{removed:1,currentSignedOut:false}});
    expect(sessions.resolve(otherDevice.token)).toBeNull();
    expect((await confirm('others')).code).toBe(401);
    expect((await context.cookies(origin)).some(c=>c.name===ticketName)).toBe(false);
    await page.goto(origin+'/controls');
    await prepare('all');
    expect(await confirm('all')).toEqual({code:200,body:{removed:1,currentSignedOut:true}});
    expect(sessions.resolve(current.token)).toBeNull();
    expect(sessions.resolve(unrelated.token)).toBe(other);
    expect(callbackSites).toEqual(['cross-site','cross-site']);
    expect((await context.cookies(origin)).map(c=>c.name)).toEqual(['fixture-guest']);
  }finally{
    await context.close();
    if(server?.listening){server.closeAllConnections();await new Promise<void>(resolve=>server!.close(()=>resolve()));}
    writer.close();rmSync(root,{recursive:true,force:true});
  }
});
