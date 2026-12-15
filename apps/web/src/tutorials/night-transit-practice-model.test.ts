import {expect,test} from 'vitest';
import {applyAction,legalDetectiveMoves,legalShadowMoves,project,validateGame, type Move} from '@opentaverns/night-transit';
import {nextBotAction} from '@opentaverns/night-transit/simulate';
import {detective,nightPracticeView,playNightPractice,playShadowPractice,shadow,startNightPractice} from './night-transit-practice-model';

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

test.each([0,17,42,55,0xffffffff])('Shadow seed %i gets an entire pursuit against projection-only Detectives',seed=>{
 let g=startNightPractice(seed,shadow);
 expect(g).toMatchObject({step:0,revision:0,phase:'SHADOW',active:shadow});
 for(let i=0;i<20&&g.phase!=='GAME_OVER';i++){
  const own=nightPracticeView(g,shadow);
  expect(own.self).toMatchObject({role:'SHADOW',station:g.shadow.station});
  expect(own.truth).toBeNull();
  const action=nextBotAction(own,shadow);
  if(action?.type!=='SHADOW_MOVE'&&action?.type!=='SHADOW_DOUBLE_MOVE')throw Error('Missing learner route');
  const draft=action.type==='SHADOW_MOVE'?[action.move]:action.moves;
  let expected=applyAction(g,shadow,action);
  let responses=0;
  while(expected.phase==='DETECTIVES'){
   const v=project(expected,detective);
   expect(v.self).toMatchObject({role:'DETECTIVE',station:null});
   expect(v.truth).toBeNull();
   expect(v).not.toHaveProperty('shadow');
   expect(v).not.toHaveProperty('actionLog');
   expect(v).not.toHaveProperty('seed');
   const counter=nextBotAction(v,detective);
   if(!counter)throw Error('Missing Detective response');
   expected=applyAction(expected,detective,counter);
   expect(++responses).toBeLessThanOrEqual(5);
  }
  const next=playShadowPractice(g,own.revision,draft);
  expect(next).toEqual(expected);
  expect(playShadowPractice(next,own.revision,draft)).toBe(next);
  expect(validateGame(next)).toBe(true);
  g=next;
 }
 const result=nightPracticeView(g,shadow);
 expect(result.phase).toBe('GAME_OVER');
 expect(result.truth?.moves).toHaveLength(result.step);
 expect(result.winner==='SHADOW'?result.step===20:['CAPTURE','TRAPPED'].includes(result.reason!)).toBe(true);
});

test('one atomic double move consumes exact resources and only publishes each legal clue',()=>{
 const g=startNightPractice(42,shadow),start=g.shadow.station;
 const first=legalShadowMoves(start,g.agents)[0]!;
 const second=legalShadowMoves(first.to,g.agents)[0]!;
 const moves:Move[]=[{...first,veil:true},{...second,veil:false}];
 expect(playShadowPractice(g,1,moves)).toBe(g);
 expect(playShadowPractice(g,0,[])).toBe(g);
 expect(playShadowPractice(g,0,[moves[0]!,{...moves[1]!,to:999}])).toBe(g);
 const next=playShadowPractice(g,0,moves);
 expect(next).toMatchObject({step:2,shadow:{station:second.to,veil:3,double:1}});
 expect(next.events.slice(0,2)).toMatchObject([{clue:'Unknown',sighting:null,double:true},{clue:second.transport,sighting:null,double:true}]);
 expect(g).toMatchObject({revision:0,step:0,shadow:{station:start,veil:4,double:2},events:[]});
});
