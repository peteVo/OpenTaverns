import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,openSync,readSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';

const digest=z.string().regex(/^[0-9a-f]{64}$/),account=z.string().regex(/^[0-9a-f]{32}$/);
const row=z.object({account,digest,expiresAt:z.number().int().positive().safe()}).strict();
const schema=z.object({version:z.literal(1),keyId:digest,sessions:z.array(row).max(512)}).strict();
type Registry=z.infer<typeof schema>;
export const CLUB_SESSION_TTL_MS=24*60*60*1000;
const maxBytes=98304;
function need(ok:unknown):asserts ok {if(!ok)throw Error('Club session operation unavailable.');}
function same(a:string,b:string){return timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));}
function encode(r:Registry){return JSON.stringify(schema.parse(r))+'\n';}

// Internal only. Caller holds the exclusive TableStore lock for this private root.
// Account IDs come from ClubIdentityStore after independent proof, never a request.
// No provider, cookie, URL token, network or authentication endpoint is introduced.
export class ClubSessionStore {
 private readonly key:Buffer;
 private readonly file:string;
 private readonly stage:string;
 constructor(private root:string,key:Uint8Array,private clock:()=>number=Date.now){
  need(key instanceof Uint8Array&&key.length===32&&lstatSync(root).isDirectory());
  this.key=Buffer.from(key);this.file=join(root,'club-sessions-v1.json');this.stage=join(root,'.club-sessions-v1.stage');
  try{const s=lstatSync(this.stage);need(s.isFile()&&s.nlink===1);unlinkSync(this.stage);}
  catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 }
 private now(){const n=this.clock();need(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(n+CLUB_SESSION_TTL_MS));return n;}
 private mac(label:string,value:string){return createHmac('sha256',this.key).update(JSON.stringify(['OpenTaverns/club-session/v1',label,value])).digest('hex');}
 private tokenDigest(token:string){return typeof token==='string'&&/^[0-9a-f]{64}$/.test(token)?this.mac('bearer',token):null;}
 private load():Registry{
  need(lstatSync(this.root).isDirectory());const keyId=this.mac('store-key','');let fd:number;
  try{fd=openSync(this.file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}
  catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {version:1,keyId,sessions:[]};throw e;}
  try{const s=fstatSync(fd);need(s.isFile()&&s.nlink===1&&(s.mode&0o077)===0&&s.size>0&&s.size<=maxBytes);
   const b=Buffer.alloc(s.size+1);let n=0;
   while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
   need(n===s.size);const r=schema.parse(JSON.parse(b.subarray(0,n).toString('utf8')));
   need(same(r.keyId,keyId)&&new Set(r.sessions.map(x=>x.digest)).size===r.sessions.length&&b.subarray(0,n).equals(Buffer.from(encode(r))));return r;
  }finally{closeSync(fd);}
 }
 private save(r:Registry){
  const body=encode(r);need(Buffer.byteLength(body)<=maxBytes);const fd=openSync(this.stage,'wx',0o600);
  try{try{writeFileSync(fd,body);fsyncSync(fd);}finally{closeSync(fd);}renameSync(this.stage,this.file);}
  catch(e){unlinkSync(this.stage);throw e;}
 }
 issue(verifiedAccount:string){
  need(account.safeParse(verifiedAccount).success);const now=this.now(),r=this.load();
  r.sessions=r.sessions.filter(x=>x.expiresAt>now);
  need(r.sessions.length<512&&r.sessions.filter(x=>x.account===verifiedAccount).length<8);
  const token=randomBytes(32).toString('hex'),hash=this.mac('bearer',token),expiresAt=now+CLUB_SESSION_TTL_MS;
  need(!r.sessions.some(x=>same(x.digest,hash)));r.sessions.push({account:verifiedAccount,digest:hash,expiresAt});
  this.save(r);return {token,expiresAt};
 }
 private active(expiresAt:number,now:number){return expiresAt>now&&expiresAt-CLUB_SESSION_TTL_MS<=now;}
 private owner(token:string){
  const hash=this.tokenDigest(token);if(!hash)return null;
  const now=this.now(),registry=this.load();
  const current=registry.sessions.find(x=>same(x.digest,hash)&&this.active(x.expiresAt,now));
  return current?{registry,current,now}:null;
 }
 resolve(token:string){return this.owner(token)?.current.account??null;}
 // No IP, device identifier, bearer, or digest is part of the self-export.
 describeSelf(token:string){
  const owner=this.owner(token);if(!owner)return null;
  const {registry,current,now}=owner;
  return {account:current.account,sessions:registry.sessions
   .filter(s=>s.account===current.account&&this.active(s.expiresAt,now))
   .map(s=>({current:s===current,expiresAt:s.expiresAt}))
   .sort((a,b)=>Number(b.current)-Number(a.current)||a.expiresAt-b.expiresAt)};
 }
 // Check the bearer and independently verified account against the same snapshot
 // that is renamed. Never use a requested account ID for authorized revocation.
 revokeOwned(token:string,verifiedAccount:string,scope:'others'|'all'){
  if(scope!=='others'&&scope!=='all')return null;
  const owner=this.owner(token);if(!owner||owner.current.account!==verifiedAccount)return null;
  const {registry,current}=owner,before=registry.sessions.length;
  registry.sessions=registry.sessions.filter(s=>s.account!==current.account||(scope==='others'&&s===current));
  const removed=before-registry.sessions.length;
  if(removed)this.save(registry);
  return {removed,currentSignedOut:scope==='all'};
 }
 revokeSelf(token:string){const hash=this.tokenDigest(token);if(!hash)return false;const r=this.load(),idx=r.sessions.findIndex(x=>same(x.digest,hash));
  if(idx===-1)return false;r.sessions.splice(idx,1);this.save(r);return true;
 }
 // Trusted owner lifecycle (e.g. freshly proved account deletion), not a route.
 revokeAccount(verifiedAccount:string){need(account.safeParse(verifiedAccount).success);const r=this.load(),before=r.sessions.length;
  r.sessions=r.sessions.filter(x=>x.account!==verifiedAccount);if(r.sessions.length!==before)this.save(r);return before-r.sessions.length;
 }
}
