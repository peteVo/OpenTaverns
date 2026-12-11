import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,openSync,readSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {clubCommand,clubView,deleteClubOwner,newClub,updateClub,type ClubParty,type ClubState} from './club-profile.js';

const account=z.string().regex(/^[0-9a-f]{32}$/);
const opaque=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const time=z.number().int().safe().nonnegative();
const profile=z.unknown().transform((value,ctx)=>{
  const checked=clubCommand.safeParse({type:'settings',profile:value});
  if(checked.success&&checked.data.type==='settings')return checked.data.profile;
  ctx.addIssue({code:'custom',message:'Invalid stored profile'});return z.NEVER;
});
const snapshot=z.strictObject({
  version:z.literal(1),clock:time.max(Number.MAX_SAFE_INTEGER-86400),
  people:z.array(z.strictObject({id:account,profile,blocked:z.array(account).max(128),attempts:z.array(time).max(8)})).max(1024),
  ties:z.array(z.strictObject({party:opaque,from:account,to:account,ticket:account,accepted:z.boolean(),expiresAt:time})).max(65536),
});
type Snapshot=z.infer<typeof snapshot>;
type Trust={
  // These callbacks run synchronously. Resolve a live verified club session and
  // current authoritative party roster afresh; guest handles are NOT account IDs.
  resolveSession:(token:string)=>string|null;
  currentParty:(party:string)=>ClubParty|null;
  // Must consume a fresh, one-use, purpose-bound confirmation for THIS live
  // session and account. This is not a request boolean or a general login token.
  consumeProfileErasure:(token:string,confirmation:string,owner:string)=>boolean;
};
const maxBytes=4*1024*1024, active=new Set<string>();
const unique=(values:string[])=>new Set(values).size===values.length;
function need(ok:unknown):asserts ok {if(!ok)throw Error('Club profile operation unavailable.');}
function missing(e:unknown){return (e as NodeJS.ErrnoException).code==='ENOENT';}
function own(s:{uid:number;mode:number}){return s.uid===process.getuid?.()&&(s.mode&0o077)===0;}
function readFile(path:string,limit:number){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const s=fstatSync(fd);
    need(s.isFile()&&own(s)&&s.nlink===1&&s.size>0&&s.size<=limit);
    const b=Buffer.alloc(s.size+1);let n=0;
    while(n<b.length){const got=readSync(fd,b,n,b.length-n,null);if(!got)break;n+=got;}
    need(n===s.size);return b.subarray(0,n);
  }finally{closeSync(fd);}
}
function canonical(raw:unknown){
  const s=snapshot.parse(raw);
  const owners=new Set(s.people.map(p=>p.id));
  need(owners.size===s.people.length);
  for(const p of s.people){
    need(unique(p.blocked)&&!p.blocked.includes(p.id)&&p.attempts.every((t,i)=>t<=s.clock&&t>s.clock-3600&&(i===0||p.attempts[i-1]!<=t)));
  }
  need(unique(s.ties.map(t=>t.ticket))&&unique(s.ties.map(t=>JSON.stringify([t.party,...[t.from,t.to].sort()]))));
  const degree=new Map<string,number>();
  for(const t of s.ties){
    need(t.from!==t.to&&owners.has(t.from)&&owners.has(t.to)&&t.expiresAt<=s.clock+86400&&(t.accepted||t.expiresAt>s.clock));
    for(const id of [t.from,t.to]){const n=(degree.get(id)??0)+1;need(n<=128);degree.set(id,n);}
  }
  return s;
}

/** Experimental, unmounted, single POSIX writer under the parent TableStore
 * lock in a private directory. Use a dedicated 32-byte key. MAC checks integrity,
 * not secrecy: profile names, pending tickets and relationships are sensitive
 * on disk and in backups. A reverted/removed entire snapshot or compromised
 * key cannot be detected without an independent recovery generation. No
 * automatic production migration, guest transfer, network route or global
 * account deletion. Backup erasure/retention is still an operator obligation.
 */
export class ClubProfileStore{
  private readonly root:string;
  private readonly key:Buffer;
  private readonly file:string;
  private readonly stage:string;
  constructor(root:string,key:Uint8Array,private readonly trust:Trust,private readonly seconds=()=>Math.floor(Date.now()/1000)){
    need(key instanceof Uint8Array&&key.length===32&&lstatSync(root).isDirectory());
    this.root=realpathSync(root);this.key=Buffer.from(key);
    this.file=join(this.root,'club-profiles-v1.registry');this.stage=join(this.root,'.club-profiles-v1.stage');
    this.lock();
  }
  private lock(){
    const s=lstatSync(this.root);need(s.isDirectory()&&own(s));
    need(readFile(join(this.root,'server.lock'),32).equals(Buffer.from(String(process.pid))));
  }
  private mac(body:Buffer){return createHmac('sha256',this.key).update('OpenTaverns/club-profiles/v1\0').update(body).digest();}
  private load():Snapshot{
    let b:Buffer;try{b=readFile(this.file,maxBytes);}catch(e){if(missing(e))return {version:1,clock:0,...newClub()};throw e;}
    need(b.length>32);const body=b.subarray(32);need(timingSafeEqual(b.subarray(0,32),this.mac(body)));
    const s=canonical(JSON.parse(body.toString('utf8')));
    need(body.equals(Buffer.from(JSON.stringify(s))));return s;
  }
  private save(s:Snapshot){
    const body=Buffer.from(JSON.stringify(canonical(s)));need(body.length+32<=maxBytes);
    this.lock();
    try{const st=lstatSync(this.stage);need(st.isFile()&&st.nlink===1&&own(st));unlinkSync(this.stage);}
    catch(e){if(!missing(e))throw e;}
    const fd=openSync(this.stage,'wx',0o600);let renamed=false;
    try{
      try{writeFileSync(fd,Buffer.concat([this.mac(body),body]));fsyncSync(fd);}finally{closeSync(fd);}
      this.lock();renameSync(this.stage,this.file);renamed=true;
      const dir=openSync(this.root,constants.O_DIRECTORY|constants.O_RDONLY|constants.O_NOFOLLOW);
      try{fsyncSync(dir);}finally{closeSync(dir);}
    }finally{if(!renamed)unlinkSync(this.stage);}
  }
  private owner(token:string){const owner=this.trust.resolveSession(token);need(account.safeParse(owner).success&&owner);return owner;}
  private party(scope:string){
    need(opaque.safeParse(scope).success);
    const p=this.trust.currentParty(scope);
    need(p&&p.id===scope&&Array.isArray(p.members)&&p.members.every(m=>account.safeParse(m.account).success));
    return p;
  }
  private transaction<T>(fn:(state:ClubState,now:number)=>{state:ClubState;result:T}){
    this.lock();need(!active.has(this.root));active.add(this.root);
    try{
      const prior=this.load(), now=this.seconds();need(Number.isSafeInteger(now)&&now>=prior.clock&&now<=Number.MAX_SAFE_INTEGER-86400);
      const current:ClubState={people:prior.people.map(p=>({...p,attempts:p.attempts.filter(t=>t>now-3600)})),
        ties:prior.ties.filter(t=>t.accepted||t.expiresAt>now)};
      const {state,result}=fn(current,now),next:Snapshot={version:1,clock:now,people:state.people,ties:state.ties};
      // Even successful views advance the durable clock at most once per second,
      // so an observed expiry cannot briefly reappear after a restart/clock step.
      if(JSON.stringify(prior)!==JSON.stringify(next))this.save(next);
      return result;
    }finally{active.delete(this.root);}
  }
  view(token:string,scope:string){
    return this.transaction((state,now)=>{const owner=this.owner(token);return {state,result:clubView(state,this.party(scope),owner,now)};});
  }
  command(token:string,scope:string,input:unknown){
    return this.transaction((prior,now)=>{
      const owner=this.owner(token),party=this.party(scope),command=clubCommand.parse(input);
      const state=updateClub(prior,party,owner,command,now,command.type==='request'?randomBytes(16).toString('hex'):undefined);
      return {state,result:clubView(state,party,owner,now)};
    });
  }
  eraseProfile(token:string,confirmation:string){
    this.transaction(state=>{
      const owner=this.owner(token);need(this.trust.consumeProfileErasure(token,confirmation,owner)===true);
      return {state:deleteClubOwner(state,owner),result:undefined};
    });
  }
}
