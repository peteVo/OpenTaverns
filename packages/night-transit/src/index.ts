import {city,connections,initialLocations,need} from './city.js';
import {deduceLocations} from './deduction.js';
import {transports,pingKinds,type Action,type Agent,type Game,type Move,type Player,type Settings,type View} from './types.js';
export * from './types.js';export * from './city.js';export * from './deduction.js';
export const config={steps:20,reveals:[3,8,13,18],veil:4,double:2,tickets:{Street:12,Tram:6,Metro:3}} as const;
export const defaultSettings:Settings={shadowSeat:0,assistance:true};
export function assignRoles(seats:{id:string;name:string}[],settings:Settings=defaultSettings):Player[]{return seats.map((s,seat)=>({...s,seat,connected:true,role:seat===settings.shadowSeat?'SHADOW':'DETECTIVE'}));}
export function assignAgents(players:Player[],positions=[12,19,45,74,92]):Agent[]{const detectives=players.filter(p=>p.role==='DETECTIVE');return Array.from({length:5},(_,i)=>({id:`D${i+1}`,owner:detectives[i%detectives.length]!.id,station:positions[i]!,tickets:{...config.tickets}}));}
export function random(state:{rng:number}){state.rng=(state.rng+0x6D2B79F5)>>>0;let t=state.rng;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
const shuffle=<T>(state:{rng:number},a:T[])=>{const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(random(state)*(i+1));[out[i],out[j]]=[out[j]!,out[i]!];}return out;};
export function legalShadowMoves(station:number,agents:readonly Agent[]){return connections(station).filter(e=>!agents.some(a=>a.station===e.to));}
export function legalDetectiveMoves(agent:Agent,agents:readonly Agent[]){return connections(agent.station).filter(e=>agent.tickets[e.transport]>0&&!agents.some(a=>a.id!==agent.id&&a.station===e.to));}
export function createGame(seats:{id:string;name:string}[],seed=1,settings:Settings=defaultSettings):Game{
 need(seats.length>=2&&seats.length<=6&&new Set(seats.map(s=>s.id)).size===seats.length&&seats.every(s=>s.id&&s.id!=='@system'),'Night Transit needs 2–6 distinct players.');
 need(Number.isInteger(settings.shadowSeat)&&settings.shadowSeat>=0&&settings.shadowSeat<seats.length&&typeof settings.assistance==='boolean','Choose a valid Shadow seat.');
 const rng={rng:seed>>>0},players=assignRoles(seats,settings),rosters=[[12,19,45,74,92],[8,31,56,80,94],[15,29,61,77,98],[3,36,59,71,96]],positions=shuffle(rng,rosters[Math.floor(random(rng)*rosters.length)]!),agents=assignAgents(players,positions),candidates=initialLocations(positions);need(candidates.length>0,'No valid Shadow starts.');const start=candidates[Math.floor(random(rng)*candidates.length)]!,owner=players.find(p=>p.role==='SHADOW')!.id;
 const game:Game={gameVersion:1,seed:seed>>>0,rng:rng.rng,revision:0,teamRevision:0,phase:'SHADOW',step:0,response:0,agentIndex:0,active:owner,settings:{...settings},players,agents,initialAgents:structuredClone(agents),initialCandidates:candidates,shadow:{owner,start,station:start,veil:4,double:2},events:[],truth:[],pings:[],notes:{},teamNotes:{},winner:null,reason:null,capturingAgent:null,winners:[],actionLog:[]};validateGame(game);return game;
}
function end(game:Game,winner:NonNullable<Game['winner']>,reason:NonNullable<Game['reason']>,capturingAgent:string|null=null){game.phase='GAME_OVER';game.active=null;game.winner=winner;game.reason=reason;game.capturingAgent=capturingAgent;game.winners=game.players.filter(p=>winner==='SHADOW'?p.role==='SHADOW':p.role==='DETECTIVE').map(p=>p.id);}
export function project(game:Game,viewer:string|null=null):View{
 const player=game.players.find(p=>p.id===viewer),over=game.phase==='GAME_OVER',latest=[...game.events].reverse().find(e=>e.type==='SHADOW');
 const publicLocation=over?game.shadow.station:latest?.type==='SHADOW'&&latest.step===game.step?latest.sighting:null;
 return structuredClone({gameVersion:game.gameVersion,revision:game.revision,phase:game.phase,step:game.step,response:game.response,agentIndex:game.agentIndex,active:game.active,settings:game.settings,players:game.players.map(({id,name,seat,connected,role})=>({id,name,seat,connected,role})),agents:game.agents,initialAgents:game.initialAgents,initialCandidates:game.initialCandidates,events:game.events,winner:game.winner,reason:game.reason,capturingAgent:game.capturingAgent,winners:game.winners,maxSteps:20,revealSteps:[...config.reveals],shadowLocation:publicLocation,resources:{veil:game.shadow.veil,double:game.shadow.double},self:player?{role:player.role,station:player.role==='SHADOW'?game.shadow.station:null,notes:player.role==='DETECTIVE'?game.notes[player.id]??'':''}:null,team:player?.role==='DETECTIVE'?{revision:game.teamRevision,pings:game.pings,notes:game.teamNotes}:null,truth:over?{start:game.shadow.start,moves:game.truth}:null});
}
function validatePath(game:Game,moves:Move[]){need(moves.length===1||moves.length===2,'Invalid movement.');need(game.step+moves.length<=20&&(moves.length===1||game.shadow.double>0),'No Double Move available.');let station=game.shadow.station,veil=0;for(const move of moves){need(move&&Number.isInteger(move.to)&&transports.includes(move.transport)&&typeof move.veil==='boolean'&&legalShadowMoves(station,game.agents).some(e=>e.to===move.to&&e.transport===move.transport),'Move unavailable.');station=move.to;if(move.veil)veil++;}need(veil<=game.shadow.veil,'No Veil Ticket available.');}
export function timeoutAction(game:Pick<Game,'revision'|'phase'|'step'|'agentIndex'>):Action{return{type:'TIMEOUT',revision:game.revision,phase:game.phase,step:game.step,agentIndex:game.agentIndex};}
export function applyAction(original:Game,actor:string,intention:Action):Game{
 need(original.phase!=='GAME_OVER','This pursuit is complete.');need(intention&&intention.revision===original.revision,'The pursuit changed. Review the latest state.');
 const person=original.players.find(p=>p.id===actor),teamAction=['TEAM_PING','UPDATE_NOTES','TEAM_NOTE'].includes(intention.type);
 if(teamAction){
  need(person?.role==='DETECTIVE','Detective access required.');
  if(intention.type==='TEAM_PING')need(pingKinds.includes(intention.kind)&&(intention.station===null||city.stations.some(s=>s.id===intention.station)),'Choose a valid station.');
  else if(intention.type==='TEAM_NOTE'||intention.type==='UPDATE_NOTES')need(typeof intention.text==='string'&&intention.text.length<=(intention.type==='TEAM_NOTE'?280:2000),'Note is too long.');
  const game=structuredClone(original);game.teamRevision++;game.actionLog.push({actor,action:structuredClone(intention)});
  if(intention.type==='TEAM_PING'){game.pings=game.pings.filter(p=>p.player!==actor||p.kind!==intention.kind);if(intention.station!==null)game.pings.push({player:actor,station:intention.station,kind:intention.kind});}
  if(intention.type==='UPDATE_NOTES')game.notes[actor]=intention.text;
  if(intention.type==='TEAM_NOTE')game.teamNotes[actor]=intention.text;
  validateGame(game);return game;
 }
 let action=intention;
 if(action.type==='TIMEOUT'){
  need(actor==='@system'&&action.phase===original.phase&&action.step===original.step&&action.agentIndex===original.agentIndex,'Invalid timeout.');
  if(original.phase==='SHADOW'){const route=legalShadowMoves(original.shadow.station,original.agents)[0];need(route,'Shadow is trapped.');action={type:'SHADOW_MOVE',revision:original.revision,move:{...route,veil:false}};}else action={type:'DETECTIVE_WAIT',revision:original.revision,agent:original.agents[original.agentIndex]!.id};
 }else need(person&&actor===original.active,'It is not your turn.');
 if(action.type==='SHADOW_MOVE'||action.type==='SHADOW_DOUBLE_MOVE'){
  need(original.phase==='SHADOW'&&(actor==='@system'||person?.role==='SHADOW'),'Shadow access required.');validatePath(original,action.type==='SHADOW_MOVE'?[action.move]:action.moves);
 }else if(action.type==='DETECTIVE_MOVE'||action.type==='DETECTIVE_WAIT'){
  const agent=original.agents[original.agentIndex];need(original.phase==='DETECTIVES'&&agent?.id===action.agent&&(actor==='@system'||agent.owner===actor),'This agent is not yours to move.');
  if(action.type==='DETECTIVE_MOVE')need(transports.includes(action.transport)&&legalDetectiveMoves(agent,original.agents).some(e=>e.to===action.to&&e.transport===action.transport),'Move unavailable.');
 }else need(false,'Unknown pursuit action.');
 const game=structuredClone(original);game.revision++;game.actionLog.push({actor,action:structuredClone(intention)});
 if(action.type==='SHADOW_MOVE'||action.type==='SHADOW_DOUBLE_MOVE'){
  const moves=action.type==='SHADOW_MOVE'?[action.move]:action.moves;if(moves.length===2)game.shadow.double--;
  for(const move of moves){const from=game.shadow.station;game.shadow.station=move.to;game.shadow.veil-=move.veil?1:0;game.step++;
   const id=game.events.length;game.events.push({type:'SHADOW',id,step:game.step,actor:game.shadow.owner,clue:move.veil?'Unknown':move.transport,veil:move.veil,double:moves.length===2,sighting:(config.reveals as readonly number[]).includes(game.step)?move.to:null,occupied:game.agents.map(a=>a.station)});game.truth.push({event:id,from,to:move.to,transport:move.transport});
  }game.phase='DETECTIVES';game.response++;game.agentIndex=0;game.active=game.agents[0]!.owner;
 }else{
  const agent=game.agents[game.agentIndex]!,from=agent.station;
  if(action.type==='DETECTIVE_MOVE'){agent.station=action.to;agent.tickets[action.transport]--;}
  const capture=agent.station===game.shadow.station;
  game.events.push({type:'DETECTIVE',id:game.events.length,step:game.step,actor:agent.owner,agent:agent.id,from,to:agent.station,transport:action.type==='DETECTIVE_MOVE'?action.transport:'Wait',capture});
  if(capture)end(game,'DETECTIVES','CAPTURE',agent.id);
  else if(++game.agentIndex===5){game.agentIndex=0;if(game.step===20)end(game,'SHADOW','ESCAPE');else if(!legalShadowMoves(game.shadow.station,game.agents).length)end(game,'DETECTIVES','TRAPPED');else{game.phase='SHADOW';game.active=game.shadow.owner;}}
  else game.active=game.agents[game.agentIndex]!.owner;
 }
 validateGame(game);return game;
}
export function validateGame(game:Game){
 need(game.players.every((p,i)=>p.seat===i&&(p.role==='SHADOW'||p.role==='DETECTIVE'))&&game.players[game.settings.shadowSeat]?.role==='SHADOW','Invalid role assignment.');
 need(game.gameVersion===1&&game.players.length>=2&&game.players.length<=6&&new Set(game.players.map(p=>p.id)).size===game.players.length&&game.players.filter(p=>p.role==='SHADOW').length===1&&game.players.find(p=>p.id===game.shadow.owner)?.role==='SHADOW','Invalid roles.');
 need(game.agents.length===5&&new Set(game.agents.map(a=>a.id)).size===5&&new Set(game.agents.map(a=>a.station)).size===5&&game.agents.every(a=>game.players.find(p=>p.id===a.owner)?.role==='DETECTIVE'&&city.stations.some(s=>s.id===a.station)&&transports.every(t=>Number.isInteger(a.tickets[t])&&a.tickets[t]>=0)),'Invalid agents or tickets.');
 need(['SHADOW','DETECTIVES','GAME_OVER'].includes(game.phase)&&Number.isInteger(game.step)&&game.step>=0&&game.step<=20&&city.stations.some(s=>s.id===game.shadow.station)&&game.initialCandidates.includes(game.shadow.start),'Invalid pursuit position.');
 need(JSON.stringify(game.initialAgents)===JSON.stringify(assignAgents(game.players,game.initialAgents.map(a=>a.station)))&&JSON.stringify(game.initialCandidates)===JSON.stringify(initialLocations(game.initialAgents.map(a=>a.station))),'Invalid initial assignment.');
 need(game.events.every((e,i)=>e.id===i)&&game.truth.length===game.step,'Invalid movement history.');
 let responses=0;for(let i=0;i<game.events.length;i++){const e=game.events[i]!;if(e.type!=='SHADOW')continue;const previous=game.events[i-1];if(previous?.type!=='SHADOW'){responses++;if(e.double)need(game.events[i+1]?.type==='SHADOW'&&(game.events[i+1] as {double:boolean}).double,'Incomplete Double Move.');}else need(e.double&&previous.double&&game.events[i-2]?.type!=='SHADOW','Invalid Double Move grouping.');}
 need(responses===game.response,'Invalid response count.');
 let shadow=game.shadow.start,step=0,veil=4,doubles=2,index=0,phase:'SHADOW'|'DETECTIVES'='SHADOW';const agents=structuredClone(game.initialAgents);
 for(let i=0;i<game.events.length;i++){
  const event=game.events[i]!;
  if(event.type==='SHADOW'){
   const truth=game.truth[step];need(truth&&truth.event===event.id&&truth.from===shadow&&connections(shadow).some(e=>e.to===truth.to&&e.transport===truth.transport)&&!agents.some(a=>a.station===truth.to),'Invalid hidden movement ledger.');
   need(phase==='SHADOW'||event.double&&game.events[i-1]?.type==='SHADOW'&&(game.events[i-1] as {double:boolean}).double,'Invalid response order.');
   step++;shadow=truth.to;veil-=event.veil?1:0;if(event.double&&(i===0||game.events[i-1]?.type!=='SHADOW'))doubles--;
   need(event.step===step&&event.actor===game.shadow.owner&&event.clue===(event.veil?'Unknown':truth.transport)&&event.sighting===((config.reveals as readonly number[]).includes(step)?shadow:null)&&JSON.stringify(event.occupied)===JSON.stringify(agents.map(a=>a.station)),'Invalid public clue or sighting.');phase='DETECTIVES';index=0;
  }else{
   const agent=agents[index]!;need(phase==='DETECTIVES'&&event.agent===agent.id&&event.actor===agent.owner&&event.from===agent.station&&event.step===step,'Invalid Detective turn ledger.');
   if(event.transport==='Wait')need(event.from===event.to,'Invalid wait.');else{need(legalDetectiveMoves(agent,agents).some(e=>e.to===event.to&&e.transport===event.transport),'Invalid Detective movement ledger.');agent.tickets[event.transport]--;}
   agent.station=event.to;need(event.capture===(event.to===shadow),'Invalid capture evidence.');if(event.capture)need(i===game.events.length-1&&game.reason==='CAPTURE','Capture did not end pursuit.');index++;if(index===5){phase='SHADOW';index=0;}
  }
 }
 need(shadow===game.shadow.station&&veil===game.shadow.veil&&doubles===game.shadow.double&&veil>=0&&doubles>=0&&JSON.stringify(agents)===JSON.stringify(game.agents),'Inventory or position ledger mismatch.');
 need(deduceLocations({initialCandidates:game.initialCandidates,events:game.events}).includes(shadow),'Actual Shadow eliminated by public evidence.');
 const gameplay=game.actionLog.filter(e=>!['TEAM_PING','UPDATE_NOTES','TEAM_NOTE'].includes(e.action.type));need(gameplay.length===game.revision&&game.actionLog.length-gameplay.length===game.teamRevision,'Invalid revision ledger.');
 need(game.pings.length<=15&&game.pings.every(p=>pingKinds.includes(p.kind)&&city.stations.some(s=>s.id===p.station)&&game.players.find(x=>x.id===p.player)?.role==='DETECTIVE')&&new Set(game.pings.map(p=>`${p.player}:${p.kind}`)).size===game.pings.length,'Invalid team pings.');
 for(const [owner,note] of Object.entries(game.notes))need(game.players.find(p=>p.id===owner)?.role==='DETECTIVE'&&typeof note==='string'&&note.length<=2000,'Invalid private note.');
 for(const [owner,note] of Object.entries(game.teamNotes))need(game.players.find(p=>p.id===owner)?.role==='DETECTIVE'&&typeof note==='string'&&note.length<=280,'Invalid team note.');
 if(game.phase==='GAME_OVER'){
  need(game.active===null&&game.winner!==null&&game.reason!==null,'Incomplete outcome.');need(game.reason==='CAPTURE'?game.winner==='DETECTIVES'&&game.agents.some(a=>a.id===game.capturingAgent&&a.station===shadow):game.reason==='TRAPPED'?game.winner==='DETECTIVES'&&!legalShadowMoves(shadow,game.agents).length:game.winner==='SHADOW'&&step===20&&phase==='SHADOW','Incorrect victory.');
  need(JSON.stringify(game.winners)===JSON.stringify(game.players.filter(p=>game.winner==='SHADOW'?p.role==='SHADOW':p.role==='DETECTIVE').map(p=>p.id)),'Team victory mismatch.');
 }else {need(game.phase!=='SHADOW'||legalShadowMoves(shadow,game.agents).length>0,'Trapped Shadow was not resolved.');need(game.winner===null&&game.reason===null&&game.winners.length===0&&!game.agents.some(a=>a.station===shadow)&&game.phase===phase&&game.agentIndex===index&&game.active===(phase==='SHADOW'?game.shadow.owner:game.agents[index]!.owner),'Invalid active phase.');}
 return true;
}
