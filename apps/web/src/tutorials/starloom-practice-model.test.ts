import {expect,test} from 'vitest';
import {project,validateGame} from '@opentaverns/starloom';
import {nextBotAction} from '@opentaverns/starloom/simulate';
import {startPractice,playPractice,nextPracticeRound,player} from './starloom-practice-model';

test.each([1,7,42])('seed %i completes six real rounds with stale actions rejected',seed=>{
 let g=startPractice(seed),steps=0;
 while(g.phase!=='GAME_OVER'&&steps++<30){
  const revision=g.revision;
  if(g.phase==='ROUND_RESULTS'){expect(()=>nextPracticeRound(g,revision-1)).toThrow();g=nextPracticeRound(g,revision);}
  else{
   expect(g.active).toBe(player);
   const move=nextBotAction(project(g),player);
   if(!move||move.type==='TIMEOUT')throw Error('No legal learner move');
   expect(()=>playPractice(g,{...move,revision:revision-1})).toThrow();
   g=playPractice(g,move);
  }
  validateGame(g);
 }
 expect(g.phase).toBe('GAME_OVER');expect(g.round).toBe(6);expect(g.rounds).toHaveLength(6);
 expect(g.winners.length).toBeGreaterThan(0);
});

test('casual bot completes six legal rounds cleanly',()=>{
 let g=startPractice(7,'casual'),steps=0;
 while(g.phase!=='GAME_OVER'&&steps++<30){
  const revision=g.revision;
  if(g.phase==='ROUND_RESULTS')g=nextPracticeRound(g,revision,'casual');
  else{
   const move=nextBotAction(project(g),player);
   if(!move||move.type==='TIMEOUT')throw Error('No legal learner move');
   g=playPractice(g,move,'casual');
  }
  validateGame(g);
 }
 expect(g.phase).toBe('GAME_OVER');
 expect(g.round).toBe(6);
});
