import {expect,test} from 'vitest';
import {applyAction,createFixture,createGame,legalClue,nextBotAction,other,project,replayGame,restoreGame,validateGame,type Game,type Mark,type Action} from './index';
import {fold,packs,wordsFor,type Locale} from './packs';
const seats=(count=4)=>Array.from({length:count},(_,i)=>({id:'s'+i,name:'Seat '+i}));
const make=()=>createFixture(seats(),42,11);
const own=(g:Game,master:boolean)=>g.players.find(p=>p.team===g.active&&p.master===master)!.id;
const act=(g:Game,id:string,a:Omit<Extract<Action,{type:'CLUE'}>,'revision'>|Omit<Extract<Action,{type:'GUESS'}>,'revision'>|{type:'PASS'|'WITHDRAW'|'TIMEOUT'})=>applyAction(g,id,{...a,revision:g.revision} as Action);
const clue=(g:Game,n=3)=>act(g,own(g,true),{type:'CLUE',word:'moonbeam',count:n});
const reveal=(g:Game,mark:Mark)=>act(g,own(g,false),{type:'GUESS',cell:g.key.findIndex((k,i)=>k===mark&&!g.revealed[i])});

test('each locale has 96 distinct original words; public board and private setup are independently sampled',()=>{
 for(const locale of ['en','de','vi'] as const){
  expect(packs[locale]).toHaveLength(16);
  expect(new Set(wordsFor(locale)).size).toBe(96);
  expect(new Set(wordsFor(locale).map(fold)).size).toBe(96);
  for(const group of packs[locale]) expect(legalClue(group.words,group.clue),`${locale}:${group.clue}`).toBe(true);
  for(const size of [4,5,10]){
   const g=createFixture(seats(size),42,11,locale);
   expect(g.words).toHaveLength(20);expect(new Set(g.words).size).toBe(20);
   expect(g.key.filter(k=>k===g.first)).toHaveLength(7);expect(g.key.filter(k=>k===other(g.first))).toHaveLength(6);
   expect(g.key.filter(k=>k==='neutral')).toHaveLength(6);expect(g.key.filter(k=>k==='trap')).toHaveLength(1);
   const second=createFixture(seats(size),42,12,locale);expect(second.words).toEqual(g.words);expect(second.key).not.toEqual(g.key);
   expect(createGame(seats(size),42,locale).words).toEqual(g.words);
  }
 }
 expect(()=>createFixture(seats(3),42,11)).toThrow();expect(()=>createFixture(seats(11),42,11)).toThrow();
});
test('both masters alone see the key, projections never alias the engine or expose board seed/history',()=>{
 const g=make();
 for(const viewer of [null,'nobody',...g.players.map(p=>p.id)]){
  const v=project(g,viewer);
  expect(v.cells.every(c=>c.mark===null)).toBe(true);
  expect(v).not.toHaveProperty('key');expect(v).not.toHaveProperty('log');expect(v).not.toHaveProperty('seed');
  if(viewer==='s0'||viewer==='s1'){expect(v.self?.key).toEqual(g.key);v.self!.key!.pop();expect(g.key).toHaveLength(20);}
  else expect(v.self?.key??null).toBeNull();
 }
});
test('one-word moderation accounts for accents, compound tokens and obvious substring violations',()=>{
 const board=['Cọ','Mỏ neo','Straße','Meadow'];for(const word of ['cọ','CO','néo','Strasse','street2','mead','two words','meadowlark','x','ä!',' long'])expect(legalClue(board,word)).toBe(false);
 expect(legalClue(board,'Gió')).toBe(true);
});
test('only active roles act; replayed revisions, wrong phase and bad fields cannot mutate state',()=>{
 const g=make(), m=own(g,true), h=own(g,false);
 for(const actor of [h,'outsider','@system']) expect(()=>act(g,actor,{type:'CLUE',word:'moonbeam',count:1})).toThrow();
 const opened=clue(g,1);const safe=g.key.indexOf(g.active);
 expect(()=>act(opened,m,{type:'GUESS',cell:safe})).toThrow();
 expect(()=>act(opened,h,{type:'PASS'})).toThrow();
 expect(()=>act(opened,h,{type:'TIMEOUT'})).toThrow();
 expect(()=>applyAction(g,m,{type:'CLUE',word:'moonbeam',count:1,revision:0,tag:'extra'} as Action)).toThrow();
 const moved=act(opened,h,{type:'GUESS',cell:safe});
 expect(()=>applyAction(moved,h,{type:'GUESS',revision:opened.revision,cell:safe})).toThrow();
 expect(()=>act(moved,h,{type:'GUESS',cell:safe})).toThrow();
 expect(()=>act(moved,m,{type:'WITHDRAW'})).toThrow();expect(g.revision).toBe(0);
 expect(reveal(moved,g.active).turn).toBe(2);expect(act(moved,h,{type:'PASS'}).turn).toBe(2);
 expect(act(opened,m,{type:'WITHDRAW'}).turn).toBe(2);
});
test('neutral and rival reveals switch team, trap ends immediately without exposing unguessed cells',()=>{
 const g=clue(make());for(const mark of ['neutral',other(g.active)] as const)expect(reveal(g,mark).active).toBe(other(g.active));
 const end=reveal(g,'trap');expect(end.reason).toBe('trap');expect(end.winner).toBe(other(g.active));expect(()=>clue(end)).toThrow();
 expect(project(end).cells.filter(c=>c.mark!==null)).toHaveLength(1);
 expect(restoreGame(JSON.stringify(end))).toEqual(end);
});
test('either team can reveal the last target, preserving a single shared team victory',()=>{
 for(const opponentFinishes of [false,true]){
  let g=make();const target=g.first;
  while(g.phase!=='GAME_OVER'){
   if(g.active!==target&&!opponentFinishes){g=act(g,'@system',{type:'TIMEOUT'});continue;}
   if(g.phase==='CLUE')g=clue(g);
   const count=g.key.filter((k,i)=>k===target&&!g.revealed[i]).length;
   if(opponentFinishes&&count===1&&g.active===target){g=act(g,'@system',{type:'TIMEOUT'});continue;}
   g=reveal(g,target);
  }
  expect(g.reason).toBe('targets');expect(g.winner).toBe(target);
  expect(g.active===target).toBe(!opponentFinishes);
  validateGame(g);
 }
});
test('bounded timeouts draw and replay reconstructs viewer-specific historical frames',()=>{
 let g=make();const first=g;
 for(let i=0;i<60;i++)g=act(g,'@system',{type:'TIMEOUT'});
 expect(g.reason).toBe('turn-limit');expect(g.winner).toBeNull();
 const frames=replayGame(first,g.log,null);expect(frames).toHaveLength(61);expect(frames.at(-1)).toEqual(project(g));expect(frames[0]?.cells.every(c=>c.mark===null)).toBe(true);
 expect(()=>restoreGame(JSON.stringify({...g,winner:'amber'}))).toThrow();
});
test('1000 complete seeded matches across EN/DE/VI and 4–10 seats, projected bot inputs only',()=>{
 const totals={amber:0,indigo:0,draw:0},outcomes={targets:0,trap:0,'turn-limit':0};
 for(let seed=0;seed<1000;seed++){
  const locale=(Object.keys(packs) as Locale[])[seed%3]!;
  let g=createFixture(seats(4+seed%7),seed,seed+1000,locale);
  while(g.phase!=='GAME_OVER'){
   const actor=own(g,g.phase==='CLUE'),v=project(g,actor),a=nextBotAction(v);
   if(!a)throw Error('Missing legal bot action: '+seed);
   g=applyAction(g,actor,a);
  }
  totals[g.winner??'draw']++;outcomes[g.reason!]++;
 }
 expect(totals.amber+totals.indigo+totals.draw).toBe(1000);expect(totals.amber).toBeGreaterThan(0);expect(totals.indigo).toBeGreaterThan(0);
 console.info('Cipher literal-bot simulations',JSON.stringify({totals,outcomes}));
},60000);
