import {useEffect,useId,useRef,useState} from 'react';
import {cardIds,type Card,type View} from '@opentaverns/guildforge/client';
import {cardName,text,type Locale} from './guildforge-text';

const messages={
 en:{open:'Review this match',close:'Close replay',title:'Match replay',intro:'Review the table and your own hand at each step. Other hands and draw piles stay private.',step:'Step',of:'of',previous:'Previous step',next:'Next step',loading:'Loading replay…',unavailable:'This replay is not available.',retry:'Try again',active:'Turn:',market:'Market stock'},
 de:{open:'Partie nachspielen',close:'Wiederholung schließen',title:'Partieverlauf',intro:'Sieh dir den Tisch und deine Hand in jedem Schritt an. Die Hände der anderen und die Nachziehstapel bleiben verdeckt.',step:'Schritt',of:'von',previous:'Vorheriger Schritt',next:'Nächster Schritt',loading:'Wiederholung wird geladen…',unavailable:'Diese Wiederholung ist nicht verfügbar.',retry:'Erneut versuchen',active:'Am Zug:',market:'Vorrat am Markt'},
 vi:{open:'Xem lại ván này',close:'Đóng bản xem lại',title:'Diễn biến ván chơi',intro:'Xem bàn chơi và bài trên tay bạn ở từng bước. Bài trên tay người khác và các chồng bài rút vẫn được giữ kín.',step:'Bước',of:'trên',previous:'Bước trước',next:'Bước tiếp theo',loading:'Đang tải bản xem lại…',unavailable:'Không thể mở bản xem lại này.',retry:'Thử lại',active:'Lượt của:',market:'Thẻ còn ở chợ'},
};

// Protocol limits are shared with the current version of the server route.
const maxSteps=4096,maxBytes=16*1024,maxCards=400;
const shape=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
 Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const number=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max;
const card=(v:unknown):v is Card=>typeof v==='string'&&cardIds.includes(v as Card);
const cards=(v:unknown):v is Card[]=>Array.isArray(v)&&v.length<=maxCards&&v.every(card);
const phases=['ACTION','MARKET','CHOICE','GAME_OVER'] as const;
type Phase=(typeof phases)[number];
const phase=(v:unknown):v is Phase=>phases.some(p=>p===v);
const frameKeys=['matchId','completedAt','frames','frame','version','phase','round','activeSeat','winners','market','actions','buys','coins','pending','players','self'];
const seatKeys=['seat','name','handCount','deckCount','discardCount','played','score'];
type Seat=Pick<View['players'][number],'name'|'handCount'|'deckCount'|'discardCount'|'played'|'score'>;
type Frame={phase:Phase;round:number;activeSeat:number|null;winners:number[];market:View['market'];players:Seat[];
 actions:number;buys:number;coins:number;pending:View['pending'];hand:Card[]};

function decode(v:unknown,match:string,at:number,terminal:View):Frame|null {
 const n=terminal.players.length,last=at===terminal.revision;
 if(!shape(v,frameKeys)||v.matchId!==match||v.version!==1||v.frame!==at||v.frames!==terminal.revision||
    !number(v.completedAt,Number.MAX_SAFE_INTEGER)||!number(v.round,12)||!v.round||!phase(v.phase)||
    (v.phase==='GAME_OVER')!==last||(last?v.activeSeat!==null:!number(v.activeSeat,n-1))||
    (v.phase==='CHOICE'?v.pending!=='barter'&&v.pending!=='grant':v.pending!==null)||
    !number(v.actions,Number.MAX_SAFE_INTEGER)||!number(v.buys,Number.MAX_SAFE_INTEGER)||!number(v.coins,Number.MAX_SAFE_INTEGER)||
    !shape(v.market,Object.keys(terminal.market))||!Array.isArray(v.players)||v.players.length!==n||
    !Array.isArray(v.winners)||v.winners.length>n||!v.winners.every(i=>number(i,n-1))||
    v.winners.map(i=>terminal.players[i]!.id).join(',')!==(last?terminal.winners.join(','):'')||
    !shape(v.self,['seat','hand'])||!number(v.self.seat,n-1)||terminal.players[v.self.seat]?.id!==terminal.self?.id||
    !cards(v.self.hand))return null;
 const market:Frame['market']={};
 for(const c of cardIds){
  if(terminal.market[c]===undefined)continue;
  const stock=v.market[c];
  if(!number(stock,40)||stock<terminal.market[c]||(last&&stock!==terminal.market[c]))return null;
  market[c]=stock;
 }
 const players:Seat[]=[];
 for(const [i,p] of v.players.entries()){
  const recorded=terminal.players[i]!;
  if(!shape(p,seatKeys)||p.seat!==i||p.name!==recorded.name||typeof p.name!=='string'||
     !number(p.handCount,maxCards)||!number(p.deckCount,maxCards)||!number(p.discardCount,maxCards)||!cards(p.played)||
     (last?(p.score!==recorded.score||!number(p.score,Number.MAX_SAFE_INTEGER)):p.score!==null))return null;
  if(last&&(p.handCount!==recorded.handCount||p.deckCount!==recorded.deckCount||p.discardCount!==recorded.discardCount||
     p.played.join(',')!==recorded.played.join(',')))return null;
  players.push({name:p.name,handCount:p.handCount,deckCount:p.deckCount,discardCount:p.discardCount,played:p.played,score:p.score as number|null});
 }
 if(players[v.self.seat]!.handCount!==v.self.hand.length||
    (last&&v.self.hand.join(',')!==terminal.self?.hand.join(',')))return null;
 return {phase:v.phase,round:v.round,activeSeat:v.activeSeat as number|null,winners:v.winners as number[],market,players,
   actions:v.actions,buys:v.buys,coins:v.coins,pending:v.pending as View['pending'],hand:v.self.hand};
}
async function readJson(response:Response):Promise<unknown>{
 if(!response.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??'')||!response.body)throw Error();
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,body='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>maxBytes)throw Error();
   body+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(body+decoder.decode()) as unknown;
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
const group=(cards:Card[])=>[...cards.reduce((out,c)=>out.set(c,(out.get(c)??0)+1),new Map<Card,number>())];

export default function GuildforgeReplay({code,match,locale,terminal}:{code:string;match:string;locale:Locale;terminal:View}){
 const t=messages[locale],labels=text[locale],panel=useId();
 const [open,setOpen]=useState(false),[at,setAt]=useState(0),[frame,setFrame]=useState<Frame|null>(null),[failed,setFailed]=useState(false);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>{
  const leave=()=>{pending.current?.abort();pending.current=null;setFrame(null);setFailed(false);setAt(0);setOpen(false);};
  window.addEventListener('pagehide',leave);
  return ()=>{window.removeEventListener('pagehide',leave);pending.current?.abort();pending.current=null;};
 },[]);
 function close(){pending.current?.abort();pending.current=null;setFrame(null);setFailed(false);setAt(0);setOpen(false);}
 async function load(n:number){
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;setOpen(true);setAt(n);setFrame(null);setFailed(false);
  let timedOut=false;
  const timer=window.setTimeout(()=>{timedOut=true;controller.abort();},8000);
  try{
   if(!/^[A-Z0-9]{6}$/.test(code)||!/^[a-f0-9]{24}$/.test(match)||!number(terminal.revision,maxSteps)||
      !terminal.revision||!number(n,terminal.revision)||terminal.phase!=='GAME_OVER'||!terminal.self)throw Error();
   const r=await fetch('/api/previews/guildforge-replay/'+code+'/'+match+'/'+n,{credentials:'same-origin',mode:'same-origin',
    cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   const next=decode(await readJson(r),match,n,terminal);
   if(!next)throw Error();
   if(pending.current===controller&&!controller.signal.aborted)setFrame(next);
  }catch{if(pending.current===controller&&(!controller.signal.aborted||timedOut))setFailed(true);}
  finally{clearTimeout(timer);}
 }
 const status=frame&&(t.step+' '+at+' '+t.of+' '+terminal.revision+' · '+labels.round+' '+frame.round+' / 12 · '+
  (frame.phase==='ACTION'?labels.workshop:frame.phase==='MARKET'?labels.market:frame.phase==='CHOICE'?labels.choice:labels.results));
 return <div className="gf-replay">
  <button type="button" aria-expanded={open} aria-controls={open?panel:undefined} onClick={()=>open?close():void load(0)}>{open?t.close:t.open}</button>
  {open&&<section aria-label={t.title} id={panel}>
   <h3>{t.title}</h3><p>{t.intro}</p>
   <div className="gf-replay-nav">
    <label>{t.step} {at} {t.of} {terminal.revision}<input type="range" min={0} max={terminal.revision} value={at}
     aria-label={t.step} onChange={e=>void load(Number(e.currentTarget.value))}/></label>
    <button type="button" disabled={at===0} onClick={()=>void load(at-1)}>{t.previous}</button>
    <button type="button" disabled={at===terminal.revision} onClick={()=>void load(at+1)}>{t.next}</button>
   </div>
   <p role="status">{failed?t.unavailable:status??t.loading}</p>
   {failed&&<button type="button" onClick={()=>void load(at)}>{t.retry}</button>}
   {frame&&<>
    {frame.activeSeat!==null?<div className="gf-replay-turn">
     <p>{t.active} <b>{frame.players[frame.activeSeat]!.name}</b></p>
     <dl className="gf-counters">{([[labels.actions,frame.actions],[labels.buys,frame.buys],[labels.coins,frame.coins]] as const).map(([label,count])=><div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
     {frame.pending&&<p>{frame.pending==='barter'?labels.choiceBarter:labels.choiceGrant}</p>}
    </div>:<p>{frame.winners.length>1?labels.shared:labels.winner}: <b>{frame.winners.map(i=>frame.players[i]!.name).join(', ')}</b></p>}
    <div className="gf-replay-hand">
     <h4>{labels.hand}</h4>
     {frame.hand.length?<ul role="list" aria-label={labels.hand} className="gf-replay-cards">{group(frame.hand).map(([c,count])=><li key={c}>{cardName(c,locale)} ×{count}</li>)}</ul>:<p>{labels.handEmpty}</p>}
    </div>
    <h4>{labels.table}</h4>
    <ul role="list" className="gf-seats" aria-label={labels.table}>{frame.players.map((p,i)=><li key={i} aria-current={i===frame.activeSeat?'true':undefined}>
     <strong>{p.name}</strong>
     <dl className="gf-seat-counts"><div><dt>{labels.cards}</dt><dd>{p.handCount}</dd></div><div><dt>{labels.drawPile}</dt><dd>{p.deckCount}</dd></div><div><dt>{labels.discardPile}</dt><dd>{p.discardCount}</dd></div>
      {p.score!==null&&<div><dt>{labels.renown}</dt><dd>{p.score}</dd></div>}</dl>
     <p>{p.played.length?labels.played+': '+group(p.played).map(([c,count])=>cardName(c,locale)+' ×'+count).join(', '):labels.nonePlayed}</p>
    </li>)}</ul>
   </>}
   <details hidden={!frame} className="gf-replay-market"><summary>{t.market}</summary>
    {frame&&<ul role="list" className="gf-replay-cards">{cardIds.map(c=>frame.market[c]===undefined?null:<li key={c}>{cardName(c,locale)}: <b>{frame.market[c]}</b></li>)}</ul>}
   </details>
  </section>}
 </div>;
}
