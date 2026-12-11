import {createHmac,randomBytes} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,openSync,readSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';

// These exact identifiers must come from an allowlisted, fully verified provider
// response, never from request parameters. This store does not authenticate anyone.
export type VerifiedClubSubject=Readonly<{issuer:string;subject:string}>;
const digest=z.string().regex(/^[0-9a-f]{64}$/);
const schema=z.object({version:z.literal(1),keyId:digest,accounts:z.array(z.object({
 id:z.string().regex(/^[0-9a-f]{32}$/),bindings:z.array(digest).min(1).max(4)
}).strict()).max(128)}).strict();
type Registry=z.infer<typeof schema>;
function need(value:unknown):asserts value{if(!value)throw Error('Club identity operation unavailable.');}
function valid(value:string){return typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=512&&
 !/[\p{Cc}\p{Cs}]/u.test(value);}
function encode(r:Registry){return JSON.stringify(schema.parse(r))+'\n';}

// Caller holds the exclusive TableStore lock for this trusted private data root
// for the entire operation. Synchronous read/modify/rename; no cross-file transaction.
export class ClubIdentityStore{
 private readonly key:Buffer;
 private readonly file:string;
 private readonly stage:string;
 constructor(private root:string,key:Uint8Array){
  need(key instanceof Uint8Array&&key.length===32);this.key=Buffer.from(key);
  this.file=join(root,'club-identities-v1.json');this.stage=join(root,'.club-identities-v1.stage');
  need(lstatSync(root).isDirectory());
  // Crash recovery: an unrenamed stage is uncommitted even if fully written.
  try{const s=lstatSync(this.stage);need(s.isFile()&&s.nlink===1);unlinkSync(this.stage);}
  catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 }
 private mac(label:string,parts:string[]){return createHmac('sha256',this.key).update(JSON.stringify(['OpenTaverns/club/v1',label,...parts])).digest('hex');}
 private binding(p:VerifiedClubSubject){need(p&&valid(p.issuer)&&valid(p.subject));return this.mac('provider-binding',[p.issuer,p.subject]);}
 private load():Registry{
  need(lstatSync(this.root).isDirectory());
  const keyId=this.mac('store-key',[]);let fd:number;
  try{fd=openSync(this.file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}
  catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {version:1,keyId,accounts:[]};throw e;}
  try{const s=fstatSync(fd);need(s.isFile()&&s.nlink===1&&(s.mode&0o077)===0&&s.size>0&&s.size<=49152);
   const b=Buffer.alloc(s.size+1);let n=0;
   while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
   need(n===s.size);const r=schema.parse(JSON.parse(b.subarray(0,n).toString('utf8')));
   const ids=r.accounts.map(a=>a.id),bindings=r.accounts.flatMap(a=>a.bindings);
   need(r.keyId===keyId&&new Set(ids).size===ids.length&&new Set(bindings).size===bindings.length&&
    b.subarray(0,n).equals(Buffer.from(encode(r))));return r;
  }finally{closeSync(fd);}
 }
 private save(r:Registry){
  const body=encode(r);need(Buffer.byteLength(body)<=49152);const fd=openSync(this.stage,'wx',0o600);
  try{try{writeFileSync(fd,body);fsyncSync(fd);}finally{closeSync(fd);}renameSync(this.stage,this.file);}
  catch(e){unlinkSync(this.stage);throw e;}
 }
 // Internal self-export projection. The caller derives account from a live session.
 bindingCount(verifiedAccount:string){
  const owner=this.load().accounts.find(a=>a.id===verifiedAccount);return owner?.bindings.length??null;
 }
 lookup(proof:VerifiedClubSubject){const k=this.binding(proof);return this.load().accounts.find(a=>a.bindings.includes(k))?.id??null;}
 create(proof:VerifiedClubSubject){const k=this.binding(proof),r=this.load();
  const prior=r.accounts.find(a=>a.bindings.includes(k));if(prior)return prior.id;
  need(r.accounts.length<128);const id=randomBytes(16).toString('hex');need(!r.accounts.some(a=>a.id===id));
  r.accounts.push({id,bindings:[k]});this.save(r);return id;
 }
 // Both provider proofs must be fresh and consent must be obtained by the caller.
 link(account:string,current:VerifiedClubSubject,additional:VerifiedClubSubject){
  const a=this.binding(current),b=this.binding(additional),r=this.load(),owner=r.accounts.find(x=>x.id===account);
  need(owner?.bindings.includes(a));if(owner!.bindings.includes(b))return;
  need(owner!.bindings.length<4&&!r.accounts.some(x=>x.bindings.includes(b)));owner!.bindings.push(b);this.save(r);
 }
 unlink(account:string,remaining:VerifiedClubSubject,removed:VerifiedClubSubject){
  const a=this.binding(remaining),b=this.binding(removed),r=this.load(),owner=r.accounts.find(x=>x.id===account);
  need(owner&&a!==b&&owner.bindings.includes(a)&&owner.bindings.includes(b));
  owner.bindings=owner.bindings.filter(k=>k!==b);this.save(r);
 }
 // Erase live identity bindings immediately. Profiles, sessions and backups
 // require their own owner-authorized lifecycle before an adapter is exposed.
 delete(account:string,proof:VerifiedClubSubject){
  const k=this.binding(proof),r=this.load();need(r.accounts.some(a=>a.id===account&&a.bindings.includes(k)));
  r.accounts=r.accounts.filter(a=>a.id!==account);this.save(r);
 }
}
