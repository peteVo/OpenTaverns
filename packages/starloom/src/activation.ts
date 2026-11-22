import { instruments, output } from './catalog.js';
import { colors, tracks, type Activation, type Die, type Player, type Resources, type Track } from './types.js';
export function need(condition:unknown,message:string):asserts condition { if(!condition) throw new Error(message); }
export const add = (a:Resources,b:Resources):Resources => output(a.insight+b.insight,a.energy+b.energy,a.prestige+b.prestige);
export function calculateActivation(player:Pick<Player,'instruments'|'focus'>,die:Die,track:Track,focus:-1|0|1=0):Activation {
 need(tracks.includes(track),'Choose a valid observatory track.');
 need(colors.includes(die.color)&&Number.isInteger(die.value)&&die.value>=1&&die.value<=6,'Invalid die.');
 need([-1,0,1].includes(focus)&&Number.isInteger(focus),'Focus adjusts a die by one.');
 const value=die.value+focus;
 need(value>=1&&value<=6&&(!focus||player.focus>0),'Focus unavailable or outside 1–6.');
 const amount=value>=4?2:1, base=output(track==='Observation'?amount:0,track==='Research'?amount:0,track==='Transmission'?amount:0);
 const result:Activation={die:{...die},value,track,focus,primary:base,linked:output(),total:base,steps:[{stage:'BASE',instrument:null,output:base}],triggered:[]};
 const sorted=[...player.instruments].sort((a,b)=>a.order-b.order);
 for(const card of sorted){
  const d=instruments[card.type]; if(d.linked||d.home!==track)continue;
  const matches=d.trigger==='HIGH'?value>=4:d.trigger==='LOW'?value<=3:d.trigger==='ODD'?value%2===1:d.trigger==='EVEN'?value%2===0:die.color===d.trigger;
  if(matches){result.primary=add(result.primary,d.effect);result.steps.push({stage:'PRIMARY',instrument:{...card},output:{...d.effect}});result.triggered.push(card.id);}
 }
 for(const card of sorted){
  const d=instruments[card.type]; if(!d.linked)continue;
  if(d.trigger==='OBS_INSIGHT'?track==='Observation'&&result.primary.insight>=2:track==='Research'&&result.primary.energy>=2){result.linked=add(result.linked,d.effect);result.steps.push({stage:'LINKED',instrument:{...card},output:{...d.effect}});result.triggered.push(card.id);}
 }
 result.total=add(result.primary,result.linked);return result;
}
