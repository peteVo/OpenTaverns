import {isDeepStrictEqual} from 'node:util';
import {applyAction,createGame,project,validateGame,type Game} from '@opentaverns/mosaic';

type SeatIdentity={seatId:string;memberId:string};
type Archive={matchId:string;completedAt:number;rulesVersion:1;seats:readonly SeatIdentity[];game:Game};
const replay=(terminal:Game,frame:number)=>{
  let state=createGame(terminal.players.map(({id,name})=>({id,name})),terminal.seed);
  for(const entry of terminal.actionLog.slice(0,frame))state=applyAction(state,entry.actor,entry.action);
  return state;
};
const gameWithoutPresence=(game:Game)=>({...game,players:game.players.map(player=>({...player,connected:true}))});
const validId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=64&&/^[A-Za-z0-9_-]+$/.test(id);

/** Server-only, from the authoritative terminal snapshot and frozen identity
 * binding. No request-body identities, tutorial state or speculative results. */
export function captureMosaicArchive(matchId:string,completedAt:number,game:Game,seats:readonly SeatIdentity[]):Archive {
  if(!validId(matchId)||!Number.isSafeInteger(completedAt)||completedAt<0||game.phase!=='GAME_OVER'||
     game.gameVersion!==1||game.actionLog.length!==game.players.length*10||game.actionLog.length>40||
     seats.length!==game.players.length||new Set(seats.map(s=>s.memberId)).size!==seats.length||
     new Set(seats.map(s=>s.seatId)).size!==seats.length||
     !seats.every(s=>validId(s.seatId)&&validId(s.memberId)&&game.players.some(p=>p.id===s.seatId)))throw Error('Mosaic archive is unavailable.');
  validateGame(game);
  if(!isDeepStrictEqual(gameWithoutPresence(game),gameWithoutPresence(replay(game,game.actionLog.length))))throw Error('Mosaic archive does not match the final game.');
  return {matchId,completedAt,rulesVersion:1,seats:seats.map(({seatId,memberId})=>({seatId,memberId})),game:structuredClone(game)};
}

/** The authenticated identity comes from the future server adapter. Only
 * actual playing members can view completed frames. No seeds, internal seat
 * IDs, raw action log, membership IDs, or unrelated records leave this view. */
export function readMosaicArchive(archive:Archive,authenticatedMemberId:string,frame:number) {
  if(archive.rulesVersion!==1||archive.game.phase!=='GAME_OVER'||!validId(authenticatedMemberId)||
     !archive.seats.some(s=>s.memberId===authenticatedMemberId)||!Number.isInteger(frame)||
     frame<0||frame>archive.game.actionLog.length)return null;
  const view=project(replay(archive.game,frame));
  return {matchId:archive.matchId,completedAt:archive.completedAt,rulesVersion:archive.rulesVersion,
    frame,frames:archive.game.actionLog.length,round:view.round,finished:view.phase==='GAME_OVER',
    boards:view.players.map(({seat,name,board,score})=>({seat,name,board:board.map(tile=>tile?.family??null),
      score:score.total,winner:view.winners.includes(view.players[seat]!.id)})),
    available:view.market.map(palette=>palette?.tiles.map(tile=>tile.family)??null),commissions:view.commissions};
}
