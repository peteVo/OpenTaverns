import { ClubWordmark, useClubPreferences } from './ClubPreferences';
import { CopyInviteButton } from './InvitationCopy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { board, calculateUsageFee, districts, economy, ownsDistrict, type Action, type Auction, type Player, type TradeSide, type View } from '@opentaverns/saigon-grid/client';
import type { RulesLocale } from './Rules';
import { RulesButton } from './Rules';
import './saigon-grid.css';

type Room = { partyId?: string; matchId:string; code: string; inviteUrl: string; gameId: 'saigon-grid'; host: string; hostName: string; hostOnly: boolean; isHost: boolean; self: string | null; spectator: boolean; seats: { id: string; name: string; connected: boolean; bot: boolean }[]; game: View | null };
type Props = { room: Room; connected: boolean; send: (action: Action) => void; start: () => void; manageBot: (replaceSeatId?: string) => Promise<void>; error: string };
const money = (n: number) => `${n.toLocaleString()} Cr`;
const emptySide = (): TradeSide => ({ credits: 0, assets: [] });
const sameSide = (a:TradeSide,b:TradeSide) => a.credits===b.credits && a.assets.length===b.assets.length && a.assets.every((asset,i)=>asset===b.assets[i]);
const sideName = (side: TradeSide) => [side.credits ? money(side.credits) : '', ...side.assets.map(id => board[id]!.name)].filter(Boolean).join(' · ') || 'Nothing';
const symbol: Record<string, string> = { start: '↗', hub: '⇆', company: '◈', city: '✳', civic: '✧', fee: '−', review: '⌂', called: '!', neutral: '○', street: '▥' };
function place(index: number) { if (index <= 7) return { gridRow: 8, gridColumn: index + 1 }; if (index <= 14) return { gridRow: 15 - index, gridColumn: 8 }; if (index <= 21) return { gridRow: 1, gridColumn: 22 - index }; return { gridRow: index - 20, gridColumn: 1 }; }

function GridInvitation({ code, url, onClose }: { code: string; url: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  return <dialog ref={ref} className="grid-modal" aria-label="Table invitation" onClose={onClose}><button className="grid-close" onClick={() => ref.current?.close()} aria-label="Close invitation">×</button><small>TABLE {code}</small><h2>Invite another route.</h2><QRCodeSVG value={url} size={180} level="M" marginSize={3} title="Scan to join Saigon Grid"/><code>{url}</code><CopyInviteButton url={url} label="Copy invitation link" className="grid-primary"/></dialog>;
}

function GridResult({ game, onClose }: { game: View; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  const winner = game.players.find(p => p.id === game.winner)!;
  const auctions = game.ledger.filter(entry => entry.reason === 'AUCTION_PURCHASE');
  const fees = game.ledger.filter(entry => entry.reason === 'USAGE_FEE');
  const completed = districts.filter(district => ownsDistrict(game, winner.id, district)).length;
  const stats = [
    ['Turns', game.turn], ['Holdings', game.holdings.filter(h => h.owner === winner.id).length],
    ['Districts', completed], ['Auctions', auctions.length],
    ['Trades', game.ledger.filter(entry => entry.reason === 'TRADE').length / 2],
    ['Highest Usage Fee', money(Math.max(0, ...fees.map(entry => entry.amount)))],
  ] as const;
  return <dialog ref={ref} className="grid-result" aria-label="Saigon Grid match result" onClose={onClose}><div className="grid-result-head"><small>THE FINAL LEDGER / TURN {String(game.turn).padStart(2,'0')}</small><h2>{winner.name} owns the city.</h2><p>The circuit closes with one solvent player.</p></div><div className="grid-result-stats">{stats.map(([label,value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="grid-result-players"><h3>At the last stop</h3>{[winner,...game.players.filter(p => p.id !== winner.id)].map(p => <div key={p.id}><strong>{p.name}</strong><span>{game.holdings.filter(h => h.owner === p.id).length} Holdings · {money(p.credits)}</span><small>{p.eliminated ? 'Insolvent' : 'Last solvent'}</small></div>)}</div><button className="grid-result-close" onClick={() => ref.current?.close()}>View final city ↗</button></dialog>;
}

const bidRetryText = {
  en: 'The bid was not accepted. Check the latest minimum and try again.',
  de: 'Das Gebot wurde nicht angenommen. Prüfe das aktuelle Mindestgebot und versuche es erneut.',
  vi: 'Giá đặt chưa được chấp nhận. Hãy xem mức tối thiểu mới nhất rồi thử lại.',
};

function GridAuctionControls({ auction, self, connected, error, locale, send }: {
  auction: Auction; self: Player; connected: boolean; error: string; locale: RulesLocale; send: Props['send'];
}) {
  const [bid,setBid]=useState('');
  const [pending,setPending]=useState<{ revision:number; amount:number|null }|null>(null);
  const alert=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{
    if(!pending)return;
    const accepted=auction.revision>pending.revision&&auction.leader===self.id&&auction.bid===pending.amount;
    if(accepted)setBid('');
    if(accepted||error||!connected||auction.revision>pending.revision)setPending(null);
  },[auction.revision,auction.leader,auction.bid,self.id,pending,error,connected]);
  useEffect(()=>{ if(error)alert.current?.scrollIntoView({block:'nearest'}); },[error]);
  const amount=Number(bid);
  const busy=!connected||pending!==null;
  const valid=Number.isSafeInteger(amount)&&amount>=auction.minimum&&amount<=self.credits;
  function submit(action: { type:'BID'; amount:number }|{ type:'WITHDRAW' }) {
    if(busy||action.type==='BID'&&(action.amount<auction.minimum||action.amount>self.credits||!Number.isSafeInteger(action.amount)))return;
    setPending({revision:auction.revision,amount:action.type==='BID'?action.amount:null});
    send({...action,revision:auction.revision});
  }
  return <div className="grid-auction-controls">
    <div className="grid-bid-row">{[0,25,50].map(add=><button key={add}
      aria-disabled={busy||auction.minimum+add>self.credits||undefined}
      onClick={()=>submit({type:'BID',amount:auction.minimum+add})}>{add?`+${add}`:money(auction.minimum)}</button>)}</div>
    <label>Custom bid<input type="number" min={auction.minimum} max={self.credits} value={bid}
      onChange={event=>setBid(event.target.value)} /></label>
    {error&&<p ref={alert} className="grid-error" role="alert" lang={locale}>{bidRetryText[locale]}</p>}
    <button className="grid-secondary" aria-disabled={busy||!valid||undefined} onClick={()=>{if(valid)submit({type:'BID',amount});}}>Place custom bid</button>
    <button className="grid-withdraw" aria-disabled={busy||undefined} onClick={()=>submit({type:'WITHDRAW'})}>Withdraw from auction</button>
  </div>;
}

const tradeRecovery = {
  en:{failure:'The trade was not accepted. Review the current offer and your draft, then try again.',
    expired:'The offer you were countering changed or is gone. Your draft was kept.', reuse:'Use draft as a new proposal', counter:'Send counteroffer'},
  de:{failure:'Der Handel wurde nicht angenommen. Prüfe das aktuelle Angebot und deinen Entwurf und versuche es erneut.',
    expired:'Das ursprüngliche Angebot hat sich geändert oder ist nicht mehr verfügbar. Dein Entwurf bleibt erhalten.', reuse:'Entwurf als neues Angebot verwenden', counter:'Gegenangebot senden'},
  vi:{failure:'Giao dịch chưa được chấp nhận. Hãy xem đề nghị hiện tại và bản nháp rồi thử lại.',
    expired:'Đề nghị ban đầu đã thay đổi hoặc không còn. Bản nháp vẫn được giữ lại.', reuse:'Dùng bản nháp làm đề nghị mới', counter:'Gửi đề nghị đối ứng'},
};
export default function SaigonGrid({ room, connected, send, start, manageBot, error }: Props) {
  const game = room.game;
  const { afterHours, toggleTheme, locale } = useClubPreferences();
  const [tab, setTab] = useState<'play' | 'portfolio' | 'trade' | 'ledger'>('play');
  const [to, setTo] = useState('');
  const [give, setGive] = useState<TradeSide>(emptySide());
  const [receive, setReceive] = useState<TradeSide>(emptySide());
  const [counter, setCounter] = useState<number|null>(null);
  const [tradePending, setTradePending] = useState<number|null>(null);
  const tradeAlert = useRef<HTMLParagraphElement>(null);
  const submittedDraft = useRef<{revision:number;to:string;give:TradeSide;receive:TradeSide;counter:number|null}|null>(null);
  const [help, setHelp] = useState(() => localStorage.getItem('grid_help_seen') !== 'yes');
  const [selected, setSelected] = useState<number | null>(null);
  const [invite, setInvite] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const mapRef = useRef<HTMLDivElement>(null);
  const focusStop = game?.players.find(p => p.id === game.active)?.position;
  const [compactLayout, setCompactLayout] = useState(() => window.innerWidth <= 680);
  const centerOnCurrentStop = useCallback((smooth = false) => {
    const scroller = mapRef.current;
    const stop = scroller?.querySelector<HTMLElement>(`[data-space-id="${focusStop}"]`);
    if (!scroller || !stop || window.innerWidth > 680) return;
    const map = scroller.getBoundingClientRect();
    const tile = stop.getBoundingClientRect();
    scroller.scrollTo({
      left: scroller.scrollLeft + tile.left - map.left - (map.width - tile.width) / 2,
      top: scroller.scrollTop + tile.top - map.top - (map.height - tile.height) / 2,
      behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto',
    });
  }, [focusStop]);
  useEffect(() => {
    const center = () => centerOnCurrentStop();
    const frame = requestAnimationFrame(center);
    window.addEventListener('resize', center);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', center); };
  }, [centerOnCurrentStop]);
  useEffect(() => {
    const updateLayout = () => setCompactLayout(window.innerWidth <= 680);
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, []);
  useEffect(()=>{
    submittedDraft.current=null;setTo('');setGive(emptySide());setReceive(emptySide());setCounter(null);setTradePending(null);
  },[room.code,room.matchId]);
  useEffect(()=>{
    if(tradePending!==null&&(error||!connected||game?.revision!==tradePending))setTradePending(null);
    if(error&&tab==='trade')tradeAlert.current?.scrollIntoView({block:'nearest'});
  },[error,connected,tab,game?.revision,tradePending]);
  useEffect(()=>{
    const draft=submittedDraft.current;
    if(!draft||!game||(!error&&connected&&game.revision===draft.revision))return;
    submittedDraft.current=null;
    const offer=game.trade;
    if(offer?.revision===draft.revision+1&&offer.from===room.self&&offer.to===draft.to&&
      sameSide(offer.give,draft.give)&&sameSide(offer.receive,draft.receive)&&
      to===draft.to&&counter===draft.counter&&give===draft.give&&receive===draft.receive){
      setGive(emptySide());setReceive(emptySide());setCounter(null);
    }
  },[game,error,connected,room.self,to,give,receive,counter]);
  const isHost = room.isHost;
  const minimum = 2;
  if (!game) return <main className="grid-lobby"><header className="grid-lobby-head"><a href="/" className="brand">OPEN<span>TAVERNS</span></a><span>SAIGON GRID / TABLE {room.code}</span><RulesButton gameId="saigon-grid"/></header><div className="grid-lobby-intro"><div><span className="grid-kicker">A CITY AT THE TABLE</span><h1>The city is yours<br/>to negotiate.</h1><p>Gather 2–6 players, add Couriers, or keep a seat for spectators. Every street has a price. Every deal has a story.</p></div><div className="grid-lobby-route" aria-hidden="true"><span>01</span><i/><span>07</span><i/><span>14</span><i/><span>21</span></div></div><section className="grid-invitation"><div><small>INVITATION / {room.code}</small><strong>{room.inviteUrl}</strong><CopyInviteButton url={room.inviteUrl} label="Copy link ↗"/></div><QRCodeSVG value={room.inviteUrl} size={130} level="M" marginSize={3} title="Scan to join Saigon Grid"/></section><section className="grid-lobby-bottom"><div><h2>At this table <span>{room.seats.length} / 6</span></h2><div className="grid-seat-list">{room.seats.map((seat,i) => <div key={seat.id}><span>{String(i+1).padStart(2,'0')}</span><strong>{seat.name}</strong><small>{seat.bot ? 'Courier bot' : seat.id === room.host ? 'Host' : seat.connected ? 'Here' : 'Away'}</small>{isHost && !seat.bot && !seat.connected && seat.id !== room.self && <button onClick={() => void manageBot(seat.id)}>Replace with bot</button>}</div>)}</div></div><aside><p className="grid-lobby-readiness" aria-live="polite">{room.seats.some(s => !s.bot && !s.connected) ? "Reconnect every player who is Away before the table can begin." : room.seats.length < minimum ? `Invite ${minimum - room.seats.length} more ${minimum - room.seats.length === 1 ? "player" : "players"}, or add Couriers, to open the city.` : "The table is ready. Start when everyone has joined."}</p><p>One roll starts a journey. Unclaimed streets can be bought or sent to auction. The last solvent player owns the city.</p>{isHost && <><button className="grid-secondary" disabled={room.seats.length >= 6} onClick={() => void manageBot()}>Add a Courier bot +</button><button className="grid-primary" disabled={room.seats.length < minimum || room.seats.some(s => !s.bot && !s.connected)} onClick={start}>Begin Saigon Grid <span>↗</span></button></>}{room.spectator && <p>You are watching this table.</p>}{error && <p role="alert" className="grid-error">{error}</p>}</aside></section></main>;
  const self = game.players.find(p => p.id === room.self);
  const active = game.active === room.self;
  const current = game.players.find(p => p.id === game.active)!;
  const auction = game.auction;
  const pending = game.pendingAsset === null ? null : board[game.pendingAsset]!;
  const debt = game.debt;
  const other = game.players.filter(p => p.id !== room.self && !p.eliminated);
  const offer = game.trade;
  const tradeText=tradeRecovery[locale];
  const tradeBusy=tradePending!==null||!connected;
  const tradePhase=game.phase==='MAIN_ACTION'||game.phase==='DEBT_RESOLUTION';
  const counterExpired=counter!==null&&(offer?.id!==counter||offer.to!==room.self||offer.from!==to);
  const recipient=other.find(p=>p.id===to);
  const sideAvailable=(side:TradeSide,player:Player|undefined)=>!!player&&Number.isSafeInteger(side.credits)&&
    side.credits<=player.credits&&side.assets.every(id=>game.holdings.some(h=>h.space===id&&h.owner===player.id&&!h.development));
  const canSend=!!self&&!self.eliminated&&tradePhase&&!counterExpired&&sideAvailable(give,self)&&sideAvailable(receive,recipient)&&
    !!(give.credits||receive.credits||give.assets.length||receive.assets.length);
  function tradeSend(action:Action){
    if(tradeBusy||!game)return;
    setTradePending(game.revision);
    send(action);
  }
  function submitDraft(){
    if(!canSend||!game||tradeBusy)return;
    submittedDraft.current={revision:game.revision,to,give,receive,counter};
    tradeSend(counter===null?{type:'PROPOSE_TRADE',to,give,receive}:{type:'COUNTER_TRADE',trade:counter,give,receive});
  }

  const canAct = active && !self?.eliminated;
  const showMobileRollAction = compactLayout && game.phase === 'ROLL_REQUIRED' && canAct;
  const auctionMine = auction?.active.includes(room.self || '') && auction.leader !== room.self;
  const auctionAsset = auction ? board[auction.asset]! : null;
  const auctionCompletes = auctionAsset?.district && room.self && game.holdings.filter(h => board[h.space]?.district === auctionAsset.district && h.space !== auctionAsset.id).every(h => h.owner === room.self);
  const rollDecision = game.phase === 'ROLL_REQUIRED' && canAct && <div className="grid-decision">
    {self?.reviewTurns ? <>
      <h2>Municipal Review</h2>
      <p>Roll doubles to leave, use a permit, or pay {money(economy.reviewExitFee)}. A third failed roll releases you for the fee.</p>
      {self.reviewPasses > 0 && <button className="grid-secondary" onClick={() => send({ type: 'USE_REVIEW_PASS' })}>Use review permit</button>}
      <button className="grid-secondary" disabled={self.credits < economy.reviewExitFee} onClick={() => send({ type: 'PAY_REVIEW' })}>Pay {money(economy.reviewExitFee)}</button>
    </> : !showMobileRollAction && <h2>Move through the circuit</h2>}
    <button className="grid-primary" onClick={() => send({ type: 'ROLL' })}>Roll the dice ↗</button>
  </div>;
  function chooseAsset(side: TradeSide, update: (side: TradeSide) => void, id: number) { update({ ...side, assets: side.assets.includes(id) ? side.assets.filter(item => item !== id) : [...side.assets,id] }); }
  function tradeAssets(owner: string | null, side: TradeSide, update: (side: TradeSide) => void) { return game!.holdings.filter(h => h.owner === owner).map(h => <label key={h.space} className="grid-asset-option"><input type="checkbox" checked={side.assets.includes(h.space)} disabled={h.development > 0} onChange={() => chooseAsset(side, update, h.space)}/><span>{board[h.space]!.name}</span><small>{h.loan ? 'Secured Loan' : h.development ? 'Sell Developments first' : money(board[h.space]!.price!)}</small></label>); }
  return <main className={`grid-game phase-${game.phase.toLowerCase().replaceAll('_','-')}`} data-theme={afterHours ? 'after-hours' : 'daylight'}><header className="grid-top"><ClubWordmark/><span className="grid-top-title">Saigon Grid <em> / {room.code}</em></span><button type="button" className="grid-theme" aria-label="After Hours" aria-pressed={afterHours} onClick={toggleTheme}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2a8.8 8.8 0 1 0 8.4 12.1A8.6 8.6 0 0 1 13.5 2Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg><span>After Hours</span></button><RulesButton gameId="saigon-grid"/><button onClick={() => setInvite(true)}>Invite ↗</button>{game.phase === 'GAME_OVER' && <button onClick={() => setShowResult(true)}>Results</button>}</header><div className="grid-turn"><div><span>TURN {String(game.turn).padStart(2,'0')} / {game.phase.replaceAll('_',' ')}</span><h1>{game.phase === 'GAME_OVER' ? `${game.players.find(p => p.id === game.winner)?.name} owns the city.` : game.phase === 'AUCTION' ? `Auction: ${board[auction!.asset]!.name}` : game.phase === 'DEBT_RESOLUTION' ? `${game.players.find(p => p.id === debt?.debtor)?.name} must resolve debt.` : active ? 'Your move through the city.' : `${current.name} is moving.`}</h1></div><div className="grid-dice" aria-label={game.dice ? `Dice ${game.dice[0]} and ${game.dice[1]}` : 'Dice not rolled'}>{game.dice ? <><b>{game.dice[0]}</b><b>{game.dice[1]}</b></> : <span>— —</span>}</div></div>{showMobileRollAction && <section className="grid-mobile-roll-action" aria-label="Your turn action">{rollDecision}</section>}<div className="grid-layout"><div className="grid-map-column"><div className="grid-map-top"><span>THE CITY CIRCUIT</span><span className="grid-current-stop">Active stop · {board[current.position]!.name}</span>{compactLayout && <button type="button" className="grid-map-center" onClick={() => centerOnCurrentStop(true)} aria-label={`Center ${current.name} at ${board[current.position]!.name}`}>Center</button>}</div><div className="grid-map-scroll" ref={mapRef} tabIndex={0} role="group" aria-label="Scrollable city map"><div className="grid-board" role="group" aria-label="Saigon Grid city circuit">{board.map(space => { const h = game.holdings.find(h => h.space === space.id); const owner = game.players.find(p => p.id === h?.owner); const here = game.players.filter(p => !p.eliminated && p.position === space.id); return <button key={space.id} data-space-id={space.id} className={`grid-space kind-${space.kind} ${selected === space.id ? 'selected' : ''} ${pending?.id === space.id || auction?.asset === space.id ? 'current-space' : ''}`} style={{ ...place(space.id), ['--district' as string]: space.district ? ['#c36643','#537888','#ab8c49','#71806b'][districts.indexOf(space.district as typeof districts[number])] : '#738179' }} onClick={() => setSelected(space.id)} aria-pressed={selected === space.id} aria-label={`${space.name}${owner ? ` owned by ${owner.name}` : ''}${here.length ? `, ${here.map(p => p.name).join(', ')} here` : ''}`}><span className="grid-space-no">{String(space.id).padStart(2,'0')}</span><span className="grid-space-symbol" aria-hidden="true">{space.kind === 'city' ? <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25"><path d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2m0-9.2-9.2 9.2"/><circle cx="8" cy="8" r="2" fill="currentColor" stroke="none"/></svg> : symbol[space.kind]}</span><strong>{space.name}</strong>{space.price && <small>{money(space.price)}</small>}{owner && <span className="grid-space-owner" title={`Owned by ${owner.name}`}>{owner.name.slice(0,2).toUpperCase()}</span>}{here.length > 0 && <span className="grid-people">{here.map(p => p.name.slice(0,1).toUpperCase()).join('')}</span>}</button>; })}<div className="grid-board-center"><div className="grid-center-map" aria-hidden="true"><i/><i/><i/><i/></div><span>SAIGON / 10°49′N 106°38′E</span><h2>{auction ? 'The floor is open.' : pending ? 'An address is open.' : 'District control'}</h2><p>{auction ? `${board[auction.asset]!.name} · ${money(auction.bid)} leading bid` : pending ? `${pending.name} · ${money(pending.price!)} reference price` : `${current.name} is at ${board[current.position]!.name}.`}</p><div className="grid-center-districts">{districts.map(district => <div key={district}><span>{district}</span><b>{game.holdings.filter(h => board[h.space]?.district === district && h.owner).length} / {board.filter(space => space.district === district).length}</b></div>)}</div><div className="grid-center-footer"><span>CENTRAL EXCHANGE +{economy.exchangePayout}</span><span>◌ ◌ ◌</span></div></div></div></div>{selected !== null && <div className="grid-selected"><div><small>STOP {selected.toString().padStart(2,'0')} / {board[selected]!.kind.toUpperCase()}</small><strong>{board[selected]!.name}</strong></div><p>{game.holdings.find(h => h.space === selected)?.owner ? `Owned by ${game.players.find(p => p.id === game.holdings.find(h => h.space === selected)?.owner)?.name}. Usage Fee: ${money(calculateUsageFee(game, selected).amount)}. ${calculateUsageFee(game, selected).explanation}` : board[selected]!.price ? `Unclaimed · ${money(board[selected]!.price!)} reference price` : board[selected]!.kind === 'start' ? `${economy.exchangePayout} Credits when passed.` : 'Public city space.'}</p><button onClick={() => setSelected(null)} aria-label="Close stop details">×</button></div>}</div><aside className="grid-panel"><nav aria-label="Saigon Grid panels">{(['play','portfolio','trade','ledger'] as const).map(item => <button key={item} className={tab === item ? 'on' : ''} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}</nav>{tab === 'play' && <div className="grid-panel-body">{!auction && <div className="grid-wallet"><small>YOUR CREDITS</small><strong>{self ? money(self.credits) : 'Spectator'}</strong><span>{self?.reviewTurns ? 'In Municipal Review' : room.spectator ? 'Watching the table' : canAct ? 'You are active' : `${current.name} is active`}</span></div>}{help && game.turn === 1 && game.phase === 'ROLL_REQUIRED' && !self?.reviewTurns && <div className="grid-help"><button onClick={() => { localStorage.setItem('grid_help_seen','yes'); setHelp(false); }} aria-label="Dismiss help">×</button><strong>A city at the table</strong><p>Roll, buy or auction unclaimed Holdings, and build complete Districts. Every turn costs {money(economy.cityUpkeep)} plus 2% of available Credits in city upkeep. You can inspect any stop on the circuit.</p></div>}
    {!showMobileRollAction && rollDecision}
    {game.phase === 'PURCHASE_DECISION' && canAct && pending && <div className="grid-decision"><small>UNCLAIMED HOLDING</small><h2>{pending.name}</h2><p>{pending.district || pending.kind} · Usage Fee {money(pending.baseFee || 0)}. Buy for {money(pending.price!)} or invite the whole table to bid.</p><button className="grid-primary" disabled={self!.credits < pending.price!} onClick={() => send({ type: 'PURCHASE' })}>Acquire for {money(pending.price!)} ↗</button><button className="grid-secondary" onClick={() => send({ type: 'DECLINE' })}>Send to auction</button></div>}
    {auction && <div className="grid-auction"><small>OPEN AUCTION / {auctionAsset!.district || auctionAsset!.kind}</small><h2>{auctionAsset!.name}</h2><div className="grid-auction-price"><span>LEADING BID</span><strong>{money(auction.bid)}</strong><small>{auction.leader ? game.players.find(p => p.id === auction.leader)?.name : 'No bid yet'}</small></div><p>Reference {money(auctionAsset!.price!)} · Base Usage Fee {money(auctionAsset!.baseFee || 0)} · {auction.active.length} active · {auction.withdrawn.length} withdrawn</p>{auctionCompletes && <p>Winning completes your {auctionAsset!.district} District and unlocks Developments.</p>}<p>{auction.leader === room.self ? 'You lead. Wait for other bidders to raise or withdraw.' : auctionMine ? `Your available Credits: ${money(self!.credits)}. Minimum: ${money(auction.minimum)}.` : 'You are watching this auction.'}</p>{auctionMine && <GridAuctionControls key={auction.asset} auction={auction} self={self!} connected={connected} error={error} locale={locale} send={send}/>}</div>}
    {debt && <div className="grid-decision grid-debt"><small>DEBT RESOLUTION</small><h2>{debt.debtor === room.self ? 'You can raise Credits.' : `${game.players.find(p => p.id === debt.debtor)?.name} is resolving debt.`}</h2><dl><div><dt>You owe</dt><dd>{money(debt.amount)}</dd></div><div><dt>Available</dt><dd>{money(self?.credits || 0)}</dd></div><div><dt>Shortfall</dt><dd>{money(Math.max(0,debt.amount - (self?.credits || 0)))}</dd></div></dl>{debt.debtor === room.self && <><p>Sell Developments, take a Secured Loan, or negotiate a trade. Your assets are never sold automatically.</p><button className="grid-secondary" onClick={() => setTab('portfolio')}>Inspect recovery options</button><button className="grid-withdraw" onClick={() => send({ type: 'DECLARE_INSOLVENT' })}>Declare Insolvency</button></>}</div>}
    {game.phase === 'MAIN_ACTION' && canAct && <div className="grid-decision"><h2>Make your next move.</h2><p>Develop a complete District, negotiate a trade, or finish your turn.</p><div className="grid-actions"><button onClick={() => setTab('portfolio')}>Your portfolio ↗</button><button onClick={() => setTab('trade')}>Negotiate ↗</button></div><button className="grid-primary" onClick={() => send({ type: 'END_TURN' })}>{game.extraRoll ? 'Take your extra roll' : 'Finish your turn'} ↗</button></div>}
    {game.phase === 'GAME_OVER' && <div className="grid-decision"><h2>{game.players.find(p => p.id === game.winner)?.name} is the last solvent player.</h2><p>The city circuit is complete. Explore the final portfolios and financial ledger.</p></div>}{error && !auctionMine && <p className="grid-error" role="alert">{error}</p>}</div>}
    {tab === 'portfolio' && <div className="grid-panel-body"><h2>Holdings</h2>{error&&<p className="grid-error" role="alert">{error}</p>}<p>Choose a street to inspect its fee and development status. Complete Districts can be developed evenly.</p>{game.players.map(person => <section key={person.id} className="grid-portfolio-person"><h3>{person.name} <span>{money(person.credits)} · {person.eliminated ? 'Insolvent' : 'Active'}</span></h3>{game.holdings.filter(h => h.owner === person.id).map(h => { const space = board[h.space]!; const fee = calculateUsageFee(game, h.space); const complete = space.district && ownsDistrict(game, person.id, space.district); return <div key={h.space} className="grid-holding"><div><strong>{space.name}</strong><small>{space.district || space.kind} · {money(fee.amount)} Usage Fee</small><small>{h.loan ? 'Secured Loan · fee inactive' : h.development === 4 ? 'Landmark' : `${h.development} Developments`}{complete ? ' · complete District' : ''}</small></div>{person.id === room.self && <div className="grid-holding-actions">{!h.loan && space.kind === 'street' && complete && game.phase === 'MAIN_ACTION' && canAct && <button onClick={() => send({ type: 'DEVELOP', asset: h.space })}>Develop</button>}{canAct && h.development > 0 && ['MAIN_ACTION','DEBT_RESOLUTION'].includes(game.phase) && <button onClick={() => send({ type: 'SELL_DEVELOPMENT', asset: h.space })}>Sell</button>}{canAct && !h.loan && !h.development && ['MAIN_ACTION','DEBT_RESOLUTION'].includes(game.phase) && <button onClick={() => send({ type: 'TAKE_LOAN', asset: h.space })}>Loan +{money(Math.floor(space.price! / 2))}</button>}{canAct && h.loan && game.phase === 'MAIN_ACTION' && <button onClick={() => send({ type: 'REPAY_LOAN', asset: h.space })}>Repay</button>}</div>}</div>; })}{!game.holdings.some(h => h.owner === person.id) && <p>No Holdings yet.</p>}</section>)}</div>}
    {tab === 'trade' && <div className="grid-panel-body grid-trade-panel">
      <h2>Across the city</h2><p>Offers are public at the table. Both sides are checked again when accepted.</p>
      {offer && <div className="grid-trade-offer">
        <small>PROPOSAL {offer.id}</small>
        <p>{game.players.find(p => p.id === offer.from)?.name} gives <strong>{sideName(offer.give)}</strong> for <strong>{sideName(offer.receive)}</strong> from {game.players.find(p => p.id === offer.to)?.name}.</p>
        {offer.to===room.self&&<>
          <button className="grid-primary" aria-disabled={tradeBusy||game.phase==='AUCTION'||undefined}
            onClick={()=>{if(game.phase!=='AUCTION')tradeSend({type:'ACCEPT_TRADE',trade:offer.id,revision:offer.revision});}}>Accept proposal</button>
          <button className="grid-secondary" onClick={()=>{setTo(offer.from);setCounter(offer.id);setGive(emptySide());setReceive(emptySide());}}>Prepare counter</button>
          <button className="grid-withdraw" aria-disabled={tradeBusy||undefined} onClick={()=>tradeSend({type:'REJECT_TRADE',trade:offer.id})}>Decline</button>
        </>}
        {offer.from===room.self&&<button className="grid-withdraw" aria-disabled={tradeBusy||undefined}
          onClick={()=>tradeSend({type:'CANCEL_TRADE',trade:offer.id})}>Cancel proposal</button>}
      </div>}
      {self&&!self.eliminated&&<>
        <label className="grid-field">Negotiate with<select value={to} onChange={event=>{setTo(event.target.value);setReceive(emptySide());setCounter(null);}}>
          <option value="">Choose player</option>{other.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <div className="grid-trade-sides">
          <div><h3>I give</h3><label>Credits<input type="number" min="0" max={self.credits} value={give.credits}
            onChange={event=>setGive({...give,credits:Math.max(0,Number(event.target.value)||0)})}/></label>
            {tradeAssets(room.self,give,setGive)}</div>
          <div><h3>You give</h3><label>Credits<input type="number" min="0" max={recipient?.credits??0} value={receive.credits}
            onChange={event=>setReceive({...receive,credits:Math.max(0,Number(event.target.value)||0)})}/></label>
            {tradeAssets(to,receive,setReceive)}</div>
        </div>
      </>}
      {error&&<p ref={tradeAlert} className="grid-error" role="alert" lang={locale}>{tradeText.failure}</p>}
      {self&&!self.eliminated&&<>
        {counterExpired&&<div lang={locale}><p role="status">{tradeText.expired}</p>
          <button className="grid-secondary" onClick={()=>setCounter(null)}>{tradeText.reuse}</button></div>}
        <button className="grid-primary" aria-disabled={tradeBusy||!canSend||undefined} onClick={submitDraft}>
          {counter===null?'Send proposal ↗':tradeText.counter}</button>
      </>}
    </div>}
    {tab === 'ledger' && <div className="grid-panel-body"><h2>City ledger</h2><p>Every Credit movement is recorded by the table.</p><ol className="grid-ledger">{[...game.ledger].reverse().slice(0,60).map(entry => <li key={entry.id}><span>{String(entry.id).padStart(3,'0')}</span><div><strong>{entry.reason.replaceAll('_',' ')}</strong><small>{entry.payer ? game.players.find(p => p.id === entry.payer)?.name : 'Treasury'} → {entry.recipient ? game.players.find(p => p.id === entry.recipient)?.name : 'Treasury'}</small></div><b>{money(entry.amount)}</b></li>)}</ol><h3>At the table</h3><ol className="grid-events">{[...game.events].reverse().slice(0,25).map(item => <li key={item.id}>{item.text}</li>)}</ol></div>}
  </aside></div><div className="grid-player-rail">{game.players.map((p,i) => <div key={p.id} className={`${game.active === p.id ? 'active' : ''} ${p.eliminated ? 'out' : ''}`}><span>{String(i+1).padStart(2,'0')}</span><strong>{p.name}{p.id === room.self ? ' / you' : ''}</strong><small>{money(p.credits)} · stop {String(p.position).padStart(2,'0')}</small></div>)}</div>{isHost && !room.partyId && room.seats.some(s => !s.bot && !s.connected && s.id !== room.self) && <div className="grid-recovery">An Away player can be replaced without resetting their city state. {room.seats.filter(s => !s.bot && !s.connected && s.id !== room.self).map(s => <button key={s.id} onClick={() => void manageBot(s.id)}>Replace {s.name} with bot</button>)}</div>}{invite && <GridInvitation code={room.code} url={room.inviteUrl} onClose={() => setInvite(false)}/>}{game.phase === 'GAME_OVER' && showResult && <GridResult game={game} onClose={() => setShowResult(false)}/>}</main>;
}
