import {applyAction,createGame,nextBotAction,project} from './index';
export {nextBotAction} from './index';
export function simulate(seed:number,players:number){
 let g=createGame(Array.from({length:players},(_,i)=>({id:'s'+i,name:'Guild '+i})),seed);
 let choices=0,buys=0;
 while(g.active){if(g.revision>4096)throw Error('Simulation turn bound exceeded.');const actor=g.active;const a=nextBotAction(project(g,actor),(Number(actor.slice(1))+seed)%2?'renown':'economy')!;if(a.type==='BUY')buys++;if(a.type==='CHOOSE')choices++;g=applyAction(g,actor,a);}
 return {winners:g.winners,turns:g.turn,actions:g.revision,choices,buys,scores:project(g).players.map(p=>p.score!),depleted:Object.values(g.market).filter(n=>n===0).length};
}
