import {describe,expect,test} from 'vitest';
import {applyAction,cardIds,createGame,nextBotAction,project,replayGame,restoreGame,serializeGame,spec,validateGame,type Action,type Card,type Game} from './index';
import {simulate} from './simulate';
const seats=(n:number)=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Guild '+i}));
function fixture(c:Card){let seed=0;let g:Game;do{g=createGame(seats(2),seed++);}while(!g.market[c]);const p=g.players.find(s=>s.id===g.active)!;g.market[c]!--;p.hand.push(c);validateGame(g);return g;}
const actual=(g:Game)=>g.players.find(p=>p.id===g.active)!;
function action(g:Game,a:Omit<Action,'revision'> & {card?:Card|null}){return applyAction(g,g.active!,{...a,revision:g.revision} as Action);}
test('setup is seeded, conserved, private and serializable',()=>{
 for(const n of [2,3,4]){
  const g=createGame(seats(n),39);
  expect(g).toEqual(createGame(seats(n),39));expect(restoreGame(serializeGame(g))).toEqual(g);
  expect(g.players.every(p=>p.deck.length===5&&p.hand.length===5)).toBe(true);
  expect(Object.keys(g.market)).toHaveLength(12);expect(project(g,'unknown').self).toBeNull();
  const shown=project(g,g.active);
  expect(shown.self?.hand).toEqual(actual(g).hand);
  for(const key of ['deck','hand','discard'])for(const p of shown.players)expect(p).not.toHaveProperty(key);
  for(const key of ['rng','seed','actionLog'])expect(shown).not.toHaveProperty(key);
  const old=serializeGame(g);shown.self!.hand.pop();shown.players[0]!.played.push('beacon');expect(serializeGame(g)).toBe(old);
 }
});
describe('registry effects',()=>{
 for(const c of cardIds.filter(c=>spec(c).kind==='guild'))test(c,()=>{
  const g=fixture(c), e=spec(c).effect!, p=actual(g);
  let s=action(g,{type:'PLAY',card:c});
  expect(s.actions).toBe(e.actions??0);expect(s.coins).toBe(e.coins??0);expect(s.buys).toBe(1+(e.buys??0));
  expect(actual(s).hand.length).toBe(p.hand.length-1+(e.draw??0));expect(actual(s).played).toContain(c);
  if(e.choice){
   expect(()=>action(s,{type:'MARKET'})).toThrow();expect(s.phase).toBe('CHOICE');
   const pass=action(s,{type:'CHOOSE',card:null});expect(pass.phase).toBe('ACTION');
   const chosen=e.choice==='barter'?actual(s).hand[0]!:'ribbon';const old=actual(s).discard.length;
   s=action(s,{type:'CHOOSE',card:chosen});expect(actual(s).discard.length).toBe(old+1);
   if(e.choice==='barter')expect(s.coins).toBe(2);else expect(s.market.ribbon).toBe(g.market.ribbon!-1);
  }
  validateGame(s);
 });
});
test('atomic purchases reject failures without changing input and do not replay stale revisions',()=>{
 let g=action(createGame(seats(2),7),{type:'MARKET'});const old=serializeGame(g);
 expect(()=>action(g,{type:'BUY',card:'beacon'})).toThrow();expect(()=>applyAction(g,'outsider',{type:'END',revision:g.revision})).toThrow();expect(serializeGame(g)).toBe(old);
 const a={type:'BUY' as const,card:'rivet' as const,revision:g.revision};const before=actual(g).discard.length;
 g=applyAction(g,g.active!,a);expect(actual(g).discard.length).toBe(before+1);expect(g.buys).toBe(0);
 expect(()=>applyAction(g,g.active!,a)).toThrow();expect(()=>action(g,{type:'BUY',card:'rivet'})).toThrow();
});
test('full match exact replay, cleanup, score and terminal protection',()=>{
 let g=createGame(seats(4),14);const history:{actor:string;action:Action}[]=[];
 while(g.active){const actor=g.active;const a=nextBotAction(project(g,actor))!;history.push({actor,action:a});g=applyAction(g,actor,a);}
 expect(g.turn).toBe(48);expect(g.winners.length).toBeGreaterThan(0);expect(project(g).players.every(p=>p.score!==null)).toBe(true);expect(replayGame(seats(4),14,history)).toEqual(g);
 expect(()=>applyAction(g,'s0',{type:'END',revision:g.revision})).toThrow();
});
test('passing-only game shares the victory after equal turns',()=>{
 let g=createGame(seats(3),1);while(g.active){g=action(g,{type:'MARKET'});g=action(g,{type:'END'});}
 expect(g.winners.sort()).toEqual(['s0','s1','s2']);expect(project(g).players.map(p=>p.score)).toEqual([3,3,3]);expect(nextBotAction(project(g,'s1'))).toBeNull();
});
test('mixed public-information bot play finishes across all supported seat counts',()=>{
 for(let seed=0;seed<12;seed++){const n=2+seed%3;const result=simulate(seed,n);expect(result.turns).toBe(12*n);expect(result.buys).toBeGreaterThan(0);expect(result.actions).toBeLessThan(4096);}
});
