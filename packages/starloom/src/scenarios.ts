import { applyAction, calculateActivation, createGame, instruments, project, canBuy, tracks, type Action, type Game } from './index.js';
import { nextBotAction } from './bot.js';
export const scenarioNames=['NEW_OBSERVATORY','DICE_MARKET','FOCUS','INSTRUMENT_PURCHASE','CHAIN_REACTION','DISCOVERY','FULL_OBSERVATORY','LATE_GAME','FINAL_RESULTS','RECONNECT','REMATCH'] as const;
export function createScenario(name:typeof scenarioNames[number],seats:{id:string;name:string}[],seed=7):Game{
 if(!scenarioNames.includes(name))throw new Error('Unknown Starloom scenario.');
 // Fixtures are legal action replays, not manually forged resources or upgrades.
 for(let attempt=0;attempt<80;attempt++){
  let game=createGame(seats,seed+attempt),steps=0;
  while(steps++<110){
   const self=game.active===seats[0]!.id;
   if((['NEW_OBSERVATORY','DICE_MARKET','FOCUS','REMATCH','RECONNECT'].includes(name)&&game.round===1&&self&&game.phase==='DICE_DRAFT')||name==='INSTRUMENT_PURCHASE'&&self&&game.phase==='INSTRUMENT_PURCHASE'||name==='LATE_GAME'&&game.round===6&&self&&game.phase==='DICE_DRAFT'||name==='FULL_OBSERVATORY'&&game.players[0]!.instruments.length===6||name==='DISCOVERY'&&game.history.at(-1)?.claims.length||name==='FINAL_RESULTS'&&game.phase==='GAME_OVER')return game;
   if(name==='CHAIN_REACTION'&&self&&game.phase==='DICE_DRAFT'){
    const p=game.players[0]!;
    if(p.instruments.some(c=>instruments[c.type].linked)&&game.dice.some(d=>d.status==='AVAILABLE'&&(['Observation','Research'] as const).some(t=>calculateActivation(p,d,t).steps.filter(s=>s.instrument).length>=2)))return game;
   }
   if(game.phase==='GAME_OVER')break;
   const actor=game.active??'@system';let action:Action=game.active?nextBotAction(project(game),actor)!:{type:'TIMEOUT' as const,round:game.round,revision:game.revision,phase:game.phase};
   if(name==='FULL_OBSERVATORY'&&game.active){
    const p=game.players.find(p=>p.id===actor)!;
    if(game.phase==='INSTRUMENT_PURCHASE'){
     const card=self?game.market.filter(c=>canBuy(game,p,c.id)).sort((a,b)=>instruments[a.type].cost.energy+instruments[a.type].cost.insight-instruments[b.type].cost.energy-instruments[b.type].cost.insight)[0]:null;
     action=card?{type:'BUY_INSTRUMENT',round:game.round,revision:game.revision,instrument:card.id}:{type:'PASS_PURCHASE',round:game.round,revision:game.revision};
    }else if(game.phase==='DICE_DRAFT'){
     const target=game.market.filter(c=>p.instruments.filter(i=>instruments[i.type].home===instruments[c.type].home).length<2).sort((a,b)=>instruments[a.type].cost.energy+instruments[a.type].cost.insight-instruments[b.type].cost.energy-instruments[b.type].cost.insight)[0];
     const cost=target?instruments[target.type].cost:{energy:2,insight:2};
     const choices=game.dice.filter(d=>d.status==='AVAILABLE').flatMap(d=>tracks.map(track=>{const a=calculateActivation(p,d,track);return {d,track,value:self?(Math.min(a.total.energy,Math.max(0,cost.energy-p.resources.energy))+Math.min(a.total.insight,Math.max(0,cost.insight-p.resources.insight)))*10+a.total.energy+a.total.insight:a.total.prestige};})).sort((a,b)=>b.value-a.value);
     const c=choices[0]!;action={type:'DRAFT_DIE',round:game.round,revision:game.revision,die:c.d.id,track:c.track,focus:0};
    }
   }
   game=applyAction(game,actor,action);
  }
 }
 throw new Error(`Unable to construct ${name} from legal replay.`);
}
