import {connections,need} from './city.js';
import type {PublicEvent} from './types.js';
// Only public chronology is read; there is no Shadow-position parameter.
export function deduceLocations(knowledge:{initialCandidates:readonly number[];events:readonly PublicEvent[]}):number[]{
 let possible=new Set(knowledge.initialCandidates);
 need(possible.size>0,'Inconsistent public evidence.');
 for(const event of knowledge.events){
  if(event.type==='SHADOW'){
   const next=new Set<number>();for(const from of possible)for(const route of connections(from))if((event.clue==='Unknown'||route.transport===event.clue)&&!event.occupied.includes(route.to))next.add(route.to);
   possible=event.sighting===null?next:new Set(next.has(event.sighting)?[event.sighting]:[]);
  }else if(event.capture){possible=new Set(possible.has(event.to)?[event.to]:[]);}else possible.delete(event.to);
  need(possible.size>0,'Inconsistent public evidence.');
 }
 return [...possible].sort((a,b)=>a-b);
}
