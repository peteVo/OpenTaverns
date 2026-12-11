import {applyAction, createGame, legalDetectiveMoves, project, type Action, type Game, type Transport} from '@opentaverns/night-transit';
import {nextBotAction} from '@opentaverns/night-transit/simulate';

export const detective = 'detective';
const shadow = 'shadow';
function respond(game:Game) {
  if(game.phase!=='SHADOW')return game;
  const action=nextBotAction(project(game,shadow),shadow);
  if(!action)throw Error('Night Transit practice Shadow has no legal move.');
  return applyAction(game,shadow,action);
}
export const startNightPractice = (seed:number) => respond(createGame([detective,shadow].map(id=>({id,name:id})),seed,{shadowSeat:1,assistance:true}));
export const nightPracticeView = (game:Game) => project(game,detective);
export type NightPracticeIntent = {agent:string; revision:number} & ({type:'wait'}|{type:'move';to:number;transport:Transport});
export function playNightPractice(game:Game,intent:NightPracticeIntent) {
  if(game.phase!=='DETECTIVES'||game.active!==detective||game.revision!==intent.revision)return game;
  const agent=game.agents[game.agentIndex]!;
  if(agent.id!==intent.agent||agent.owner!==detective)return game;
  let action:Action;
  if(intent.type==='wait') action={type:'DETECTIVE_WAIT',agent:agent.id,revision:intent.revision};
  else if(intent.type==='move'&&legalDetectiveMoves(agent,game.agents).some(m=>m.to===intent.to&&m.transport===intent.transport))
    action={type:'DETECTIVE_MOVE',agent:agent.id,revision:intent.revision,to:intent.to,transport:intent.transport};
  else return game;
  return respond(applyAction(game,detective,action));
}
