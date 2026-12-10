import { CopyInviteButton } from './InvitationCopy';
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QRCodeSVG } from 'qrcode.react';
import { gameCatalog, type GameId } from '@opentaverns/game-catalog';
import { costs, emptyInventory, exchangeRatio, materials, type Action, type Inventory, type Material, type View } from '@opentaverns/hearthlands/client';
import type { Action as GridAction, View as GridView } from '@opentaverns/saigon-grid/client';
import type { Action as BlackoutAction, View as BlackoutView } from '@opentaverns/blackout/client';
import type { Action as TidecallAction, View as TidecallView } from '@opentaverns/tidecall/client';
import type { DraftAction as MosaicAction, View as MosaicView } from '@opentaverns/mosaic/client';
import type { Action as NightAction, View as NightView, Settings as NightSettings } from '@opentaverns/night-transit/client';
import type { Action as StarloomAction, View as StarloomView } from '@opentaverns/starloom/client';
import type { Action as ClockworkAction, View as ClockworkView } from '@opentaverns/clockwork-couriers/client';
import type { Action as WildwaysAction, View as WildwaysView } from '@opentaverns/wildways/client';
import type { Action as WerewolfAction, View as WerewolfView, Settings as WerewolfSettings } from '@opentaverns/werewolf/client';
import { RulesButton } from './Rules';
import './style.css';
import './platform.css';
import Home from './Home';
import { ClubLobby, ConnectionNotice } from './ClubLobby';
import { ClubWordmark, useClubPreferences } from './ClubPreferences';
import { lobbyText } from './lobby-text';

const sharedLobbies = import.meta.env.VITE_LEGACY_LOBBIES !== '1';

const SaigonGrid = lazy(() => import('./SaigonGrid'));
const Blackout = lazy(() => import('./Blackout'));
const Mosaic = lazy(() => import('./Mosaic'));
const NightTransit = lazy(() => import('./NightTransit'));
const Starloom = lazy(() => import('./Starloom'));
const ClockworkCouriers = lazy(() => import('./ClockworkCouriers'));
const Wildways = lazy(() => import('./Wildways'));
const Werewolf = lazy(() => import('./Werewolf'));
const Tidecall = lazy(() => import('./Tidecall'));
const ManageTables = lazy(() => import('./ManageTables'));
type RoomBase = { matchId: string; code: string; inviteUrl: string; host: string; hostName: string; hostOnly: boolean; isHost: boolean; self: string | null; spectator: boolean; seats: { id: string; name: string; connected: boolean; bot: boolean }[] };
type HearthRoomView = RoomBase & { gameId: 'hearthlands'; game: View | null };
type GridRoomView = RoomBase & { gameId: 'saigon-grid'; game: GridView | null };
type BlackoutRoomView = RoomBase & { gameId: 'blackout'; game: BlackoutView | null; deadlineAt: number | null };
type TidecallRoomView = RoomBase & { gameId: 'tidecall'; game: TidecallView | null; deadlineAt: number | null };
type WerewolfRoomView = RoomBase & {gameId:'werewolf';game:WerewolfView|null;werewolfSettings:WerewolfSettings;deadlineAt:number|null};
type MosaicRoomView = RoomBase & {gameId:'mosaic';game:MosaicView|null;deadlineAt:number|null};
type WildwaysRoomView = RoomBase & {gameId:'wildways';game:WildwaysView|null;deadlineAt:number|null};
type NightRoomView = RoomBase & {gameId:'night-transit';game:NightView|null;deadlineAt:number|null;nightTransitSettings?:NightSettings};
type StarloomRoomView = RoomBase & {gameId:'starloom';game:StarloomView|null;deadlineAt:number|null};
type ClockworkRoomView = RoomBase & {gameId:'clockwork-couriers';game:ClockworkView|null;deadlineAt:number|null};
type RoomView = NightRoomView | StarloomRoomView | ClockworkRoomView | WildwaysRoomView | MosaicRoomView | WerewolfRoomView | HearthRoomView | GridRoomView | BlackoutRoomView | TidecallRoomView;
type GameMessage = { type: 'GAME_ACTION'; id: string; matchId?: string; expectedRevision?: number; action: Action | GridAction | BlackoutAction | TidecallAction | WerewolfAction | MosaicAction | WildwaysAction | ClockworkAction | StarloomAction | NightAction };
type Mode = 'Trail' | 'Lodge' | 'Hall' | 'Rover' | 'Scout' | 'Survey' | null;
const terrainInk: Record<string, string> = { Woodlands: '#5e7868', Highlands: '#8c8e82', Farmland: '#d8ad60', Meadows: '#9aaf78', Ironlands: '#8a7870', Badlands: '#c7b9a5' };
const materialInk: Record<Material, string> = { Timber: '#4d745c', Stone: '#787d83', Provisions: '#bb893b', Textiles: '#937b9d', Metal: '#9a6c59' };
class ApiResponseError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
const api = async <T,>(path: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(path, { ...options, headers: { 'content-type': 'application/json', ...options?.headers } });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiResponseError(data?.error || 'Request failed.', response.status);
  }
  return await response.json() as T;
};
const post = <T,>(path: string, data: unknown) => api<T>(path, { method: 'POST', body: JSON.stringify(data) });
function transmit(ws: WebSocket | null, message: GameMessage) { if (!ws || ws.readyState !== WebSocket.OPEN) return false; try { ws.send(JSON.stringify(message)); return true; } catch { return false; } }
function actionId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16)); bytes[6] = (bytes[6]! & 15) | 64; bytes[8] = (bytes[8]! & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
const roomFromPath = () => location.pathname.match(/^\/t\/([A-Z0-9]{6})$/i)?.[1]?.toUpperCase() ?? '';
const sum = (i: Inventory) => materials.reduce((n, m) => n + i[m], 0);

function MaterialIcon({ material, size = 22 }: { material: Material; size?: number }) {
  const shape: Record<Material, React.ReactNode> = {
    Timber: <><path d="M12 2 5 11h4l-5 7h16l-5-7h4z"/><path d="M12 17v5"/></>,
    Stone: <path d="m4 18 2-10 5-5 8 3 2 10-5 5H7z"/>,
    Provisions: <><path d="M12 21V4M12 15C5 15 5 9 4 7c5 0 8 2 8 8ZM12 11c7 0 7-6 8-8-5 0-8 2-8 8Z"/></>,
    Textiles: <><path d="M5 5h14v14H5zM8 5v14M12 5v14M16 5v14M5 9h14M5 15h14"/></>,
    Metal: <><path d="m4 17 4-9h8l4 9-8 4zM8 8l4-5 4 5M8 17h12"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={materialInk[material]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shape[material]}</svg>;
}
function TerrainMark({ terrain }: { terrain: string }) {
  if (terrain === 'Woodlands') return <g fill="none" stroke="#284b3a" strokeWidth=".08"><path d="M-.5.4 0-.5.5.4zM-.35.1H.35M0 .4v.32"/></g>;
  if (terrain === 'Highlands') return <g fill="none" stroke="#515b58" strokeWidth=".08"><path d="m-.7.45.5-1 .35.6.25-.35.4.75z"/></g>;
  if (terrain === 'Farmland') return <g fill="none" stroke="#9c6c2e" strokeWidth=".075"><path d="M-.55.45C-.2.2.2.2.55.45M-.55.2C-.2-.05.2-.05.55.2M-.55-.05C-.2-.3.2-.3.55-.05"/></g>;
  if (terrain === 'Meadows') return <g fill="none" stroke="#5a7645" strokeWidth=".08"><path d="M-.5.45Q-.4-.25 0-.1 Q.4-.25.5.45M0 .5V-.45M-.3.25l-.2-.2M.3.25l.2-.2"/></g>;
  if (terrain === 'Ironlands') return <g fill="none" stroke="#634f4a" strokeWidth=".08"><path d="m-.6.4.4-.75.3.25.3-.35.3.85zM-.45.1h.9"/></g>;
  return <g fill="none" stroke="#8f7764" strokeWidth=".07"><path d="M-.6.3q.3-.2.6 0t.6 0M-.35-.3l.12.1M.25-.32l.14.08"/></g>;
}
function Board({ view, self, mode, setMode, send }: { view: View; self: string | null; mode: Mode; setMode: (m: Mode) => void; send: (a: Action) => void }) {
  const [zoom, setZoom] = useState(() => window.innerWidth < 760 ? .85 : 1);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const center = () => { const el = scrollRef.current; if (el && el.clientWidth < 600) { el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; el.scrollTop = (el.scrollHeight - el.clientHeight) / 2; } }; center(); window.addEventListener('resize', center); return () => window.removeEventListener('resize', center); }, [zoom]);
  const setup = view.phase === 'SETUP_FORWARD' || view.phase === 'SETUP_REVERSE';
  const active = view.active === self;
  const siteLegal = (sid: number) => {
    const s = view.sites[sid]!;
    if (setup) return active && view.setupSite === null && !s.owner && s.links.every(i => { const l = view.links[i]!; return !view.sites[l.a === sid ? l.b : l.a]!.owner; });
    if (mode === 'Lodge') return active && !s.owner && s.links.some(i => view.links[i]!.owner === self) && s.links.every(i => { const l = view.links[i]!; return !view.sites[l.a === sid ? l.b : l.a]!.owner; });
    if (mode === 'Hall') return active && s.owner === self && s.structure === 'Lodge';
    return false;
  };
  const linkLegal = (id: number) => {
    const l = view.links[id]!; if (l.owner || !active) return false;
    if (setup) return view.setupSite !== null && (l.a === view.setupSite || l.b === view.setupSite);
    if (mode !== 'Trail' && mode !== 'Survey') return false;
    if (mode === 'Survey' && surveyLinks.includes(id)) return false;
    if (mode === 'Survey' && surveyLinks.length) { const first = view.links[surveyLinks[0]!]!; if (![first.a, first.b].some(siteId => l.a === siteId || l.b === siteId)) return false; }
    return [l.a, l.b].some(sid => { const s = view.sites[sid]!; return s.owner === self || (!s.owner && s.links.some(i => view.links[i]!.owner === self || (mode === 'Survey' && surveyLinks.includes(i)))); });
  };
  const [surveyLinks, setSurveyLinks] = useState<number[]>([]);
  useEffect(() => { setSurveyLinks([]); }, [mode]);
  function chooseSite(id: number) { if (!siteLegal(id)) return; send(setup ? { type: 'SETUP_LODGE', site: id } : mode === 'Hall' ? { type: 'UPGRADE_HALL', site: id } : { type: 'BUILD_LODGE', site: id }); if (!setup) setMode(null); }
  function chooseLink(id: number) {
    if (!linkLegal(id)) return;
    if (mode === 'Survey') { const list = [...surveyLinks, id]; if (list.length === 2) { const card = view.private?.cards.find(c => c.kind === 'Survey'); if (card) send({ type: 'PLAY_CHRONICLE', card: card.id, links: list }); setMode(null); } else setSurveyLinks(list); return; }
    send(setup ? { type: 'SETUP_TRAIL', link: id } : { type: 'BUILD_TRAIL', link: id }); if (!setup) setMode(null);
  }
  function chooseRegion(id: number) {
    if (!active || id === view.rover) return;
    if (view.phase === 'ROVER_MOVE_REQUIRED') send({ type: 'MOVE_ROVER', region: id });
    else if (mode === 'Scout') { const card = view.private?.cards.find(c => c.kind === 'Scout'); if (card) send({ type: 'PLAY_CHRONICLE', card: card.id, region: id }); setMode(null); }
  }
  const px = (x: number) => 50 + x * 10.2, py = (y: number) => 50 + y * 10.2;
  const hexPoints = (r: { x: number; y: number }) => Array.from({ length: 6 }, (_, c) => { const a = Math.PI * (c * 60 - 30) / 180; return `${px(r.x + Math.cos(a))},${py(r.y + Math.sin(a))}`; }).join(' ');
  return <section className="board-wrap" aria-label="Hearthlands board">
    <div className="board-topline"><span>THE FRONTIER <b>·</b> 19 REGIONS</span><div className="board-zoom"><button onClick={() => setZoom(Math.max(.75, zoom - .2))} aria-label="Zoom out">−</button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom(Math.min(1.8, zoom + .2))} aria-label="Zoom in">+</button></div></div>
    <div className="board-scroll" ref={scrollRef}><svg className="board" style={{ width: `${Math.round(760 * zoom)}px` }} viewBox="0 0 100 100" role="group" aria-label="Nineteen illustrated regions with sites, trails, and exchanges">
      <circle cx="50" cy="50" r="48" fill="#ded9c8" stroke="#b7ae97" strokeWidth=".2"/>
      {view.regions.map(r => { const legal = (view.phase === 'ROVER_MOVE_REQUIRED' || mode === 'Scout') && active && r.id !== view.rover; return <g key={r.id} className={legal ? 'region-selectable' : ''} onClick={e => { chooseRegion(r.id); e.currentTarget.blur(); }} onKeyDown={e => { if (legal && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); chooseRegion(r.id); e.currentTarget.blur(); } }} role={legal ? 'button' : undefined} tabIndex={legal ? 0 : -1} aria-label={legal ? `Move Rover to ${r.terrain} Region ${r.id + 1}` : undefined}>
        <polygon points={hexPoints(r)} fill={terrainInk[r.terrain]} stroke="#eee8d7" strokeWidth=".34"/>
        <g transform={`translate(${px(r.x)} ${py(r.y) - 1.4}) scale(5)`}><TerrainMark terrain={r.terrain}/></g>
        {r.value !== null && <g><circle cx={px(r.x)} cy={py(r.y) + 3.35} r="1.9" fill="#f5f1e7" stroke="#a89e88" strokeWidth=".12"/><text x={px(r.x)} y={py(r.y) + 4.05} textAnchor="middle" className="production-number">{r.value}</text></g>}
        {r.id === view.rover && <g transform={`translate(${px(r.x) + 4.3} ${py(r.y) - 3})`}><circle r="1.7" fill="#3f4643" stroke="#f0dfae" strokeWidth=".2"/><text y=".7" textAnchor="middle" className="rover-mark">✦</text></g>}
      </g>; })}
      {view.links.map(l => { const a = view.sites[l.a]!, b = view.sites[l.b]!; const owner = view.players.find(p => p.id === l.owner); const legal = linkLegal(l.id); return <g key={l.id} onClick={e => { chooseLink(l.id); e.currentTarget.blur(); }} onKeyDown={e => { if (legal && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); chooseLink(l.id); e.currentTarget.blur(); } }} role={legal ? 'button' : undefined} tabIndex={legal ? 0 : -1} aria-label={legal ? `Place Trail on Link ${l.id + 1}` : undefined} className={legal ? 'link-selectable' : ''}><line x1={px(a.x)} y1={py(a.y)} x2={px(b.x)} y2={py(b.y)} stroke="transparent" strokeWidth="4.5"/>{(owner || legal) && <line x1={px(a.x)} y1={py(a.y)} x2={px(b.x)} y2={py(b.y)} stroke={owner?.color ?? '#faf5d2'} strokeWidth={owner ? '.75' : '.55'} strokeLinecap="round" strokeDasharray={owner ? undefined : '1 1'}/>}{legal && <circle cx={(px(a.x) + px(b.x)) / 2} cy={(py(a.y) + py(b.y)) / 2} r="1.5" fill="#fff9dc" fillOpacity=".36"/>}</g>; })}
      {view.sites.map(s => { const owner = view.players.find(p => p.id === s.owner); const legal = siteLegal(s.id); const exchange = view.exchanges.find(e => e.site === s.id); return <g key={s.id} onClick={e => { chooseSite(s.id); e.currentTarget.blur(); }} onKeyDown={e => { if (legal && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); chooseSite(s.id); e.currentTarget.blur(); } }} role={legal ? 'button' : undefined} tabIndex={legal ? 0 : -1} aria-label={legal ? `${mode === 'Hall' ? 'Upgrade Hall' : 'Place Lodge'} at Site ${s.id + 1}` : undefined} className={legal ? 'site-selectable' : ''}><circle cx={px(s.x)} cy={py(s.y)} r={legal ? 1.65 : owner ? 1.8 : .55} fill={legal ? '#fff9dc' : owner?.color ?? '#efebdd'} stroke={owner ? '#2b302a' : legal ? '#584b2f' : '#958d7e'} strokeWidth={owner || legal ? '.22' : '.12'}/>{owner && <text x={px(s.x)} y={py(s.y) + .56} textAnchor="middle" className="piece-sigil">{s.structure === 'Hall' ? '▣' : owner.sigil}</text>}{legal && <circle className="site-hit" cx={px(s.x)} cy={py(s.y)} r="3.5" fill="transparent" pointerEvents="all"/>}{exchange && <g><circle cx={px(s.x) + 2.25} cy={py(s.y) - 2.25} r="1.05" fill="#f6edce" stroke="#83734e" strokeWidth=".15"/><text x={px(s.x) + 2.25} y={py(s.y) - 1.86} textAnchor="middle" className="exchange-mark">{exchange.material ? exchange.material[0] : '↔'}</text></g>}</g>; })}
    </svg></div><p className="board-caption">{setup ? view.setupSite === null ? 'Select a glowing Site to place your Lodge.' : 'Now select a connected Link for your Trail.' : mode ? `Choose a highlighted ${mode === 'Rover' || mode === 'Scout' ? 'Region' : mode === 'Trail' || mode === 'Survey' ? 'Link' : 'Site'}.` : 'Select an action below, then play directly on the map.'}<span className="board-pan-hint"> Drag to explore the map.</span></p>
    {mode === 'Survey' && surveyLinks.length === 1 && <button className="text-button" onClick={() => { const card = view.private?.cards.find(c => c.kind === 'Survey'); if (card) send({ type: 'PLAY_CHRONICLE', card: card.id, links: surveyLinks }); setMode(null); }}>Place one Survey Trail</button>}
  </section>;
}

function InventoryLine({ inventory }: { inventory: Inventory }) { return <div className="inventory-line">{materials.map(m => <div key={m} className="material" title={m}><MaterialIcon material={m}/><span>{m}</span><strong>{inventory[m]}</strong></div>)}</div>; }
function MaterialsPicker({ value, onChange, max }: { value: Inventory; onChange: (value: Inventory) => void; max?: Inventory }) { return <div className="materials-picker">{materials.map(m => <label key={m}><MaterialIcon material={m} size={18}/><span>{m}</span><input type="number" min="0" max={max?.[m]} value={value[m]} onChange={e => onChange({ ...value, [m]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}/></label>)}</div>; }
function InvitationQR({ url }: { url: string }) { return <div className="invitation-qr"><QRCodeSVG value={url} size={132} level="M" marginSize={4} bgColor="#f6f4eb" fgColor="#263b2e" title="Scan to open this table"/><span>SCAN TO JOIN</span></div>; }

function GameRoom({ room, send, start, manageBot, error }: { room: HearthRoomView; send: (a: Action) => void; start: () => void; manageBot: (replaceSeatId?: string) => Promise<void>; error: string }) {
  const view = room.game;
  const [mode, setMode] = useState<Mode>(null);
  const [panel, setPanel] = useState<'actions' | 'exchange' | 'chronicle'>('actions');
  const [offered, setOffered] = useState<Inventory>(emptyInventory());
  const [requested, setRequested] = useState<Inventory>(emptyInventory());
  const [discard, setDiscard] = useState<Inventory>(emptyInventory());
  const [partner, setPartner] = useState('');
  const [give, setGive] = useState<Material>('Timber');
  const [receive, setReceive] = useState<Material>('Stone');
  const [chosenMaterial, setChosenMaterial] = useState<Material>('Timber');
  const [showResult, setShowResult] = useState(true);
  const resultRef = useRef<HTMLDialogElement>(null);
  const inviteRef = useRef<HTMLDialogElement>(null);
  const [botBusy, setBotBusy] = useState(false);
  useEffect(() => { const dialog = resultRef.current; if (!dialog) return; if (view?.phase === 'GAME_OVER' && showResult && !dialog.open) dialog.showModal(); else if ((!showResult || view?.phase !== 'GAME_OVER') && dialog.open) dialog.close(); }, [view?.phase, showResult]);
  const isHost = room.isHost;
  const canStart = room.seats.length >= 3 && room.seats.every(s => s.bot || s.connected);
  async function changeBotSeat(replaceSeatId?: string) { setBotBusy(true); try { await manageBot(replaceSeatId); } finally { setBotBusy(false); } }
  if (!view) return <div className="lobby"><div className="lobby-heading"><span className="eyebrow">TABLE {room.code}</span><h1>Pull up a chair.</h1><p>Share this table with friends. Hearthlands begins with 3–6 people or bots.</p><RulesButton gameId="hearthlands" label="How to play" className="secondary-button"/></div><div className="invitation"><div className="invitation-copy"><div><span>INVITATION LINK</span><code>{room.inviteUrl}</code></div><CopyInviteButton url={room.inviteUrl} label="Copy link"/></div><InvitationQR url={room.inviteUrl}/></div><h2>At the table <small>{room.seats.length} / 6</small></h2><div className="lobby-seats">{room.seats.map((s, i) => <div key={s.id} className="lobby-seat"><span className="seat-number">{String(i + 1).padStart(2, '0')}</span><strong>{s.name}</strong><span className="seat-status">{s.bot ? 'Bot' : room.host === s.id ? 'Host' : s.connected ? 'Here' : 'Away'}</span>{isHost && !s.bot && !s.connected && s.id !== room.self && <button className="seat-replace" disabled={botBusy} onClick={() => void changeBotSeat(s.id)}>Replace with bot</button>}</div>)}</div>{room.spectator && <p>You are watching as a spectator.</p>}{isHost && <div className="lobby-actions">{room.seats.length < 6 && <button className="secondary-button" disabled={botBusy} onClick={() => void changeBotSeat()}>Add a bot <span>＋</span></button>}<button className="primary-button" disabled={!canStart} onClick={start}>Begin Hearthlands <span>↗</span></button></div>}{isHost && <p className="lobby-status">{room.seats.length < 3 ? 'Add people or bots to reach three players.' : room.seats.some(s => !s.bot && !s.connected) ? 'Reconnect Away players or replace one with a bot to begin.' : 'Ready to begin.'}</p>}<p className="lobby-note">The first player places a Lodge and Trail. Placement circles around the table and returns in reverse.</p>{error && <p className="error" role="alert">{error}</p>}</div>;
  const self = view.players.find(p => p.id === room.self);
  const active = view.active === room.self;
  const setup = view.phase === 'SETUP_FORWARD' || view.phase === 'SETUP_REVERSE';
  const needsDiscard = view.discards.includes(room.self || '');
  const offer = view.offer;
  const turnName = view.players.find(p => p.id === view.active)?.name || 'A player';
  const botTurn = room.seats.find(s => s.id === view.active)?.bot;
  const phaseText: Record<string, string> = { SETUP_FORWARD: 'Place a Lodge, then a connected Trail', SETUP_REVERSE: 'Place a second Lodge and Trail', PRODUCTION_REQUIRED: 'Draw production', DISCARD_REQUIRED: 'Rover: discard Materials', ROVER_MOVE_REQUIRED: 'Move the Rover', ROVER_TARGET_REQUIRED: 'Choose a neighboring player', MAIN_ACTION: 'Build, exchange, play a card, or pass', WAYFARE: 'Wayfare: build once or pass', GAME_OVER: 'The journey is complete' };
  const actionButton = (label: string, actionMode: Mode, cost?: Inventory) => <button className={`action-button ${mode === actionMode ? 'selected' : ''}`} onClick={() => setMode(mode === actionMode ? null : actionMode)} disabled={!active || (view.phase !== 'MAIN_ACTION' && view.phase !== 'WAYFARE') || !!offer || !!cost && (!view.private || materials.some(m => view.private!.inventory[m] < cost[m])) || actionMode === 'Trail' && !self?.trailsLeft || actionMode === 'Lodge' && !self?.lodgesLeft || actionMode === 'Hall' && (!self?.hallsLeft || !view.sites.some(s => s.owner === room.self && s.structure === 'Lodge'))}><span>{label}</span>{cost && <small>{materials.filter(m => cost[m]).map(m => `${cost[m]} ${m}`).join(' · ')}</small>}</button>;
  return <div className="game-shell"><header className="game-header"><a className="brand" href="/">OPEN<span>TAVERNS</span></a><div className="game-title"><span>THE FIRST WORLD</span><strong>Hearthlands</strong></div><RulesButton gameId="hearthlands" className="table-code"/>{view.phase === 'GAME_OVER' && <button className="table-code" onClick={() => setShowResult(true)}>Results</button>}<button className="table-code" onClick={() => inviteRef.current?.showModal()} title="Show invitation QR code">TABLE {room.code} <span>↗</span></button></header>
    <div className="turn-banner"><div><span className="eyebrow">TURN {view.turn || 'SETUP'} <span className="bullet">◆</span> {active ? 'YOUR MOVE' : `${turnName.toUpperCase()}'S MOVE${botTurn ? ' · BOT' : ''}`}</span><h1>{view.phase === 'GAME_OVER' ? `${view.players.find(p => p.id === view.winner)?.name} wins Hearthlands` : phaseText[view.phase]}</h1></div><div className="turn-side">{view.lastProduction && <span>LAST DRAW <b>{view.lastProduction === 10 ? 'ROVER' : view.lastProduction}</b></span>}{view.routeOwner && <span>GREAT ROUTE <b>{view.players.find(p => p.id === view.routeOwner)?.name}</b></span>}{view.vanguardOwner && <span>VANGUARD <b>{view.players.find(p => p.id === view.vanguardOwner)?.name}</b></span>}</div></div>
    <div className="game-grid"><Board view={view} self={room.self} mode={mode} setMode={setMode} send={send}/><aside className="game-sidebar"><div className="sidebar-tabs"><button aria-pressed={panel === 'actions'} className={panel === 'actions' ? 'active' : ''} onClick={() => setPanel('actions')}>Play</button><button aria-pressed={panel === 'exchange'} className={panel === 'exchange' ? 'active' : ''} onClick={() => setPanel('exchange')}>Exchange</button><button aria-pressed={panel === 'chronicle'} className={panel === 'chronicle' ? 'active' : ''} onClick={() => setPanel('chronicle')}>Chronicles</button></div>
      {panel === 'actions' && <div className="sidebar-content"><h2>{room.self ? 'At your hand' : 'Viewing the match'}</h2>{view.private ? <InventoryLine inventory={view.private.inventory}/> : <p>Watching the table. Private hands stay private.</p>}
        {active && view.phase === 'PRODUCTION_REQUIRED' && <button className="primary-button" onClick={() => send({ type: 'ROLL' })}>Draw production <span>✦</span></button>}
        {needsDiscard && <div className="required-action"><h3>Set aside {Math.floor((self?.materialCount || 0) / 2)} Materials</h3><MaterialsPicker value={discard} onChange={setDiscard} max={view.private?.inventory}/><button className="primary-button" disabled={sum(discard) !== Math.floor((self?.materialCount || 0) / 2)} onClick={() => { send({ type: 'DISCARD', materials: discard }); setDiscard(emptyInventory()); }}>Discard selected</button></div>}
        {active && view.phase === 'ROVER_TARGET_REQUIRED' && <div className="required-action"><h3>Choose who the Rover visits</h3>{view.roverTargets.map(id => <button key={id} className="action-button" onClick={() => send({ type: 'TARGET_ROVER', player: id })}>{view.players.find(p => p.id === id)?.name}</button>)}<button className="text-button" onClick={() => send({ type: 'TARGET_ROVER', player: null })}>Take nothing</button></div>}
        {room.self && (view.phase === 'MAIN_ACTION' || view.phase === 'WAYFARE') && <><h3>Make your mark</h3><div className="action-list">{actionButton('Lay a Trail', 'Trail', costs.Trail)}{actionButton('Raise a Lodge', 'Lodge', costs.Lodge)}{actionButton('Raise a Hall', 'Hall', costs.Hall)}</div>{view.phase === 'MAIN_ACTION' && <button className="action-button" disabled={!active || !!offer || !view.deckCount || !view.private || materials.some(m => view.private!.inventory[m] < costs.Chronicle[m])} onClick={() => send({ type: 'BUY_CHRONICLE' })}><span>Draw Chronicle</span><small>1 Provisions · 1 Textiles · 1 Metal</small></button>}{active && <button className="end-turn" disabled={!!offer} onClick={() => send(view.phase === 'WAYFARE' ? { type: 'END_WAYFARE' } : { type: 'END_TURN' })}>{view.phase === 'WAYFARE' ? 'Pass Wayfare' : 'End turn'} <span>→</span></button>}</>}
        {setup && <p className="hint">{active ? view.setupSite === null ? 'Select a glowing Site on the map.' : 'Select a Link connected to your Lodge.' : `Waiting for ${turnName}.`}</p>}{view.phase === 'ROVER_MOVE_REQUIRED' && <p className="hint">{active ? 'Choose a different Region on the map.' : `Waiting for ${turnName} to move the Rover.`}</p>}
      </div>}
      {panel === 'exchange' && <div className="sidebar-content"><h2>Across the table</h2>{offer && <div className="offer-note"><p><b>{view.players.find(p => p.id === offer.from)?.name}</b> offers {materials.filter(m => offer.offered[m]).map(m => `${offer.offered[m]} ${m}`).join(', ')} for {materials.filter(m => offer.requested[m]).map(m => `${offer.requested[m]} ${m}`).join(', ')}.</p>{offer.to === room.self && <div className="button-row"><button onClick={() => send({ type: 'ACCEPT_OFFER', offer: offer.id })}>Accept</button><button onClick={() => send({ type: 'REJECT_OFFER', offer: offer.id })}>Decline</button></div>}{offer.from === room.self && <button onClick={() => send({ type: 'CANCEL_OFFER', offer: offer.id })}>Withdraw</button>}</div>}
        <label className="field">Offer to<select value={partner} onChange={e => setPartner(e.target.value)}><option value="">Choose player</option>{view.players.filter(p => p.id !== room.self).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><p className="picker-label">You give</p><MaterialsPicker value={offered} onChange={setOffered} max={view.private?.inventory}/><p className="picker-label">You receive</p><MaterialsPicker value={requested} onChange={setRequested}/><button className="primary-button" disabled={!active || view.phase !== 'MAIN_ACTION' || !!offer || !partner || !sum(offered) || !sum(requested)} onClick={() => { send({ type: 'OFFER', to: partner, offered, requested }); setOffered(emptyInventory()); setRequested(emptyInventory()); }}>Propose exchange</button><div className="supply-exchange"><h3>From the shared supply</h3><p>Give {view.private ? exchangeRatio({ exchanges: view.exchanges, sites: view.sites }, room.self!, give) : 4} of one Material for 1 of another. Owned Exchanges improve the ratio.</p><div className="button-row"><select aria-label="Give Material" value={give} onChange={e => setGive(e.target.value as Material)}>{materials.map(m => <option key={m}>{m}</option>)}</select><span>→</span><select aria-label="Receive Material" value={receive} onChange={e => setReceive(e.target.value as Material)}>{materials.map(m => <option key={m}>{m}</option>)}</select></div><button disabled={!active || view.phase !== 'MAIN_ACTION' || !!offer || give === receive || !view.private || view.private.inventory[give] < exchangeRatio({ exchanges: view.exchanges, sites: view.sites }, room.self!, give) || !view.supply[receive]} onClick={() => send({ type: 'SUPPLY_EXCHANGE', give, receive })}>Exchange with supply</button></div></div>}
      {panel === 'chronicle' && <div className="sidebar-content"><h2>Chronicle Cards</h2><p className="muted">Drawn cards remain hidden. A card drawn this turn waits until your next turn. Play one per turn.</p>{view.private?.cards.length ? <div className="chronicle-list">{view.private.cards.map(card => <div className="chronicle-card" key={card.id}><span>✦ CHRONICLE</span><h3>{card.kind}</h3><p>{({ Scout: 'Move the Rover and strengthen your Vanguard claim.', Legacy: 'One hidden Renown, revealed at the end.', Survey: 'Lay up to two connected Trails without cost.', Harvest: 'Take two of a chosen Material from supply.', Levy: 'Collect one Material type from every rival.' } as Record<string, string>)[card.kind]}</p>{card.kind !== 'Legacy' && <button disabled={!active || view.phase !== 'MAIN_ACTION' || view.playedCard || card.boughtTurn >= view.turn || card.kind === 'Survey' && !self?.trailsLeft} onClick={() => { if (card.kind === 'Scout' || card.kind === 'Survey') setMode(card.kind); else send({ type: 'PLAY_CHRONICLE', card: card.id, material: chosenMaterial }); }}>Play {card.kind}</button>}</div>)}</div> : <p>No Chronicle Cards in your hand.</p>}{view.private?.cards.some(c => c.kind === 'Harvest' || c.kind === 'Levy') && <label className="field">Material for Harvest / Levy<select value={chosenMaterial} onChange={e => setChosenMaterial(e.target.value as Material)}>{materials.map(m => <option key={m}>{m}</option>)}</select></label>}</div>}
    </aside></div>
    <section className="table-bottom"><div><h2>Travellers</h2><div className="player-strip">{view.players.map(p => <div key={p.id} className={`player-token ${view.active === p.id ? 'current' : ''}`}><span className="player-sigil" style={{ background: p.color }}>{p.sigil}</span><div><strong>{p.name} {p.id === room.self && <em>you</em>}</strong><small>{p.publicRenown} Renown · {p.materialCount} Materials · {p.chronicleCount} Cards {p.connected ? '' : '· away'}</small></div></div>)}</div></div><div className="event-feed"><h2>From the table <span>{view.events.length} events</span></h2><ol>{[...view.events].reverse().slice(0, 7).map(e => <li key={e.number}><span>{String(e.number).padStart(2, '0')}</span>{e.text}</li>)}</ol></div></section>{view.phase === 'GAME_OVER' && <dialog ref={resultRef} className="result" onClose={() => setShowResult(false)}><span className="eyebrow">THE LAND REMEMBERS</span><h2>{view.players.find(p => p.id === view.winner)?.name} claims the frontier.</h2><ol>{[...view.players].sort((a, b) => (b.finalRenown || 0) - (a.finalRenown || 0)).map((p, i) => <li key={p.id}><span>{i + 1}</span><b>{p.name}</b><strong>{p.finalRenown} Renown</strong><small>{18 - p.trailsLeft} Trails · {4 - p.hallsLeft} Halls · {p.playedScouts} Scouts · {p.revealedCards?.filter(c => c === 'Legacy').length || 0} Legacy</small></li>)}</ol><button className="primary-button" onClick={() => setShowResult(false)}>View final table <span>→</span></button></dialog>}<dialog ref={inviteRef} className="invite-dialog"><button className="invite-close" onClick={() => inviteRef.current?.close()} aria-label="Close invitation">×</button><span className="eyebrow">TABLE {room.code}</span><h2>Scan to join the table.</h2><InvitationQR url={room.inviteUrl}/><code>{room.inviteUrl}</code><CopyInviteButton url={room.inviteUrl} label="Copy invitation link"/></dialog>{error && <div className="toast" role="alert">{error}</div>}</div>;
}

function App() {
  const preferences = useClubPreferences();
  const [checkingInvitation, setCheckingInvitation] = useState(() => !!roomFromPath());
  const [waitingRetry, setWaitingRetry] = useState(false);
  const retryConnection = useRef<() => void>(() => {});
  const [room, setRoom] = useState<RoomView | null>(null);
  function receiveRoom(incoming: RoomView) {
    setRoom(current => {
      if (current?.code === incoming.code && current.matchId === incoming.matchId) {
        if (current.gameId === 'wildways' && incoming.gameId === 'wildways' && current.game && incoming.game && current.game.revision > incoming.game.revision) return {...incoming, game:current.game, deadlineAt:current.deadlineAt};
        if (current.gameId === 'night-transit' && incoming.gameId === 'night-transit' && current.game && incoming.game && (current.game.revision > incoming.game.revision || current.game.revision===incoming.game.revision && (current.game.team?.revision??0)>(incoming.game.team?.revision??0))) return {...incoming, game:current.game, deadlineAt:current.deadlineAt};
        if (current.gameId === 'starloom' && incoming.gameId === 'starloom' && current.game && incoming.game && current.game.revision > incoming.game.revision) return {...incoming, game:current.game, deadlineAt:current.deadlineAt};
        if (current.gameId === 'clockwork-couriers' && incoming.gameId === 'clockwork-couriers' && current.game && incoming.game && current.game.revision > incoming.game.revision) return {...incoming, game:current.game, deadlineAt:current.deadlineAt};
      }
      return incoming;
    });
  }
  const [gameId, setGameId] = useState<GameId>('hearthlands');
  const [pacing, setPacing] = useState<'RELAXED' | 'STANDARD' | 'FAST'>('RELAXED');
  const [codeInput, setCodeInput] = useState('');
  const [name, setName] = useState(localStorage.getItem('opentaverns_name') || '');
  const [spectator, setSpectator] = useState(false);
  const [hostOnly, setHostOnly] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const pendingActions = useRef<GameMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const code = room?.code || roomFromPath();
  useEffect(() => { const followHistory = () => location.reload(); window.addEventListener('popstate', followHistory); return () => window.removeEventListener('popstate', followHistory); }, []);
  useEffect(() => {
    if (!code) return;
    setConnected(false);
    setWaitingRetry(false);
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let nextAttempt: (() => void) | undefined;
    let attempts = 0;
    let connection: WebSocket | null = null;

    function retryNow() {
      clearTimeout(retry);
      const attempt = nextAttempt;
      nextAttempt = undefined;
      if (stopped || !attempt) return;
      setWaitingRetry(false);
      attempt();
    }

    function retryLater(attempt: () => void) {
      nextAttempt = attempt;
      setWaitingRetry(true);
      retry = setTimeout(retryNow, Math.min(1000 * 2 ** attempts++, 30000));
    }

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${location.host}/ws?table=${code}`);
      connection = socket.current = ws;
      ws.onopen = () => {
        if (stopped) return;
        attempts = 0;
        const queued = pendingActions.current.splice(0);
        for (let i = 0; i < queued.length; i++) {
          if (transmit(ws, queued[i]!)) continue;
          pendingActions.current.unshift(...queued.slice(i));
          break;
        }
        setConnected(true);
        setError('');
      };
      ws.onmessage = event => {
        if (stopped) return;
        const data = JSON.parse(event.data);
        if (data.type === 'TABLE_DELETED') {
          stopped = true;
          clearTimeout(retry);
          pendingActions.current = [];
          history.replaceState({}, '', '/');
          setRoom(null);
          setDeleted(true);
          ws.close();
        } else if (data.type === 'STATE') receiveRoom(data.state);
        else if (data.type === 'ACTION_REJECTED') setError(data.error);
      };
      ws.onclose = () => {
        if (stopped) return;
        socket.current = null;
        setConnected(false);
        retryLater(connect);
      };
      ws.onerror = () => ws.close();
    }

    async function restoreRoom() {
      try {
        const data = await api<RoomView>(`/api/tables/${code}`);
        if (stopped) return;
        setCheckingInvitation(false);
        receiveRoom(data);
        // A newly restored viewer gets a fresh effect before opening the socket.
        if (room?.self === data.self && room?.spectator === data.spectator) connect();
      } catch (error) {
        // An HTTP client error includes the normal case of an invitation with no seat yet.
        if (stopped) return;
        if (!(error instanceof ApiResponseError) || error.status >= 500) retryLater(restoreRoom);
        else setCheckingInvitation(false);
      }
    }

    const wake = () => { if (document.visibilityState === 'visible') retryNow(); };
    retryConnection.current = retryNow;
    void restoreRoom();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      if (socket.current === connection) socket.current = null;
      connection?.close();
    };
  }, [code, room?.self, room?.spectator]);
  async function create() { if (!name.trim()) { setError('Enter a display name.'); return; } setLoading(true); setError(''); try { localStorage.setItem('opentaverns_name', name); const data = await post<RoomView>('/api/tables', { name, gameId, hostOnly, ...(gameCatalog[gameId].pacing ? { pacing } : {}) }); history.pushState({}, '', `/t/${data.code}`); window.scrollTo(0, 0); receiveRoom(data); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  async function join() { const target = (code || codeInput).trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(target) || !name.trim()) { setError('Enter your name and a six character table code.'); return; } setLoading(true); setError(''); try { localStorage.setItem('opentaverns_name', name); const data = await post<RoomView>(`/api/tables/${target}/join`, { name, spectator }); history.pushState({}, '', `/t/${target}`); window.scrollTo(0, 0); receiveRoom(data); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  function send(action: Action | GridAction | BlackoutAction | TidecallAction | WerewolfAction | MosaicAction | WildwaysAction | ClockworkAction | StarloomAction | NightAction) { setError(''); const message: GameMessage = { type: 'GAME_ACTION', matchId: room?.matchId, id: actionId(), action, expectedRevision: room?.gameId === 'saigon-grid' || room?.gameId === 'blackout' || room?.gameId === 'tidecall' || room?.gameId === 'mosaic' || room?.gameId === 'wildways' || room?.gameId === 'clockwork-couriers' || room?.gameId === 'starloom' || room?.gameId === 'night-transit' ? room.game?.revision : undefined }; if (!transmit(socket.current, message)) pendingActions.current.push(message); }
  async function start() { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/start`, {})); } catch (e) { setError((e as Error).message); } }
  async function rematch() { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/rematch`, {})); } catch (e) { setError((e as Error).message); } }
  async function manageBot(replaceSeatId?: string) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/bots`, replaceSeatId ? { replaceSeatId } : {})); } catch (e) { setError((e as Error).message); } }
  async function configureNight(settings: NightSettings) {
    try { receiveRoom(await post<RoomView>(`/api/tables/${code}/setup`, settings)); }
    catch (e) { setError((e as Error).message); }
  }
  async function configureWerewolf(settings: WerewolfSettings) {
    receiveRoom(await post<RoomView>(`/api/tables/${code}/setup`, settings));
  }

  const retry = waitingRetry ? () => retryConnection.current() : undefined;
  const lobby = sharedLobbies && room && !room.game ? { preferences, connected, retry } : undefined;
  const recover = !connected && <ConnectionNotice preferences={preferences} retry={retry}/>;
  if (room) {
    const actions = { send, start, rematch, manageBot, error };
    if (lobby && room.gameId !== 'werewolf' && room.gameId !== 'night-transit') {
      return <ClubLobby {...lobby} room={room} error={error} start={start} manageBot={manageBot}/>;
    }

    return <>
      {!lobby && recover}
      {!lobby && room.isHost && room.hostOnly && <div className="host-only-banner" role="status">Hosting only · {room.hostName}. Players join on their own screens.</div>}
      <Suspense fallback={<div className="ot-loading" role="status">{lobbyText[preferences.locale].openingTable}</div>}>
        {room.gameId === 'night-transit' ? <NightTransit room={room} {...actions} configure={configureNight} clubLobby={lobby}/>
          : room.gameId === 'starloom' ? <Starloom room={room} {...actions}/>
          : room.gameId === 'clockwork-couriers' ? <ClockworkCouriers room={room} {...actions}/>
          : room.gameId === 'wildways' ? <Wildways room={room} {...actions}/>
          : room.gameId === 'mosaic' ? <Mosaic room={room} {...actions}/>
          : room.gameId === 'werewolf' ? <Werewolf room={room} {...actions} configure={configureWerewolf} clubLobby={lobby}/>
          : room.gameId === 'tidecall' ? <Tidecall room={room} {...actions}/>
          : room.gameId === 'blackout' ? <Blackout room={room} {...actions}/>
          : room.gameId === 'saigon-grid' ? <SaigonGrid room={room} {...actions}/>
          : <GameRoom room={room} {...actions}/>}
      </Suspense>
    </>;
  }
  if (deleted || (code && checkingInvitation)) {
    const text = lobbyText[preferences.locale];
    return <main className="club-surface club-table-status" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.locale}>
      {!deleted && waitingRetry && recover}
      <header className="club-masthead"><div className="club-header-inner"><ClubWordmark/></div></header>
      {deleted ? <section className="club-opening">
        <h1>{text.closed}</h1>
        <p>{text.removed}</p>
        <button type="button" className="club-button" onClick={() => { setDeleted(false); setError(''); }}>{text.back}</button>
      </section> : !waitingRetry && <p className="club-opening" role="status">{text.openingTable}</p>}
    </main>;
  }
  return <Home preferences={preferences} gameId={gameId} setGameId={setGameId} pacing={pacing} setPacing={setPacing} name={name} setName={setName} code={code || ''} codeInput={codeInput} setCodeInput={setCodeInput} spectator={spectator} setSpectator={setSpectator} hostOnly={hostOnly} setHostOnly={setHostOnly} loading={loading} error={error} create={create} join={join}/>;
}

createRoot(document.getElementById('root')!).render(location.pathname === '/manage' ? <Suspense fallback={<p className="ot-loading" role="status">Opening the host register…</p>}><ManageTables/></Suspense> : <App/>);
