import {applyAction,createGame,fallbackAction} from '@opentaverns/mosaic';
import {expect,test} from 'vitest';
import {captureMosaicArchive,readMosaicArchive} from './mosaic-archive';

const seats=[{id:'secret-seat-a',name:'A'},{id:'secret-seat-b',name:'B'}];
const members=[{seatId:seats[0]!.id,memberId:'member-a'},{seatId:seats[1]!.id,memberId:'member-b'}];
const started=()=>createGame(seats,1729);
const completed=()=>{
  let game=started();
  while(game.phase!=='GAME_OVER')game=applyAction(game,game.active!,fallbackAction(game));
  return game;
};
test('only completed games with exact frozen memberships are archiveable',()=>{
  expect(()=>captureMosaicArchive('match-id',1,started(),members)).toThrow();
  const game=completed();
  const differentSeed={...game,seed:game.seed+1};
  expect(()=>captureMosaicArchive('match-id',1,differentSeed,members)).toThrow();
  expect(()=>captureMosaicArchive('match-id',1,game,[members[0]!,members[0]!])).toThrow();
  expect(()=>captureMosaicArchive('match-id',1,game,[members[0]!,{seatId:'absent',memberId:'member-b'}])).toThrow();
});
test('playing guests can step through real completed gameplay without exposing internal identities or future tiles',()=>{
  const game=completed(), archive=captureMosaicArchive('match-id',1000,game,members);
  expect(readMosaicArchive(archive,'outsider',0)).toBeNull();
  expect(readMosaicArchive(archive,'member-a',21)).toBeNull();
  const first=readMosaicArchive(archive,'member-a',0)!;
  const middle=readMosaicArchive(archive,'member-a',10)!;
  const last=readMosaicArchive(archive,'member-b',20)!;
  expect(first.boards.every(board=>board.board.every(tile=>tile===null))).toBe(true);
  expect(middle.boards.flatMap(board=>board.board).filter(Boolean)).toHaveLength(20);
  expect(middle.boards.every(board=>!board.winner)).toBe(true);
  expect(last.finished).toBe(true);
  expect(last.boards.filter(board=>board.winner).map(board=>board.name)).toEqual(game.players.filter(p=>game.winners.includes(p.id)).map(p=>p.name));
  expect(JSON.stringify(last)).not.toMatch(/secret-seat|member-[ab]|"seed"|"rng"|"bag"|"actionLog"/);
});
