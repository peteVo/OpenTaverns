import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {cardIds,spec,type Action,type Card,type View} from '@opentaverns/guildforge/client';
import {cardName,text,type Locale} from './guildforge-text';
import {historyOn} from './history-flags';
import {playCue} from './sound';
import './guildforge.css';

const Replay=historyOn(import.meta.env.VITE_GUILDFORGE_REPLAY_PREVIEW)?lazy(()=>import('./GuildforgeReplay')):null;

type Props={
 room:{game:View|null;self:string|null;code:string;matchId:string;spectator:boolean;partyId?:string;isHost:boolean;guildforgeReplayAvailable?:boolean};
 send:(action:Action)=>void;
 rematch:()=>void;
 error:string;
};
const cardAction=(legal:Action[],type:'PLAY'|'BUY'|'CHOOSE',card:Card|null)=>legal.find(a=>a.type===type&&'card' in a&&a.card===card);
type CardCommand={label:string;action:Action};
function CardTile({card,locale,stock,count,command,onMove,busy}:{card:Card;locale:Locale;stock?:number;count?:number;command?:CardCommand;onMove:(action:Action)=>void;busy:boolean}){
 const s=spec(card),t=text[locale],name=cardName(card,locale),e=s.effect;
 return <li className={`gf-card gf-card-${s.kind}`}>
  <div className="gf-card-art" aria-hidden="true"><i/><b>{s.kind==='currency'?'◈':s.kind==='commission'?'✦':'✥'}</b><i/></div>
  <div className="gf-card-content"><span className="gf-kind">{t[s.kind]}</span>
   <h4>{name}{count!==undefined&&count>1&&<span className="gf-count"> ×{count}</span>}</h4>
   <ul className="gf-effects">
    {s.value!==undefined&&<li>{t.coins}: +{s.value}</li>}
    {s.renown!==undefined&&<li>{t.renown}: {s.renown}</li>}
    {!!e?.draw&&<li>{t.cardDraw}: {e.draw}</li>}
    {!!e?.actions&&<li>{t.actions}: +{e.actions}</li>}
    {!!e?.coins&&<li>{t.coins}: +{e.coins}</li>}
    {!!e?.buys&&<li>{t.buys}: +{e.buys}</li>}
    {e?.choice&&<li>{e.choice==='barter'?t.choiceBarter:t.choiceGrant}</li>}
   </ul>
   {stock!==undefined&&<p className="gf-stock">{t.cost}: <b>{s.cost}</b> <span>·</span> {stock>0?<>{t.stock}: <b>{stock}</b></>:<b>{t.sold}</b>}</p>}
   {command&&<button type="button" aria-disabled={busy||undefined} onClick={()=>onMove(command.action)} aria-label={`${command.label}: ${name}`}>{command.label}</button>}
  </div>
 </li>;
}
function Workshop({game,room,send,rematch,error,locale}:{game:View;locale:Locale}&Props){
 const t=text[locale],own=game.self?.id===room.self?game.self:null;
 const over=game.phase==='GAME_OVER',mine=!!own&&game.active===own.id&&!over;
 const active=game.players.find(p=>p.id===game.active),legal=mine?own.legal:[];
 const [posted,setPosted]=useState<number|null>(null);
 const sent=useRef<number|null>(null);
 const status=useRef<HTMLHeadingElement>(null);
 const sentFrom=useRef<HTMLElement|null>(null);
 const errorRef=useRef<HTMLParagraphElement>(null);
 const busy=posted===game.revision;
 const command=(action:Action)=>{
  if(sent.current===game.revision||!legal.includes(action))return;
  sent.current=game.revision;
  sentFrom.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setPosted(game.revision);
  playCue('card');
  send(action);
 };
 useEffect(()=>{
  if(error)errorRef.current?.scrollIntoView({block:'nearest'});
  if(sent.current===null||sent.current===game.revision&&!error)return;
  sent.current=null;
  setPosted(null);
  if(sentFrom.current&&document.activeElement===document.body)status.current?.focus();
  sentFrom.current=null;
 },[game.revision,error]);
 useEffect(()=>{
  if(!busy)return;
  const timer=window.setTimeout(()=>{sent.current=null;sentFrom.current=null;setPosted(null);},8000);
  return ()=>window.clearTimeout(timer);
 },[busy,game.revision]);
 const phase=game.phase==='ACTION'?t.workshop:game.phase==='MARKET'?t.market:game.phase==='CHOICE'?t.choice:t.results;
 const go=legal.find(a=>a.type==='MARKET'),end=legal.find(a=>a.type==='END'),skip=cardAction(legal,'CHOOSE',null);
 const hand=own&&!over?own.hand.reduce((map,card)=>map.set(card,(map.get(card)??0)+1),new Map<Card,number>()):null;
 const standing=[...game.players].sort((a,b)=>(b.score??0)-(a.score??0));
 const winners=game.players.filter(p=>game.winners.includes(p.id)).map(p=>p.name);
 const heading=over?t.results:mine?t.yourTurn:`${t.waiting} ${active?.name??''}`;
 const marketCards=cardIds.flatMap(card=>{
  const stock=game.market[card];
  if(stock===undefined)return [];
  const buy=game.pending==='grant'?cardAction(legal,'CHOOSE',card):cardAction(legal,'BUY',card);
  return [<CardTile key={card} card={card} locale={locale} stock={stock} busy={busy} onMove={command} command={buy?{label:game.pending==='grant'?t.gain:t.buy,action:buy}:undefined}/>];
 });
 return <>
  <section className="gf-status" aria-label={t.table}>
   <p>{t.round} <b>{game.round}</b> / 12{!own&&<> · {t.spectator}</>}</p>
   <h2 tabIndex={-1} ref={status} aria-live="polite">{heading}{!over&&<> · {phase}</>}</h2>
   {!over&&<dl className="gf-counters">{([[t.actions,game.actions],[t.buys,game.buys],[t.coins,game.coins]] as const).map(([label,count])=><div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>}
  </section>
  {error&&<p ref={errorRef} className="gf-error" role="alert">{t.changed}</p>}
  {busy&&<p className="gf-message" role="status">{t.sent}</p>}
  {(go||end||skip)&&<section className="gf-command">
   <p>{go?t.workshopHelp:end?t.marketHelp:game.pending==='barter'?t.choiceBarter:t.choiceGrant}</p>
   {go&&<button type="button" aria-disabled={busy||undefined} onClick={()=>command(go)}>{t.enterMarket}</button>}
   {end&&<button type="button" aria-disabled={busy||undefined} onClick={()=>command(end)}>{t.end}</button>}
   {skip&&<button type="button" aria-disabled={busy||undefined} onClick={()=>command(skip)}>{t.skip}</button>}
  </section>}
  {over?<section className="gf-panel" aria-label={t.results}><h3>{winners.length>1?t.shared:t.winner}: {winners.join(', ')}</h3>
   <ol className="gf-seats">{standing.map(p=><li key={p.id}><strong>{p.name}</strong> <span>{t.renown}: <b>{p.score}</b></span></li>)}</ol>
   {room.isHost&&!room.partyId&&<button type="button" onClick={rematch}>{t.again}</button>}
   {Replay&&own&&!room.spectator&&!room.partyId&&room.guildforgeReplayAvailable===true&&<Suspense fallback={null}><Replay
    key={room.code+':'+room.matchId+':'+own.id} code={room.code} match={room.matchId} locale={locale} terminal={game}/></Suspense>}
  </section>:<>
   {mine&&(game.phase==='MARKET'||game.pending==='grant')&&<section className="gf-panel" aria-label={t.market}><h3>{t.market}</h3><ul className="gf-cards">{marketCards}</ul></section>}
   {hand&&<section className="gf-panel" aria-label={t.hand}><h3>{t.hand}</h3>
    {hand.size?<ul className="gf-cards">{[...hand].map(([card,count])=>{
     const action=game.pending==='barter'?cardAction(legal,'CHOOSE',card):cardAction(legal,'PLAY',card);
     return <CardTile key={card} card={card} count={count} locale={locale} busy={busy} onMove={command} command={action?{label:game.pending==='barter'?t.barter:t.play,action}:undefined}/>;
    })}</ul>:<p>{t.handEmpty}</p>}
   </section>}
   {!(mine&&(game.phase==='MARKET'||game.pending==='grant'))&&<section className="gf-panel" aria-label={t.market}><h3>{t.market}</h3><ul className="gf-cards">{marketCards}</ul></section>}
  </>}
  <section className="gf-panel" aria-label={t.table}><h3>{t.table}</h3><ul className="gf-seats">
   {game.players.map(p=><li key={p.id} aria-current={p.id===game.active?'true':undefined}>
    <strong>{p.name}</strong>{!p.connected&&<span> · {t.away}</span>}
    <dl className="gf-seat-counts"><div><dt>{t.cards}</dt><dd>{p.handCount}</dd></div><div><dt>{t.drawPile}</dt><dd>{p.deckCount}</dd></div><div><dt>{t.discardPile}</dt><dd>{p.discardCount}</dd></div></dl>
    {!over&&<p className="gf-played">{p.played.length?`${t.played}: ${p.played.map(c=>cardName(c,locale)).join(', ')}`:t.nonePlayed}</p>}
   </li>)}
  </ul></section>
 </>;
}
export default function Guildforge(props:Props){
 const preferences=useClubPreferences(), {locale}=preferences, t=text[locale];
 return <main className="gf" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={locale}>
  <header className="gf-header"><a href="/">OpenTaverns</a><h1>Guildforge</h1>
   <ClubPreferenceControls preferences={preferences}/>
  </header>
  <details className="gf-rules"><summary>{t.rules}</summary><p>{t.workshopHelp}</p><p>{t.marketHelp}</p><p>{t.rulesDeck}</p><p>{t.rulesWin}</p></details>
  {props.room.game?<Workshop key={props.room.matchId} {...props} locale={locale} game={props.room.game}/>:<p>{t.noGame}</p>}
 </main>;
}
