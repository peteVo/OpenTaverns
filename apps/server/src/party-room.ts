import {createHash} from 'node:crypto';
import type {GameId} from '@opentaverns/game-catalog';
import {z} from 'zod';
import type {PartyHistoryEntry,PartySnapshot} from './party-store';

export const partyLinkSchema=z.object({
  partyId:z.string().regex(/^[a-f0-9]{48}$/),
  launchId:z.string().regex(/^[a-f0-9]{24}$/),
  epoch:z.number().int().nonnegative(),
}).strict();
export type PartyLink=z.infer<typeof partyLinkSchema>;

export function partySeatId(launchId:string,memberId:string) {
  return createHash('sha256').update('opentaverns:party-seat:v1\0').update(launchId).update('\0').update(memberId).digest('hex').slice(0,24);
}

type LinkedRoom={
  matchId:string;
  code:string;
  gameId:GameId;
  partyLink?:PartyLink;
  host:string;
  hostOnly?:{id:string;name:string;token:string};
  seats:readonly {id:string;name:string;token?:string;bot:boolean}[];
  spectators:ReadonlyMap<string,string>;
};

export function partyRosterDigest(room:LinkedRoom) {
  const hostOnly=room.hostOnly;
  const roster=[room.host,hostOnly?[hostOnly.id,hostOnly.name,hostOnly.token]:null,
    room.seats.map(({id,name,token,bot})=>[id,name,token,bot]),[...room.spectators]];
  return createHash('sha256').update('opentaverns:party-roster:v1\0').update(JSON.stringify(roster)).digest('hex');
}

export function matchesCompletedPartyRoom(partyId:string,entry:PartyHistoryEntry,room:LinkedRoom) {
  const link=room.partyLink;
  return link?.partyId===partyId&&link.launchId===entry.launchId&&link.epoch===entry.epoch&&room.code===entry.roomCode&&
    room.gameId===entry.gameId&&room.matchId===entry.matchId&&partyRosterDigest(room)===entry.rosterDigest;
}

export function matchesPartyRoom(snapshot:PartySnapshot,room:LinkedRoom) {
  const {party,reservation}=snapshot;
  const launch=party.launch;
  const link=room.partyLink;
  if(!launch||!reservation||!link||room.code!==reservation.roomCode||room.gameId!==launch.gameId||
    link.partyId!==party.id||link.launchId!==reservation.launchId||link.epoch!==launch.epoch)return false;

  const players=launch.lineup.filter(member=>member.role==='player');
  const spectators=launch.lineup.filter(member=>member.role==='spectator');
  if(room.seats.length!==players.length||room.spectators.size!==spectators.length)return false;
  if(!players.every((member,index)=>{
    const seat=room.seats[index];
    return seat?.id===partySeatId(link.launchId,member.id)&&seat.token===member.id&&seat.name===member.name&&!seat.bot;
  }))return false;
  if(!spectators.every(member=>room.spectators.get(member.id)===member.name))return false;

  const host=launch.lineup.find(member=>member.id===launch.hostId);
  if(host?.role==='player')return !room.hostOnly&&room.seats.some(seat=>seat.id===room.host&&seat.token===host.id);
  return !!host&&room.host===partySeatId(link.launchId,host.id)&&room.hostOnly?.id===room.host&&room.hostOnly.token===host.id&&room.hostOnly.name===host.name;
}
