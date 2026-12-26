import { useClubPreferences } from './ClubPreferences';
import { catalogueText } from './catalogue-text';
import { CopyInviteButton } from './InvitationCopy';
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { suits, type Action, type Card, type Suit, type View, type RoundRecord } from '@opentaverns/tidecall/client';
import { RulesButton, RulesSheet } from './Rules';
import './tidecall.css';

type Room = { partyId?: string; matchId: string; code: string; inviteUrl: string; host: string; hostName: string; hostOnly: boolean; isHost: boolean; self: string | null; seats: {id: string;name: string;connected: boolean;bot: boolean}[]; game: View | null; deadlineAt: number | null };
type Props = {room: Room; connected: boolean; send: (action: Action) => void; start: () => void; rematch: () => void; manageBot: (id?:string) => void; error: string; skipStorage?: boolean};
const staleCardMessage = 'The table changed. Review the latest state and try again.';
const staleCardText = {
  en: staleCardMessage,
  de: 'Der Tisch hat sich geändert. Prüfe den neuen Stand und versuche es erneut.',
  vi: 'Bàn chơi đã thay đổi. Hãy xem trạng thái mới rồi thử lại.',
};
const privateDecisionText={
  en:{forecast:'How many will you take?',forecastHint:'Choose privately. Lock when you are ready.',lockForecast:'Lock Forecast',forecastPick:'Forecast',forecastFailed:'The Forecast was not locked. Your selection is still private. Try again.',
    compass:'Hold course, or adjust?',compassHint:'One Compass for the whole match.',keep:'Keep',lockCompass:'Lock Compass',compassFailed:'The Compass decision was not locked. Your selection is still private. Try again.'},
  de:{forecast:'Wie viele Stiche machst du?',forecastHint:'Wähle verdeckt und bestätige, wenn du bereit bist.',lockForecast:'Ansage bestätigen',forecastPick:'Ansage',forecastFailed:'Die Ansage wurde nicht bestätigt. Deine Auswahl bleibt geheim. Versuche es erneut.',
    compass:'Kurs halten oder ändern?',compassHint:'Ein Kompass für die ganze Partie.',keep:'Behalten',lockCompass:'Kompass bestätigen',compassFailed:'Die Kompasswahl wurde nicht bestätigt. Deine Auswahl bleibt geheim. Versuche es erneut.'},
  vi:{forecast:'Bạn sẽ thắng bao nhiêu lượt?',forecastHint:'Chọn riêng rồi chốt khi đã sẵn sàng.',lockForecast:'Chốt dự đoán',forecastPick:'Dự đoán',forecastFailed:'Chưa chốt được dự đoán. Lựa chọn của bạn vẫn được giữ kín. Hãy thử lại.',
    compass:'Giữ hay đổi hướng?',compassHint:'Mỗi ván chỉ có một la bàn.',keep:'Giữ nguyên',lockCompass:'Chốt la bàn',compassFailed:'Chưa chốt được lựa chọn la bàn. Lựa chọn của bạn vẫn được giữ kín. Hãy thử lại.'},
};
const suitName = (suit: string) => suit.charAt(0)+suit.slice(1).toLowerCase();
export function SuitMark({suit}:{suit:Suit}) {
  const paths: Record<Suit,string> = { WAVE:'M3 10Q7 3 12 10T21 10M3 16Q7 9 12 16T21 16', WIND:'M3 7h12q6 0 6-4M3 12h17M3 17h10q5 0 5 4', REEF:'m12 2 9 10-9 10-9-10ZM3 12h18M12 2v20', SUN:'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2' };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={paths[suit]}/>{suit==='SUN'&&<circle cx="12" cy="12" r="4"/>}</svg>;
}
function CardFace({card}:{card:Card}) { return <span className={`tc-card tc-${card.suit.toLowerCase()}`}><span className="tc-card-corner"><b>{card.rank}</b><SuitMark suit={card.suit}/></span><span className="tc-card-pattern" aria-hidden="true"><SuitMark suit={card.suit}/><SuitMark suit={card.suit}/><SuitMark suit={card.suit}/></span><span className="tc-card-name">{suitName(card.suit)}</span><span className="tc-card-bottom" aria-hidden="true">{card.rank}</span></span>; }
function useChoice<T,>(key: string, initial: T, skipStorage = false) {
  const read = () => { if (skipStorage) return initial; try { return JSON.parse(sessionStorage.getItem(key) || 'null') as T ?? initial; } catch { return initial; } };
  const [entry,setEntry] = useState({key,value:read()});
  const value = entry.key === key ? entry.value : read();
  const set = (value: T) => { if (!skipStorage) { try { sessionStorage.setItem(key,JSON.stringify(value)); } catch {/* Also usable without browser storage. */} } setEntry({key,value}); };
  return [value,set] as const;
}
function Contours() { return <svg className="tc-contours" viewBox="0 0 900 390" preserveAspectRatio="none" aria-hidden="true">{Array.from({length:8},(_,i)=><ellipse key={i} cx="450" cy="195" rx={160+i*40} ry={65+i*20}/>)}</svg>; }
function ScoreRound({round,view}:{round:RoundRecord;view:View}) { return <div className="tc-score-table"><div className="tc-score-head"><span>Player</span><span>Call</span><span>Won</span><span>Round</span><span>Total</span></div>{round.scores.map(s=><div className="tc-score-row" key={s.player}><span><b>{view.players.find(p=>p.id===s.player)?.name}</b><small>{s.error?`Miss by ${s.error} · −4 × ${s.error}`:`Exact · 12 + 3 × ${s.forecast}`}</small></span><span>{s.forecast}</span><span>{s.won}</span><strong>{s.delta>0?'+':''}{s.delta}</strong><strong>{s.total}</strong></div>)}</div>; }
function MatchSummary({view}:{view:View}) { return <div className="tc-match-details">{view.players.map(p=>{ const scores=view.rounds.map(r=>r.scores.find(s=>s.player===p.id)!); let streak=0,best=0; scores.forEach(s=>{streak=s.error?0:streak+1;best=Math.max(best,streak);}); return <section key={p.id}><h3>{p.name} <strong>{p.score}</strong></h3><p>{p.exactRounds} exact rounds · {(scores.reduce((n,s)=>n+s.error,0)/scores.length).toFixed(1)} average error</p><p>Best exact streak {best} · Largest exact Forecast {Math.max(0,...scores.filter(s=>!s.error).map(s=>s.forecast))} · {scores.reduce((n,s)=>n+s.won,0)} tricks taken</p><p>Compass {scores.some(s=>s.compass)?`used in round ${scores.findIndex(s=>s.compass)+1}`:'saved'}</p></section>; })}</div>; }

export default function Tidecall({room,connected,send,start,rematch,manageBot,error,skipStorage=false}:Props) {
  const preferences = useClubPreferences();
  const themeLabel = catalogueText[preferences.locale].theme;
  const [rules,setRules] = useState<string|null>(null);
  const [inspect,setInspect] = useState<'history'|'scores'|null>(null);
  const inspectRef=useRef<HTMLDialogElement>(null); const inviteRef=useRef<HTMLDialogElement>(null);
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{ const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer); },[]);
  useEffect(()=>{ if(inspect) inspectRef.current?.showModal(); },[inspect]);
  const view=room.game;
  const base=`tidecall:${room.code}:${room.matchId}:${room.self}:${view?.round || 0}`;
  const [forecast,setForecast]=useChoice<number|null>(`${base}:forecast`,null,skipStorage);
  const [compass,setCompass]=useChoice<-1|0|1>(`${base}:compass`,0,skipStorage);
  const cardKey=`${base}:card:${view?.trick.number || 0}`;
  const [staged,setSelected]=useChoice<string|null>(cardKey,null,skipStorage);
  const ownTurn=view?.phase==='TRICK_PLAY' && view.trick.current===room.self;
  const selected=ownTurn && staged && view.self?.legalCards.includes(staged) ? staged : null;
  const [submitting,setSubmitting]=useState<string|null>(null);
  const pending=connected && submitting===cardKey && !error;
  const playError=selected && error ? (error===staleCardMessage ? staleCardText[preferences.locale] : error) : '';
  const playControl=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(submitting===null)return;
    if(submitting!==cardKey || !selected){
      if(!skipStorage){try {sessionStorage.removeItem(submitting);}catch{/* Nothing to clear for this browser. */}}
      setSubmitting(null);
    }else if(!connected || error)setSubmitting(null);
  },[submitting,cardKey,selected,connected,error]);
  useEffect(()=>{
    if(playError)playControl.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[playError]);
  const decisionText=privateDecisionText[preferences.locale];
  const openForecast=view?.phase==='FORECAST_REQUIRED'&&view.self?.forecast===null;
  const openCompass=view?.phase==='COMPASS_REQUIRED'&&view.self?.compassDecision===null&&
    !view.players.find(p=>p.id===room.self)?.compassUsed;
  const lockKey=openForecast?base+':forecast':openCompass?base+':compass':null;
  const [locking,setLocking]=useState<string|null>(null);
  const lockPending=!!lockKey&&locking===lockKey&&connected&&!error;
  const lockError=error&&lockKey?(openForecast?decisionText.forecastFailed:decisionText.compassFailed):'';
  const lockControls=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(locking!==null&&(!connected||error||locking!==lockKey))setLocking(null);
  },[connected,error,lockKey,locking]);
  useEffect(()=>{
    if(lockError)lockControls.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[lockError]);
  function lock(action:Action){
    if(!lockKey||!connected||lockPending)return;
    setLocking(lockKey);send(action);
  }
  const [help,setHelp]=useState(()=>{ if(skipStorage)return false; try{return localStorage.getItem('tidecall-help') !== 'hidden';}catch{return true;} });
  const host=room.isHost;
  const invite=<dialog className="tc-dialog tc-invite" ref={inviteRef} aria-label="Tidecall invitation"><button className="tc-close" onClick={()=>inviteRef.current?.close()}>Close ×</button><h2>A place at the table.</h2><QRCodeSVG value={room.inviteUrl} size={180} marginSize={4} title="Scan to join Tidecall"/><code>{room.inviteUrl}</code><CopyInviteButton url={room.inviteUrl} label="Copy invitation"/></dialog>;
  const header=<header className="tc-header"><a href="/" className="tc-wordmark">OPEN TAVERNS <span>/ Tidecall</span></a><div><button onClick={()=>inviteRef.current?.showModal()}>Invite</button><RulesButton gameId="tidecall" locale={preferences.locale}/>{view&&<button type="button" className="tc-theme" aria-label={themeLabel} aria-pressed={preferences.afterHours} onClick={preferences.toggleTheme}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2a8.8 8.8 0 1 0 8.4 12A9.9 9.9 0 0 1 13.5 2Z"/></svg><span>{themeLabel}</span></button>}</div></header>;
  if(!view) return <main className="tc tc-lobby">{header}<div className="tc-lobby-layout"><section><p className="tc-label">TABLE {room.code} · 3–6 PLAYERS</p><h1>Read the water.<br/>Call your number.</h1><p>Ten rounds of changing Tides, secret predictions and perfectly timed tricks. A steady hand is only half the story.</p><div className="tc-lobby-cards" aria-hidden="true">{suits.map((suit,i)=><CardFace key={suit} card={{id:suit,suit,rank:[3,11,7,13][i]!}}/>)}</div></section><section className="tc-lobby-seats"><h2>Your crew <span>{room.seats.length} / 6</span></h2>{room.seats.map((seat,i)=><div className="tc-seat-line" key={seat.id}><span>{i+1}</span><b>{seat.name}</b><small>{seat.bot?'Bot':seat.connected?'Here':'Away'}{seat.id===room.host?' · Host':''}</small>{host&&!seat.connected&&!seat.bot&&seat.id!==room.host&&<button onClick={()=>manageBot(seat.id)}>Use bot</button>}</div>)}{host&&<div className="tc-lobby-actions"><button disabled={room.seats.length>=6} onClick={()=>manageBot()}>Add bot +</button><button className="tc-primary" disabled={room.seats.length<3||room.seats.some(s=>!s.connected&&!s.bot)} onClick={start}>Begin Tidecall →</button></div>}<p>{host?'Everyone must be connected or replaced with a bot before the deal.':'The host will begin when the crew is ready.'}</p><div className="tc-qr"><QRCodeSVG value={room.inviteUrl} size={116} marginSize={3} title="Scan to join the table"/><div><b>Scan to join</b><code>{room.inviteUrl}</code><CopyInviteButton url={room.inviteUrl} label="Copy link"/></div></div></section></div>{invite}{error&&<p className="tc-error" role="alert">{error}</p>}</main>;
  const me=view.players.find(p=>p.id===room.self);
  const validForecast=forecast!==null&&Number.isInteger(forecast)&&forecast>=0&&forecast<=view.handSize;
  const validCompass=[-1,0,1].includes(compass)&&view.self?.forecast!=null&&view.self.forecast+compass>=0&&view.self.forecast+compass<=view.handSize;
  const name=(id:string)=>view.players.find(p=>p.id===id)?.name || 'Player';
  const seconds=room.deadlineAt?Math.max(0,Math.ceil((room.deadlineAt-now)/1000)):null;
  const act=(action:Action)=>send(action);
  const canAdvance=view.dealer===room.self&&['DEALING','TIDE_REVEAL','FORECAST_REVEAL','COMPASS_REVEAL','TRICK_RESOLUTION','ROUND_SCORING'].includes(view.phase);
  const nextLabels:Record<string,string>={DEALING:'Reveal Tide',TIDE_REVEAL:'Make Forecasts',FORECAST_REVEAL:'Open Compass',COMPASS_REVEAL:'Play first trick',TRICK_RESOLUTION:view.completed.length===view.handSize?'Score round':'Next trick',ROUND_SCORING:view.round===view.maxRounds?'Finish match':'Next round'};
  const tide=view.tide;
  const target=me?.forecast===null?'Unrevealed':me?me.tricks<me.forecast!?`Below by ${me.forecast!-me.tricks}`:me.tricks>me.forecast!?`Above by ${me.tricks-me.forecast!}`:'On Forecast':'';
  const helpful=view.phase==='FORECAST_REQUIRED'?'Predict how many tricks you will take. Your choice stays private until every Forecast locks.':view.phase==='COMPASS_REQUIRED'?'Compass is one private ±1 adjustment for the entire match. Keep saves your token.':view.phase==='ROUND_SCORING'?'An exact call earns 12 + 3 per predicted trick. A miss costs 4 per trick apart.':view.phase==='TRICK_PLAY'?`Follow the first card’s suit if you have it.${view.trick.dominant?` ${suitName(view.trick.dominant)} is dominant and beats other suits.`:''} Select, then Play to commit.`:'';
  const liveCards=['TRICK_PLAY','TRICK_RESOLUTION'].includes(view.phase)?view.trick.cards:[];
  const hand = view.self&&view.self.hand.length>0&&<section className="tc-hand-section" aria-label="Your private hand"><div className="tc-hand-heading"><b>Your hand <span>· only you can see these cards</span></b><button className="tc-rule-link" onClick={()=>setRules('tricks')}>Following suit</button></div><div className="tc-hand">{[...view.self.hand].sort((a,b)=>suits.indexOf(a.suit)-suits.indexOf(b.suit)||a.rank-b.rank).map(card=>{const legal=view.self!.legalCards.includes(card.id);const active=view.phase==='TRICK_PLAY'&&view.trick.current===room.self;return <button key={card.id} className={`tc-hand-card ${selected===card.id?'selected':''} ${active&&!legal?'illegal':''}`} aria-pressed={selected===card.id} aria-disabled={!active||!legal||pending} aria-label={`${suitName(card.suit)} ${card.rank}${active?legal?', playable':`, cannot play because you must follow ${suitName(view.trick.cards[0]!.card.suit)}`:', in your private hand'}`} onClick={()=>{if(active&&legal&&!pending)setSelected(selected===card.id?null:card.id);}}><CardFace card={card}/></button>;})}</div></section>;
  return <main className={`tc tc-${view.phase.toLowerCase()}${preferences.afterHours ? ' tc-after-hours' : ''}`}>{header}<div className="tc-game-heading"><div><span className="tc-label">ROUND {String(view.round).padStart(2,'0')} / {view.maxRounds} · {view.handSize} CARDS</span><h1>{view.phase==='MATCH_OVER'?'The voyage, complete.':tide?.name || 'A fresh hand.'}</h1></div><div className="tc-round-arc" aria-label="Match hand sizes">{[3,4,5,6,7,7,6,5,4,3].map((n,i)=><span key={i} className={i+1===view.round?'active':''}>{n}</span>)}</div></div>
    <section className="tc-tide" aria-label="Current Tide"><div className="tc-tide-symbol">{view.trick.dominant?<SuitMark suit={view.trick.dominant}/>:<span>≈</span>}</div><div><p>{tide?.description || 'The cards are dealt privately. The Tide turns next.'}</p><small>{tide?.rule==='SWITCH'?`Wave through trick ${Math.ceil(view.handSize/2)} · Reef from trick ${Math.ceil(view.handSize/2)+1}`:view.trick.dominant?`${suitName(view.trick.dominant)} dominant this trick`:tide?.rule==='LOW'?'Lowest lead-suit rank wins':'No dominant suit this trick'}</small></div>{tide&&<button className="tc-rule-link" onClick={()=>setRules(tide.id.toLowerCase())}>Tide rules</button>}</section>
    <section className="tc-crew" aria-label="Players and Forecasts">{view.players.map(p=><div className={`tc-player ${view.phase==='TRICK_PLAY'&&p.id===view.trick.current?'acting':''} ${p.id===room.self?'self':''}`} key={p.id}><div><b title={p.name}>{p.name}</b><small>{p.id===room.self?'You · ':''}{p.id===view.dealer?'Dealer · ':''}{p.connected?'Here':'Away'}</small></div><strong>{p.score}<small>points</small></strong><span className="tc-prediction"><b>{p.forecast===null?p.forecastLocked?'Locked':'—':`${p.tricks} / ${p.forecast}`}</b><small>{p.forecast===null?'Forecast':'won / call'}</small></span><span className="tc-token" title={p.compassUsed?'Compass used':'Compass available'} aria-label={p.compassUsed?'Compass used':'Compass available'}>{p.compassUsed?'·':'◇'}</span>{host&&!room.partyId&&!p.connected&&!room.seats.find(s=>s.id===p.id)?.bot&&p.id!==room.host&&<button onClick={()=>manageBot(p.id)}>Bot takeover</button>}</div>)}</section>
    <section className={`tc-table ${liveCards.length>3?'tc-large-table':''} ${view.phase==='TRICK_RESOLUTION'?'collecting':''}`} aria-label="Trick table"><Contours/><div className="tc-table-center"><span>{view.phase==='MATCH_OVER'?'FINAL BEARING':view.phase==='TRICK_PLAY'||view.phase==='TRICK_RESOLUTION'?`TRICK ${view.trick.number} / ${view.handSize}`:'THE NAVIGATION TABLE'}</span><div className="tc-compass-rose" aria-hidden="true">◇</div>{!liveCards.length&&<h2>{view.phase==='MATCH_OVER'?view.winners.map(name).join(' & ')+(view.winners.length>1?' share victory.':' wins.'):view.phase==='FORECAST_REQUIRED'?'Make your call.':view.phase==='COMPASS_REQUIRED'?'One course correction.':view.phase==='ROUND_SCORING'?'Every call counts.':view.phase==='DEALING'?'Your hand is ready.':view.phase==='FORECAST_REVEAL'?'All calls, revealed.':view.phase==='COMPASS_REVEAL'?'The course is set.':'Read the Tide.'}</h2>}</div>{liveCards.length>0&&<div className="tc-played">{liveCards.map((play,i)=><div key={play.player} className={`tc-played-card ${view.trick.winner===play.player?'winner':''}`} style={{'--collect-seat': view.trick.cards.findIndex(p=>p.player===view.trick.winner)-i, '--seat-rotation':`${(i-(view.players.length-1)/2)*4}deg`} as React.CSSProperties}><span>{name(play.player)}</span><CardFace card={play.card}/>{view.trick.winner===play.player&&<b className="tc-taken">Trick taken</b>}</div>)}</div>}<p className="tc-table-caption" aria-live="polite">{view.phase==='TRICK_PLAY'?`${name(view.trick.current)} to play${view.trick.cards[0]?` · Follow ${suitName(view.trick.cards[0].card.suit)}`:' · Lead any suit'}`:view.phase==='TRICK_RESOLUTION'?`${name(view.trick.winner!)} takes this trick and leads next.`:view.phase==='FORECAST_REQUIRED'?`${view.players.filter(p=>p.forecastLocked).length} of ${view.players.length} Forecasts locked`:view.phase==='MATCH_OVER'?'Highest score, then most exact rounds. Shared if still tied.':`Dealer: ${name(view.dealer)}`}</p></section>
    {view.balance&&view.phase!=='MATCH_OVER'&&<div className="tc-balance"><b>Forecast Balance</b><span>{view.balance.available} tricks available</span><span>{view.balance.forecast} called</span><strong>{view.balance.difference>0?'+':''}{view.balance.difference} difference</strong></div>}
    {view.phase==='COMPASS_REVEAL'&&<div className="tc-compass-recap" aria-live="polite">{view.history.filter(e=>e.round===view.round&&e.text.includes('used Compass')).length?view.history.filter(e=>e.round===view.round&&e.text.includes('used Compass')).map(e=><p key={e.text}>{e.text}</p>):<p>The crew held their Forecasts.</p>}</div>}{hand}<section className="tc-decision" aria-label="Your action">{view.phase==='FORECAST_REQUIRED'&&view.self&&(openForecast?<>
      <div><h2>{decisionText.forecast}</h2><p>{decisionText.forecastHint}</p></div>
      <div className="tc-forecast-controls tc-lock-controls" ref={lockControls}>
        <div className="tc-number-picks" role="group" aria-label={decisionText.forecastPick}>{Array.from({length:view.handSize+1},(_,n)=>
          <button key={n} aria-label={decisionText.forecastPick+' '+n} aria-pressed={forecast===n} aria-disabled={lockPending||undefined}
            onClick={()=>{if(!lockPending)setForecast(n);}}>{n}</button>)}</div>
        <button className="tc-primary" disabled={!validForecast} aria-disabled={lockPending||!connected||undefined}
          aria-describedby={lockError?'tidecall-lock-error':undefined} onClick={()=>{if(validForecast)lock({type:'LOCK_FORECAST',round:view.round,value:forecast!});}}>{decisionText.lockForecast}</button>
        {lockError&&<p id="tidecall-lock-error" className="tc-play-error" role="alert" lang={preferences.locale}>{lockError}</p>}
      </div>
    </>:<div className="tc-wait" role="status"><h2>Forecast locked: {view.self.forecast}</h2><p>Your call is private. Waiting for the remaining players.</p></div>)}
    {view.phase==='COMPASS_REQUIRED'&&view.self&&(openCompass?<>
      <div><h2>{decisionText.compass}</h2><p>{decisionText.compassHint}</p></div>
      <div className="tc-compass-controls tc-lock-controls" ref={lockControls}>
        {([-1,0,1] as const).map(n=><button key={n} aria-pressed={compass===n} aria-disabled={lockPending||undefined}
          disabled={view.self!.forecast!+n<0||view.self!.forecast!+n>view.handSize}
          onClick={()=>{if(!lockPending)setCompass(n);}}>{n===0?decisionText.keep:n<0?'−1':'+1'}</button>)}
        <button className="tc-primary" disabled={!validCompass} aria-disabled={lockPending||!connected||undefined}
          aria-describedby={lockError?'tidecall-lock-error':undefined}
          onClick={()=>{if(validCompass)lock({type:'LOCK_COMPASS',round:view.round,adjustment:compass});}}>{decisionText.lockCompass}</button>
        {lockError&&<p id="tidecall-lock-error" className="tc-play-error" role="alert" lang={preferences.locale}>{lockError}</p>}
      </div>
    </>:me!.compassUsed?<div className="tc-wait"><h2>Compass already used.</h2><p>Your Forecast stays at {view.self.forecast}. Waiting for the crew.</p></div>
      :<div className="tc-wait" role="status"><h2>Compass decision locked.</h2><p>All decisions reveal together. Your choice remains private.</p></div>)}

    {view.phase==='TRICK_PLAY'&&view.self&&<><div><h2>{view.trick.current===room.self?'Your card. Your call.':`${name(view.trick.current)} is playing.`}</h2><p>Forecast {me?.forecast} · Won {me?.tricks} · {target}</p></div><div className="tc-play-control" ref={playControl}><button className="tc-primary" disabled={!selected} aria-disabled={pending||!connected||undefined} aria-describedby={playError?'tidecall-play-error':undefined} onClick={()=>{if(!selected||!connected||pending)return;setSubmitting(cardKey);act({type:'PLAY_CARD',round:view.round,trick:view.trick.number,card:selected});}}>Play card {selected?`${suitName(selected.split('-')[0]!)} ${selected.split('-')[1]}`:''} →</button>{playError&&<p id="tidecall-play-error" className="tc-play-error" role="alert">{playError}</p>}</div></>}
    {canAdvance&&<button className="tc-primary tc-advance" onClick={()=>act({type:'ADVANCE',round:view.round,phase:view.phase})}>{nextLabels[view.phase]} →</button>}
    {view.phase==='MATCH_OVER'&&<div className="tc-rematch"><h2>{view.winners.length>1?'Shared victory.':'A beautifully judged voyage.'}</h2>{!room.partyId&&(host?<button className="tc-primary" disabled={room.seats.some(s=>!s.bot&&!s.connected)} onClick={rematch}>Play Again →</button>:<p>The host can begin another voyage at this table.</p>)}<p>Every human seat must reconnect or be explicitly replaced by a bot.</p></div>}
    {!view.self&&view.phase!=='MATCH_OVER'&&<p className="tc-spectator">You are watching the public table. Hands and pending decisions stay private.</p>}{seconds!==null&&<small className="tc-timer" aria-label="Time remaining">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} remaining · {view.pacing.toLowerCase()}</small>}</section>
    {help&&helpful&&<aside className="tc-help"><p>{helpful}</p><button onClick={()=>{setHelp(false);localStorage.setItem('tidecall-help','hidden');}}>Got it</button></aside>}
    {view.phase==='ROUND_SCORING'&&<section className="tc-round-result"><h2>Round {view.round} · the reckoning</h2><button className="tc-rule-link" onClick={()=>setRules('scoring')}>How scores work</button><ScoreRound round={view.rounds.at(-1)!} view={view}/></section>}
    {view.phase==='MATCH_OVER'&&<section className="tc-final"><h2>What your calls revealed.</h2><MatchSummary view={view}/>{view.rounds.map(round=><details key={round.round}><summary>Round {round.round} · {round.tide.name}</summary><ScoreRound round={round} view={view}/></details>)}</section>}
    <footer className="tc-footer"><button onClick={()=>setInspect('history')}>Trick history <span>{view.completed.length}</span></button><button onClick={()=>setInspect('scores')}>Round scores</button><button onClick={()=>setHelp(!help)}>Table help {help?'on':'off'}</button><span>TABLE {room.code}</span></footer>
    <dialog className="tc-dialog tc-history" ref={inspectRef} aria-label={inspect==='history'?'Trick history':'Round scores'} onClose={()=>setInspect(null)}><button className="tc-close" onClick={()=>inspectRef.current?.close()}>Close ×</button><h2>{inspect==='history'?'Cards on the record.':'Calls on the record.'}</h2>{inspect==='scores'?view.rounds.length?view.rounds.map(round=><details key={round.round} open={round.round===view.round}><summary>Round {round.round} · {round.tide.name}</summary><ScoreRound round={round} view={view}/></details>):<p>Your first round has not been scored yet.</p>:view.completed.length?view.completed.map(trick=><section key={trick.number} className="tc-trick-record"><h3>Trick {trick.number} · {name(trick.winner!)} took it</h3><p>{trick.dominant?`${suitName(trick.dominant)} dominant`:'No dominant suit'}</p><div>{trick.cards.map(play=><span key={play.player} className={`tc-${play.card.suit.toLowerCase()}`}><b>{name(play.player)}</b><SuitMark suit={play.card.suit}/>{suitName(play.card.suit)} {play.card.rank}</span>)}</div></section>):<p>Completed tricks will appear here. Unplayed cards stay private.</p>}</dialog>
    {invite}{rules&&<RulesSheet gameId="tidecall" section={rules} locale={preferences.locale} onClose={()=>setRules(null)}/>} {error&&!playError&&!lockError&&<p className="tc-error" role="alert">{error}</p>}
  </main>;
}
