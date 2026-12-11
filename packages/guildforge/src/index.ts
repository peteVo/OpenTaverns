import {cardIds,initialStock,spec,type Card} from './cards';
export {cards,cardIds,spec,initialStock,type Card,type Effect} from './cards';
type Seat={id:string;name:string};
type Player=Seat & {connected:boolean;hand:Card[];deck:Card[];discard:Card[];played:Card[]};
export type Action=({type:'PLAY'|'BUY';card:Card}|{type:'CHOOSE';card:Card|null}|{type:'MARKET'|'END'}) & {revision:number};
export const maxReplaySteps=4096;
export type GuildforgeTrace={version:1;matchId:string;steps:Action[]};
export type Game={replay?:GuildforgeTrace;gameVersion:1;seed:number;rng:number;phase:'ACTION'|'MARKET'|'CHOICE'|'GAME_OVER';active:string|null;revision:number;turn:number;startingSeat:number;players:Player[];market:Partial<Record<Card,number>>;actions:number;buys:number;coins:number;pending:'barter'|'grant'|null;winners:string[]};
function need(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}
function rand(g:Game){g.rng=(g.rng+0x6d2b79f5)>>>0;let n=g.rng;n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;}
function shuffle<T>(g:Game,list:T[]){for(let i=list.length-1;i>0;i--){const j=Math.floor(rand(g)*(i+1));[list[i],list[j]]=[list[j]!,list[i]!];}return list;}
function draw(g:Game,p:Player,n:number){while(n-->0){if(!p.deck.length)p.deck=shuffle(g,p.discard.splice(0));const card=p.deck.pop();if(!card)break;p.hand.push(card);}}
function score(p:Player){return [...p.deck,...p.hand,...p.discard,...p.played].reduce((n,c)=>n+(spec(c).renown??0),0);}
// New games may opt in to a server-private versioned trace; missing older
// actions are never synthesized. The public projection never copies the trace.
export function createGame(seats:Seat[],seed:number,record?:{matchId:string}):Game{
 need(seats.length>=2&&seats.length<=4&&new Set(seats.map(p=>p.id)).size===seats.length&&seats.every(s=>s.id.length>0&&s.name.length>0),'Guildforge needs 2–4 unique seats.');
 need(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,'Invalid seed.');
 const g:Game={gameVersion:1,seed,rng:seed,phase:'ACTION',active:null,revision:0,turn:0,startingSeat:0,players:seats.map(({id,name})=>({id,name,connected:true,deck:[],hand:[],discard:[],played:[]})),market:{},actions:1,buys:1,coins:0,pending:null,winners:[]};
 if(record){need(typeof record.matchId==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(record.matchId),'Invalid replay identity.');g.replay={version:1,matchId:record.matchId,steps:[]};}
 const guild=shuffle(g,cardIds.filter(c=>spec(c).kind==='guild')).slice(0,6);
 for(const c of cardIds.filter(c=>spec(c).kind!=='guild'||guild.includes(c)))g.market[c]=initialStock(c,seats.length);
 g.startingSeat=Math.floor(rand(g)*seats.length);g.active=g.players[g.startingSeat]!.id;
 for(const p of g.players){p.deck=shuffle(g,[...Array<Card>(7).fill('rivet'),...Array<Card>(3).fill('seal')]);draw(g,p,5);}validateGame(g);return g;
}
function legal(g:Game,p:Player):Action[]{
 const revision=g.revision,hand=[...new Set(p.hand)];
 if(g.active!==p.id)return [];
 if(g.phase==='ACTION')return [{type:'MARKET',revision},...hand.filter(c=>g.actions>0&&spec(c).kind==='guild').map(card=>({type:'PLAY' as const,card,revision}))];
 if(g.phase==='MARKET')return [{type:'END',revision},...cardIds.filter(c=>g.buys>0&&(g.market[c]??0)>0&&spec(c).cost<=g.coins).map(card=>({type:'BUY' as const,card,revision}))];
 if(g.phase==='CHOICE')return [{type:'CHOOSE',card:null,revision},...(g.pending==='barter'?hand:cardIds.filter(c=>(g.market[c]??0)>0&&spec(c).cost<=3)).map(card=>({type:'CHOOSE' as const,card,revision}))];
 return [];
}
export function applyAction(original:Game,actor:string,a:Action):Game{
 const old=original.players.find(p=>p.id===actor);need(old&&original.active===actor&&a.revision===original.revision,'Stale or unavailable turn.');
 const accepted=legal(original,old).find(l=>l.type===a.type&&(!('card' in l)||('card' in a&&a.card===l.card)));need(accepted,'Unavailable action.');
 const g=structuredClone(original),p=g.players.find(s=>s.id===actor)!;
 const take=(arr:Card[],c:Card)=>arr.splice(arr.indexOf(c),1);
 const gain=(c:Card)=>{g.market[c]=g.market[c]!-1;p.discard.push(c);};
 if(a.type==='PLAY'){
  const e=spec(a.card).effect!;take(p.hand,a.card);p.played.push(a.card);g.actions--;draw(g,p,e.draw??0);g.actions+=e.actions??0;g.coins+=e.coins??0;g.buys+=e.buys??0;
  if(e.choice){g.pending=e.choice;g.phase='CHOICE';}
 }else if(a.type==='CHOOSE'){
  if(a.card!==null){if(g.pending==='barter'){take(p.hand,a.card);p.discard.push(a.card);g.coins+=2;}else gain(a.card);}
  g.pending=null;g.phase='ACTION';
 }else if(a.type==='MARKET'){
  for(const c of [...p.hand])if(spec(c).kind==='currency'){take(p.hand,c);p.played.push(c);g.coins+=spec(c).value!;}g.phase='MARKET';
 }else if(a.type==='BUY'){gain(a.card);g.buys--;g.coins-=spec(a.card).cost;}
 else{
  p.discard.push(...p.hand.splice(0),...p.played.splice(0));draw(g,p,5);g.turn++;g.actions=1;g.buys=1;g.coins=0;
  if(g.turn===12*g.players.length){g.phase='GAME_OVER';g.active=null;const top=Math.max(...g.players.map(score));g.winners=g.players.filter(s=>score(s)===top).map(s=>s.id);}
  else {g.phase='ACTION';g.active=g.players[(g.startingSeat+g.turn)%g.players.length]!.id;}
 }
 g.revision++;
 // Keep only the engine's own canonical action, never request metadata. A
 // full recorder must drop the trace, not block a match or mislabel a prefix.
 if(g.replay){if(g.replay.steps.length<maxReplaySteps)g.replay.steps.push(accepted);else delete g.replay;}
 validateGame(g);return g;
}
export function project(g:Game,viewer?:string|null){
 const own=g.players.find(p=>p.id===viewer);
 return {gameVersion:g.gameVersion,phase:g.phase,active:g.active,revision:g.revision,round:Math.min(12,1+Math.floor(g.turn/g.players.length)),market:{...g.market},actions:g.actions,buys:g.buys,coins:g.coins,pending:g.pending,winners:[...g.winners],
 players:g.players.map(p=>({id:p.id,name:p.name,connected:p.connected,handCount:p.hand.length,deckCount:p.deck.length,discardCount:p.discard.length,played:[...p.played],score:g.phase==='GAME_OVER'?score(p):null})),
 self:own?{id:own.id,hand:[...own.hand],legal:legal(g,own)}:null};
}
export type View=ReturnType<typeof project>;
export function validateGame(g:Game){
 const n=g.players.length,ids=g.players.map(p=>p.id);
 need(g.gameVersion===1&&n>=2&&n<=4&&new Set(ids).size===n&&Number.isInteger(g.startingSeat)&&g.startingSeat>=0&&g.startingSeat<n,'Invalid seats.');
 need([g.seed,g.rng].every(x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff)&&[g.revision,g.turn,g.actions,g.buys,g.coins].every(x=>Number.isSafeInteger(x)&&x>=0)&&g.turn<=12*n,'Invalid counters.');
 need(['ACTION','MARKET','CHOICE','GAME_OVER'].includes(g.phase)&&((g.phase==='CHOICE')?(g.pending==='barter'||g.pending==='grant'):g.pending===null),'Invalid phase.');
 if(g.replay!==undefined)need(g.replay?.version===1&&typeof g.replay.matchId==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(g.replay.matchId)&&Array.isArray(g.replay.steps)&&g.replay.steps.length===g.revision&&g.revision<=maxReplaySteps,'Invalid replay trace.');
 const over=g.turn===12*n;need((g.phase==='GAME_OVER')===over&&g.active===(over?null:g.players[(g.turn+g.startingSeat)%n]!.id),'Invalid initiative.');
 need(Object.keys(g.market).length===12&&Object.keys(g.market).every(c=>cardIds.includes(c as Card))&&cardIds.filter(c=>spec(c).kind!=='guild').every(c=>Object.hasOwn(g.market,c)),'Invalid market.');
 const counts=new Map<Card,number>();for(const p of g.players){for(const c of [...p.hand,...p.played,...p.deck,...p.discard]){need(cardIds.includes(c),'Invalid card.');counts.set(c,(counts.get(c)??0)+1);}}
 for(const c of cardIds){const pile=g.market[c];need(pile===undefined||(Number.isInteger(pile)&&pile>=0&&pile<=initialStock(c,n)),'Invalid supply.');const total=(pile===undefined?0:initialStock(c,n))+(c==='rivet'?7*n:c==='seal'?3*n:0);need((pile??0)+(counts.get(c)??0)===total,'Card conservation failed.');}
 const winners=over?g.players.filter(p=>score(p)===Math.max(...g.players.map(score))).map(p=>p.id):[];need(JSON.stringify(winners)===JSON.stringify(g.winners),'Invalid result.');
}
export function nextBotAction(v:View,style:'economy'|'renown'='economy'):Action|null{
 const options=v.self?.legal??[];if(!options.length)return null;
 const rank=(a:Action)=>{
  if(a.type==='PLAY'){const e=spec(a.card).effect!;return 20+3*(e.actions??0)+(e.draw??0);}
  if(a.type==='CHOOSE'){if(!a.card)return 0;if(v.pending==='barter')return spec(a.card).kind==='commission'?8:-1;return a.card==='ribbon'?10:spec(a.card).cost;}
  if(a.type==='BUY'){const c=a.card,s=spec(c);if(c==='rivet')return -1;if(s.kind==='commission')return ((v.round>=7||style==='renown')?3:0)*(s.renown??0)+(c==='beacon'?8:0)-1;
    return s.kind==='currency'?s.cost+2:s.cost+((s.effect?.actions??0)>0?2:0);}
  return 0;
 };
 return options.reduce((best,a)=>rank(a)>rank(best)?a:best);
}
export const serializeGame=(g:Game)=>JSON.stringify(g);
export function restoreGame(raw:string):Game{const g=JSON.parse(raw) as Game;validateGame(g);return g;}
export function replayGame(seats:Seat[],seed:number,record:{actor:string;action:Action}[]){return record.reduce((g,e)=>applyAction(g,e.actor,e.action),createGame(seats,seed));}
