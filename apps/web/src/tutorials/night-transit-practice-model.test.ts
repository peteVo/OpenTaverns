import {expect,test} from 'vitest';
import {legalDetectiveMoves,validateGame} from '@opentaverns/night-transit';
import {nextBotAction} from '@opentaverns/night-transit/simulate';
import {detective,nightPracticeView,playNightPractice,startNightPractice} from './night-transit-practice-model';

test.each([0,17,42,55,0xffffffff])('seed %i completes a real pursuit with learner-owned response turns',seed=>{
 let g=startNightPractice(seed);
 for(let i=0;i<100&&g.phase!=='GAME_OVER';i++){
  const v=nightPracticeView(g),a=v.agents[v.agentIndex]!;
  expect(v.active).toBe(detective);
  expect(v.self).toMatchObject({role:'DETECTIVE',station:null});
  expect(v.truth).toBeNull();
  expect(v).not.toHaveProperty('shadow');
  expect(a.owner).toBe(detective);
  const bot=nextBotAction(v,detective);
  const intent=bot?.type==='DETECTIVE_MOVE'?{type:'move' as const,agent:a.id,revision:v.revision,to:bot.to,transport:bot.transport}:{type:'wait' as const,agent:a.id,revision:v.revision};
  const next=playNightPractice(g,intent);
  expect(next).not.toBe(g);
  expect(playNightPractice(next,intent)).toBe(next);
  expect(validateGame(next)).toBe(true);
  g=next;
 }
 const result=nightPracticeView(g);
 expect(result.phase).toBe('GAME_OVER');
 expect(result.truth?.moves).toHaveLength(result.step);
 expect(result.winner==='SHADOW'?result.step===20:['CAPTURE','TRAPPED'].includes(result.reason!)).toBe(true);
});
test('legal confirmed routes spend one ticket; wrong agent and invalid destination change nothing',()=>{
 const g=startNightPractice(42),a=g.agents[g.agentIndex]!,route=legalDetectiveMoves(a,g.agents)[0]!;
 const intent={type:'move' as const,agent:a.id,revision:g.revision,to:route.to,transport:route.transport};
 expect(playNightPractice(g,{...intent,agent:'D5'})).toBe(g);
 expect(playNightPractice(g,{...intent,to:999})).toBe(g);
 const next=playNightPractice(g,intent);
 expect(next.agents[g.agentIndex]).toMatchObject({station:route.to,tickets:{[route.transport]:a.tickets[route.transport]-1}});
});
