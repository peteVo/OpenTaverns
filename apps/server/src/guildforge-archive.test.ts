import { expect,test } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, type Game } from '@opentaverns/guildforge';
import { beginGuildforgeReplay, captureGuildforgeArchive, readGuildforgeArchive } from './guildforge-archive';

const seats=['An','Bình','Caro','Dara'].map((name,i)=>({name,seatId:'internal-seat-'+i,memberId:i===3?null:'member-secret-'+i}));
function play(n:number,seed:number){
  const players=seats.slice(0,n),{binding,game:initial}=beginGuildforgeReplay('match-'+n,players,seed);
  let game=initial;
  const samples=new Map<number,Game>([[0,game]]);
  let usedChoice=false;
  while(game.phase!=='GAME_OVER'){
    const actor=game.active!,action=nextBotAction(project(game,actor),game.turn%2?'economy':'renown')!;
    const decorated=Object.assign({},action,{ignoredUserMetadata:'do-not-record'});
    game=applyAction(game,actor,decorated);
    expect(game.revision).toBeLessThan(600);
    if(game.phase==='CHOICE'&&!usedChoice){usedChoice=true;samples.set(game.revision,game);}
    if(game.revision===15){game=restoreGame(serializeGame(game));samples.set(15,game);}
  }
  game.players[0]!.connected=false;samples.set(game.revision,game);
  return {binding,game,samples,players};
}

for(const count of [2,3,4])test('full Guildforge replay for '+count+' seats shares no private zones',()=>{
  const {binding,game,samples,players}=play(count,42+count);
  expect(game.turn).toBe(count*12);expect(game.replay!.steps).toHaveLength(game.revision);
  expect(JSON.stringify(game.replay)).not.toContain('do-not-record');
  const h=captureGuildforgeArchive(binding,1000,game);
  expect(Object.keys(h).sort()).toEqual(['completedAt','frames','matchId']);
  for(const [frame,reference] of samples)for(const [i,p] of players.entries()){
    if(!p.memberId)continue;
    const source=project(reference,p.seatId);
    for(const mode of ['viewer','public'] as const){
      const f=readGuildforgeArchive(h,p.memberId,frame,mode)!;
      expect(f.phase).toBe(source.phase);expect(f.market).toEqual(source.market);
      expect(f.winners).toEqual(source.winners.map(id=>players.findIndex(s=>s.seatId===id)));
      expect(f.players.map(row=>row.score)).toEqual(source.players.map(row=>row.score));
      expect(f.players.map(row=>row.played)).toEqual(source.players.map(row=>row.played));
      if(mode==='viewer')expect(f.self).toEqual({seat:i,hand:source.self!.hand});else expect(f.self).toBeNull();
      for(const row of f.players)expect(Object.keys(row).sort()).toEqual(['deckCount','discardCount','handCount','name','played','score','seat']);
      expect(JSON.stringify(f)).not.toMatch(/internal-seat-|member-secret-|do-not-record|"(?:seed|rng|replay|steps|actionLog|deck|discard|legal|connected)":/);
    }
  }
  for(const id of ['spectator','internal-seat-0','internal-seat-3','outsider',''])expect(readGuildforgeArchive(h,id,0,'viewer')).toBeNull();
  for(const n of [-1,0.5,NaN,h.frames+1])expect(readGuildforgeArchive(h,players[0]!.memberId!,n)).toBeNull();
  const f=readGuildforgeArchive(h,players[0]!.memberId!,0,'viewer')!;
  f.self!.hand.length=0;game.replay!.steps.length=0;
  expect(readGuildforgeArchive(h,players[0]!.memberId!,0,'viewer')!.self!.hand).toHaveLength(5);
});

test('legacy games never acquire partial traces; only accepted canonical moves are recorded',()=>{
  const players=seats.slice(0,2).map(s=>({id:s.seatId,name:s.name}));
  let legacy=createGame(players,17);
  legacy=restoreGame(serializeGame(applyAction(legacy,legacy.active!,{type:'MARKET',revision:0})));
  expect(legacy).not.toHaveProperty('replay');expect(project(legacy,legacy.active)).not.toHaveProperty('replay');
  const {binding,game}=beginGuildforgeReplay('fresh',seats.slice(0,2),17);
  const bytes=serializeGame(game);
  expect(()=>applyAction(game,'outsider',{type:'MARKET',revision:0})).toThrow();
  expect(()=>applyAction(game,game.active!,{type:'BUY',card:'beacon',revision:0})).toThrow();
  expect(serializeGame(game)).toBe(bytes);
  expect(()=>captureGuildforgeArchive(binding,1000,legacy)).toThrow();
  expect(()=>captureGuildforgeArchive(binding,1000,game)).toThrow();
  expect(project(game,game.active)).not.toHaveProperty('replay');
});

test('terminal equivalence includes hidden state and cannot substitute or enlarge the record',()=>{
  const {game,binding}=play(3,77);
  const changed=structuredClone(game);changed.rng=(changed.rng+1)>>>0;
  expect(()=>captureGuildforgeArchive(binding,1000,changed)).toThrow();
  const altered=structuredClone(game);const head=altered.replay!.steps[0]!;
  Object.assign(head,{private:'forged-metadata'});
  expect(()=>captureGuildforgeArchive(binding,1000,altered)).toThrow();
  const legacy=structuredClone(game);delete legacy.replay;
  expect(()=>captureGuildforgeArchive(binding,1000,legacy)).toThrow();
  const other=beginGuildforgeReplay('other-match',seats.slice(0,3),77).binding;
  expect(()=>captureGuildforgeArchive(other,1000,game)).toThrow();
  expect(()=>captureGuildforgeArchive({...binding},1000,game)).toThrow();
  expect(()=>captureGuildforgeArchive(binding,Number.MAX_SAFE_INTEGER+1,game)).toThrow();
  expect(()=>beginGuildforgeReplay('duplicate',[seats[0]!,{...seats[1]!,memberId:seats[0]!.memberId}],23)).toThrow();
});
