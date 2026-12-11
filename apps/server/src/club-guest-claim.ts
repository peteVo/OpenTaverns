import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,readSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import type {ClubIdentityStore,VerifiedClubSubject} from './club-identity-store.js';
import type {ClubSessionStore} from './club-session-store.js';

const purpose='guest-history-consent-only-v1' as const;
const reauthMs=5*60*1000,confirmMs=2*60*1000,maxPending=64,maxClaims=256;
const account=z.string().length(32).regex(/^[0-9a-f]{32}$/),digest=z.string().length(64).regex(/^[0-9a-f]{64}$/);
const instant=z.number().int().nonnegative().safe();
const body=z.strictObject({version:z.literal(1),claims:z.array(z.strictObject({guest:digest,account,consentedAt:instant})).max(maxClaims)});
const disk=z.strictObject({body,mac:digest});
type Body=z.infer<typeof body>;
type Browser=Readonly<{guestCookie:string;clubCookie:string}>;
type Challenge=Readonly<{purpose:typeof purpose;challenge:string;issuedAt:number;expiresAt:number}>;
type Fresh=Readonly<{purpose:typeof purpose;challenge:string;authenticatedAt:number;subject:VerifiedClubSubject}>;
type Bound={guest:string;session:string;account:string;startedAt:number;expiresAt:number};
type Authority={identities:Pick<ClubIdentityStore,'bindingCount'|'lookup'>;sessions:Pick<ClubSessionStore,'resolve'>;
 // Trusted access check on the canonical guest cookie; never accept an asserted
 // account ID, record ID or eligibility flag supplied by a browser.
 hasEligibleHistory(guestCookie:string): boolean;
 // Consume a verified, purpose-bound provider receipt. The future ingress owns
 // OIDC state/nonce/browser binding and genuine reauthentication (auth_time,
 // not just token iat). Passing client JSON through as Fresh is not a verifier.
 consumeFreshReauthentication(evidence:unknown,expected:Challenge):Fresh|null};
type Result={status:'recorded'|'already-recorded';scope:typeof purpose;transferred:false};
const pendingToken=()=>randomBytes(32).toString('base64url');
const canonicalToken=(s:unknown):s is string=>typeof s==='string'&&s.length===43&&/^[A-Za-z0-9_-]+$/.test(s)&&Buffer.from(s,'base64url').toString('base64url')===s;
const safe=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const unavailable=()=>Error('Club guest consent unavailable.');
function need(ok:unknown):asserts ok {if(!ok)throw unavailable();}
const missing=(e:unknown)=>(e as NodeJS.ErrnoException).code==='ENOENT';
const writers=new Set<string>();
function read(path:string,max:number):Buffer {
 const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW);
 try{
  const s=fstatSync(fd);need(s.isFile()&&s.nlink===1&&!(s.mode&0o077)&&s.size>0&&s.size<=max);
  const bytes=Buffer.alloc(s.size+1);let n=0;
  while(n<bytes.length){const got=readSync(fd,bytes,n,bytes.length-n,null);if(!got)break;n+=got;}
  need(n===s.size);return bytes.subarray(0,n);
 }finally{closeSync(fd);}
}
function syncDir(path:string){
 const fd=openSync(path,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
 try{fsyncSync(fd);}finally{closeSync(fd);}
}

/**
 * Unmounted consent journal only; never authorizes or attempts ownership
 * adoption, match/replay access, account merging, or cookie deletion. No raw
 * bearer, subject, provider identifier, record ID or confirmation is stored.
 * Caller must hold a TableStore lock for the entire private data root and use a
 * dedicated stable 32-byte key. Future ingress must independently establish
 * strict same-origin HTTPS, exact cookies from one request, and explicit consent
 * to selected verified records. Rotated credentials are not the same browser
 * proof. A process restart cancels in-flight challenges. Completed exclusivity markers
 * remain until an agreed account/backup retention procedure exists; no silent
 * eviction, and this preview must not be enabled without such a policy.
 */
export function createClubGuestClaimJournal(root:string,key:Uint8Array,authority:Authority,
 hooks:{now?:()=>number;beforeRename?:()=>void}={}){
 need(key instanceof Uint8Array&&key.length===32&&lstatSync(root).isDirectory());
 const privateKey=Buffer.from(key),base=realpathSync(root),dir=join(base,'club-guest-consent');
 const path=join(dir,'journal.json'),stage=join(dir,'.journal.stage');
 const tag=(label:string,value:string)=>createHmac('sha256',privateKey).update(JSON.stringify(['OpenTaverns/club-guest-consent/v1',label,value])).digest('hex');
 const lock=()=>need(read(join(base,'server.lock'),32).equals(Buffer.from(String(process.pid))));
 function check(){lock();const s=lstatSync(dir);need(s.isDirectory()&&!(s.mode&0o077));}
 lock();
 try{mkdirSync(dir,{mode:0o700});syncDir(base);}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}
 check();
 const now=()=>{const n=(hooks.now??Date.now)();need(safe(n)&&safe(n+reauthMs));return n;};
 const challenges=new Map<string,Bound>(),confirmations=new Map<string,Bound>();
 function prune(t:number){
  for(const map of [challenges,confirmations])for(const [id,p] of map)if(t<p.startedAt||t>=p.expiresAt)map.delete(id);
 }
 function resolve(creds:Browser){
  if(!creds||!canonicalToken(creds.guestCookie)||!digest.safeParse(creds.clubCookie).success)return null;
  const id=authority.sessions.resolve(creds.clubCookie);
  if(!account.safeParse(id).success||authority.identities.bindingCount(id!)===null||
     authority.hasEligibleHistory(creds.guestCookie)!==true)return null;
  return {guest:tag('guest',creds.guestCookie),session:tag('club',creds.clubCookie),account:id!};
 }
 function matches(current:ReturnType<typeof resolve>,p:Bound){
  return current!==null&&current.guest===p.guest&&current.session===p.session&&current.account===p.account;
 }
 const serialize=(b:Body)=>JSON.stringify({body:b,mac:tag('journal',JSON.stringify(b))})+'\n';
 function load():Body{
  check();let raw:Buffer;
  try{raw=read(path,65536);}catch(e){if(missing(e))return {version:1,claims:[]};throw e;}
  try{
   const item=disk.parse(JSON.parse(raw.toString('utf8')));
   const expected=Buffer.from(tag('journal',JSON.stringify(item.body)),'hex');
   need(timingSafeEqual(expected,Buffer.from(item.mac,'hex'))&&raw.equals(Buffer.from(serialize(item.body)))&&
    item.body.claims.every((r,i,rows)=>i===0||rows[i-1]!.guest<r.guest));
   return item.body;
  }catch{throw unavailable();}
 }
 function record(p:Bound,t:number):Result|null{
  check();need(!writers.has(dir));writers.add(dir);
  try{
   const existing=load();if(existing.claims.some(r=>r.consentedAt>t))return null;
   const prior=existing.claims.find(r=>r.guest===p.guest);
   if(prior)return prior.account===p.account?{status:'already-recorded',scope:purpose,transferred:false}:null;
   if(existing.claims.length>=maxClaims)return null;
   existing.claims.push({guest:p.guest,account:p.account,consentedAt:t});
   existing.claims.sort((a,b)=>a.guest<b.guest?-1:a.guest>b.guest?1:0);
   try{const s=lstatSync(stage);need(s.isFile()&&s.nlink===1&&!(s.mode&0o077));unlinkSync(stage);}
   catch(e){if(!missing(e))throw e;}
   const fd=openSync(stage,'wx',0o600);let renamed=false;
   try{
    try{writeFileSync(fd,serialize(existing));fsyncSync(fd);}finally{closeSync(fd);}
    hooks.beforeRename?.();check();renameSync(stage,path);renamed=true;syncDir(dir);
   }finally{if(!renamed)unlinkSync(stage);}
   return {status:'recorded',scope:purpose,transferred:false};
  }finally{writers.delete(dir);}
 }
 return {
  begin(creds:Browser):Challenge|null{
   check();const t=now();prune(t);
   if(challenges.size+confirmations.size>=maxPending)return null;
   const who=resolve(creds);if(!who||[...challenges.values(),...confirmations.values()].some(p=>p.session===who.session))return null;
   const challenge=pendingToken(),expiresAt=t+reauthMs;
   if(challenges.has(challenge)||confirmations.has(challenge))return null;
   challenges.set(challenge,{...who,startedAt:t,expiresAt});
   return {purpose,challenge,issuedAt:t,expiresAt};
  },
  reauthenticate(creds:Browser,challenge:string,evidence:unknown){
   check();const t=now();prune(t);
   const p=canonicalToken(challenge)?challenges.get(challenge):undefined;
   if(!p||!matches(resolve(creds),p))return null;
   // Matching credentials may make only one provider-receipt attempt.
   challenges.delete(challenge);
   const proof=authority.consumeFreshReauthentication(evidence,Object.freeze({purpose,challenge,issuedAt:p.startedAt,expiresAt:p.expiresAt}));
   if(!proof||proof.purpose!==purpose||proof.challenge!==challenge||!safe(proof.authenticatedAt)||
      proof.authenticatedAt<p.startedAt||proof.authenticatedAt>t||authority.identities.lookup(proof.subject)!==p.account)return null;
   const confirmation=pendingToken(),expiresAt=Math.min(p.expiresAt,t+confirmMs);
   if(challenges.has(confirmation)||confirmations.has(confirmation)||confirmation===challenge)return null;
   confirmations.set(confirmation,{...p,startedAt:t,expiresAt});
   return {purpose,confirmation,expiresAt};
  },
  confirm(creds:Browser,request:Readonly<{purpose:typeof purpose;confirmation:string;consent:true}>):Result|null{
   check();const t=now();prune(t);
   if(!request||request.purpose!==purpose||request.consent!==true||!canonicalToken(request.confirmation))return null;
   const p=confirmations.get(request.confirmation);
   if(!p||!matches(resolve(creds),p))return null;
   // A storage error is not a confirmed write; permit this exact short-lived
   // intent to retry. Once settled or refused it cannot be submitted again.
   const result=record(p,t);confirmations.delete(request.confirmation);return result;
  },
 };
}
