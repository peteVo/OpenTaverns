import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { applyAction,createGame,project,validateGame,type Action,type Game,type Settings } from '@opentaverns/night-transit';
import { z } from 'zod';

const id=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
export const nightHistoryDigest=z.string().regex(/^[a-f0-9]{64}$/);
export const nightHistoryTime=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const transport=z.enum(['Street','Tram','Metro']);
const station=z.number().int().min(1).max(100);
const revision=z.number().int().min(0).max(119);
const agent=z.enum(['D1','D2','D3','D4','D5']);
const move=z.strictObject({to:station,transport,veil:z.boolean()});
const action=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('SHADOW_MOVE'),revision,move}),
  z.strictObject({type:z.literal('SHADOW_DOUBLE_MOVE'),revision,moves:z.tuple([move,move])}),
  z.strictObject({type:z.literal('DETECTIVE_MOVE'),revision,agent,to:station,transport}),
  z.strictObject({type:z.literal('DETECTIVE_WAIT'),revision,agent}),
  z.strictObject({type:z.literal('TIMEOUT'),revision,phase:z.enum(['SHADOW','DETECTIVES']),step:z.number().int().min(0).max(20),agentIndex:z.number().int().min(0).max(4)}),
]);
export const nightHistoryId=id;
export const nightHistoryOpening=z.strictObject({
  seed:z.number().int().min(0).max(0xffffffff),settings:z.strictObject({shadowSeat:z.number().int().min(0).max(5),assistance:z.boolean()}),
  seats:z.array(z.strictObject({id,name:z.string().min(1).max(64),member:nightHistoryDigest.nullable()})).min(2).max(6),
});
export const nightHistoryRecipe=nightHistoryOpening.extend({
  kind:z.literal('saved'),matchId:id,completedAt:nightHistoryTime,rules:z.literal(1),terminalDigest:nightHistoryDigest,
  log:z.array(z.strictObject({actor:z.union([id,z.literal('@system')]),action})).min(1).max(120),
});
export type NightHistoryOpening=z.infer<typeof nightHistoryOpening>;
export type NightHistoryRecipe=z.infer<typeof nightHistoryRecipe>;
export type NightHistorySeat={seatId:string;memberId:string|null};
export const nightHistoryUnavailable=()=>Error('Night Transit history unavailable.');
function need(ok:unknown):asserts ok {if(!ok)throw nightHistoryUnavailable();}
const isGameplay=(a:Action)=>a.type!=='UPDATE_NOTES'&&a.type!=='TEAM_NOTE'&&a.type!=='TEAM_PING';
function canonical(value:unknown):string {
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  const o=value as Record<string,unknown>;
  return '{'+Object.keys(o).sort().map(key=>JSON.stringify(key)+':'+canonical(o[key])).join(',')+'}';
}
function normalize(g:Game) {
  return {...g,players:g.players.map(p=>({...p,connected:true})),actionLog:g.actionLog.filter(e=>isGameplay(e.action)),
    teamRevision:0,pings:[],notes:{},teamNotes:{}};
}
function terminalDigest(g:Game) {
  return createHash('sha256').update('OpenTaverns/NightTransitTerminal/v1\0').update(canonical(normalize(g))).digest('hex');
}
function engineStart(o:NightHistoryOpening){
  const humans=o.seats.filter(s=>s.member!==null).map(s=>s.member);
  need(humans.length>0&&new Set(humans).size===humans.length);
  return createGame(o.seats.map(({id,name})=>({id,name})),o.seed,o.settings as Settings);
}
export function exactNightHistoryOpening(opening:NightHistoryOpening,game:Game) {
  need(game.phase==='SHADOW'&&game.revision===0&&game.teamRevision===0&&isDeepStrictEqual(engineStart(opening),normalize(game))&&
    game.pings.length===0&&Object.keys(game.notes).length===0&&Object.keys(game.teamNotes).length===0&&game.actionLog.length===0);
}
function replay(recipe:NightHistoryRecipe,frame:number) {
  let game=engineStart(recipe);
  for(let i=0;i<frame;i++){
    const step=recipe.log[i]!;
    game=applyAction(game,step.actor,step.action);
  }
  return game;
}
export function captureNightHistoryRecipe(matchId:string,completedAt:number,opening:NightHistoryOpening,terminal:Game) {
  need(terminal.phase==='GAME_OVER'&&terminal.revision>=1&&terminal.revision<=120&&terminal.actionLog.length<=1024);
  validateGame(terminal);
  const recipe=nightHistoryRecipe.parse({kind:'saved',matchId,completedAt,rules:terminal.gameVersion,...opening,
    log:terminal.actionLog.filter(e=>isGameplay(e.action)),terminalDigest:terminalDigest(terminal)});
  const final=replay(recipe,recipe.log.length);
  // Only gameplay is reconstructed or authenticated by the terminal digest.
  // Presence, note texts, pin locations, and even their event count are excluded.
  need(final.phase==='GAME_OVER'&&isDeepStrictEqual(final,normalize(terminal)));
  return recipe;
}
export function verifyNightHistoryRecipe(recipe:NightHistoryRecipe) {
  const final=replay(recipe,recipe.log.length);
  need(final.phase==='GAME_OVER'&&terminalDigest(final)===recipe.terminalDigest);
}
export function projectNightHistoryFrame(recipe:NightHistoryRecipe,frame:number) {
  if(!Number.isInteger(frame)||frame<0||frame>recipe.log.length)return null;
  verifyNightHistoryRecipe(recipe);
  const v=project(replay(recipe,frame),null);
  const ordinal=(id:string)=>v.players.findIndex(s=>s.id===id);
  return {matchId:recipe.matchId,completedAt:recipe.completedAt,frame,frames:recipe.log.length,version:v.gameVersion,
    phase:v.phase,step:v.step,response:v.response,activeSeat:v.active===null?null:ordinal(v.active),
    maxSteps:v.maxSteps,revealSteps:v.revealSteps,players:v.players.map(({seat,name,role})=>({seat,name,role})),
    agents:v.agents.map(({id,owner,station,tickets})=>({id,seat:ordinal(owner),station,tickets})),
    events:v.events.map(e=>e.type==='SHADOW'?{type:e.type,id:e.id,step:e.step,seat:ordinal(e.actor),
      clue:e.clue,veil:e.veil,double:e.double,sighting:e.sighting}:{type:e.type,id:e.id,step:e.step,seat:ordinal(e.actor),
      agent:e.agent,from:e.from,to:e.to,transport:e.transport,capture:e.capture}),
    winner:v.winner,reason:v.reason,capturingAgent:v.capturingAgent,winners:v.winners.map(ordinal)};
}
