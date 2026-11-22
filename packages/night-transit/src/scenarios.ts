import {applyAction,createGame,defaultSettings,distance,legalDetectiveMoves,legalShadowMoves,timeoutAction,type Action,type Game,type Settings} from './index.js';
export const scenarioNames=['NEW_PURSUIT','SHADOW_TURN','DETECTIVE_RESPONSE','STREET_CLUE','METRO_CLUE','VEIL','SIGHTING','DOUBLE_MOVE','DOUBLE_REVEAL','NEAR_CAPTURE','TRAPPED','CAPTURE','FINAL_STEP','SHADOW_VICTORY','RECONNECT','TEAM_NOTES','BOT_TAKEOVER','POST_GAME'] as const;
export function createScenario(name:typeof scenarioNames[number],seats:{id:string;name:string}[],seed=1,settings:Settings=defaultSettings):Game{
 if(!scenarioNames.includes(name))throw new Error('Unknown Night Transit scenario.');
 for(let attempt=0;attempt<80;attempt++){
  let game=createGame(seats,seed+attempt,settings),actions=0;
  while(actions++<145){
   if(['NEW_PURSUIT','SHADOW_TURN','RECONNECT','BOT_TAKEOVER','TEAM_NOTES'].includes(name)&&game.step===0){
    if(name==='TEAM_NOTES'){const actor=game.players.find(p=>p.role==='DETECTIVE')!.id;game=applyAction(game,actor,{type:'TEAM_NOTE',revision:game.revision,text:'Cover the river crossings.'});game=applyAction(game,actor,{type:'TEAM_PING',revision:game.revision,station:46,kind:'COVER'});}return game;
   }
   if(name==='DETECTIVE_RESPONSE'&&game.phase==='DETECTIVES'||name==='STREET_CLUE'&&game.events.some(e=>e.type==='SHADOW'&&e.clue==='Street')||name==='METRO_CLUE'&&game.events.some(e=>e.type==='SHADOW'&&e.clue==='Metro')||name==='VEIL'&&game.events.some(e=>e.type==='SHADOW'&&e.veil)||name==='SIGHTING'&&game.step===3&&game.phase==='DETECTIVES'||name==='DOUBLE_MOVE'&&game.step===2&&game.phase==='DETECTIVES'||name==='DOUBLE_REVEAL'&&game.step===4&&game.phase==='DETECTIVES'||name==='FINAL_STEP'&&game.step===20&&game.phase==='DETECTIVES'||name==='SHADOW_VICTORY'&&game.winner==='SHADOW'||['CAPTURE','POST_GAME'].includes(name)&&game.reason==='CAPTURE'||name==='TRAPPED'&&game.reason==='TRAPPED')return game;
   if(name==='NEAR_CAPTURE'&&game.phase==='DETECTIVES'&&legalDetectiveMoves(game.agents[game.agentIndex]!,game.agents).some(e=>e.to===game.shadow.station))return game;
   if(game.phase==='GAME_OVER')break;
   let action:Action;
   if(game.phase==='SHADOW'){
    const routes=legalShadowMoves(game.shadow.station,game.agents);if(!routes.length)break;
    routes.sort((a,b)=>name==='METRO_CLUE'?(a.transport==='Metro'?-1:b.transport==='Metro'?1:distance(a.to,46)-distance(b.to,46)):name==='TRAPPED'?distance(a.to,1)-distance(b.to,1):['CAPTURE','NEAR_CAPTURE','POST_GAME'].includes(name)?Math.min(...game.agents.map(x=>distance(x.station,a.to)))-Math.min(...game.agents.map(x=>distance(x.station,b.to))):a.to-b.to);
    const first={...routes[0]!,veil:name==='VEIL'&&game.shadow.veil>0};
    if(name==='DOUBLE_MOVE'&&game.step===0||name==='DOUBLE_REVEAL'&&game.step===2){const second=legalShadowMoves(first.to,game.agents)[0]!;action={type:'SHADOW_DOUBLE_MOVE',revision:game.revision,moves:[first,{...second,veil:name==='DOUBLE_REVEAL'}]};}
    else action={type:'SHADOW_MOVE',revision:game.revision,move:first};
   }else if(['CAPTURE','NEAR_CAPTURE','POST_GAME','TRAPPED'].includes(name)){
    const agent=game.agents[game.agentIndex]!,targets=[2,11,100,90,99],target=name==='TRAPPED'?targets[game.agentIndex]!:game.shadow.station;
    const routes=legalDetectiveMoves(agent,game.agents).filter(e=>name!=='TRAPPED'||e.to!==game.shadow.station).sort((a,b)=>distance(a.to,target)-distance(b.to,target)||a.to-b.to);
    action=agent.station===target||!routes.length?{type:'DETECTIVE_WAIT',revision:game.revision,agent:agent.id}:{type:'DETECTIVE_MOVE',revision:game.revision,agent:agent.id,...routes[0]!};
   }else action=timeoutAction(game);
   game=applyAction(game,game.phase==='SHADOW'?game.shadow.owner:action.type==='TIMEOUT'?'@system':game.active!,action);
  }
 }
 throw new Error(`Unable to construct ${name} by legal replay.`);
}
