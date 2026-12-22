import {gameCatalog,isPreviewGame,releasedGameIds,type GameId,type PreviewGameId} from '@opentaverns/game-catalog';

export const partyLimits = {players:18,spectators:8} as const;
export type PartyRole = 'player' | 'spectator';
type ReleasedGame = Exclude<GameId,PreviewGameId>;
type Member = {id:string;name:string;role:PartyRole;ready:boolean;readyVersion:number;vote:ReleasedGame|null;voteVersion:number};
export type PartyLaunch = {epoch:number;requestId:string;gameId:ReleasedGame;hostId:string;lineup:Pick<Member,'id'|'name'|'role'>[]};
export type Party = {id:string;hostId:string;revision:number;epoch:number;phase:'open'|'launched'|'dissolved';members:Member[];launch:PartyLaunch|null};
export type PartyCommand =
  | {type:'join';epoch:number;name:string;role:PartyRole}
  | {type:'leave';epoch:number}
  | {type:'role';epoch:number;role:PartyRole}
  | {type:'ready';epoch:number;version:number;ready:boolean}
  | {type:'vote';epoch:number;version:number;gameId:GameId|null}
  | {type:'transfer-host';epoch:number;memberId:string}
  | {type:'launch';epoch:number;revision:number;requestId:string}
  | {type:'dissolve';epoch:number};

function need(condition:unknown,message:string):asserts condition { if(!condition) throw Error(message); }
const validId = (id:unknown):id is string => typeof id==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const validRole = (role:unknown):role is PartyRole => role==='player'||role==='spectator';
function cleanName(value:unknown) {
  const name=typeof value==='string'?value.trim().replace(/\s+/gu,' '):'';
  need(name.length>0&&name.length<=24&&!/[\p{Cc}]/u.test(name),'Enter a display name of 1–24 characters.');
  return name;
}
const players = (p:Pick<Party,'members'>) => p.members.filter(member=>member.role==='player');
export function compatiblePartyGames(party:Pick<Party,'members'>):ReleasedGame[] {
  const count=players(party).length;
  return count<2?[]:releasedGameIds.filter(game=>count>=gameCatalog[game].minPlayers&&count<=gameCatalog[game].maxPlayers);
}
const tally = (party:Party) => compatiblePartyGames(party).map(gameId=>({gameId,votes:party.members.filter(member=>member.vote===gameId).length}));
function winner(party:Party):ReleasedGame|null {
  // Earlier catalogue entry wins a positive-count tie. Zero ballots elect nobody.
  const eligible=tally(party);
  return eligible.reduce<{gameId:ReleasedGame;votes:number}|null>((best,candidate)=>candidate.votes>(best?.votes??0)?candidate:best,null)?.gameId??null;
}

export function validateParty(party:Party) {
  need(validId(party.id)&&validId(party.hostId),'Invalid party identity.');
  need(Number.isSafeInteger(party.revision)&&party.revision>=0&&Number.isSafeInteger(party.epoch)&&party.epoch>=0&&party.epoch<=party.revision,'Invalid party revision.');
  need(['open','launched','dissolved'].includes(party.phase),'Invalid party phase.');
  need(party.members.length>0&&new Set(party.members.map(member=>member.id)).size===party.members.length&&party.members.some(member=>member.id===party.hostId),'Invalid party roster.');
  const count=players(party).length;
  need(count<=partyLimits.players&&party.members.length-count<=partyLimits.spectators,'That party role is full.');
  const eligible=compatiblePartyGames(party);
  for(const member of party.members) {
    need(validId(member.id)&&cleanName(member.name)===member.name&&validRole(member.role),'Invalid party member.');
    need(typeof member.ready==='boolean'&&(member.role==='player'||!member.ready),'Invalid readiness.');
    need(member.vote===null||eligible.includes(member.vote),'Invalid party ballot.');
    need([member.readyVersion,member.voteVersion].every(version=>Number.isSafeInteger(version)&&version>=0&&version<=party.revision),'Invalid member revision.');
  }
  if(party.phase==='dissolved') need(party.members.every(member=>!member.ready&&member.vote===null),'Dissolved party has pending activity.');
  if(party.phase==='launched') {
    const launch=party.launch;
    need(launch&&validId(launch.requestId)&&launch.hostId===party.hostId&&launch.epoch===party.epoch&&launch.gameId===winner(party)&&players(party).every(member=>member.ready),'Invalid party launch.');
    need(launch.lineup.length===party.members.length&&launch.lineup.every((seat,i)=>{
      const member=party.members[i]!;
      return seat.id===member.id&&seat.name===member.name&&seat.role===member.role;
    }),'Invalid frozen lineup.');
  } else need(party.launch===null,'Unexpected party launch.');
}

export function createParty(id:string,host:{id:string;name:string;role:PartyRole}):Party {
  const party:Party={id,hostId:host.id,revision:0,epoch:0,phase:'open',members:[{id:host.id,name:cleanName(host.name),role:host.role,ready:false,readyVersion:0,vote:null,voteVersion:0}],launch:null};
  validateParty(party);
  return party;
}
function accept(party:Party,update:Partial<Party>,reset=false):Party {
  const next={...party,...update,revision:party.revision+1,epoch:party.epoch+(reset?1:0)};
  if(reset) next.members=next.members.map(member=>({...member,ready:false,readyVersion:0,vote:null,voteVersion:0}));
  validateParty(next);
  return next;
}

export function reopenParty(party:Party):Party {
  need(party.phase==='launched','A frozen party is required.');
  return accept(party,{phase:'open',launch:null},true);
}

// The network adapter is responsible for authenticating this opaque actor ID.
export function applyPartyCommand(party:Party,actor:string,command:PartyCommand):Party {
  need(validId(actor),'No party member.');
  const self=party.members.find(member=>member.id===actor);
  if(party.phase==='launched'&&command.type==='launch') {
    need(self?.id===party.hostId,'Only the party host can launch.');
    need(command.epoch===party.epoch&&validId(command.requestId),'That launch request is stale or invalid.');
    return party; // A second host click or lost response returns the existing intent.
  }
  need(party.phase==='open','This party is not accepting changes.');
  need(command.epoch===party.epoch,'The party lineup changed. Review the current party.');
  if(command.type==='join') {
    if(self) return party;
    need(validRole(command.role),'Choose player or spectator.');
    return accept(party,{members:[...party.members,{id:actor,name:cleanName(command.name),role:command.role,ready:false,readyVersion:0,vote:null,voteVersion:0}]},true);
  }
  need(self,'No party member.');
  const changeSelf=(patch:Partial<Member>)=>party.members.map(member=>member.id===actor?{...member,...patch}:member);
  switch(command.type) {
    case 'leave':
      need(actor!==party.hostId,'Transfer the host role before leaving, or dissolve the party.');
      return accept(party,{members:party.members.filter(member=>member.id!==actor)},true);
    case 'role':
      need(validRole(command.role),'Choose player or spectator.');
      return self.role===command.role?party:accept(party,{members:changeSelf({role:command.role})},true);
    case 'ready':
      need(self.role==='player'&&typeof command.ready==='boolean','Only playing members can ready up.');
      if(self.ready===command.ready) return party;
      need(command.version===self.readyVersion,'That readiness update is stale.');
      return accept(party,{members:changeSelf({ready:command.ready,readyVersion:self.readyVersion+1})});
    case 'vote':
      need(command.gameId===null||(!isPreviewGame(command.gameId)&&compatiblePartyGames(party).includes(command.gameId)),'That game does not fit this lineup.');
      if(self.vote===command.gameId) return party;
      need(command.version===self.voteVersion,'That vote is stale.');
      return accept(party,{members:changeSelf({vote:command.gameId,voteVersion:self.voteVersion+1})});
    case 'transfer-host':
      need(actor===party.hostId,'Only the party host can transfer ownership.');
      need(party.members.some(member=>member.id===command.memberId),'Choose a current party member.');
      return actor===command.memberId?party:accept(party,{hostId:command.memberId},true);
    case 'dissolve':
      need(actor===party.hostId,'Only the party host can dissolve.');
      return accept(party,{phase:'dissolved'},true);
    case 'launch': {
      need(actor===party.hostId,'Only the party host can launch.');
      need(validId(command.requestId)&&command.revision===party.revision,'That launch request is stale or invalid.');
      const gameId=winner(party);
      need(gameId,'Choose a compatible game before launching.');
      need(players(party).every(member=>member.ready),'Wait for every playing member to ready up.');
      return accept(party,{phase:'launched',launch:{epoch:party.epoch,requestId:command.requestId,gameId,hostId:party.hostId,
        lineup:party.members.map(({id,name,role})=>({id,name,role}))}});
    }
    default: throw Error('Unknown party command.');
  }
}

export function projectParty(party:Party,actor:string) {
  const self=party.members.find(member=>member.id===actor);
  need(self,'No party member.');
  return {
    id:party.id,hostId:party.hostId,epoch:party.epoch,revision:party.revision,phase:party.phase,
    members:party.members.map(({id,name,role,ready})=>({id,name,role,ready})),
    self:{id:self.id,role:self.role,vote:self.vote,voteVersion:self.voteVersion,readyVersion:self.readyVersion},tally:tally(party),winner:winner(party),
    launch:party.launch?{epoch:party.launch.epoch,gameId:party.launch.gameId}:null,
  };
}
