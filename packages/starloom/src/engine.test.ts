import { describe,it,expect } from 'vitest';
import { applyAction, calculateActivation, calculateScore, canBuy, createDeck, createGame, discoveries, discoveryProgress, getWinners, instruments, instrumentTypes, output, project, tracks, validateGame, type Die, type Instrument, type Player } from './index.js';
import { simulate } from './simulate.js';
import { createScenario, scenarioNames } from './scenarios.js';
import { nextBotAction } from './bot.js';
const seats=(n=2)=>Array.from({length:n},(_,i)=>({id:`p${i}`,name:`P${i}`}));
const die=(value=4,color:Die['color']='Azure'):Die=>({id:'d',color,value,round:1,status:'AVAILABLE',owner:null});
const player=(cards:Instrument[]=[],focus=2):Player=>({id:'p0',name:'P0',connected:true,seat:0,instruments:cards,resources:output(1,1),focus});
const card=(type:typeof instrumentTypes[number],copy=1)=>createDeck().find(c=>c.type===type&&c.id.endsWith(`-${copy}`))!;
function draftAll(game:ReturnType<typeof createGame>,track:'Observation'|'Research'|'Transmission'='Observation'){
 while(game.phase==='DICE_DRAFT')game=applyAction(game,game.active!,{type:'DRAFT_DIE',round:game.round,revision:game.revision,die:game.dice.find(d=>d.status==='AVAILABLE')!.id,track,focus:0});return game;
}
describe('Starloom activation engine',()=>{
 it('base yields have exactly one threshold on all tracks',()=>{for(const track of tracks)for(let value=1;value<=6;value++){const r=calculateActivation(player(),die(value),track);expect(Object.values(r.total).reduce((a,b)=>a+b)).toBe(value>=4?2:1);expect(r.triggered).toEqual([]);}});
 for(const type of instrumentTypes){const d=instruments[type];
  it(`${type}: exact trigger, failure, duplicates, Focus, stable instance order`,()=>{
   let matches=0,misses=0;
   for(const color of ['Azure','Violet','Amber','Teal'] as const)for(let value=1;value<=6;value++)for(const track of tracks){
    const base=calculateActivation(player(),die(value,color),track),result=calculateActivation(player([card(type)]),die(value,color),track);
    const eligible=d.linked?(d.trigger==='OBS_INSIGHT'?track==='Observation'&&base.primary.insight>=2:track==='Research'&&base.primary.energy>=2):track===d.home&&(d.trigger==='HIGH'?value>=4:d.trigger==='LOW'?value<=3:d.trigger==='ODD'?value%2===1:d.trigger==='EVEN'?value%2===0:color===d.trigger);
    expect(result.triggered.length).toBe(eligible?1:0);
    expect(result.total).toEqual({insight:base.total.insight+(eligible?d.effect.insight:0),energy:base.total.energy+(eligible?d.effect.energy:0),prestige:base.total.prestige+(eligible?d.effect.prestige:0)});
    if(eligible){matches++;const doubled=calculateActivation(player([card(type,2),card(type)]),die(value,color),track);expect(doubled.triggered).toEqual([card(type).id,card(type,2).id]);}else misses++;
    if(value<6)expect(calculateActivation(player([card(type)]),die(value,color),track,1).total).toEqual(calculateActivation(player([card(type)]),die(value+1,color),track).total);
   }expect(matches).toBeGreaterThan(0);expect(misses).toBeGreaterThan(0);
  });
  it(`${type}: purchase pays exact cost, installs at home, refills without retroactive activation`,()=>{
   let game=createGame(seats(),0);for(let seed=0;!game.market.some(c=>c.type===type);seed++)game=createGame(seats(),seed+1);
   const home=d.cost.energy>=3?'Research':d.cost.insight>=3?'Observation':null;
   let pick=0;while(game.phase==='DICE_DRAFT'){const track=home??(pick<2?'Observation':'Research');game=applyAction(game,game.active!,{type:'DRAFT_DIE',round:1,revision:game.revision,die:game.dice.find(x=>x.status==='AVAILABLE')!.id,track,focus:0});pick++;}
   const actor=game.active!,before=game.players.find(p=>p.id===actor)!,c=game.market.find(c=>c.type===type)!;
   expect(canBuy(game,before,c.id)).toBe(true);const next=applyAction(game,actor,{type:'BUY_INSTRUMENT',round:1,revision:game.revision,instrument:c.id}),p=next.players.find(p=>p.id===actor)!;
   expect(p.resources).toEqual({...before.resources,energy:before.resources.energy-d.cost.energy,insight:before.resources.insight-d.cost.insight});expect(p.instruments).toEqual([c]);expect(next.market).toHaveLength(5);expect(next.deck).toHaveLength(game.deck.length-1);expect(p.resources.prestige).toBe(before.resources.prestige);expect(project(JSON.parse(JSON.stringify(next)))).toEqual(project(next));
  });
 }
 it('two-stage worked example and no recursion from linked output',()=>{
  const p=player([card('prism-array'),card('orbit-clock'),card('broadcast-lattice')]);expect(calculateActivation(p,die(5),'Observation').total).toEqual(output(4,1,1));
  const a=calculateActivation(player([card('echo-chamber'),card('orbit-clock'),card('meridian-beacon')]),die(4),'Research');expect(a.total).toEqual(output(1,2,1));expect(a.triggered).not.toContain(card('orbit-clock').id);
  expect(calculateActivation(player([card('orbit-clock')]),die(3),'Observation').triggered).toEqual([]);
 });
 it('pre-existing resources cannot satisfy linked thresholds',()=>{const p=player([card('orbit-clock')]);p.resources.insight=100;expect(calculateActivation(p,die(1),'Observation').total).toEqual(output(1));});
 it('Focus bounds reject without consuming anything',()=>{for(const [value,focus] of [[1,-1],[6,1]] as const)expect(()=>calculateActivation(player(),die(value),'Research',focus)).toThrow();expect(()=>calculateActivation(player([],0),die(3),'Research',1)).toThrow();});
});
describe('drafting, authority, privacy, complete matches',()=>{
 for(const n of [2,3,4,5])it(`${n} players complete reproducibly with all invariants`,()=>{const a=simulate(135,n);expect(a).toEqual(simulate(135,n));expect(a.scores).toHaveLength(n);expect(a.deadlocks).toBe(0);});
 it('pool distribution, IDs, rotating snake, exactly two picks and two leftovers',()=>{
  let game=createGame(seats(5),19);for(let round=1;round<=6;round++){
   expect(game.dice).toHaveLength(12);expect(new Set(game.dice.map(d=>d.id)).size).toBe(12);const first=game.draftOrder.slice(0,5);expect(game.draftOrder.slice(5)).toEqual([...first].reverse());
   game=draftAll(game);for(let i=0;i<5;i++)game=applyAction(game,game.active!,{type:'PASS_PURCHASE',round,revision:game.revision});
   expect(game.dice.filter(d=>d.status==='DISCARDED')).toHaveLength(2);for(const p of game.players)expect(game.dice.filter(d=>d.owner===p.id)).toHaveLength(2);
   if(round<6){game=applyAction(game,'@system',{type:'TIMEOUT',round,revision:game.revision,phase:'ROUND_RESULTS'});expect(game.draftOrder[0]).toBe(first[1]);}
  }expect(game.phase).toBe('GAME_OVER');expect(()=>applyAction(game,'@system',{type:'TIMEOUT',round:6,revision:game.revision,phase:'GAME_OVER'})).toThrow();
 });
 it('malicious and stale actions are atomic; retry cannot activate twice',()=>{
  const game=createGame(seats(),0),actor=game.active!,action={type:'DRAFT_DIE' as const,round:1,revision:0,die:game.dice[0]!.id,track:'Observation' as const,focus:0 as const},snapshot=JSON.stringify(game);
  for(const invalid of [{...action,die:'future'},{...action,track:'fake'},{...action,focus:2},{...action,revision:99},{...action,round:2},{type:'BUY_INSTRUMENT',round:1,revision:0,instrument:game.market[0]!.id},{type:'FORCE_SCORE',round:1,revision:0}])expect(()=>applyAction(game,actor,invalid as never)).toThrow();
  expect(()=>applyAction(game,game.players.find(p=>p.id!==actor)!.id,action)).toThrow();expect(()=>applyAction(game,actor,{type:'TIMEOUT',round:1,revision:0,phase:'DICE_DRAFT'})).toThrow();expect(JSON.stringify(game)).toBe(snapshot);
  const next=applyAction(game,actor,action);expect(()=>applyAction(next,actor,action)).toThrow();expect(game.revision).toBe(0);
 });
 it('projection never contains RNG, seed, deck order, or internal actions',()=>{const game=createGame(seats(),123);for(const who of [undefined,null,...game.players.map(p=>p.id)]){const view=project(game,who);for(const key of ['rng','seed','deck','actionLog'])expect(view).not.toHaveProperty(key);expect(view.remainingDeck).toBe(43);}const v=project(game);v.players[0]!.focus=0;expect(game.players[0]!.focus).toBe(2);});
 it('disconnect fallback finishes safely without spending Focus; persisted state resumes',()=>{let game=createGame(seats(),11);game.players[0]!.connected=false;while(game.phase!=='GAME_OVER'){game=applyAction(JSON.parse(JSON.stringify(game)),'@system',{type:'TIMEOUT',round:game.round,revision:game.revision,phase:game.phase});}expect(game.players.every(p=>p.focus===2)).toBe(true);expect(game.players.every(p=>p.instruments.length===0)).toBe(true);});
 it('bot takeover uses only public state; fresh seed resets rematch',()=>{const game=createGame(seats(),99),view=project(game);expect(nextBotAction(view,game.active!)).toEqual(nextBotAction(JSON.parse(JSON.stringify(view)),game.active!));const fresh=createGame(seats(),100);expect(fresh.dice).not.toEqual(game.dice);expect(fresh.players.every(p=>p.focus===2&&p.instruments.length===0)).toBe(true);});
 it('purchase rejects insufficient funds and full slots; pass always legal',()=>{let game=draftAll(createGame(seats(),2),'Transmission');const p=game.players.find(p=>p.id===game.active)!;for(const c of game.market){if(!canBuy(game,p,c.id))expect(()=>applyAction(game,p.id,{type:'BUY_INSTRUMENT',round:1,revision:game.revision,instrument:c.id})).toThrow();}const c=game.market[0]!;expect(canBuy(game,{...p,resources:output(100,100),instruments:[card(c.type),card(c.type,2)]},c.id)).toBe(false);game=applyAction(game,p.id,{type:'PASS_PURCHASE',round:1,revision:game.revision});expect(validateGame(game)).toBe(true);});
 it('final score components and exact tie breakers',()=>{const game=createGame(seats(),1);const p=game.players[0]!;p.resources=output(5,6,10);p.instruments=[card('prism-array')];game.discoveries[0]!.claimant=p.id;expect(calculateScore(game,p).total).toBe(14+discoveries[game.discoveries[0]!.type].points);game.discoveries.forEach(d=>d.claimant=null);p.resources=output(1,1);p.instruments=[];expect(getWinners(game)).toHaveLength(2);});
});
describe('all nine Discovery thresholds',()=>{
 for(const type of Object.keys(discoveries) as (keyof typeof discoveries)[])it(`${type}: precise progress at and below threshold`,()=>{
  const p=player(),history:ReturnType<typeof createGame>['history']=[];
  const addDraft=(track:typeof tracks[number],color:Die['color'],value=4,triggered:string[]=[])=>{const activation=calculateActivation(player(),die(value,color),track);activation.triggered=triggered;history.push({type:'DRAFT',actor:p.id,revision:history.length+1,round:1,automatic:false,claims:[],activation});};
  if(type==='balanced')p.instruments=[card('prism-array'),card('dynamo-coil')];
  if(type==='twin-lenses')p.instruments=[card('prism-array')];
  if(type==='grand')p.instruments=[card('prism-array'),card('dynamo-coil'),card('signal-booster')];
  if(type==='threefold'){addDraft('Observation','Azure');addDraft('Research','Amber');}
  if(type==='spectrum')for(const color of ['Azure','Violet','Amber'] as const)addDraft('Observation',color);
  if(type==='resonance'){addDraft('Research','Amber',4,['a','b']);addDraft('Research','Amber',4,['a','b']);}
  if(['deep-scan','power-surge','clear-signal'].includes(type)){addDraft('Observation','Azure');const a=history[0]!;if(a.type==='DRAFT')a.activation.total[type==='deep-scan'?'insight':type==='power-surge'?'energy':'prestige']=4;}
  expect(discoveryProgress({history},p,type)).toBe(discoveries[type].target-1);
  if(type==='balanced')p.instruments.push(card('signal-booster'));
  if(type==='twin-lenses')p.instruments.push(card('azure-filter'));
  if(type==='grand')p.instruments.push(card('azure-filter'));
  if(type==='threefold')addDraft('Transmission','Teal');
  if(type==='spectrum')addDraft('Observation','Teal');
  if(type==='resonance')addDraft('Observation','Azure',4,['c']);
  if(['deep-scan','power-surge','clear-signal'].includes(type)){const a=history[0]!;if(a.type==='DRAFT')a.activation.total[type==='deep-scan'?'insight':type==='power-surge'?'energy':'prestige']=5;}
  expect(discoveryProgress({history},p,type)).toBe(discoveries[type].target);
 });
 it('first claimant only, multiple claims on one action, no duplicate rewards',()=>{
  let game=createGame(seats(),0);game.discoveries=[{type:'balanced',claimant:null,revision:null},{type:'twin-lenses',claimant:null,revision:null},{type:'grand',claimant:null,revision:null}];
  while(game.phase!=='GAME_OVER'){const actor=game.active??'@system';const action=game.active?nextBotAction(project(game),actor)!:{type:'TIMEOUT' as const,round:game.round,revision:game.revision,phase:game.phase};game=applyAction(game,actor,action);}
  expect(game.history.some(e=>e.claims.length>1)).toBe(true);
  for(const d of game.discoveries.filter(d=>d.claimant)){expect(game.history.filter(e=>e.claims.includes(d.type))).toHaveLength(1);expect(game.history.find(e=>e.revision===d.revision)!.actor).toBe(d.claimant);}
 });
});

describe('generated activation and persisted-state invariants',()=>{
 it('1,000 generated loadouts are deterministic, additive and nonrecursive',()=>{
  let seed=17;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  for(let i=0;i<1000;i++){const deck=createDeck(),cards=tracks.flatMap(t=>deck.filter(c=>instruments[c.type].home===t).slice(rand()%3,rand()%3+2));const unique=[...new Map(cards.map(c=>[c.id,c])).values()];const p=player(unique),d=die(1+rand()%6,(['Azure','Violet','Amber','Teal'] as const)[rand()%4]),track=tracks[rand()%3]!;const before=JSON.stringify(p),result=calculateActivation(p,d,track);expect(calculateActivation({...p,instruments:[...unique].reverse()},d,track)).toEqual(result);expect(result.triggered.length).toBe(new Set(result.triggered).size);expect(result.steps.length).toBeLessThanOrEqual(unique.length+1);expect(JSON.stringify(p)).toBe(before);}
 });
 it('rejects corrupted phase order, dice, Focus, rewards, cards, scores and claims',()=>{
  const initial=createGame(seats(),22);const actor=initial.active!,next=applyAction(initial,actor,{type:'DRAFT_DIE',round:1,revision:0,die:initial.dice[0]!.id,track:'Observation',focus:0});
  const mutations=[(g:typeof next)=>g.players[0]!.focus++,(g:typeof next)=>g.players[0]!.resources.prestige++,(g:typeof next)=>g.dice[0]!.value=9,(g:typeof next)=>g.market.push(g.deck[0]!),(g:typeof next)=>{g.draftOrder[0]=g.draftOrder[1]!;},(g:typeof next)=>{g.history[1]!.claims.push('threefold');}];
  for(const mutate of mutations){const g=structuredClone(next);mutate(g);expect(()=>validateGame(g)).toThrow();}
 });
 it('all-Transmission and upgrade-focused strategies finish with final-round purchases',()=>{
  for(const strategy of ['transmission','upgrades']){let g=createGame(seats(3),41);while(g.phase!=='GAME_OVER'){const action=g.active?nextBotAction(project(g),g.active)!:{type:'TIMEOUT' as const,round:g.round,revision:g.revision,phase:g.phase};if(strategy==='transmission'&&action.type==='DRAFT_DIE'){action.track='Transmission';action.focus=0;}g=applyAction(g,g.active??'@system',action);}expect(g.rounds).toHaveLength(6);expect(g.history.filter(e=>e.type==='DRAFT')).toHaveLength(36);if(strategy==='upgrades')expect(g.history.some(e=>e.round===6&&e.type==='BUY')).toBe(true);}
 });
});

for(const name of scenarioNames)it(`legal development replay: ${name}`,()=>{const g=createScenario(name,seats(4),42);expect(validateGame(g)).toBe(true);if(name==='FULL_OBSERVATORY')expect(g.players[0]!.instruments).toHaveLength(6);if(name==='FINAL_RESULTS')expect(g.phase).toBe('GAME_OVER');});
