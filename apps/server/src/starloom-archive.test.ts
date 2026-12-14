import { expect, test } from 'vitest';
import { applyAction, calculateScore, createGame, project, type Action, type Game } from '@opentaverns/starloom';
import { nextBotAction } from '@opentaverns/starloom/simulate';
import { captureStarloomArchive, readStarloomArchive, starloomHistoryLifetimeMs } from './starloom-archive';

const original=Array.from({length:5},(_,i)=>({id:'seat-opaque-'+i,name:'Astronomer '+i}));
const membership=original.map((p,i)=>({seatId:p.id,memberId:'member-opaque-'+i}));
const endAt=70000;
function complete(count:number) {
  let game=createGame(original.slice(0,count),29);
  const allowed:Game[]=[game];
  while(game.phase!=='GAME_OVER') {
    const actor=game.active??'@system';
    const action:Action=game.active?nextBotAction(project(game),actor)!:
      {type:'TIMEOUT',round:game.round,revision:game.revision,phase:game.phase};
    game=applyAction(game,actor,action);
    allowed.push(game);
  }
  return allowed;
}
function checkFramePrivacy(frame:unknown) {
  const text=JSON.stringify(frame);
  expect(text).not.toMatch(/seat-opaque|member-opaque|"(?:seed|rng|deck|actionLog|connected|triggered)"|r[1-6]-d[0-9]+/);
}
test('real two- and five-seat matches reconstruct exact historical boards and outcomes without future draws',()=>{
  for(const count of [2,5]) {
    const history=complete(count),final=history.at(-1)!;
    final.players[0]!.connected=false;
    const archive=captureStarloomArchive('sample-match',endAt,final,membership.slice(0,count));
    expect(archive.frames).toBe(history.length);
    for(const [index,state] of history.entries()) {
      const current=readStarloomArchive(archive,membership[0]!.memberId,index,endAt)!;
      expect(current.board.market).toEqual(state.market.map(i=>i.type));
      expect(current.board.dice.map(d=>[d.color,d.value,d.status])).toEqual(state.dice.map(d=>[d.color,d.value,d.status]));
      expect(current.board.players.map(p=>p.score.total)).toEqual(state.players.map(p=>calculateScore(state,p).total));
      expect(current.board.winners).toEqual(state.winners.map(id=>state.players.find(p=>p.id===id)!.seat+1));
      expect(current.board.action.type).toBe(state.history.at(-1)!.type);
      checkFramePrivacy(current);
    }
    expect(history[0]!.deck.length).toBeGreaterThan(final.deck.length);
    expect(readStarloomArchive(archive,membership[1]!.memberId,0,endAt)).toEqual(
      readStarloomArchive(archive,membership[0]!.memberId,0,endAt));
  }
});
test('unverified inputs, live states, roster changes and altered final snapshots cannot create replay handles',()=>{
  const past=complete(2),final=past.at(-1)!,originals=membership.slice(0,2);
  for(const game of [past[0]!,past.at(-2)!,{...final,winners:[]},{...final,seed:final.seed+1},
    {...final,actionLog:final.actionLog.slice(1)},{...final,players:final.players.map(p=>({...p,focus:99}))}]) {
    expect(()=>captureStarloomArchive('sample',endAt,game,originals)).toThrow('Starloom archive unavailable.');
  }
  for(const seats of [membership,[originals[0]!,originals[0]!],[originals[0]!,{...originals[1]!,seatId:'late-spectator'}],
    [originals[0]!,{...originals[1]!,memberId:originals[0]!.memberId}]]) {
    expect(()=>captureStarloomArchive('sample',endAt,final,seats)).toThrow('Starloom archive unavailable.');
  }
});
test('only the original roster can read an unexpired genuine handle, and returned views cannot edit it',()=>{
  const final=complete(2).at(-1)!,archive=captureStarloomArchive('sample',endAt,final,membership.slice(0,2));
  const owner=membership[0]!.memberId;
  expect(readStarloomArchive({...archive},owner,0,endAt)).toBeNull();
  expect(readStarloomArchive(archive,'late-spectator',0,endAt)).toBeNull();
  expect(readStarloomArchive(archive,membership[0]!.seatId,0,endAt)).toBeNull();
  for(const bad of [-1,0.5,NaN,archive.frames])expect(readStarloomArchive(archive,owner,bad,endAt)).toBeNull();
  expect(readStarloomArchive(archive,owner,0,endAt-1)).toBeNull();
  const copy=readStarloomArchive(archive,owner,0,endAt+starloomHistoryLifetimeMs-1)!;
  copy.board.market.length=0;
  expect(readStarloomArchive(archive,owner,0,endAt)!.board.market).toHaveLength(5);
  expect(readStarloomArchive(archive,owner,0,endAt+starloomHistoryLifetimeMs)).toBeNull();
});
