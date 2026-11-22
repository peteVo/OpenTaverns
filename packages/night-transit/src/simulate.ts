import {applyAction,createGame,project,validateGame} from './index.js';
import {deduceLocations} from './deduction.js';
import {nextBotAction} from './bot.js';
export {nextBotAction} from './bot.js';
export function simulate(seed=1,players=4){let game=createGame(Array.from({length:players},(_,i)=>({id:`p${i}`,name:`Player ${i+1}`})),seed,{shadowSeat:seed%players,assistance:true}),actions=0;const possibilities:number[]=[];
 try{while(game.phase!=='GAME_OVER'&&actions<150){const actor=game.active!,view=project(game,actor),action=nextBotAction(view,actor);if(!action)throw new Error('Bot stalled.');game=applyAction(game,actor,action);validateGame(game);possibilities.push(deduceLocations(project(game)).length);actions++;}if(game.phase!=='GAME_OVER')throw new Error('Deadlock.');}
 catch(error){throw new Error(`Night Transit seed=${seed}, players=${players}, action=${actions}: ${String(error)}`);}
 const shadow=game.events.filter(e=>e.type==='SHADOW');return{seed,players,winner:game.winner,reason:game.reason,steps:game.step,veilUsed:4-game.shadow.veil,doubleUsed:2-game.shadow.double,sightings:shadow.filter(e=>e.sighting!==null).length,possibleAverage:possibilities.reduce((a,b)=>a+b,0)/Math.max(1,possibilities.length),tickets:Object.fromEntries(['Street','Tram','Metro'].map(t=>[t,game.agents.reduce((s,a)=>s+(t==='Street'?12:t==='Tram'?6:3)-a.tickets[t as 'Street'|'Tram'|'Metro'],0)])),actions,invalidActions:0,deadlocks:0,invariantFailures:0};
}
