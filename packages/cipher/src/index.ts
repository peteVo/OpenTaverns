import {fold,packs,wordsFor,type Locale} from './packs';
export type {Locale} from './packs';
export type Team='amber'|'indigo';
export type Mark=Team|'neutral'|'trap';
export type Phase='CLUE'|'GUESS'|'GAME_OVER';
export type Player={id:string;name:string;team:Team;master:boolean;connected:boolean};
export type Action=
 | {type:'CLUE';revision:number;word:string;count:number}
 | {type:'GUESS';revision:number;cell:number}
 | {type:'PASS'|'WITHDRAW'|'TIMEOUT';revision:number};
type Clue={word:string;count:number;used:number};
export type Game={gameVersion:1;locale:Locale;customPack?:true;phase:Phase;players:Player[];words:string[];key:Mark[];revealed:boolean[];first:Team;active:Team;turn:number;revision:number;clue:Clue|null;winner:Team|null;reason:'targets'|'trap'|'turn-limit'|null;log:{actor:string;action:Action}[]};
export const other=(t:Team):Team=>t==='amber'?'indigo':'amber';
const marks:Mark[]=['amber','indigo','neutral','trap'];
function need(v:unknown,msg:string):asserts v{if(!v)throw Error(msg);}
function seeded(seed:number){
 let s=seed>>>0;
 return ()=>{s=(s+0x6d2b79f5)>>>0;let x=s;x=Math.imul(x^x>>>15,x|1);x^=x+Math.imul(x^x>>>7,x|61);return (x^x>>>14)>>>0;};
}
function sample(draw:()=>number,n:number){const bound=0x100000000-0x100000000%n;let x=draw();while(x>=bound)x=draw();return x%n;}
function shuffle<T>(list:T[],draw:()=>number){for(let i=list.length-1;i>0;i--){const j=sample(draw,i+1);[list[i],list[j]]=[list[j]!,list[i]!];}return list;}
export function normalizeCustomWords(raw:readonly string[]):string[]{
 need(Array.isArray(raw),'Provide a list of custom words.');
 const seen=new Set<string>(), out:string[]=[];
 for(const item of raw){
  need(typeof item==='string','Custom words must be text.');
  const word=item.trim().replace(/\s+/gu,' ').normalize('NFC');
  need(word.length>=2&&word.length<=24&&!/[\p{Cc}]/u.test(word),'Each custom word must be 2–24 characters.');
  const key=fold(word);
  if(seen.has(key))continue;
  seen.add(key);out.push(word);
 }
 need(out.length>=25&&out.length<=200,'Custom word packs need 25–200 unique words.');
 return out;
}
function open(seats:{id:string;name:string}[],seed:number,locale:Locale,secretDraw:()=>number,customWords?:readonly string[]):Game {
 need(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff&&Object.hasOwn(packs,locale),'Invalid setup.');
 need(seats.length>=4&&seats.length<=10&&new Set(seats.map(p=>p.id)).size===seats.length&&seats.every(p=>p.id&&p.id!=='@system'&&p.name),'Cipher needs 4–10 distinct seats.');
 const pool=customWords?normalizeCustomWords(customWords):[...wordsFor(locale)];
 const first=sample(secretDraw,2)===0?'amber':'indigo';
 const game:Game={gameVersion:1,locale,...(customWords?{customPack:true as const}:{}),phase:'CLUE',players:seats.map((p,i)=>({id:p.id,name:p.name,team:i%2?'indigo':'amber',master:i<2,connected:true})),words:shuffle(pool,seeded(seed)).slice(0,20),
 key:shuffle([...Array<Mark>(7).fill(first),...Array<Mark>(6).fill(other(first)),...Array<Mark>(6).fill('neutral'),'trap' as Mark],secretDraw),revealed:Array<boolean>(20).fill(false),first,active:first,turn:1,revision:0,clue:null,winner:null,reason:null,log:[]};
 validateGame(game);return game;
}
// Never derive a live key from the observable public board seed.
export function createGame(seats:{id:string;name:string}[],seed:number,locale:Locale='en',customWords?:readonly string[]):Game{
 return open(seats,seed,locale,()=>globalThis.crypto.getRandomValues(new Uint32Array(1))[0]!,customWords);
}
// Explicit synthetic replay/simulation fixture, not the live setup entry point.
export function createFixture(seats:{id:string;name:string}[],boardSeed:number,keySeed:number,locale:Locale='en',customWords?:readonly string[]):Game{
 need(Number.isInteger(keySeed)&&keySeed>=0&&keySeed<=0xffffffff,'Invalid fixture seed.');return open(seats,boardSeed,locale,seeded(keySeed),customWords);
}
export function legalClue(words:readonly string[],raw:unknown):raw is string{
 if(typeof raw!=='string'||raw!==raw.trim()||raw.normalize('NFC')!==raw||raw.length<2||raw.length>30||!/^\p{L}[\p{L}\p{M}]*$/u.test(raw))return false;
 const clue=fold(raw);
 return words.every(w=>{const parts=fold(w).split(/\s+/u);return [...parts,parts.join('')].every(part=>!(clue.includes(part)||part.includes(clue)));});
}
const finish=(g:Game,winner:Team|null,reason:Game['reason'])=>{g.winner=winner;g.reason=reason;g.phase='GAME_OVER';g.clue=null;};
function next(g:Game){if(g.turn===60){finish(g,null,'turn-limit');return;}g.turn++;g.active=other(g.active);g.phase='CLUE';g.clue=null;}
function shape(action:Action){
 const allowed=action.type==='CLUE'?['type','revision','word','count']:action.type==='GUESS'?['type','revision','cell']:['type','revision'];
 return Object.keys(action).length===allowed.length&&allowed.every(k=>Object.hasOwn(action,k));
}
export function applyAction(before:Game,actor:string,action:Action):Game{
 need(action&&shape(action)&&before.phase!=='GAME_OVER'&&action.revision===before.revision,'Invalid or stale action.');
 const self=before.players.find(p=>p.id===actor);
 const g=structuredClone(before);
 if(action.type==='TIMEOUT'){need(actor==='@system','Only the clock may advance a timeout.');next(g);}
 else {
  need(self&&self.team===g.active,'Wait for your team.');
  if(action.type==='CLUE'){
   need(g.phase==='CLUE'&&self.master,'Only the active clue master may give a clue.');
   need(legalClue(g.words,action.word)&&Number.isInteger(action.count)&&action.count>=1&&action.count<=3,'Choose a valid one-word clue and count.');
   g.clue={word:action.word,count:action.count,used:0};g.phase='GUESS';
  } else {
   need(g.phase==='GUESS'&&g.clue,'There is no active clue.');
   if(action.type==='WITHDRAW'){need(self.master&&g.clue.used===0,'This clue cannot be withdrawn.');next(g);}
   else {
    need(!self.master,'Only an active guesser can guess or pass.');
    if(action.type==='PASS'){need(g.clue.used>0,'Make at least one guess before passing.');next(g);}
    else {
     need(action.type==='GUESS'&&Number.isInteger(action.cell)&&action.cell>=0&&action.cell<20&&!g.revealed[action.cell],'Choose an unrevealed word.');
     const mark=g.key[action.cell]!;
     g.revealed[action.cell]=true;g.clue.used++;
     if(mark==='trap')finish(g,other(g.active),'trap');
     else if((mark==='amber'||mark==='indigo')&&g.key.every((m,i)=>m!==mark||g.revealed[i]))finish(g,mark,'targets');
     else if(mark!==g.active||g.clue.used>=g.clue.count+1)next(g);
    }
   }
  }
 }
 g.revision++;g.log.push({actor,action:{...action}});return g;
}
export function project(g:Game,viewer?:string|null){
 const self=g.players.find(p=>p.id===viewer);
 return {gameVersion:g.gameVersion,locale:g.locale,phase:g.phase,first:g.first,active:g.active,turn:g.turn,revision:g.revision,
 players:g.players.map(({id,name,team,master,connected})=>({id,name,team,master,connected})),
 cells:g.words.map((word,i)=>({word,revealed:g.revealed[i]!,mark:g.revealed[i]?g.key[i]!:null})),
 clue:g.clue?{...g.clue}:null, self:self?{id:self.id,team:self.team,master:self.master,key:self.master?[...g.key]:null}:null,
 winner:g.winner,reason:g.reason};
}
export type View=ReturnType<typeof project>;
// This catalogue uses public words only, never either writer's key.
export function authoredClues(v:Pick<View,'cells'|'locale'>){
 const board=v.cells.map(c=>c.word);
 return packs[v.locale].filter(group=>legalClue(board,group.clue)).map(group=>({
  word:group.clue, related:v.cells.filter(c=>!c.revealed&&group.words.includes(c.word)).map(c=>c.word),
 }));
}
export function nextBotAction(v:View):Action|null{
 const self=v.self;if(!self||self.team!==v.active||v.phase==='GAME_OVER')return null;
 const groups=packs[v.locale];
 const available=(words:readonly string[])=>v.cells.flatMap((c,i)=>!c.revealed&&words.includes(c.word)?[i]:[]);
 if(v.phase==='CLUE'&&self.master&&self.key){
  const key=self.key;
  const ordered=groups.filter(g=>legalClue(v.cells.map(c=>c.word),g.clue)).map(g=>{
   const cells=available(g.words);let count=0;for(const i of cells){if(key[i]!==v.active||count===3)break;count++;}
   return {word:g.clue,count,trap:cells[0]!==undefined&&key[cells[0]]==='trap'};
  }).sort((a,b)=>b.count-a.count||Number(a.trap)-Number(b.trap));
  const top=ordered[0];
  return {type:'CLUE',revision:v.revision,word:top?.word??({en:'glimmer',de:'Leuchten',vi:'lung'}[v.locale]),count:Math.max(1,top?.count??1)};
 }
 if(v.phase==='GUESS'&&!self.master&&v.clue){
  const group=groups.find(g=>fold(g.clue)===fold(v.clue!.word));
  const cells=available(group?.words??[]);
  if(v.clue.used>0&&(v.clue.used>=v.clue.count||!cells.length))return {type:'PASS',revision:v.revision};
  const cell=cells[0]??v.cells.findIndex(c=>!c.revealed);return cell<0?null:{type:'GUESS',revision:v.revision,cell};
 }
 return null;
}
export function validateGame(g:Game):void{
 need(g.gameVersion===1&&Object.hasOwn(packs,g.locale)&&['amber','indigo'].includes(g.first)&&['amber','indigo'].includes(g.active),'Invalid Cipher ruleset.');
 need(g.players.length>=4&&g.players.length<=10&&new Set(g.players.map(p=>p.id)).size===g.players.length&&g.players.every((p,i)=>typeof p.id==='string'&&p.id.length>0&&p.id!=='@system'&&typeof p.name==='string'&&p.name.length>0&&p.team===(i%2?'indigo':'amber')&&p.master===(i<2)&&typeof p.connected==='boolean'),'Invalid Cipher seats.');
 need(g.words.length===20&&new Set(g.words.map(fold)).size===20&&(g.customPack?g.words.every(w=>typeof w==='string'&&w.trim()===w&&w.length>=2&&w.length<=24&&!/[\p{Cc}]/u.test(w)):g.words.every(w=>wordsFor(g.locale).includes(w))),'Invalid Cipher grid.');
 need(g.key.length===20&&g.key.every(m=>marks.includes(m))&&g.key.filter(m=>m===g.first).length===7&&g.key.filter(m=>m===other(g.first)).length===6&&g.key.filter(m=>m==='trap').length===1,'Invalid Cipher key.');
 need(g.revealed.length===20&&g.revealed.every(b=>typeof b==='boolean')&&Number.isInteger(g.turn)&&g.turn>=1&&g.turn<=60&&g.active===(g.turn%2?g.first:other(g.first)),'Invalid Cipher turn.');
 need(Array.isArray(g.log)&&Number.isInteger(g.revision)&&g.revision===g.log.length&&g.log.length<=360,'Invalid Cipher revision.');
 need(['CLUE','GUESS','GAME_OVER'].includes(g.phase)&&((g.phase==='GUESS')===!!g.clue),'Invalid Cipher phase.');
 if(g.clue)need(legalClue(g.words,g.clue.word)&&Number.isInteger(g.clue.count)&&g.clue.count>=1&&g.clue.count<=3&&Number.isInteger(g.clue.used)&&g.clue.used>=0&&g.clue.used<=g.clue.count,'Invalid Cipher clue.');
 const prior={...g,phase:'CLUE' as Phase,active:g.first,turn:1,revision:0,revealed:Array<boolean>(20).fill(false),winner:null as Team|null,reason:null as Game['reason'],clue:null as Clue|null,log:[] as Game['log']};
 let tested:Game=prior;
 for(const entry of g.log)tested=applyAction(tested,entry.actor,entry.action);
 need(tested.phase===g.phase&&tested.turn===g.turn&&tested.active===g.active&&tested.winner===g.winner&&tested.reason===g.reason&&tested.revealed.every((b,i)=>b===g.revealed[i])&&JSON.stringify(tested.clue)===JSON.stringify(g.clue),'Inconsistent Cipher history.');
}
export function restoreGame(text:string):Game{const g=JSON.parse(text) as Game;validateGame(g);return g;}
export function replayGame(initial:Game,steps:Game['log'],viewer?:string|null){
 need(initial.revision===0&&initial.phase==='CLUE','Start from the opening fixture.');
 let g=initial;const frames=[project(g,viewer)];for(const step of steps){g=applyAction(g,step.actor,step.action);frames.push(project(g,viewer));}return frames;
}
