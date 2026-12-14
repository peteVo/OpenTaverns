import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { commands, config, coordinate, calculateStandings, contractForPlayer, waitProgram, type Action, type Contract, type Program, type View } from '@opentaverns/clockwork-couriers/client';
import { RulesButton } from './Rules';
import { CopyInviteButton } from './InvitationCopy';
import ClockworkCity, { CommandIcon, DepotIcon, ParcelIcon, PassIcon, previewRoute, RobotArt } from './ClockworkCity';
import { texts, type Locale, type TextKey } from './clockwork-text';
import './clockwork-couriers.css';

type Room = {partyId?:string;matchId:string;code:string;inviteUrl:string;host:string;isHost:boolean;self:string|null;spectator:boolean;seats:{id:string;name:string;bot:boolean;connected:boolean}[];game:View|null;deadlineAt:number|null};
type LobbyActions = {start:()=>void;manageBot:(id?:string)=>void};
type Props = {room:Room;send:(action:Action)=>void;rematch:()=>void;error:string} &
  (LobbyActions & {practiceLocale?:never} | {practiceLocale:Locale});
type Translate = (key:TextKey)=>string;
const keyboardCommands:Record<string, typeof commands[number] | undefined>={ArrowUp:'NORTH',ArrowRight:'EAST',ArrowDown:'SOUTH',ArrowLeft:'WEST',' ':'WAIT'};
const storageRead = (key:string) => {try{return localStorage.getItem(key);}catch{return null;}};
const storageWrite = (key:string,value:string) => {try{localStorage.setItem(key,value);}catch{/* Preferences are optional. */}};
const initialLocale = ():Locale => {const saved=storageRead('opentaverns_clockwork_locale');return saved==='de'||saved==='vi'?saved:'en';};
function initialProgram(key:string,locked:Program|null,practice:boolean):Program {
  if(locked)return structuredClone(locked);
  if(practice)return waitProgram();
  try{const value=JSON.parse(sessionStorage.getItem(key)||'null') as Program|null;if(value&&value.commands.length===3&&value.commands.every(c=>commands.includes(c))&&(value.priority===null||[0,1,2].includes(value.priority))&&(value.priority===null||value.commands[value.priority]!=='WAIT'))return value;}catch{/* Ignore an invalid local draft. */}
  return waitProgram();
}
function Clock({deadline,t}:{deadline:number|null;t:Translate}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  if(!deadline)return null;const left=Math.max(0,Math.ceil((deadline-now)/1000));
  return <time className={left<20?'cc-clock cc-urgent':'cc-clock'} aria-label={`${t('time')}: ${left} ${t('seconds')}`}>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</time>;
}
function RobotBadge({seat}:{seat:number}) {return <svg className="cc-robot-badge" viewBox="-29 -29 58 58" aria-hidden="true"><RobotArt seat={seat}/></svg>;}
function Lobby({room,start,manageBot,error,t}:{room:Room;error:string;t:Translate}&LobbyActions) {
  const ready=room.seats.length>=2&&room.seats.every(s=>s.bot||s.connected),host=room.isHost;
  return <main className="cc-lobby"><section><h1>{t('lobby')}</h1><p className="cc-intro">{t('intro')}</p><p>{t('readiness')}</p><div className="cc-lobby-city" aria-hidden="true"><svg viewBox="0 0 420 160"><path d="M10 80h400M90 15v130m80-130v130m80-130v130m80-130v130"/><g transform="translate(90 80)"><RobotArt seat={0}/></g><g transform="translate(250 80)"><RobotArt seat={1}/></g><g transform="translate(170 80)"><RobotArt seat={2}/></g><g transform="translate(330 80)"><RobotArt seat={3}/></g></svg></div></section>
    <section className="cc-lobby-seats"><h2>{t('invite')}</h2><ol>{room.seats.map((s,i)=><li key={s.id}><RobotBadge seat={i}/><strong>{s.name}</strong><span>{s.bot?t('bot'):s.connected?t('connected'):t('away')}</span>{host&&!s.connected&&!s.bot&&s.id!==room.self&&<button onClick={()=>manageBot(s.id)}>{t('replace')}</button>}</li>)}</ol><div className="cc-invitation"><QRCodeSVG value={room.inviteUrl} size={104} bgColor="#f8f3df" fgColor="#203f42"/><div><strong>{t('table')} {room.code}</strong><CopyInviteButton url={room.inviteUrl} label={t('copy')}/></div></div>{host?<div className="cc-lobby-actions"><button disabled={room.seats.length>=5} onClick={()=>manageBot()}>{t('addBot')}</button><button className="cc-primary" disabled={!ready} onClick={start}>{t('begin')}</button></div>:<p>{t('waitingHost')}</p>}{error&&<p className="cc-error" role="alert">{error}</p>}</section>
  </main>;
}
function ContractLabel({contract,game,t}:{contract:Contract;game:View;t:Translate}) {
  const pickup=game.city.depots.find(d=>d.id===contract.pickup)!,dest=game.city.depots.find(d=>d.id===contract.destination)!;
  return <><span className="cc-contract-number">{contract.id}<strong>{contract.value}<small>{t('points')}</small></strong></span><span className="cc-contract-route"><span><DepotIcon icon={pickup.icon}/><b>{pickup.id}</b> {pickup.name}</span><span className="cc-contract-destination"><span aria-hidden="true">→</span><b>{dest.id}</b> {dest.name}</span></span></>;
}
function Ledger({game,t}:{game:View;t:Translate}) {
  return <details className="cc-ledger" id="cc-ledger"><summary>{t('ledger')} <span>{game.history.length}/24</span></summary><p>{t('historyHelp')}</p>{!game.rounds.length&&<p>{t('noHistory')}</p>}{[...game.rounds].reverse().map(round=><details className="cc-ledger-round" key={round.round}><summary>{t('round')} {round.round} · {round.roadworks?`${t('roadworks')} ${round.roadworks.id}`:t('noRoadworks')}</summary><div className="cc-program-reveal" aria-label={t('showPrograms')}>{game.players.map(p=><div key={p.id}><RobotBadge seat={p.seat}/><span>{p.name}</span>{round.programs[p.id]!.commands.map((c,i)=><span className="cc-revealed-command" key={i}><CommandIcon command={c}/><span className="cc-sr-only">{t(c)}</span>{round.programs[p.id]!.priority===i&&<PassIcon/>}</span>)}</div>)}</div>{game.history.filter(tick=>tick.round===round.round).map(tick=><section className="cc-tick-record" key={tick.id}><h3>{t('tick')} {tick.tick}</h3><ul>{tick.movements.map(m=><li key={m.player}><strong>{game.players.find(p=>p.id===m.player)!.name}</strong><span>{t(m.command)} · {m.reason?t(m.reason==='WAIT'?'WAIT_REASON':m.reason):t('moved')}{m.priority!=='NONE'&&` ${t('spent')} ${m.priority==='WON'?t('won'):m.priority==='TIED'?t('tied'):''}`}</span></li>)}{tick.parcels.map(e=><li className="cc-parcel-log" key={e.contract+e.type}><ParcelIcon/><span>{game.players.find(p=>p.id===e.player)!.name} {e.type==='DELIVERY'?t('deliveryEvent'):t('pickupEvent')} {e.contract}{e.points?` +${e.points} ${t('points')}`:''}</span></li>)}</ul></section>)}</details>)}</details>;
}
function Results({room,rematch,t,practice}:{room:Room;rematch:Props['rematch'];t:Translate;practice:boolean}) {
  const g=room.game!,names=g.players.filter(p=>g.winners.includes(p.id)).map(p=>p.name).join(' & ');
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{if(practice)heading.current?.focus();},[practice]);
  return <section className="cc-results" aria-labelledby="cc-result-title"><div><h2 id="cc-result-title" ref={practice?heading:undefined} tabIndex={practice?-1:undefined}>{t('final')}</h2><p className="cc-winner">{names} {g.winners.length>1?t('shared'):t('winners')}</p></div><ol>{calculateStandings(g.players).map(p=><li key={p.id}><RobotBadge seat={p.seat}/><div><strong>{p.name}</strong><span>{p.deliveries} {t('deliveries')} · {p.scoredDistance} {t('scoreDistance')} · {2-p.passes} {t('passesUsed')} · {g.history.flatMap(t=>t.movements).filter(m=>m.player===p.id&&!m.moved&&m.reason!=='WAIT').length} {t('collisions')}</span></div><b>{p.score}<small>{t('points')}</small></b></li>)}</ol><details><summary>{t('contractsDelivered')}</summary>{g.players.map(p=><div className="cc-delivered-list" key={p.id}><h3>{p.name}</h3>{g.contracts.filter(c=>c.status==='DELIVERED'&&c.carrier===p.id).map(c=><p key={c.id}>{c.id} · {c.pickup} → {c.destination} · {c.value} {t('points')}</p>)}{!p.deliveries&&<p>{t('noDeliveries')}</p>}</div>)}</details><details><summary>{t('progression')}</summary><div className="cc-score-table"><table><caption>{t('progression')}</caption><thead><tr><th>{t('round')}</th>{g.players.map(p=><th key={p.id}>{p.robot} · {p.name}</th>)}</tr></thead><tbody>{Array.from({length:8},(_,i)=><tr key={i}><th>{i+1}</th>{g.players.map(p=><td key={p.id}>{g.history.find(t=>t.id===`${i+1}.3`)?.scores[p.id]??0}</td>)}</tr>)}</tbody></table></div></details>{!room.partyId&&(room.isHost?<button className="cc-primary" onClick={rematch}>{t('again')}</button>:<p>{t('rematchWait')}</p>)}</section>;
}
function Match({room,send,rematch,manageBot,error,t,practiceLocale}:{room:Room;send:Props['send'];rematch:Props['rematch'];
  manageBot?:LobbyActions['manageBot'];error:string;t:Translate;practiceLocale?:Locale}) {
  const practice=!!practiceLocale;
  const game=room.game!,me=game.players.find(p=>p.id===room.self),cargo=me?contractForPlayer(game,me):undefined;
  const draftKey=`clockwork:${room.code}:${room.matchId}:${room.self}:${game.round}`;
  const [draft,setDraft]=useState<Program>(()=>initialProgram(draftKey,game.self?.program||null,practice));
  const [slot,setSlot]=useState(0),[selectedId,setSelectedId]=useState<string|null>(cargo?.id||null),[inspected,setInspected]=useState<string|null>(null),[pending,setPending]=useState(false);
  const [dismissed,setDismissed]=useState<string[]>(()=>{if(practice)return[];try{return JSON.parse(storageRead('opentaverns_clockwork_help')||'[]');}catch{return[];}});
  const [helpTopic,setHelpTopic]=useState<TextKey>('helpProgram');
  const locked=!!game.self?.program,canLock=!!me&&game.phase==='PLANNING'&&!locked,editable=canLock&&!pending;
  const lockRow=useRef<HTMLDivElement>(null);
  const program=game.self?.program||draft,selected=game.contracts.find(c=>c.id===selectedId)||cargo;
  const latest=game.history.at(-1),ownEvent=latest?.parcels.find(e=>e.player===room.self),ownMove=latest?.movements.find(m=>m.player===room.self);
  const activeHelp:TextKey=ownEvent?.type==='DELIVERY'?'helpDelivery':cargo?'helpPickup':ownMove&&!ownMove.moved&&ownMove.reason!=='WAIT'?'helpCollision':helpTopic;
  useEffect(()=>{if(error)setPending(false);},[error]);
  useEffect(()=>{if(error&&canLock)lockRow.current?.scrollIntoView({block:'nearest'});},[error,canLock]);
  function change(next:Program) {if(!editable)return;setDraft(next);if(!practice)try{sessionStorage.setItem(draftKey,JSON.stringify(next));}catch{/* Draft persistence is optional. */}}
  function swap(a:number,b:number) {const next=structuredClone(draft);[next.commands[a],next.commands[b]]=[next.commands[b]!,next.commands[a]!];if(next.priority===a)next.priority=b as 0|1|2;else if(next.priority===b)next.priority=a as 0|1|2;change(next);setSlot(b);}
  function dismissHelp() {const next=[...dismissed,activeHelp];setDismissed(next);if(!practice)storageWrite('opentaverns_clockwork_help',JSON.stringify(next));}
  const route=me?previewRoute(game,me.position,program):[],road=game.roadworks;
  const phaseTitle=game.phase==='PLANNING'?locked?t('locked'):t('planning'):game.phase==='PROGRAM_REVEAL'?t('reveal'):game.phase==='TICK_RESOLUTION'?t('resolving'):game.phase==='ROUND_RESULTS'?t('roundResults'):t('final');
  return <main className="cc-match">
    <div className="cc-status" aria-live="polite"><span>{practice&&`${t('practice')} · `}{t('round')} <strong>{game.round}</strong> / {config.rounds}</span><strong>{phaseTitle}</strong>{game.phase==='PLANNING'?<><span>{game.locked.length}/{game.players.length} {t('allLocked')}</span>{!practice&&<Clock deadline={room.deadlineAt} t={t}/>}</>:<span>{t('tick')} {game.tick}/3</span>}</div>
    {game.phase==='MATCH_OVER'&&<Results room={room} rematch={rematch} t={t} practice={practice}/>}
    <ol className={`cc-score-glance ${game.players.length===5?'cc-five-couriers':''}`} aria-label={t('score')}>{game.players.map(p=><li key={p.id} title={`${p.name}: ${p.score} ${t('points')}`}><RobotBadge seat={p.seat}/><span className="cc-sr-only">{p.name}: </span><b>{p.score}</b><small>{t('points')}</small></li>)}</ol>
    <div className="cc-play-area"><section className="cc-map-panel" aria-label={t('map')}><ClockworkCity game={game} self={room.self} program={program} selected={selected} t={t} onDepot={id=>{setInspected(id);const c=game.contracts.find(c=>(c.status==='AVAILABLE'&&c.pickup===id)||c.id===me?.cargo&&c.destination===id);if(c)setSelectedId(c.id);}}/>
      <div className="cc-map-caption"><span className="cc-road-label"><svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true"><path d="M1 4h20v10H1z" fill="url(#cc-roadworks)"/></svg>{road?<button onClick={()=>setHelpTopic('helpRoadworks')}>{t('roadworks')} · ({coordinate(road.a).x},{coordinate(road.a).y})–({coordinate(road.b).x},{coordinate(road.b).y})</button>:t('noRoadworks')}</span><span>N <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 17V2m-5 6 5-6 5 6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span></div>
      {latest&&<div className="cc-tick-feedback">{ownEvent?<span><ParcelIcon/>{t(ownEvent.type==='DELIVERY'?'deliveryEvent':'pickupEvent')} {ownEvent.contract} {ownEvent.points?`+${ownEvent.points} ${t('points')}`:''}</span>:ownMove&&ownMove.reason&&ownMove.reason!=='WAIT'?<span>{t(ownMove.reason)}</span>:null}{ownMove&&ownMove.priority!=='NONE'&&<span><PassIcon/>{t('spent')} {ownMove.priority==='WON'?t('won'):ownMove.priority==='TIED'?t('tied'):''}</span>}{latest.movements.some(m=>!m.moved&&m.reason!=='WAIT')&&<a href="#cc-ledger" onClick={event => {
        const ledger = document.querySelector<HTMLDetailsElement>('#cc-ledger');
        const summary = ledger?.querySelector('summary');
        if (!ledger || !summary) return;
        event.preventDefault();
        ledger.open = true;
        summary.focus();
      }}>{t('ledger')} →</a>}</div>}
      {inspected&&<p className="cc-inspection"><strong>{inspected}</strong> · {game.city.depots.find(d=>d.id===inspected)?.name} <button aria-label={t('dismiss')} onClick={()=>setInspected(null)}>×</button></p>}
    </section>
    <div className="cc-control-column"><section className="cc-programmer" aria-label={t('planning')}>
      <div className="cc-program-heading"><h2>{game.phase==='PLANNING'?t('planning'):t('showPrograms')}</h2>{me&&<span className="cc-pass-count"><PassIcon/>{me.passes} <span>{t('passes')}</span></span>}</div>
      {cargo&&<button className="cc-cargo" onClick={()=>setSelectedId(cargo.id)}><ParcelIcon/><span>{t('cargo')} {cargo.id} · {t('destination')} <b>{cargo.destination}</b><small>{game.city.depots.find(d=>d.id===cargo.destination)!.name} · {cargo.value} {t('points')}</small></span></button>}
      {me&&game.phase==='PLANNING'?<><div className="cc-slots">{program.commands.map((command,i)=><button key={i} className={`cc-slot ${slot===i?'cc-selected':''}`} disabled={!editable} aria-pressed={slot===i} aria-label={`${t('step')} ${i+1}: ${t(command)}${program.priority===i?`, ${t('priority')}`:''}`} onClick={()=>setSlot(i)}><span>{t('step')} {i+1}</span><CommandIcon command={command} size={30}/><strong>{t(command)}</strong>{program.priority===i&&<span className="cc-slot-pass"><PassIcon/></span>}</button>)}</div>
      <div className="cc-program-tools"><button disabled={!editable} onClick={()=>change(waitProgram())}>{t('reset')}</button><button disabled={!editable} onClick={()=>swap(0,1)} aria-label={`${t('swap')} 1, 2`}>1 ↔ 2</button><button disabled={!editable} onClick={()=>swap(1,2)} aria-label={`${t('swap')} 2, 3`}>2 ↔ 3</button></div>
      {canLock&&<><div className="cc-directions" role="group" aria-label={`${t('step')} ${slot+1}`} onKeyDown={e=>{const command=keyboardCommands[e.key];if(command){e.preventDefault();const next=structuredClone(draft);next.commands[slot]=command;if(command==='WAIT'&&next.priority===slot)next.priority=null;change(next);}}}>{commands.map(command=><button key={command} disabled={!editable} aria-label={`${t('step')} ${slot+1}: ${t(command)}`} onClick={()=>{const next=structuredClone(draft);next.commands[slot]=command;if(command==='WAIT'&&next.priority===slot)next.priority=null;change(next);setHelpTopic('helpPreview');setSlot(Math.min(2,slot+1));}}><CommandIcon command={command}/><span>{t(command)}</span></button>)}</div>
      <div className="cc-commit-row" ref={lockRow}>{error&&<p className="cc-error" role="alert">{t('pendingError')}</p>}<div className="cc-pass-control"><button aria-label={draft.priority===slot?t('remove'):t('attach')} aria-pressed={draft.priority===slot} disabled={!editable||draft.commands[slot]==='WAIT'||!me.passes} onClick={()=>{change({...draft,priority:draft.priority===slot?null:slot as 0|1|2});setHelpTopic('helpPriority');}}><PassIcon/><span className="cc-pass-label-long">{draft.priority===slot?t('remove'):t('attach')}</span><span className="cc-pass-label-short">{draft.priority===slot?t('remove'):t('priority')}</span></button></div><button className="cc-primary cc-lock" aria-disabled={pending||undefined} onClick={()=>{if(!editable)return;setPending(true);send({type:'LOCK_PROGRAM',round:game.round,program:draft});}}>{t('lock')}</button></div></>}
      {pending&&!locked&&<p role="status">{t('sending')}</p>}{locked&&<p className="cc-lock-note">{t('lockedHelp')}</p>}<p className="cc-preview-label">{t('planned')}{route.some(r=>!r.valid)&&<strong>{t('blockedPreview')}</strong>}</p></>:<>{game.phase!=='MATCH_OVER'&&<p>{me?t('noAction'):t('spectator')}</p>}{game.revealed&&<div className="cc-program-reveal" aria-label={t('showPrograms')}>{game.players.map(p=><div key={p.id}><RobotBadge seat={p.seat}/><span title={p.name}>{p.name}</span>{game.revealed![p.id]!.commands.map((c,i)=><span className={`cc-revealed-command ${game.tick===i+1?'cc-current-tick':''}`} key={i}><CommandIcon command={c}/><span className="cc-sr-only">{t('step')} {i+1}: {t(c)}</span>{game.revealed![p.id]!.priority===i&&<PassIcon/>}</span>)}</div>)}</div>}</>}
      {error&&!canLock&&<p className="cc-error" role="alert">{t('pendingError')} <small>{error}</small></p>}
    </section>
    <section className="cc-market" aria-labelledby="cc-market-title"><h2 id="cc-market-title">{t('contracts')}</h2><div>{game.contracts.filter(c=>c.status==='AVAILABLE').map(c=><button className={`cc-contract ${selected?.id===c.id?'cc-contract-selected':''}`} key={c.id} aria-pressed={selected?.id===c.id} aria-label={`${t('selectContract')} ${c.id}: ${c.pickup} → ${c.destination}, ${c.value} ${t('points')}`} onClick={()=>{setSelectedId(selected?.id===c.id?null:c.id);setInspected(null);}}><ContractLabel contract={c} game={game} t={t}/></button>)}</div><p>{t('depotHelp')}</p></section></div></div>
    <ol className="cc-scoreboard" aria-label={t('score')}>{game.players.map(p=><li key={p.id} className={p.id===room.self?'cc-self-score':''}><RobotBadge seat={p.seat}/><div><strong>{p.name} {p.id===room.self&&<small>({t('you')})</small>}</strong><span>{p.connected?t('connected'):t('away')} · {game.phase==='PLANNING'&&game.locked.includes(p.id)?t('locked'):p.robot}</span></div><b>{p.score}<small>{t('points')}</small></b><details><summary>{p.deliveries} {t('deliveries')} · {p.passes} {t('passes')}</summary><p>{t('cargo')}: {p.cargo?`${p.cargo} → ${game.contracts.find(c=>c.id===p.cargo)!.destination}`:t('empty')}</p>{manageBot&&room.isHost&&!room.partyId&&!p.connected&&!room.seats.find(s=>s.id===p.id)?.bot&&p.id!==room.self&&<button onClick={()=>manageBot(p.id)}>{t('replace')}</button>}</details></li>)}</ol>
    {me&&game.phase!=='MATCH_OVER'&&!dismissed.includes(activeHelp)&&<aside className="cc-help"><p>{t(activeHelp)}</p><button onClick={dismissHelp}>{t('dismiss')}</button></aside>}
    <p className="cc-sr-only" role="status" aria-live="polite" aria-atomic="true">{latest?`${t('round')} ${latest.round}, ${t('tick')} ${latest.tick}. ${t('scoreUpdate')}: ${game.players.map(p=>`${p.name} ${p.score}`).join(', ')}`:''}</p>
    <Ledger game={game} t={t}/>
  </main>;
}
export default function ClockworkCouriers(props:Props) {
  const [locale,setLocale]=useState<Locale>(()=>props.practiceLocale??initialLocale()),[dark,setDark]=useState(()=>{const saved=props.practiceLocale?null:storageRead('opentaverns_clockwork_theme');return saved?saved==='dark':matchMedia('(prefers-color-scheme: dark)').matches;});
  const t:Translate=key=>texts[locale][key];
  return <div className={`cc ${dark?'cc-dark':''}`} lang={locale}><header className="cc-header"><a href="/" aria-label="OpenTaverns">OT<span>OpenTaverns</span></a><h1>Clockwork Couriers</h1>{!props.practiceLocale&&<span className="cc-table-code">{props.room.code}</span>}<nav aria-label={t('table')}><label className="cc-language"><span className="cc-sr-only">Language / Sprache / Ngôn ngữ</span><select value={locale} onChange={e=>{const l=e.target.value as Locale;setLocale(l);if(!props.practiceLocale)storageWrite('opentaverns_clockwork_locale',l);}}><option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option></select></label><button onClick={()=>{setDark(!dark);if(!props.practiceLocale)storageWrite('opentaverns_clockwork_theme',dark?'light':'dark');}}>{dark?t('light'):t('dark')}</button><RulesButton gameId="clockwork-couriers" locale={locale} label={t('rules')}/></nav></header>
    {props.room.game?<Match key={`${props.room.matchId}:${props.room.game.round}:${props.room.self}`} {...props} t={t}/>:props.practiceLocale?null:<Lobby {...props} t={t}/>}</div>;
}
