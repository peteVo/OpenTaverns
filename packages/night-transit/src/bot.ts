import {connections,distance} from './city.js';
import {deduceLocations} from './deduction.js';
import {legalDetectiveMoves,legalShadowMoves} from './index.js';
import type {Action,Move,View} from './types.js';
export function nextBotAction(view:View,actor:string):Action|null{
 if(view.phase==='GAME_OVER'||view.active!==actor||view.self?.role===undefined)return null;
 const revision=view.revision;
 if(view.self.role==='SHADOW'){
  const from=view.self.station!,possible=deduceLocations(view),occupied=new Set(view.agents.map(a=>a.station));
  const expand=(source:number[],clue:Move['transport']|'Unknown',sighting:number|null=null)=>{const next=new Set(source.flatMap(n=>connections(n).filter(e=>(clue==='Unknown'||e.transport===clue)&&!occupied.has(e.to)).map(e=>e.to)));return sighting===null?[...next]:next.has(sighting)?[sighting]:[];};
  const danger=new Set(view.agents.flatMap(a=>legalDetectiveMoves(a,view.agents).map(e=>e.to)));
  const rate=(station:number)=>{const nearest=Math.min(...view.agents.map(a=>distance(a.station,station)));return nearest*2.4+legalShadowMoves(station,view.agents).length*.7-(danger.has(station)?8:0);};
  const options:{moves:Move[];value:number}[]=[];
  const conceal=(station:number,to:number,transport:Move['transport'],step:number,source:number[],veilLeft:number)=>{
   if(!veilLeft||view.revealSteps.includes(step))return false;
   const known=expand(source,transport).length,hidden=expand(source,'Unknown').length;
   return hidden>known*1.3&&known<35&&((step+station+to)%3!==0||danger.has(station));
  };
  for(const route of legalShadowMoves(from,view.agents)){
   const veil=conceal(from,route.to,route.transport,view.step+1,possible,view.resources.veil),move={...route,veil};
   options.push({moves:[move],value:rate(route.to)+(veil?.35:0)});
   if(view.resources.double>0&&view.step<=18)for(const second of legalShadowMoves(route.to,view.agents)){
    const intermediate=expand(possible,veil?'Unknown':route.transport,view.revealSteps.includes(view.step+1)?route.to:null);
    const secondVeil=conceal(route.to,second.to,second.transport,view.step+2,intermediate,view.resources.veil-(veil?1:0));
    const urgency=danger.has(route.to)?1.5:0,late=view.step>=15?1.4:0,revealEscape=view.revealSteps.includes(view.step+1)&&!view.revealSteps.includes(view.step+2)?1.8:0;
    options.push({moves:[move,{...second,veil:secondVeil}],value:rate(second.to)-2.4+urgency+late+revealEscape});
   }
  }
  options.sort((a,b)=>b.value-a.value||a.moves.at(-1)!.to-b.moves.at(-1)!.to);const best=options[0];if(!best)return null;
  return best.moves.length===2?{type:'SHADOW_DOUBLE_MOVE',revision,moves:best.moves as [Move,Move]}:{type:'SHADOW_MOVE',revision,move:best.moves[0]!};
 }
 const possible=deduceLocations(view),agent=view.agents[view.agentIndex]!;
 const assigned=new Map<string,number>(),used=new Set<number>();
 for(const detective of view.agents){const target=[...possible].sort((a,b)=>(distance(detective.station,a)+(used.has(a)?3:0)-connections(a).length*.1)-(distance(detective.station,b)+(used.has(b)?3:0)-connections(b).length*.1)||a-b)[0]!;assigned.set(detective.id,target);used.add(target);}
 const target=assigned.get(agent.id)!;
 const choices=[...legalDetectiveMoves(agent,view.agents),{to:agent.station,transport:'Wait' as const}].map(route=>{
  const ownCoverage=possible.filter(p=>distance(route.to,p)<=1).length,otherCoverage=view.agents.filter(a=>a.id!==agent.id).filter(a=>distance(a.station,route.to)<=1).length;
  const mean=possible.reduce((s,p)=>s+distance(route.to,p),0)/possible.length;
  const value=(possible.includes(route.to)?10/Math.sqrt(possible.length):0)+ownCoverage*.15-distance(route.to,target)*1.2-mean*.3-otherCoverage*.4-(route.transport==='Metro'?.35:route.transport==='Tram'?.12:route.transport==='Wait'?.5:0);
  return {...route,value};
 }).sort((a,b)=>b.value-a.value||a.to-b.to);
 const best=choices[0]!;return best.transport==='Wait'?{type:'DETECTIVE_WAIT',revision,agent:agent.id}:{type:'DETECTIVE_MOVE',revision,agent:agent.id,to:best.to,transport:best.transport};
}
