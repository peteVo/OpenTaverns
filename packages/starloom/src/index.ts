import { colors, tracks, type Action, type DiscoveryType, type Event, type Game, type Player, type View } from './types.js';
import { createDeck, discoveries, discoveryTypes, instruments, output } from './catalog.js';
import { add, calculateActivation, need } from './activation.js';
export * from './types.js';
export * from './catalog.js';
export * from './activation.js';
export const config={rounds:6,picks:2,focus:2,market:5,slots:2} as const;
export function random(state:{rng:number}){state.rng=(state.rng+0x6D2B79F5)>>>0;let t=state.rng;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
export function shuffle<T>(state:{rng:number},items:T[]):T[]{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random(state)*(i+1));[result[i],result[j]]=[result[j]!,result[i]!];}return result;}
export function discoveryProgress(state:Pick<View,'history'>,player:Player,type:DiscoveryType):number{
 const drafts=state.history.filter((e):e is Event&{type:'DRAFT'}=>e.type==='DRAFT'&&e.actor===player.id);
 const homes=player.instruments.map(c=>instruments[c.type].home);
 switch(type){
  case 'threefold':return new Set(drafts.map(e=>e.activation.track)).size;
  case 'balanced':return new Set(homes).size;
  case 'twin-lenses':return homes.filter(t=>t==='Observation').length;
  case 'grand':return homes.length;
  case 'spectrum':return new Set(drafts.map(e=>e.activation.die.color)).size;
  case 'deep-scan':return Math.max(0,...drafts.map(e=>e.activation.total.insight));
  case 'power-surge':return Math.max(0,...drafts.map(e=>e.activation.total.energy));
  case 'clear-signal':return Math.max(0,...drafts.map(e=>e.activation.total.prestige));
  case 'resonance':return Math.max(0,...Array.from({length:6},(_,i)=>new Set(drafts.filter(e=>e.round===i+1).flatMap(e=>e.activation.triggered)).size));
 }
}
export function calculateScore(state:Pick<View,'discoveries'>,player:Player){
 const claims=state.discoveries.filter(d=>d.claimant===player.id);
 const discovery=claims.reduce((s,d)=>s+discoveries[d.type].points,0),instrument=2*player.instruments.length,conversion=Math.floor((player.resources.insight+player.resources.energy)/4);
 return {prestige:player.resources.prestige,discovery,instrument,conversion,total:player.resources.prestige+discovery+instrument+conversion,claims:claims.length};
}
export function calculateStandings(state:Pick<View,'players'|'discoveries'>){return [...state.players].sort((a,b)=>{const x=calculateScore(state,a),y=calculateScore(state,b);return y.total-x.total||y.claims-x.claims||b.instruments.length-a.instruments.length||a.seat-b.seat;});}
export function getWinners(state:Pick<View,'players'|'discoveries'>){const best=calculateStandings(state)[0]!,s=calculateScore(state,best);return state.players.filter(p=>{const v=calculateScore(state,p);return v.total===s.total&&v.claims===s.claims&&p.instruments.length===best.instruments.length;}).map(p=>p.id);}
function startRound(game:Game){
 const first=game.players.map((_,i)=>game.players[(game.startingSeat+game.round-1+i)%game.players.length]!.id);
 game.draftOrder=[...first,...[...first].reverse()];game.purchaseOrder=[...first].reverse();game.draftIndex=0;game.purchaseIndex=0;
 game.dice=Array.from({length:2*game.players.length+2},(_,i)=>({id:`r${game.round}-d${i+1}`,color:colors[Math.floor(random(game)*4)]!,value:1+Math.floor(random(game)*6),round:game.round,status:'AVAILABLE',owner:null}));
 game.phase='DICE_DRAFT';game.active=game.draftOrder[0]!;
 game.history.push({type:'ROUND_START',revision:game.revision,round:game.round,actor:'@system',automatic:true,claims:[],dice:structuredClone(game.dice),draftOrder:[...game.draftOrder],purchaseOrder:[...game.purchaseOrder]});
}
export function createGame(seats:{id:string;name:string}[],seed=1):Game{
 need(seats.length>=2&&seats.length<=5&&seats.every(p=>p.id&&p.id!=='@system')&&new Set(seats.map(p=>p.id)).size===seats.length,'Starloom needs 2–5 distinct players.');
 const game:Game={gameVersion:1,seed:seed>>>0,rng:seed>>>0,revision:0,phase:'DICE_DRAFT',round:1,startingSeat:0,active:null,draftOrder:[],draftIndex:0,purchaseOrder:[],purchaseIndex:0,dice:[],market:[],deck:[],players:seats.map((s,seat)=>({...s,seat,connected:true,resources:output(1,1),focus:2,instruments:[]})),discoveries:[],history:[],rounds:[],winners:[],actionLog:[]};
 game.startingSeat=Math.floor(random(game)*seats.length);game.deck=shuffle(game,createDeck());game.market=game.deck.splice(0,5);game.discoveries=shuffle(game,discoveryTypes).slice(0,3).map(type=>({type,claimant:null,revision:null}));startRound(game);validateGame(game);return game;
}
export function project(game:Game,_viewer?:string|null):View{
 // Allowlist deliberately excludes seed, RNG, deck order and internal action log.
 void _viewer;
 return structuredClone({gameVersion:game.gameVersion,revision:game.revision,phase:game.phase,round:game.round,startingSeat:game.startingSeat,active:game.active,draftOrder:game.draftOrder,draftIndex:game.draftIndex,purchaseOrder:game.purchaseOrder,purchaseIndex:game.purchaseIndex,dice:game.dice,market:game.market,players:game.players,discoveries:game.discoveries,history:game.history,rounds:game.rounds,winners:game.winners,remainingDeck:game.deck.length,maxRounds:6});
}
export function previewDraft(state:View,actor:string,dieId:string,track:typeof tracks[number],focus:-1|0|1=0){
 need(state.phase==='DICE_DRAFT'&&state.active===actor,'Wait for your drafting turn.');
 const player=state.players.find(p=>p.id===actor),die=state.dice.find(d=>d.id===dieId);need(player&&die?.status==='AVAILABLE'&&die.owner===null,'This die is unavailable.');
 return calculateActivation(player,die,track,focus);
}
export function canBuy(state:Pick<View,'market'>,player:Player,id:string){const card=state.market.find(c=>c.id===id);if(!card)return false;const d=instruments[card.type];return player.instruments.filter(c=>instruments[c.type].home===d.home).length<2&&player.resources.energy>=d.cost.energy&&player.resources.insight>=d.cost.insight;}
function award(game:Game,player:Player,event:Event){for(const d of game.discoveries){if(!d.claimant&&discoveryProgress(game,player,d.type)>=discoveries[d.type].target){d.claimant=player.id;d.revision=game.revision;event.claims.push(d.type);}}}
export function applyAction(original:Game,actor:string,action:Action):Game{
 need(original.phase!=='GAME_OVER','This match is complete.');need(action.round===original.round&&action.revision===original.revision,'Stale action. Refresh the table.');
 const automatic=action.type==='TIMEOUT';
 if(automatic)need(actor==='@system'&&action.phase===original.phase,'Invalid timeout.');
 else need(actor===original.active&&original.players.some(p=>p.id===actor),'It is not your turn.');
 // Validate the complete intention before copying or mutating any state.
 let activation:ReturnType<typeof calculateActivation>|null=null;
 if(action.type==='DRAFT_DIE')activation=previewDraft(project(original),actor,action.die,action.track,action.focus);
 else if(action.type==='BUY_INSTRUMENT')need(original.phase==='INSTRUMENT_PURCHASE'&&canBuy(original,original.players.find(p=>p.id===actor)!,action.instrument),'Instrument unavailable, unaffordable, or track full.');
 else if(action.type==='PASS_PURCHASE')need(original.phase==='INSTRUMENT_PURCHASE','Not the purchase phase.');
 else need(automatic,'Unknown action.');
 const game=structuredClone(original);game.revision++;game.actionLog.push({actor,action:structuredClone(action)});
 if(game.phase==='ROUND_RESULTS'){need(automatic,'Wait for the next round.');game.round++;startRound(game);validateGame(game);return game;}
 const player=game.players.find(p=>p.id===game.active)!;
 const common={revision:game.revision,round:game.round,actor:player.id,automatic,claims:[] as DiscoveryType[]};
 let event:Event;
 if(game.phase==='DICE_DRAFT'){
  if(automatic){const die=game.dice.find(d=>d.status==='AVAILABLE')!;activation=calculateActivation(player,die,'Transmission',0);}
  need(activation,'Select a die.');const selectedId=activation.die.id;const die=game.dice.find(d=>d.id===selectedId)!;die.status='CLAIMED';die.owner=player.id;
  player.focus-=activation.focus?1:0;player.resources=add(player.resources,activation.total);event={...common,type:'DRAFT',activation};game.history.push(event);award(game,player,event);
  game.draftIndex++;if(game.draftIndex===game.draftOrder.length){game.phase='INSTRUMENT_PURCHASE';game.active=game.purchaseOrder[0]!;}else game.active=game.draftOrder[game.draftIndex]!;
 }else{
  if(action.type==='BUY_INSTRUMENT'){
   const index=game.market.findIndex(c=>c.id===action.instrument),card=game.market.splice(index,1)[0]!,cost=instruments[card.type].cost;
   player.resources.energy-=cost.energy;player.resources.insight-=cost.insight;player.instruments.push(card);const replacement=game.deck.shift();if(replacement)game.market.push(replacement);
   event={...common,type:'BUY',instrument:card};game.history.push(event);award(game,player,event);
  }else {event={...common,type:'PASS'};game.history.push(event);}
  game.purchaseIndex++;if(game.purchaseIndex===game.purchaseOrder.length){
   for(const die of game.dice)if(die.status==='AVAILABLE')die.status='DISCARDED';
   game.rounds.push({round:game.round,dice:structuredClone(game.dice),scores:Object.fromEntries(game.players.map(p=>[p.id,calculateScore(game,p).total]))});game.active=null;
   if(game.round===6){game.phase='GAME_OVER';game.winners=getWinners(game);}else game.phase='ROUND_RESULTS';
  }else game.active=game.purchaseOrder[game.purchaseIndex]!;
 }
 validateGame(game);return game;
}
export function validateGame(game:Game){
 need(['DICE_DRAFT','INSTRUMENT_PURCHASE','ROUND_RESULTS','GAME_OVER'].includes(game.phase)&&Number.isInteger(game.rng)&&game.rng>=0&&game.rng<=0xffffffff&&Number.isInteger(game.startingSeat)&&game.startingSeat>=0&&game.startingSeat<game.players.length,'Invalid phase or randomness state.');
 need(game.gameVersion===1&&game.players.length>=2&&game.players.length<=5&&new Set(game.players.map(p=>p.id)).size===game.players.length,'Invalid players.');
 need(Number.isInteger(game.round)&&game.round>=1&&game.round<=6&&game.revision===game.actionLog.length&&game.history.length===game.revision+1,'Invalid lifecycle.');
 need(game.discoveries.length===3&&new Set(game.discoveries.map(d=>d.type)).size===3,'Invalid Discoveries.');
 const canonical=createDeck(),all=[...game.deck,...game.market,...game.players.flatMap(p=>p.instruments)];
 need(all.length===48&&new Set(all.map(c=>c.id)).size===48&&all.every(c=>canonical.some(d=>d.id===c.id&&d.type===c.type&&d.order===c.order))&&game.market.length<=5,'Invalid instrument ownership.');
 const first=game.players.map((_,i)=>game.players[(game.startingSeat+game.round-1+i)%game.players.length]!.id);
 need(JSON.stringify(game.draftOrder)===JSON.stringify([...first,...[...first].reverse()])&&JSON.stringify(game.purchaseOrder)===JSON.stringify([...first].reverse()),'Invalid snake order.');
 need(game.draftIndex>=0&&game.draftIndex<=2*game.players.length&&game.purchaseIndex>=0&&game.purchaseIndex<=game.players.length,'Invalid turn index.');
 need(game.active===(game.phase==='DICE_DRAFT'?game.draftOrder[game.draftIndex]:game.phase==='INSTRUMENT_PURCHASE'?game.purchaseOrder[game.purchaseIndex]:null),'Invalid active player.');
 const drafts=game.history.filter((e):e is Event&{type:'DRAFT'}=>e.type==='DRAFT');
 need(game.dice.length===2*game.players.length+2&&game.history.every((e,i)=>e.revision===i),'Invalid event sequence.');
 for(let round=1;round<=game.round;round++){
  const events=game.history.filter(e=>e.round===round),start=events[0];
  need(start?.type==='ROUND_START'&&events.filter(e=>e.type==='ROUND_START').length===1&&start.dice.length===2*game.players.length+2,'Invalid round record.');
  const first=game.players.map((_,i)=>game.players[(game.startingSeat+round-1+i)%game.players.length]!.id),order=[...first,...[...first].reverse(),...[...first].reverse()];
  need(JSON.stringify(start.draftOrder)===JSON.stringify(order.slice(0,2*game.players.length))&&JSON.stringify(start.purchaseOrder)===JSON.stringify([...first].reverse()),'Invalid recorded turn order.');
  need(events.length<=order.length+1,'Too many round actions.');
  events.slice(1).forEach((e,i)=>{
   need(e.actor===order[i]&&(i<2*game.players.length?e.type==='DRAFT':e.type==='BUY'||e.type==='PASS'),'Action out of order.');
   if(e.type==='DRAFT')need(start.dice.some(d=>JSON.stringify(d)===JSON.stringify(e.activation.die)),'Drafted die differs from rolled die.');
  });
  const completed=game.rounds.find(r=>r.round===round);
  if(completed)need(events.length===order.length+1&&completed.dice.length===start.dice.length&&completed.dice.filter(d=>d.status==='DISCARDED').length===2,'Incomplete round.');
  const snapshot=completed?.dice??game.dice;
  for(const d of snapshot){
   const rolled=start.dice.find(original=>original.id===d.id),claimed=events.find(e=>e.type==='DRAFT'&&e.activation.die.id===d.id);
   need(rolled&&rolled.color===d.color&&rolled.value===d.value&&rolled.round===d.round&&rolled.status==='AVAILABLE'&&rolled.owner===null,'Die differs from round roll.');
   need(claimed?d.status==='CLAIMED'&&d.owner===claimed.actor:d.owner===null&&d.status===(completed?'DISCARDED':'AVAILABLE'),'Invalid die lifecycle.');
  }

 }
 const claimed=new Set<DiscoveryType>(),owned=new Map(game.players.map(p=>[p.id,[] as Player['instruments']]));
 for(let i=0;i<game.history.length;i++){
  const event=game.history[i]!;need(new Set(event.claims).size===event.claims.length,'Duplicate Discovery event.');
  if(event.type==='ROUND_START'){need(event.claims.length===0,'Setup cannot claim Discoveries.');continue;}
  if(event.type==='BUY')owned.get(event.actor)!.push(event.instrument);
  const p={...game.players.find(p=>p.id===event.actor)!,instruments:owned.get(event.actor)!};
  const eligible=event.type==='PASS'?[]:game.discoveries.filter(d=>!claimed.has(d.type)&&discoveryProgress({history:game.history.slice(0,i+1)},p,d.type)>=discoveries[d.type].target).map(d=>d.type);
  need(JSON.stringify(eligible)===JSON.stringify(event.claims),'Discovery award mismatch.');event.claims.forEach(type=>claimed.add(type));
 }

 need(new Set(drafts.map(e=>e.activation.die.id)).size===drafts.length,'Die drafted twice.');
 const dice=[...game.rounds.filter(r=>r.round!==game.round).flatMap(r=>r.dice),...game.dice];
 need(new Set(dice.map(d=>d.id)).size===dice.length&&dice.every(d=>colors.includes(d.color)&&Number.isInteger(d.value)&&d.value>=1&&d.value<=6),'Invalid dice.');
 for(const p of game.players){
  need(p.instruments.length<=6&&tracks.every(t=>p.instruments.filter(c=>instruments[c.type].home===t).length<=2),'Instrument slot limit exceeded.');
  const events=game.history.filter(e=>e.actor===p.id),pd=drafts.filter(e=>e.actor===p.id),buys=events.filter((e):e is Event&{type:'BUY'}=>e.type==='BUY');
  let balance=output(1,1);const owned:Player={...p,instruments:[],focus:2};
  for(const e of events){if(e.type==='DRAFT'){
   const expected=calculateActivation(owned,e.activation.die,e.activation.track,e.activation.focus);
   need(JSON.stringify(expected)===JSON.stringify(e.activation),'Invalid activation ledger.');balance=add(balance,e.activation.total);owned.focus-=e.activation.focus?1:0;
  }else if(e.type==='BUY'){const cost=instruments[e.instrument.type].cost;balance.energy-=cost.energy;balance.insight-=cost.insight;need(balance.energy>=0&&balance.insight>=0,'Invalid historical purchase.');owned.instruments.push(e.instrument);}}
  need(JSON.stringify(balance)===JSON.stringify(p.resources)&&Object.values(p.resources).every(n=>Number.isInteger(n)&&n>=0),'Resource ledger mismatch.');
  need(p.focus===2-pd.filter(e=>e.activation.focus!==0).length&&p.focus>=0&&p.focus<=2,'Focus ledger mismatch.');
  need(JSON.stringify(buys.map(e=>e.instrument))===JSON.stringify(p.instruments),'Instrument ledger mismatch.');
  for(const r of game.rounds)need(r.dice.filter(d=>d.owner===p.id).length===2,'Incomplete round draft.');
 }
 for(const d of game.dice){const e=drafts.find(e=>e.activation.die.id===d.id);need(d.status==='CLAIMED'?!!e&&e.actor===d.owner&&!['DISCARDED'].includes(e.activation.die.status):!e&&d.owner===null,'Die ownership mismatch.');}
 for(const d of game.discoveries){need(discoveryTypes.includes(d.type),'Invalid Discovery.');if(d.claimant){const event=game.history.find(e=>e.revision===d.revision);need(event&&event.actor===d.claimant&&event.claims.includes(d.type),'Invalid Discovery claim.');}else need(d.revision===null,'Unclaimed Discovery revision.');}
 need(game.rounds.length===(game.phase==='ROUND_RESULTS'||game.phase==='GAME_OVER'?game.round:game.round-1),'Invalid completed rounds.');
 if(game.phase==='GAME_OVER')need(game.round===6&&JSON.stringify(game.winners)===JSON.stringify(getWinners(game)),'Invalid final standings.');else need(game.winners.length===0,'Premature winner.');
 return true;
}
