import {randomBytes} from 'node:crypto';
import { generateTournamentPods, type TournamentPlan } from './party-tournament.js';
import {closeSync,constants,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,opendirSync,readSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {releasedGameIds} from '@opentaverns/game-catalog';
import {z} from 'zod';
import {maxPartyInviteSeconds} from './party-invite';
import {partyLimits,reopenParty,validateParty,type Party} from './party-model';
import {partyResultSchema,validPartyResult,type PartyResult} from './party-result';

const limitBytes=48*1024;
const limitFiles=1024;
const limitStaging=16;
const limitHistory=20;
const idPattern=/^[A-Za-z0-9_-]{1,64}$/;
const snapshotPattern=/^([A-Za-z0-9_-]{1,64})\.json$/;
const stagingPattern=/^\.staged-[a-f0-9]{32}\.tmp$/;
const id=z.string().regex(idPattern);
const roomCode=z.string().regex(/^[A-Z0-9]{6}$/);
const versioned=z.number().int().nonnegative();
const gameId=z.enum(releasedGameIds);
const seat=z.object({id,name:z.string().min(1).max(24),role:z.enum(['player','spectator'])}).strict();
const membersLimit=partyLimits.players+partyLimits.spectators;
const partyShape=z.object({
  id,hostId:id,revision:versioned,epoch:versioned,phase:z.enum(['open','launched','dissolved']),
  members:z.array(seat.extend({ready:z.boolean(),readyVersion:versioned,vote:gameId.nullable(),voteVersion:versioned})).min(1).max(membersLimit),
  launch:z.object({epoch:versioned,requestId:id,gameId,hostId:id,lineup:z.array(seat).min(1).max(membersLimit)}).strict().nullable(),
}).strict();
const reservationFields={epoch:versioned,launchId:id,roomCode};
const receiptShape=z.discriminatedUnion('status',[
  z.object({...reservationFields,status:z.literal('pending')}).strict(),
  z.object({...reservationFields,status:z.literal('canceled')}).strict(),
  z.object({...reservationFields,status:z.literal('committed'),matchId:id}).strict(),
]);
const generation=z.number().int().positive();
const invitationShape=z.discriminatedUnion('active',[
  z.object({active:z.literal(true),generation,issuedAt:versioned,expiresAt:versioned}).strict(),
  z.object({active:z.literal(false),generation}).strict(),
]);
const resultEntry=z.object({...reservationFields,gameId,matchId:id,completedAt:versioned,
  rosterDigest:z.string().regex(/^[a-f0-9]{64}$/),result:partyResultSchema}).strict();
const seriesShape=z.object({targetRounds:z.union([z.literal(3),z.literal(5)]),rotateHost:z.boolean(),startIndex:versioned,playlist:z.array(gameId).min(2).max(5).optional()}).strict();
const tournamentShape=z.object({podSize:z.union([z.literal(2),z.literal(3),z.literal(4)]),round:versioned,
  pods:z.array(z.object({tableIndex:versioned,playerIds:z.array(id).min(2).max(4)}).strict()).max(8)}).strict();
const snapshotShape=z.object({version:z.literal(1),party:partyShape,reservation:receiptShape.nullable(),invitation:invitationShape.optional(),
  history:z.array(resultEntry).max(limitHistory).optional(),series:seriesShape.optional(),tournament:tournamentShape.optional()}).strict();
export type PartySnapshot=z.infer<typeof snapshotShape>;
export type PartyHistoryEntry=z.infer<typeof resultEntry>;
export type PartySeriesConfig=z.infer<typeof seriesShape>;
export type PartyTournament=TournamentPlan;
export type PartySeriesSummary={targetRounds:3|5;completedRounds:number;finished:boolean;rotateHost:boolean;playlist?:readonly string[];nextPlaylistGame?:string|null;standings:{name:string;points:number;wins:number;rounds:number}[]};

export function summarizePartySeries(party:Party,history:readonly PartyHistoryEntry[],series:PartySeriesConfig):PartySeriesSummary {
  const slice=history.slice(Math.min(series.startIndex,history.length),Math.min(series.startIndex,history.length)+series.targetRounds);
  const table=new Map<string,{name:string;points:number;wins:number;rounds:number}>();
  for(const m of party.members)table.set(m.name,{name:m.name,points:0,wins:0,rounds:0});
  for(const entry of slice){
    for(const row of table.values())row.rounds++;
    if(entry.result.type==='players'){
      const bonus=entry.result.winners.length===1?3:2;
      for(const w of entry.result.winners){
        const row=table.get(w)??{name:w,points:0,wins:0,rounds:1};
        row.points+=bonus;
        row.wins++;
        table.set(w,row);
      }
    }
    for(const row of table.values())row.points+=1;
  }
  const standings=[...table.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name));
  const nextPlaylistGame=series.playlist&&slice.length<series.playlist.length?series.playlist[slice.length]!:null;
  return {targetRounds:series.targetRounds,completedRounds:slice.length,finished:slice.length>=series.targetRounds,rotateHost:series.rotateHost,...(series.playlist?{playlist:series.playlist,nextPlaylistGame}:{}),standings};
}
const links=({reservation,history=[]}:PartySnapshot)=>reservation?[...history,reservation]:history;

function need(condition:unknown,message:string):asserts condition { if(!condition) throw Error(message); }
function decode(value:unknown,expectedId:string):PartySnapshot {
  const result=snapshotShape.safeParse(value);
  need(result.success,'Unsupported or damaged party snapshot.');
  const snapshot=result.data;
  need(snapshot.party.id===expectedId,'Party snapshot identity mismatch.');
  validateParty(snapshot.party);
  const invite=snapshot.invitation;
  if(invite?.active) need(snapshot.party.phase==='open'&&invite.expiresAt>invite.issuedAt&&invite.expiresAt-invite.issuedAt<=maxPartyInviteSeconds,'Invalid saved party invitation.');
  need(snapshot.party.launch ? snapshot.reservation?.epoch===snapshot.party.launch.epoch : snapshot.reservation===null,'Party launch reservation mismatch.');
  let epoch=-1;
  for(const entry of snapshot.history??[]){
    need(entry.epoch>epoch&&entry.epoch<snapshot.party.epoch&&validPartyResult(entry.gameId,entry.result),'Invalid saved party result.');
    epoch=entry.epoch;
  }
  return snapshot;
}
function missing(error:unknown) { return (error as NodeJS.ErrnoException)?.code==='ENOENT'; }

/** On-disk domain snapshots only. The caller must hold the parent TableStore's
 * single-writer process lock. Room-code availability and exact room linkage
 * must be checked by the caller before reserving/committing, respectively.
 * File fsync + same-directory rename protect a replaced snapshot from a failed
 * write; no power-loss or cross-file transaction guarantees are implied.
 */
export class PartyStore {
  readonly directory:string;
  constructor(dataDirectory:string,private readonly hooks:{beforeRename?:()=>void}={}) {
    this.directory=join(dataDirectory,'parties');
    try { mkdirSync(this.directory,{mode:0o700}); }
    catch(error) { if((error as NodeJS.ErrnoException)?.code!=='EEXIST') throw error; }
    this.checkDirectory();
  }
  private checkDirectory() { need(lstatSync(this.directory).isDirectory(),'Invalid party storage directory.'); }
  private path(partyId:string) {
    need(typeof partyId==='string'&&idPattern.test(partyId),'Invalid party storage identity.');
    return join(this.directory,`${partyId}.json`);
  }
  read(partyId:string):PartySnapshot|null {
    this.checkDirectory();
    const path=this.path(partyId);
    let fd:number;
    try {
      need(lstatSync(path).isFile(),'Invalid party snapshot file.');
      fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    } catch(error) { if(missing(error)) return null; throw error; }
    try {
      const before=fstatSync(fd);
      need(before.isFile()&&before.size>0&&before.size<=limitBytes,'Invalid party snapshot size.');
      const bytes=Buffer.alloc(before.size);
      let offset=0;
      while(offset<bytes.length) {
        const count=readSync(fd,bytes,offset,bytes.length-offset,null);
        need(count>0,'Party snapshot changed while reading.');
        offset+=count;
      }
      const after=fstatSync(fd), current=lstatSync(path);
      need(current.isFile()&&current.ino===before.ino&&current.dev===before.dev&&after.size===before.size&&after.mtimeMs===before.mtimeMs&&after.ctimeMs===before.ctimeMs,'Party snapshot changed while reading.');
      let raw:string,value:unknown;
      try { raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes); value=JSON.parse(raw); }
      catch { throw Error('Unsupported or damaged party snapshot.'); }
      const snapshot=decode(value,partyId);
      need(JSON.stringify(snapshot)===raw,'Non-canonical party snapshot.');
      return snapshot;
    } finally { closeSync(fd); }
  }
  load():PartySnapshot[] {
    this.checkDirectory();
    const entries=opendirSync(this.directory), out:PartySnapshot[]=[];
    try {
      let staged=0;
      for(let entry=entries.readSync();entry;entry=entries.readSync()) {
        if(stagingPattern.test(entry.name)&&entry.isFile()) {
          need(++staged<=limitStaging,'Party storage staging limit exceeded.'); continue;
        }
        need(out.length<limitFiles,'Party storage entry limit exceeded.');
        const match=snapshotPattern.exec(entry.name);
        need(match?.[1]&&entry.isFile(),'Unexpected party storage entry.');
        const snapshot=this.read(match[1]);
        need(snapshot,'Party snapshot disappeared while loading.');
        out.push(snapshot);
      }
    } finally { entries.closeSync(); }
    const roomCodes=new Set<string>(), launchIds=new Set<string>();
    for(const r of out.flatMap(links)) {
      need(!roomCodes.has(r.roomCode)&&!launchIds.has(r.launchId),'Colliding saved party reservations.');
      roomCodes.add(r.roomCode); launchIds.add(r.launchId);
    }
    return out.sort((first,second)=>first.party.id.localeCompare(second.party.id));
  }
  reservedRoomCodes():ReadonlySet<string> { return new Set(this.load().flatMap(links).map(link=>link.roomCode)); }
  private write(partyId:string,snapshot:PartySnapshot):PartySnapshot {
    this.checkDirectory();
    const path=this.path(partyId), validated=decode(snapshot,partyId);
    const serialized=JSON.stringify(validated);
    need(Buffer.byteLength(serialized)<=limitBytes,'Party snapshot exceeds the size limit.');
    const temp=join(this.directory,`.staged-${randomBytes(16).toString('hex')}.tmp`);
    const fd=openSync(temp,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
    let renamed=false;
    try {
      try { writeFileSync(fd,serialized); fsyncSync(fd); }
      finally { closeSync(fd); }
      this.hooks.beforeRename?.();
      renameSync(temp,path);
      renamed=true;
      return validated;
    } finally { if(!renamed) unlinkSync(temp); }
  }
  // Returns metadata only. The HTTP boundary signs a token only after the
  // generation is durable. A failed write leaves the last invitation intact.
  rotateInvite(partyId:string,actorId:string,nowSeconds:number,ttlSeconds:number):PartySnapshot {
    const old=this.read(partyId);
    need(old&&old.party.phase==='open'&&old.party.hostId===actorId,'Only the current host can issue a party invitation.');
    need(Number.isSafeInteger(nowSeconds)&&nowSeconds>=0&&Number.isSafeInteger(ttlSeconds)&&ttlSeconds>0&&ttlSeconds<=maxPartyInviteSeconds&&Number.isSafeInteger(nowSeconds+ttlSeconds),'Invalid invitation validity window.');
    const generation=(old.invitation?.generation??0)+1;
    need(Number.isSafeInteger(generation),'Party invitation generation exhausted.');
    return this.write(partyId,{...old,invitation:{active:true,generation,issuedAt:nowSeconds,expiresAt:nowSeconds+ttlSeconds}});
  }
  save(party:Party):PartySnapshot {
    const old=this.read(party.id);
    const invite=old?.invitation;
    const invitation=invite && (party.hostId!==old.party.hostId||party.phase!=='open')?{active:false,generation:invite.generation}:invite;
    const snapshot=decode({version:1,party,reservation:null,...(invitation?{invitation}:{}),...(old?.history?{history:old.history}:{}),...(old?.series?{series:old.series}:{}),...(old?.tournament?{tournament:old.tournament}:{})},party.id);
    if(old&&isDeepStrictEqual(old,snapshot)) return old;
    need(old ? old.party.phase==='open'&&party.revision===old.party.revision+1 : party.phase==='open'&&party.revision===0&&party.epoch===0,'Stale party snapshot.');
    if(!old) need(this.load().length<limitFiles,'Party storage entry limit exceeded.');
    return this.write(party.id,snapshot);
  }
  reserveLaunch(party:Party,link:{launchId:string;roomCode:string}):PartySnapshot {
    need(party.launch,'A frozen party launch is required.');
    const old=this.read(party.id);
    const invitation=old?.invitation;
    const snapshot=decode({version:1,party,reservation:{status:'pending',epoch:party.launch.epoch,...link},
      ...(invitation?{invitation:{active:false,generation:invitation.generation}}:{}),...(old?.history?{history:old.history}:{}),...(old?.series?{series:old.series}:{}),...(old?.tournament?{tournament:old.tournament}:{})},party.id);
    need(old,'Save the party before launch.');
    const reservation=old.reservation;
    if(reservation) {
      need(isDeepStrictEqual(old.party,party)&&reservation.launchId===link.launchId&&reservation.roomCode===link.roomCode,'Party launch has already been reserved.');
      return old;
    }
    need(old.party.phase==='open'&&old.party.epoch===party.epoch&&party.revision===old.party.revision+1,'Stale party launch.');
    const opened={...old.party,revision:party.revision,phase:'launched',launch:party.launch};
    need(isDeepStrictEqual(opened,party),'Frozen launch does not match the saved party.');
    need(!this.load().flatMap(links).some(r=>r.roomCode===link.roomCode||r.launchId===link.launchId),'Party launch link collision.');
    return this.write(party.id,snapshot);
  }
  settleLaunch(partyId:string,link:{launchId:string;roomCode:string},outcome:{status:'canceled'}|{status:'committed';matchId:string}):PartySnapshot {
    const old=this.read(partyId), reservation=old?.reservation;
    need(old&&reservation&&reservation.launchId===link.launchId&&reservation.roomCode===link.roomCode,'No matching party launch reservation.');
    const updated=decode({...old,reservation:{...link,epoch:reservation.epoch,...outcome}},partyId);
    if(isDeepStrictEqual(old,updated)) return old;
    need(reservation.status==='pending','Party launch already settled.');
    return this.write(partyId,updated);
  }
  setSeries(partyId:string,actorId:string,config:{targetRounds:3|5;rotateHost:boolean;playlist?:(typeof releasedGameIds)[number][]}|null):PartySnapshot {
    const old=this.read(partyId);
    need(old&&old.party.phase==='open'&&old.party.hostId===actorId,'Only the current host can configure a series.');
    if(config===null){
      const next={...old};delete next.series;
      return this.write(partyId,next);
    }
    return this.write(partyId,{...old,series:{targetRounds:config.targetRounds,rotateHost:config.rotateHost,startIndex:old.history?.length??0,...(config.playlist?.length?{playlist:config.playlist}:{})}});
  }
  setTournament(partyId:string,actorId:string,config:{podSize:2|3|4;round?:number}|null):PartySnapshot {
    const old=this.read(partyId);
    need(old&&old.party.phase==='open'&&old.party.hostId===actorId,'Only the current host can configure tournament pods.');
    if(config===null){
      const next={...old};delete next.tournament;
      return this.write(partyId,next);
    }
    const players=old.party.members.filter(m=>m.role==='player').map(m=>({id:m.id,name:m.name}));
    const plan=generateTournamentPods(players,config.podSize,config.round??((old.tournament?.round??0)+1));
    return this.write(partyId,{...old,tournament:plan});
  }
  recordResult(partyId:string,link:{launchId:string;roomCode:string;matchId:string},result:PartyResult,rosterDigest:string,completedAt:number) {
    const old=this.read(partyId);
    need(old,'No matching party launch reservation.');
    const {reservation,party,history=[]}=old;
    const previous=history.find(entry=>entry.launchId===link.launchId);
    if(previous){
      need(previous.roomCode===link.roomCode&&previous.matchId===link.matchId&&previous.rosterDigest===rosterDigest&&
        isDeepStrictEqual(previous.result,result),'Party match result already recorded.');
      return old;
    }
    need(party.launch&&reservation?.status==='committed'&&reservation.launchId===link.launchId&&
      reservation.roomCode===link.roomCode&&reservation.matchId===link.matchId,'No matching committed party launch.');
    const entry={epoch:reservation.epoch,...link,gameId:party.launch.gameId,completedAt,rosterDigest,result};
    const reopened=reopenParty(party);
    if(old.series?.rotateHost&&reopened.members.length>1){
      const idx=reopened.members.findIndex(m=>m.id===reopened.hostId);
      if(idx>=0)reopened.hostId=reopened.members[(idx+1)%reopened.members.length]!.id;
    }
    return this.write(partyId,{...old,party:reopened,reservation:null,history:[...history,entry].slice(-limitHistory)});
  }
  cancelRound(partyId:string,epoch:number):PartySnapshot {
    const old=this.read(partyId);
    need(old?.reservation?.epoch===epoch,'No matching party launch reservation.');
    return this.write(partyId,{...old,party:reopenParty(old.party),reservation:null});
  }
}
