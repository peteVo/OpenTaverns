import { applyAction, calculateScore, createGame, project, validateGame } from './index.js';
import { nextBotAction } from './bot.js';
export { nextBotAction } from './bot.js';
export function simulate(seed=1,players=4){
 let game=createGame(Array.from({length:players},(_,i)=>({id:`p${i}`,name:`Bot ${i+1}`})),seed),index=0;
 try{while(game.phase!=='GAME_OVER'&&index<110){const actor=game.active??'@system';const action=game.active?nextBotAction(project(game),actor):{type:'TIMEOUT' as const,round:game.round,revision:game.revision,phase:game.phase};if(!action)throw new Error('Bot stalled.');game=applyAction(game,actor,action);validateGame(game);index++;}
 if(game.phase!=='GAME_OVER')throw new Error('Match did not terminate.');
 }catch(error){throw new Error(`Starloom seed=${seed} players=${players} action=${index}: ${String(error)}`);}
 const drafts=game.history.filter(e=>e.type==='DRAFT');
 return {seed,players,winners:game.winners.map(id=>game.players.find(p=>p.id===id)!.seat),scores:game.players.map(p=>calculateScore(game,p).total),prestige:game.players.map(p=>p.resources.prestige),purchases:game.players.map(p=>p.instruments.length),resources:game.players.map(p=>p.resources.insight+p.resources.energy),focusUsed:game.players.map(p=>2-p.focus),discoveries:game.discoveries.map(d=>({type:d.type,claimed:!!d.claimant})),trackUse:Object.fromEntries(['Observation','Research','Transmission'].map(t=>[t,drafts.filter(e=>e.activation.track===t).length])),instrumentTriggers:drafts.flatMap(e=>e.activation.steps.filter(s=>s.instrument).map(s=>s.instrument!.type)),linkedTriggers:drafts.reduce((s,e)=>s+e.activation.steps.filter(s=>s.stage==='LINKED').length,0),activationOutput:drafts.reduce((s,e)=>s+e.activation.total.energy+e.activation.total.insight+e.activation.total.prestige,0),actions:index,invalidActions:0,deadlocks:0,invariantFailures:0};
}
