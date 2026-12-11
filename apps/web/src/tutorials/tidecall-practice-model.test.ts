import {expect,test} from 'vitest';
import {replayGame} from '@opentaverns/tidecall';
import {createTidecallPractice,playTidecallPractice,tidecallPracticeView} from './tidecall-practice-model';
test.each([1,42,9876])('plays ten real Tidecall rounds at seed %i',seed=>{
 let game=createTidecallPractice(seed);
 for(let i=0;i<200;i++){
  const v=tidecallPracticeView(game);
  expect(v.players.every(p=>!('hand' in p))).toBe(true);
  if(v.phase==='MATCH_OVER')break;
  const next=playTidecallPractice(game,v.revision,
   v.phase==='FORECAST_REQUIRED'?{type:'forecast',value:1}:
   v.phase==='COMPASS_REQUIRED'?{type:'compass',value:v.round===3?1:0}:
   v.phase==='TRICK_PLAY'?{type:'card',id:v.self!.legalCards[0]!}:{type:'continue'});
  expect(next).not.toBe(game);
  expect(playTidecallPractice(next,v.revision,{type:'continue'})).toBe(next);
  game=next;
 }
 expect(game.phase).toBe('MATCH_OVER');expect(game.rounds).toHaveLength(10);
 expect(game.rounds.every(r=>r.tricks.length===r.handSize)).toBe(true);
 expect(replayGame(game)).toEqual(game);
});
