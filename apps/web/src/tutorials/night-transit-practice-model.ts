import {applyAction, createGame, legalDetectiveMoves, legalShadowMoves, project, type Action, type Game, type Move, type Transport} from '@opentaverns/night-transit';
import {nextBotAction} from '@opentaverns/night-transit/simulate';

export const detective = 'detective';
export const shadow = 'shadow';
export type NightPracticeSide = typeof detective | typeof shadow;
function respond(game:Game,learner:NightPracticeSide,difficulty:'casual'|'standard'='standard') {
  // At most the five Detectives act after one learner turn. Bots see only
  // their own role projection, never the private Shadow position or log.
  for(let i=0;i<5&&game.active!==learner&&game.phase!=='GAME_OVER';i++){
    const actor=game.active!;
    const bv=project(game,actor);
    let action=nextBotAction(bv,actor);
    if(difficulty==='casual'){
      if(game.phase==='SHADOW'&&bv.self?.station!=null){
        const plain=legalShadowMoves(bv.self.station,bv.agents)[0];
        if(plain)action={type:'SHADOW_MOVE',revision:game.revision,move:{...plain,veil:false}};
      }else if(game.phase==='DETECTIVES'){
        const agent=bv.agents[bv.agentIndex]!;
        const first=legalDetectiveMoves(agent,bv.agents)[0];
        action=first?{type:'DETECTIVE_MOVE',agent:agent.id,revision:game.revision,to:first.to,transport:first.transport}:{type:'DETECTIVE_WAIT',agent:agent.id,revision:game.revision};
      }
    }
    if(!action)throw Error('Night Transit practice opponent has no legal move.');
    game=applyAction(game,actor,action);
  }
  return game;
}
export const startNightPractice = (seed:number,learner:NightPracticeSide=detective) => respond(createGame([detective,shadow].map(id=>({id,name:id})),seed,{shadowSeat:1,assistance:true}),learner);
export const nightPracticeView = (game:Game,learner:NightPracticeSide=detective) => project(game,learner);
export type NightPracticeIntent = {agent:string; revision:number} & ({type:'wait'}|{type:'move';to:number;transport:Transport});
export function playNightPractice(game:Game,intent:NightPracticeIntent,difficulty:'casual'|'standard'='standard') {
  if(game.phase!=='DETECTIVES'||game.active!==detective||game.revision!==intent.revision)return game;
  const agent=game.agents[game.agentIndex]!;
  if(agent.id!==intent.agent||agent.owner!==detective)return game;
  let action:Action;
  if(intent.type==='wait') action={type:'DETECTIVE_WAIT',agent:agent.id,revision:intent.revision};
  else if(intent.type==='move'&&legalDetectiveMoves(agent,game.agents).some(m=>m.to===intent.to&&m.transport===intent.transport))
    action={type:'DETECTIVE_MOVE',agent:agent.id,revision:intent.revision,to:intent.to,transport:intent.transport};
  else return game;
  return respond(applyAction(game,detective,action),detective,difficulty);
}

export function playShadowPractice(game:Game,revision:number,moves:readonly Move[],difficulty:'casual'|'standard'='standard') {
  if(game.phase!=='SHADOW'||game.active!==shadow||revision!==game.revision)return game;
  if((moves.length!==1&&moves.length!==2)||game.step+moves.length>20||(moves.length===2&&game.shadow.double<1))return game;
  let station=game.shadow.station,veil=0;
  for(const move of moves){
    if(!move||typeof move.veil!=='boolean'||!legalShadowMoves(station,game.agents).some(edge=>edge.to===move.to&&edge.transport===move.transport))return game;
    if(move.veil)veil++;
    station=move.to;
  }
  if(veil>game.shadow.veil)return game;
  const action:Action=moves.length===1?{type:'SHADOW_MOVE',revision,move:moves[0]!}:{type:'SHADOW_DOUBLE_MOVE',revision,moves:[moves[0]!,moves[1]!]};
  return respond(applyAction(game,shadow,action),shadow,difficulty);
}
