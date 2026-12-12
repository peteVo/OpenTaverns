import {randomBytes,timingSafeEqual} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {serialize} from 'cookie';
import {releasedGameIds} from '@opentaverns/game-catalog';
import {z} from 'zod';
import {partyActorId} from './party-membership';
import {issuePartyInvite,verifyPartyInvite} from './party-invite';
import {applyPartyCommand,createParty,projectParty} from './party-model';
import {PartyStore,type PartyHistoryEntry,type PartySnapshot} from './party-store';
import type {PartyResult} from './party-result';
import {requirePartyKey} from './party-key-guard';

const createInput=z.object({name:z.string().min(1).max(64),role:z.enum(['player','spectator'])}).strict();
const inviteInput=z.object({}).strict();
const joinInput=createInput.extend({invite:z.string().length(64)}).strict();
const epoch=z.number().int().nonnegative();
const commandInput=z.discriminatedUnion('type',[
  z.object({type:z.literal('ready'),epoch,version:epoch,ready:z.boolean()}).strict(),
  z.object({type:z.literal('vote'),epoch,version:epoch,gameId:z.enum(releasedGameIds).nullable()}).strict(),
  z.object({type:z.literal('role'),epoch,role:createInput.shape.role}).strict(),
  z.object({type:z.literal('transfer-host'),epoch,memberId:z.string().length(43).regex(/^[A-Za-z0-9_-]+$/)}).strict(),
  z.object({type:z.literal('leave'),epoch}).strict(),
  z.object({type:z.literal('dissolve'),epoch}).strict(),
]);
const partyPath=/^\/api\/parties\/([a-f0-9]{48})(?:\/(invite|join|command|launch|cancel))?$/;
const launchInput=z.object({epoch,revision:epoch,requestId:z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)}).strict();
const cancelInput=z.object({epoch}).strict();
const inviteLifetimeSeconds=3600;
const prefix='/api/parties';
const errors={hidden:{error:'Party not found.'},invalid:{error:'Check the party details.'},unavailable:{error:'Party data is unavailable.'}};
function reply(res:ServerResponse,status:number,value:unknown) {
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','cross-origin-resource-policy':'same-origin','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(value));
}
function cookieBytes(value:string) {
  return value.length===43&&/^[A-Za-z0-9_-]+$/.test(value)&&Buffer.from(value,'base64url').toString('base64url')===value;
}
function guest(req:IncomingMessage):string|undefined {
  const values=(req.headers.cookie??'').split(';').map(part=>part.trim()).filter(part=>part.split('=',1)[0]?.trim()==='ot_session');
  if(!values.length)return undefined;
  const raw=values[0]!.slice('ot_session='.length);
  if(values.length!==1||!values[0]!.startsWith('ot_session=')||!cookieBytes(raw))throw Error('Invalid guest session.');
  return raw;
}
function localOrigin(req:IncomingMessage) {
  // Preview only: no proxy, LAN, alternative host, or port alias is trusted.
  if(req.socket.remoteAddress!=='127.0.0.1'||req.socket.localAddress!=='127.0.0.1'||!req.socket.localPort)return;
  if(Object.keys(req.headers).some(key=>key==='forwarded'||key.startsWith('x-forwarded-')))return;
  const host='127.0.0.1:'+req.socket.localPort;
  if(req.headers.host===host)return 'http://'+host;
}
export function linkedRoomActor(req:IncomingMessage,key:Buffer|null,partyId:string, requestOrigin=localOrigin) {
  if(!key)return;
  const origin=requestOrigin(req);
  if(!origin||((req.method!=='GET'||req.headers.upgrade||req.headers.origin!==undefined)&&req.headers.origin!==origin))return;
  try{
    const cookie=guest(req);
    if(cookie)return partyActorId(key,partyId,cookie);
  }catch{ /* Ambiguous and malformed cookies grant no access. */ }
}
export function readPartyPreviewKey(development:boolean,enabled:string|undefined,value:string|undefined) {
  if(!development||enabled!=='1')return null;
  if(!value||!cookieBytes(value))throw Error('The local party preview requires a dedicated 32-byte identity key.');
  return Buffer.from(value,'base64url');
}

export type PartyRoomBridge={
  allowLaunch:boolean;
  allocateCode:(reserved:ReadonlySet<string>)=>string;
  ensurePendingRoom:(snapshot:PartySnapshot)=>void;
  findMatch:(snapshot:PartySnapshot)=>string|undefined;
  allowAdmission:(roomCode:string)=>void;
  hasCompletedRoom:(partyId:string,entry:PartyHistoryEntry)=>boolean;
  completedResult:(roomCode:string)=>{result:PartyResult;rosterDigest:string}|undefined;
  archiveCompleted?:(partyId:string,entry:PartyHistoryEntry)=>void;
  hasStarted:(snapshot:PartySnapshot)=>boolean;
  removeUnstartedRoom:(snapshot:PartySnapshot)=>void;
};

export function localPartyHandler(directory:string,key:Buffer|null,adminKey:string,clock=()=>Math.floor(Date.now()/1000),rooms?:PartyRoomBridge, requestTransport=localOrigin) {
  if(key&&Buffer.byteLength(adminKey)===43&&cookieBytes(adminKey)&&timingSafeEqual(key,Buffer.from(adminKey,'base64url')))throw Error('The local party preview requires its own identity key.');
  const store=key?new PartyStore(directory):null;
  if(store&&key)requirePartyKey(directory,key,()=>store.load().length>0);
  function resolveRoom(snapshot:PartySnapshot) {
    const reservation=snapshot.reservation;
    if(!store||!rooms||!reservation||reservation.status==='canceled')return;
    if(reservation.status==='pending')rooms.ensurePendingRoom(snapshot);
    const matchId=rooms.findMatch(snapshot);
    if(!matchId)return;
    if(reservation.status==='pending')store.settleLaunch(snapshot.party.id,{launchId:reservation.launchId,roomCode:reservation.roomCode},{status:'committed',matchId});
    else if(reservation.matchId!==matchId)return;
    rooms.allowAdmission(reservation.roomCode);
    const completed=rooms.completedResult(reservation.roomCode);
    if(completed){
      const recorded=store.recordResult(snapshot.party.id,{launchId:reservation.launchId,roomCode:reservation.roomCode,matchId},
        completed.result,completed.rosterDigest,clock()*1000);
      const entry=recorded.history?.find(item=>item.matchId===matchId);
      if(entry)rooms.archiveCompleted?.(snapshot.party.id,entry);
    }
  }
  if(store&&rooms)for(const snapshot of store.load()){
    for(const entry of snapshot.history??[])if(rooms.hasCompletedRoom(snapshot.party.id,entry)){
      rooms.allowAdmission(entry.roomCode);
      rooms.archiveCompleted?.(snapshot.party.id,entry);
    }
    resolveRoom(snapshot);
  }

  function view(snapshot:PartySnapshot,actor:string) {
    const projected={...projectParty(snapshot.party,actor),
      ...(snapshot.history?{history:snapshot.history.map(({gameId,result,completedAt})=>({gameId,result,completedAt}))}:{})};
    const reservation=snapshot.reservation;
    if(!projected.launch)return projected;
    return {...projected,roomCode:reservation?.status==='committed'&&rooms?.findMatch(snapshot)===reservation.matchId?reservation.roomCode:null,
      canCancel:actor===snapshot.party.hostId&&!!rooms&&!rooms.hasStarted(snapshot)};
  }

  const handle=async (req:IncomingMessage,res:ServerResponse,url:URL,readBody:(req:IncomingMessage)=>Promise<unknown>)=>{
    const creating=url.pathname===prefix&&req.method==='POST';
    const checking=url.pathname===prefix&&req.method==='GET';
    const match=partyPath.exec(url.pathname);
    const id=match?.[1], action=match?.[2];
    const reading=req.method==='GET'&&!!id&&!action;
    const issuing=req.method==='POST'&&!!id&&action==='invite';
    const joining=req.method==='POST'&&!!id&&action==='join';
    const changing=req.method==='POST'&&!!id&&action==='command';
    const launching=req.method==='POST'&&!!id&&action==='launch'&&rooms?.allowLaunch;
    const canceling=req.method==='POST'&&!!id&&action==='cancel'&&!!rooms;
    if(!store||!key||(!checking&&!creating&&!reading&&!issuing&&!joining&&!changing&&!launching&&!canceling)||url.search||req.url!==url.pathname)return reply(res,404,errors.hidden);
    const origin=requestTransport(req), requestOrigin=req.headers.origin;
    if(!origin||((!(reading||checking)||requestOrigin!==undefined)&&requestOrigin!==origin))return reply(res,404,errors.hidden);
    if(checking) {
      res.writeHead(204,{'cache-control':'no-store','cross-origin-resource-policy':'same-origin',
        ...(rooms?.allowLaunch?{'x-opentaverns-party-launch':'1'}:{}),
        ...(origin.startsWith('https:')?{'x-opentaverns-party-tailnet':'1'}:{})});
      res.end();
      return;
    }
    let session:string|undefined;
    try{session=guest(req);}catch{return reply(res,creating||joining?400:404,creating||joining?errors.invalid:errors.hidden);}
    if(!reading&&!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return reply(res,415,errors.invalid);
    const fresh=!session;
    const publishCookie=(value:string)=>{if(fresh)res.setHeader('set-cookie',serialize('ot_session',value,{httpOnly:true,sameSite:'lax',path:'/',secure:origin.startsWith('https:'),maxAge:60*60*24*90}));};
    if(creating) {
      let party:ReturnType<typeof createParty>;
      try{
        const {name,role}=createInput.parse(await readBody(req));
        const partyId=randomBytes(24).toString('hex');
        session??=randomBytes(32).toString('base64url');
        party=createParty(partyId,{id:partyActorId(key,partyId,session),name,role});
      }catch{return reply(res,400,errors.invalid);}
      try{store.save(party);}catch{return reply(res,503,errors.unavailable);}
      publishCookie(session);
      return reply(res,201,projectParty(party,party.hostId));
    }
    if(!id)return reply(res,404,errors.hidden);
    if(issuing) {
      if(!session)return reply(res,404,errors.hidden);
      try{inviteInput.parse(await readBody(req));}catch{return reply(res,400,errors.invalid);}
      const actor=partyActorId(key,id,session), now=clock();
      try{
        const current=store.read(id);
        if(!current||current.party.phase!=='open'||current.party.hostId!==actor)return reply(res,404,errors.hidden);
        const snapshot=store.rotateInvite(id,actor,now,inviteLifetimeSeconds);
        const metadata=snapshot.invitation;
        if(!metadata?.active)return reply(res,503,errors.unavailable);
        const invite=issuePartyInvite(key,{partyId:id,generation:metadata.generation},metadata.issuedAt,metadata.expiresAt-metadata.issuedAt);
        return reply(res,201,{invite,expiresAt:metadata.expiresAt});
      }catch{return reply(res,503,errors.unavailable);}
    }
    if(joining) {
      let inputs:z.infer<typeof joinInput>;
      try{inputs=joinInput.parse(await readBody(req));}catch{return reply(res,400,errors.invalid);}
      // No await from authoritative snapshot through save. The single-writer
      // process serializes rotations and joins without losing a roster update.
      const now=clock();
      let snapshot:ReturnType<PartyStore['read']>;
      try{snapshot=store.read(id);}catch{return reply(res,404,errors.hidden);}
      const metadata=snapshot?.invitation;
      if(!snapshot||snapshot.party.phase!=='open'||!metadata?.active||now<metadata.issuedAt||now>=metadata.expiresAt||
          !verifyPartyInvite(key,{partyId:id,generation:metadata.generation},now,inputs.invite))return reply(res,404,errors.hidden);
      session??=randomBytes(32).toString('base64url');
      const actor=partyActorId(key,id,session);
      let party:ReturnType<typeof createParty>;
      try{party=applyPartyCommand(snapshot.party,actor,{type:'join',epoch:snapshot.party.epoch,name:inputs.name,role:inputs.role});}
      catch{return reply(res,409,errors.invalid);}
      if(party!==snapshot.party)try{snapshot=store.save(party);}catch{return reply(res,503,errors.unavailable);}
      publishCookie(session);
      return reply(res,200,view(snapshot,actor));
    }
    if(!session)return reply(res,404,errors.hidden);
    const actor=partyActorId(key,id,session);
    if(canceling&&rooms){
      const input=cancelInput.safeParse(await readBody(req).catch(()=>undefined));
      try{
        const current=store.read(id);
        if(!current?.reservation||current.party.hostId!==actor)return reply(res,404,errors.hidden);
        if(!input.success)return reply(res,400,errors.invalid);
        if(current.party.epoch!==input.data.epoch||rooms.hasStarted(current))return reply(res,409,errors.invalid);
        const saved=store.cancelRound(id,input.data.epoch);
        rooms.removeUnstartedRoom(current);
        return reply(res,200,view(saved,actor));
      }catch{return reply(res,503,errors.unavailable);}
    }
    if(launching&&rooms) {
      const input=launchInput.safeParse(await readBody(req).catch(()=>undefined));
      try{
        let current=store.read(id);
        if(!current||current.party.phase==='dissolved'||current.party.hostId!==actor)return reply(res,404,errors.hidden);
        if(!input.success)return reply(res,400,errors.invalid);
        let next:ReturnType<typeof createParty>;
        try{next=applyPartyCommand(current.party,actor,{type:'launch',...input.data});}catch{return reply(res,409,errors.invalid);}
        if(next!==current.party){
          current=store.reserveLaunch(next,{launchId:randomBytes(12).toString('hex'),roomCode:rooms.allocateCode(store.reservedRoomCodes())});
        }
        resolveRoom(current);
        const saved=store.read(id);
        if(!saved)return reply(res,503,errors.unavailable);
        const projected=view(saved,actor);
        if(!('roomCode' in projected)||!projected.roomCode)return reply(res,503,errors.unavailable);
        return reply(res,200,projected);
      }catch{return reply(res,503,errors.unavailable);}
    }
    if(changing) {
      let command:z.infer<typeof commandInput>;
      try{command=commandInput.parse(await readBody(req));}catch{return reply(res,400,errors.invalid);}
      let snapshot:ReturnType<PartyStore['read']>;
      try{snapshot=store.read(id);}catch{return reply(res,404,errors.hidden);}
      if(!snapshot||snapshot.party.phase!=='open'||!snapshot.party.members.some(member=>member.id===actor))return reply(res,404,errors.hidden);
      let party:ReturnType<typeof createParty>;
      try{party=applyPartyCommand(snapshot.party,actor,command);}catch{return reply(res,409,errors.invalid);}
      if(party!==snapshot.party)try{snapshot=store.save(party);}catch{return reply(res,503,errors.unavailable);}
      if(command.type==='leave'||command.type==='dissolve'){
        res.writeHead(204,{'cache-control':'no-store','cross-origin-resource-policy':'same-origin'});
        res.end();
        return;
      }
      return reply(res,200,view(snapshot,actor));
    }
    try{
      const snapshot=store.read(id);
      if(!snapshot||snapshot.party.phase==='dissolved'||!snapshot.party.members.some(member=>member.id===actor))return reply(res,404,errors.hidden);
      return reply(res,200,view(snapshot,actor));
    }catch{return reply(res,404,errors.hidden);}
  };
  return Object.assign(handle,{asyncParty(partyId:string,actor:string){
    try{
      const snapshot=store?.read(partyId);
      const party=snapshot?.party;
      if(!party)return;
      const view=party.members.some(m=>m.id===actor)?projectParty(party,actor):null;
      return {actor,epoch:party.epoch,member:!!view&&party.phase!=='dissolved',open:!!view&&party.phase==='open'&&view.winner==='mosaic',
        host:!!view&&party.hostId===actor,players:party.members.filter(m=>m.role==='player').map(({id,name,ready})=>({id,name,ready}))};
    }catch{return;}
  },recordCompleted(partyId:string,matchId:string){
    const snapshot=store?.read(partyId);
    if(snapshot?.reservation?.status==='committed'&&snapshot.reservation.matchId===matchId)resolveRoom(snapshot);
  }});
}
