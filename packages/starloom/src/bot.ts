import { calculateActivation, canBuy, discoveries, discoveryProgress, instruments } from './index.js';
import { colors, tracks, type Action, type DraftAction, type Event, type Player, type Resources, type View } from './types.js';
const worth=(r:Resources,weight:number)=>r.prestige+(r.insight+r.energy)*weight;
function claims(state:View,player:Player,event:Event){const history=[...state.history,event];return state.discoveries.filter(d=>!d.claimant&&discoveryProgress({history},player,d.type)>=discoveries[d.type].target).reduce((sum,d)=>sum+discoveries[d.type].points,0);}
function expected(player:Player){let sum=0;for(const color of colors)for(let value=1;value<=6;value++){const die={id:'estimate',color,value,round:1,status:'AVAILABLE' as const,owner:null};sum+=Math.max(...tracks.map(t=>worth(calculateActivation(player,die,t).total,.7)));}return sum/24;}
export function nextBotAction(state:View,actor:string):Action|null{
 if(state.active!==actor)return null;const player=state.players.find(p=>p.id===actor)!;
 const common={round:state.round,revision:state.revision};
 if(state.phase==='DICE_DRAFT'){
  let best:DraftAction|null=null,bestValue=-Infinity;
  const resourceWeight=state.round===6?.28:Math.max(.45,1.15-(player.resources.energy+player.resources.insight)*.045);
  for(const die of state.dice.filter(d=>d.status==='AVAILABLE'))for(const track of tracks)for(const focus of [0,-1,1] as const){
   if(focus&&(!player.focus||die.value+focus<1||die.value+focus>6))continue;
   const activation=calculateActivation(player,die,track,focus);
   const event:Event={type:'DRAFT',activation,actor,round:state.round,revision:state.revision+1,automatic:false,claims:[]};
   let value=worth(activation.total,resourceWeight)+claims(state,player,event)-(focus?.65:0);
   for(const d of state.discoveries.filter(d=>!d.claimant))value+=Math.max(0,discoveryProgress({history:[...state.history,event]},player,d.type)-discoveryProgress(state,player,d.type))*.3;
   // Public and deterministic tie breaking, without future draws or opponents' choices.
   value+=((die.value+die.id.length+player.seat+tracks.indexOf(track))%7)*.0001;
   if(value>bestValue){bestValue=value;best={type:'DRAFT_DIE',...common,die:die.id,track,focus};}
  }return best;
 }
 if(state.phase==='INSTRUMENT_PURCHASE'){
  let best:string|null=null,bestValue=0;const baseline=expected(player);
  for(const card of state.market.filter(c=>canBuy(state,player,c.id))){
   const next={...player,instruments:[...player.instruments,card]},d=instruments[card.type];
   const event:Event={type:'BUY',instrument:card,actor,round:state.round,revision:state.revision+1,automatic:false,claims:[]};
   let value=(expected(next)-baseline)*(6-state.round)*2+2+claims(state,next,event)-(d.cost.energy+d.cost.insight)*.28;
   for(const objective of state.discoveries.filter(d=>!d.claimant))value+=Math.max(0,discoveryProgress(state,next,objective.type)-discoveryProgress(state,player,objective.type))*.6;
   if(value>bestValue){bestValue=value;best=card.id;}
  }
  return best?{type:'BUY_INSTRUMENT',...common,instrument:best}:{type:'PASS_PURCHASE',...common};
 }
 return null;
}
