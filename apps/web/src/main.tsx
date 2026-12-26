import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { partyInboxBuild, usePartyInboxAccess } from './party-inbox-preview';
import { asyncMosaicBuild, useAsyncMosaicAccess } from './async-mosaic-preview';
import { mosaicReplayBuild, useMosaicReplayAccess } from './mosaic-replay-preview';
import { starloomHistoryBuild, useStarloomHistoryAccess, starloomHistoryLabel } from './starloom-history-preview';
import { wildwaysHistoryBuild, useWildwaysHistoryAccess, wildwaysHistoryLabel } from './wildways-history-preview';
import { clockworkHistoryBuild, useClockworkHistoryAccess, clockworkHistoryLabel } from './clockwork-history-preview';
import { nightTransitHistoryBuild, useNightTransitHistoryAccess } from './night-transit-history-preview';
import { useNewGamesAccess } from './new-games-preview';
import type { Action as CipherAction, View as CipherView } from '@opentaverns/cipher/client';
import type { Action as GuildforgeAction, View as GuildforgeView } from '@opentaverns/guildforge/client';
import type { ComponentType } from 'react';
import { gameCatalog, gameIds, isNewGame, type GameId } from '@opentaverns/game-catalog';
import type { Action, View } from '@opentaverns/hearthlands/client';
import type { Action as GridAction, View as GridView } from '@opentaverns/saigon-grid/client';
import type { Action as BlackoutAction, View as BlackoutView } from '@opentaverns/blackout/client';
import type { Action as TidecallAction, View as TidecallView } from '@opentaverns/tidecall/client';
import type { DraftAction as MosaicAction, View as MosaicView } from '@opentaverns/mosaic/client';
import type { Action as NightAction, View as NightView, Settings as NightSettings } from '@opentaverns/night-transit/client';
import type { Action as StarloomAction, View as StarloomView } from '@opentaverns/starloom/client';
import type { Action as ClockworkAction, View as ClockworkView } from '@opentaverns/clockwork-couriers/client';
import type { Action as WildwaysAction, View as WildwaysView } from '@opentaverns/wildways/client';
import type { Action as WerewolfAction, View as WerewolfView, Settings as WerewolfSettings } from '@opentaverns/werewolf/client';
import './style.css';
import './platform.css';
import './print.css';
import Home from './Home';
import { ClubLobby, ConnectionNotice } from './ClubLobby';
import { ClubWordmark, useClubPreferences } from './ClubPreferences';
import { lobbyText } from './lobby-text';
import { gameNightEnabled, gameNightLabel, gameNightReturn } from './game-night-preview';
import { archiveEnabled } from './archive-flags';
import { gameRenderers, resolveLearningRoute, standardGameIds } from './game-registry';
import { isViewerTurn } from './turn-alert';
import { playCue } from './sound';
import { learningDisabled, werewolfTutorialEnabled } from './tutorials/preview-flags';

const ownAudioGames = new Set([
  'mosaic', 'guildforge', 'collector', 'labyrinth', 'deepvault',
  'watchtower', 'ink-and-ridge', 'gilded-bid', 'crownlands', 'telegraph',
  'railwright', 'millbrook', 'marketbell', 'ironbridge', 'lanterns', 'chalice', 'scriptorium', 'courtyard', 'beacon', 'compass',
]);

const sharedLobbies = import.meta.env.VITE_LEGACY_LOBBIES !== '1';

const {
  hearthlands: Hearthlands,
  'saigon-grid': SaigonGrid,
  blackout: Blackout,
  mosaic: Mosaic,
  cipher: Cipher,
  guildforge: Guildforge,
  'night-transit': NightTransit,
  starloom: Starloom,
  'clockwork-couriers': ClockworkCouriers,
  wildways: Wildways,
  werewolf: Werewolf,
  tidecall: Tidecall,
} = gameRenderers;
const ManageTables = lazy(() => import('./ManageTables'));
const LocalArchive = archiveEnabled ? lazy(() => import('./Archive')) : null;
const SharedReplay = archiveEnabled ? lazy(() => import('./SharedReplay')) : null;
const CouchMode = lazy(() => import('./CouchMode'));
const TvDisplay = lazy(() => import('./TvDisplay'));
const PartyInbox = partyInboxBuild ? lazy(() => import('./PartyInbox')) : null;
function PartyInboxRoute({partyId}:{partyId:string}){
  const allowed=usePartyInboxAccess();
  const {locale}=useClubPreferences();
  if(allowed&&PartyInbox)return <PartyInbox partyId={partyId}/>;
  return <main className="club-surface" lang={locale}><p role="status">{allowed===null?lobbyText[locale].openingTable:{en:'The party inbox is unavailable.',de:'Das Postfach ist nicht verfügbar.',vi:'Hộp thư của nhóm không khả dụng.'}[locale]}</p><a href={`/game-night/${partyId}`}>{gameNightReturn[locale]}</a></main>;
}
const AsyncMosaicQueue = asyncMosaicBuild ? lazy(() => import('./AsyncMosaicQueue')) : null;
function AsyncMosaicQueueRoute(){
  const allowed=useAsyncMosaicAccess();
  const {locale}=useClubPreferences();
  if(allowed&&AsyncMosaicQueue)return <AsyncMosaicQueue/>;
  return <main className="club-surface" lang={locale}><p role="status">{allowed===null?lobbyText[locale].openingTable:{en:'Async Mosaic is unavailable.',de:'Asynchrones Mosaic ist nicht verfügbar.',vi:'Không thể mở Mosaic theo lượt.'}[locale]}</p><a href="/">{lobbyText[locale].back}</a></main>;
}
const AsyncMosaic = asyncMosaicBuild ? lazy(() => import('./AsyncMosaic')) : null;
function AsyncMosaicRoute({partyId}:{partyId:string}){
  const allowed=useAsyncMosaicAccess();
  const {locale}=useClubPreferences();
  if(allowed&&AsyncMosaic)return <AsyncMosaic partyId={partyId}/>;
  return <main className="club-surface" lang={locale}><p role="status">{allowed===null?lobbyText[locale].openingTable:{en:'Mosaic by turns is unavailable.',de:'Diese Mosaic-Vorschau ist nicht verfügbar.',vi:'Bản chơi Mosaic theo lượt không khả dụng.'}[locale]}</p><a href={`/game-night/${partyId}`}>{gameNightReturn[locale]}</a></main>;
}
const MosaicHistory = mosaicReplayBuild ? lazy(() => import('./MosaicHistory')) : null;
function MosaicReplayRoute({partyId}:{partyId:string}){
  const allowed=useMosaicReplayAccess();
  const {locale}=useClubPreferences();
  if(allowed&&MosaicHistory)return <MosaicHistory partyId={partyId}/>;
  return <main className="club-surface" lang={locale}><p role="status">{allowed===null?lobbyText[locale].openingTable:{en:'Mosaic replay is unavailable.',de:'Die Mosaic-Wiederholung ist nicht verfügbar.',vi:'Không thể xem lại ván Mosaic.'}[locale]}</p><a href={`/game-night/${partyId}`}>{gameNightReturn[locale]}</a></main>;
}
const NightTransitHistory = nightTransitHistoryBuild ? lazy(() => import('./NightTransitHistory')) : null;
function NightTransitHistoryRoute({partyId}:{partyId:string}){
  const allowed=useNightTransitHistoryAccess();
  const {locale}=useClubPreferences();
  if(allowed&&NightTransitHistory)return <NightTransitHistory partyId={partyId}/>;
  return <main className="club-surface" lang={locale}><p role="status">{allowed===null?lobbyText[locale].openingTable:{en:'Night Transit history is unavailable.',de:'Der Night-Transit-Verlauf ist nicht verfügbar.',vi:'Lịch sử Night Transit không khả dụng.'}[locale]}</p><a href={`/game-night/${partyId}`}>{gameNightReturn[locale]}</a></main>;
}
const StarloomHistory = starloomHistoryBuild ? lazy(() => import('./StarloomHistory')) : null;
const WildwaysHistory = wildwaysHistoryBuild ? lazy(() => import('./WildwaysHistory')) : null;
const ClockworkHistory = clockworkHistoryBuild ? lazy(() => import('./ClockworkHistory')) : null;
function HistoryRouteFallback({ title, allowed, partyId }: { title: string; allowed: boolean | null; partyId: string }) {
  const { locale } = useClubPreferences();
  return <main className="club-surface" lang={locale}><h1>{title}</h1><p role="status">{allowed === null ? lobbyText[locale].openingTable :
    { en: 'This replay is unavailable.', de: 'Diese Wiederholung ist nicht verfügbar.', vi: 'Không thể mở bản ghi này.' }[locale]}</p><a href={`/game-night/${partyId}`}>{gameNightReturn[locale]}</a></main>;
}
function StarloomHistoryRoute({partyId}:{partyId:string}){
  const allowed=useStarloomHistoryAccess();
  const {locale}=useClubPreferences();
  if(allowed&&StarloomHistory)return <StarloomHistory key={partyId} partyId={partyId}/>;
  return <HistoryRouteFallback title={starloomHistoryLabel[locale]} allowed={allowed} partyId={partyId}/>;
}
function WildwaysHistoryRoute({partyId}:{partyId:string}){
  const allowed=useWildwaysHistoryAccess();
  const {locale}=useClubPreferences();
  if(allowed&&WildwaysHistory)return <WildwaysHistory key={partyId} partyId={partyId}/>;
  return <HistoryRouteFallback title={wildwaysHistoryLabel[locale]} allowed={allowed} partyId={partyId}/>;
}
function ClockworkHistoryRoute({partyId}:{partyId:string}){
  const allowed=useClockworkHistoryAccess();
  const {locale}=useClubPreferences();
  if(allowed&&ClockworkHistory)return <ClockworkHistory key={partyId} partyId={partyId}/>;
  return <HistoryRouteFallback title={clockworkHistoryLabel[locale]} allowed={allowed} partyId={partyId}/>;
}
const GameNight = gameNightEnabled ? lazy(() => import('./GameNight')) : null;
const Lesson = resolveLearningRoute(location.pathname);
type TableReaction = { id: string; seatName: string; kind: 'thinking' | 'nice' | 'ready' | 'gg'; at: number };
type RoomBase = { matchId: string; code: string; inviteUrl: string; partyId?: string; presetId?: string; cipherCustomWordCount?: number; botDifficulty?: 'casual' | 'standard'; paused?: boolean; nudge?: { seq: number; at: number }; reactions?: TableReaction[]; host: string; hostName: string; hostOnly: boolean; isHost: boolean; self: string | null; spectator: boolean; seats: { id: string; name: string; connected: boolean; bot: boolean; hasHuman?: boolean }[] };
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
type CipherRoom = RoomBase & {gameId:'cipher';game:CipherView|null;deadlineAt:number|null;cipherReplayAvailable?:true};
type GuildforgeRoom = RoomBase & {gameId:'guildforge';game:GuildforgeView|null;deadlineAt:number|null;guildforgeReplayAvailable?:true};
type StandardGameRoom = RoomBase & { gameId: Exclude<GameId, 'hearthlands' | 'saigon-grid' | 'blackout' | 'tidecall' | 'werewolf' | 'mosaic' | 'wildways' | 'clockwork-couriers' | 'starloom' | 'night-transit' | 'cipher' | 'guildforge'>; game: { revision: number } | null; deadlineAt: number | null };
type RoomView = CipherRoom | GuildforgeRoom | StandardGameRoom | NightRoomView | StarloomRoomView | ClockworkRoomView | WildwaysRoomView | MosaicRoomView | WerewolfRoomView | HearthRoomView | GridRoomView | BlackoutRoomView | TidecallRoomView;
type GameMessage = { type: 'GAME_ACTION'; id: string; matchId?: string; expectedRevision?: number; action: Action | GridAction | BlackoutAction | TidecallAction | WerewolfAction | MosaicAction | WildwaysAction | ClockworkAction | StarloomAction | CipherAction | GuildforgeAction | NightAction | Record<string, unknown> };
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
function App() {
  const preferences = useClubPreferences();
  const previewAccess = useNewGamesAccess();
  const [checkingInvitation, setCheckingInvitation] = useState(() => !!roomFromPath());
  const [waitingRetry, setWaitingRetry] = useState(false);
  const [recoveringInvitation, setRecoveringInvitation] = useState(false);
  const [reconnectingSocket, setReconnectingSocket] = useState(false);
  const retryConnection = useRef<() => void>(() => {});
  const [room, setRoom] = useState<RoomView | null>(null);
  function receiveRoom(incoming: RoomView) {
    setRoom(current => {
      if (current?.code === incoming.code && current.matchId === incoming.matchId) {
        const sameViewer = current.self === incoming.self && current.spectator === incoming.spectator;
        const currRev = (current.game as { revision?: number } | null)?.revision;
        const nextRev = (incoming.game as { revision?: number } | null)?.revision;
        if (sameViewer && current.gameId === incoming.gameId && (current.gameId === 'cipher' || current.gameId === 'guildforge' || standardGameIds.has(current.gameId))) {
          if (current.game && (!incoming.game || (currRev !== undefined && nextRev !== undefined && currRev > nextRev))) {
            return { ...incoming, game: current.game, deadlineAt: (current as { deadlineAt: number | null }).deadlineAt } as RoomView;
          }
        }
        if (current.gameId === incoming.gameId && current.game && incoming.game && ['wildways', 'starloom', 'clockwork-couriers'].includes(current.gameId) && currRev !== undefined && nextRev !== undefined && currRev > nextRev) {
          return { ...incoming, game: current.game, deadlineAt: (current as { deadlineAt: number | null }).deadlineAt } as RoomView;
        }
        if (current.gameId === 'night-transit' && incoming.gameId === 'night-transit' && current.game && incoming.game && (current.game.revision > incoming.game.revision || current.game.revision === incoming.game.revision && (current.game.team?.revision ?? 0) > (incoming.game.team?.revision ?? 0))) return { ...incoming, game: current.game, deadlineAt: current.deadlineAt };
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
  const [postGamePick, setPostGamePick] = useState<GameId>('hearthlands');
  const socket = useRef<WebSocket | null>(null);
  const pendingActions = useRef<GameMessage[]>([]);
  const prevTurnRef = useRef(false);
  const prevNudgeRef = useRef(0);
  const [nudgePulse, setNudgePulse] = useState(false);
  const [tvMode, setTvMode] = useState(() => new URLSearchParams(location.search).get('display') === 'tv');
  const [connected, setConnected] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const code = room?.code || roomFromPath();
  const myTurn = !!room && !room.spectator && !!room.game && isViewerTurn(room.gameId, room.game, room.self);
  useEffect(() => {
    document.title = myTurn ? `● ${lobbyText[preferences.uiLocale].yourTurn} — OpenTaverns` : 'OpenTaverns';
    if (myTurn && !prevTurnRef.current) playCue('turn');
    prevTurnRef.current = myTurn;
    return () => { document.title = 'OpenTaverns'; };
  }, [myTurn, preferences.uiLocale]);
  useEffect(() => {
    const seq = room?.nudge?.seq ?? 0;
    if (seq > prevNudgeRef.current && prevNudgeRef.current !== 0 && myTurn) {
      playCue('turn');
      setNudgePulse(true);
      const timer = setTimeout(() => setNudgePulse(false), 1800);
      prevNudgeRef.current = seq;
      return () => clearTimeout(timer);
    }
    prevNudgeRef.current = seq;
  }, [room?.nudge?.seq, myTurn]);
  useEffect(() => { const followHistory = () => location.reload(); window.addEventListener('popstate', followHistory); return () => window.removeEventListener('popstate', followHistory); }, []);
  useEffect(() => {
    if (!code) return;
    setConnected(false);
    setWaitingRetry(false);
    setRecoveringInvitation(false);
    setReconnectingSocket(false);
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
        setReconnectingSocket(false);
        setError('');
      };
      ws.onmessage = event => {
        if (stopped) return;
        const data = JSON.parse(event.data);
        if (data.type === 'PARTY_TABLE_CANCELED' && gameNightEnabled && /^[a-f0-9]{48}$/.test(data.partyId)) {
          stopped = true;
          ws.close();
          location.replace(`/game-night/${data.partyId}`);
        } else if (data.type === 'TABLE_DELETED' || data.type === 'PARTY_TABLE_CANCELED') {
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
        setReconnectingSocket(true);
        retryLater(connect);
      };
      ws.onerror = () => ws.close();
    }

    async function restoreRoom() {
      try {
        const data = await api<RoomView>(`/api/tables/${code}`);
        if (stopped) return;
        setCheckingInvitation(false);
        setRecoveringInvitation(false);
        receiveRoom(data);
        // A newly restored viewer gets a fresh effect before opening the socket.
        if (room?.self === data.self && room?.spectator === data.spectator) connect();
      } catch (error) {
        // An HTTP client error includes the normal case of an invitation with no seat yet.
        if (stopped) return;
        if (!(error instanceof ApiResponseError) || error.status >= 500) {
          if (!room) setRecoveringInvitation(true);
          retryLater(restoreRoom);
        } else {
          setCheckingInvitation(false);
          setRecoveringInvitation(false);
        }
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
  async function create() { if (isNewGame(gameId) && !previewAccess) return; if (!name.trim()) { setError('Enter a display name.'); return; } setLoading(true); setError(''); try { localStorage.setItem('opentaverns_name', name); const data = await post<RoomView>('/api/tables', { name, gameId, hostOnly, ...(gameId === 'cipher' ? {cipherLocale: preferences.locale} : {}), ...(gameCatalog[gameId].pacing ? { pacing } : {}) }); history.pushState({}, '', `/t/${data.code}`); window.scrollTo(0, 0); receiveRoom(data); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  async function join() { const target = (code || codeInput).trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(target) || !name.trim()) { setError('Enter your name and a six character table code.'); return; } setLoading(true); setError(''); try { localStorage.setItem('opentaverns_name', name); const data = await post<RoomView>(`/api/tables/${target}/join`, { name, spectator }); history.pushState({}, '', `/t/${target}`); window.scrollTo(0, 0); receiveRoom(data); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  function send(action: GameMessage['action']) {
    if (room && !ownAudioGames.has(room.gameId)) playCue('click');
    setError('');
    const message: GameMessage = { type: 'GAME_ACTION', matchId: room?.matchId, id: actionId(), action, expectedRevision: room && room.gameId !== 'hearthlands' ? room.game?.revision : undefined };
    if (!transmit(socket.current, message)) pendingActions.current.push(message);
  }
  async function start() { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/start`, {})); } catch (e) { setError((e as Error).message); } }
  async function rematch() { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/rematch`, {})); } catch (e) { setError((e as Error).message); } }
  async function manageBot(replaceSeatId?: string, difficulty?: 'casual' | 'standard') { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/bots`, { ...(replaceSeatId ? { replaceSeatId } : {}), ...(difficulty ? { difficulty } : {}) })); } catch (e) { setError((e as Error).message); } }
  async function kickSeat(seatId: string) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/kick`, { seatId })); } catch (e) { setError((e as Error).message); } }
  async function switchGame(nextGameId: GameId) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/switch`, { gameId: nextGameId })); } catch (e) { setError((e as Error).message); } }
  async function selectPreset(presetId: string) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/preset`, { presetId })); } catch (e) { setError((e as Error).message); } }
  async function saveCustomWords(customWords: string[] | null) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/setup`, { customWords })); } catch (e) { setError((e as Error).message); } }
  async function togglePause() { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/pause`, {})); } catch (e) { setError((e as Error).message); } }
  async function sendNudge() { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/nudge`, {})); } catch (e) { setError((e as Error).message); } }
  async function setSeatBot(seatId: string, bot: boolean) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/seat-bot`, { seatId, bot })); } catch (e) { setError((e as Error).message); } }
  async function sendReaction(kind: TableReaction['kind']) { try { receiveRoom(await post<RoomView>(`/api/tables/${code}/react`, { kind })); } catch (e) { setError((e as Error).message); } }
  async function configureNight(settings: NightSettings) {
    try { receiveRoom(await post<RoomView>(`/api/tables/${code}/setup`, settings)); }
    catch (e) { setError((e as Error).message); }
  }
  async function configureWerewolf(settings: WerewolfSettings) {
    receiveRoom(await post<RoomView>(`/api/tables/${code}/setup`, settings));
  }

  const retry = waitingRetry ? () => retryConnection.current() : undefined;
  const lobby = room && !room.game && (sharedLobbies || room.partyId || isNewGame(room.gameId)) ? { preferences, connected, retry } : undefined;
  const activeRetry = !!room?.game && reconnectingSocket;
  const recover = !connected && <ConnectionNotice preferences={preferences}
    retry={activeRetry ? () => retryConnection.current() : retry} retrying={activeRetry && !waitingRetry}/>;
  if (room) {
    if (isNewGame(room.gameId) && !previewAccess) return <main className="club-surface" lang={preferences.locale}><p role="status">{previewAccess === null ? lobbyText[preferences.locale].openingTable : {en:'This game is unavailable.',de:'Dieses Spiel ist nicht verfügbar.',vi:'Trò chơi này không khả dụng.'}[preferences.locale]}</p><a href="/">{lobbyText[preferences.locale].back}</a></main>;
    const actions = { send, start, rematch, manageBot, error };
    if (lobby && room.gameId !== 'werewolf' && room.gameId !== 'night-transit') {
      return <ClubLobby {...lobby} room={room} error={error} start={start} manageBot={manageBot} kickSeat={kickSeat} switchGame={switchGame} selectPreset={selectPreset} saveCustomWords={saveCustomWords}/>;
    }

    const matchOver = !!room.game && 'phase' in room.game && (room.game.phase === 'GAME_OVER' || room.game.phase === 'MATCH_OVER');
    const t = lobbyText[preferences.uiLocale];
    const botToggleSeats = room.isHost && !room.partyId && !matchOver && gameCatalog[room.gameId].botTakeover
      ? room.seats.filter(s => s.id !== room.host && (!s.bot || s.hasHuman)) : [];
    const activeReactions = room.reactions ?? [];
    const canTv = room.hostOnly || room.spectator;
    const exitTv = () => {
      setTvMode(false);
      const nextUrl = new URL(location.href);
      if (nextUrl.searchParams.has('display')) {
        nextUrl.searchParams.delete('display');
        history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
      }
    };
    if (tvMode && canTv && room.game) {
      return (
        <Suspense fallback={<div className="ot-loading" role="status">{t.openingTable}</div>}>
          <TvDisplay room={{ ...room, game: room.game as unknown as Record<string, unknown> }} preferences={preferences} onExit={exitTv}/>
        </Suspense>
      );
    }
    return <>
      {!lobby && recover}
      {room.paused && (
        <div className="club-surface club-pause-banner" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale} role="status">
          {t.pausedBanner}
        </div>
      )}
      {myTurn && !room.paused && (
        <div className={`club-surface club-turn-banner${nudgePulse ? ' is-nudged' : ''}`} data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale} role="status">
          ● {t.yourTurn}
        </div>
      )}
      {room.game && !matchOver && (room.isHost || !room.spectator) && (
        <div className="club-surface club-table-bar" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
          {room.isHost && (
            <div className="club-table-bar-group">
              <button type="button" className="club-button club-bar-btn" onClick={() => void togglePause()}>
                {room.paused ? t.resume : t.pause}
              </button>
              <button type="button" className="club-button club-bar-btn" disabled={!!room.paused} onClick={() => void sendNudge()}>
                {t.nudge}
              </button>
              {botToggleSeats.length > 0 && (
                <details className="club-seat-bot-menu">
                  <summary className="club-button club-bar-btn">{t.botControl}</summary>
                  <div className="club-seat-bot-list">
                    {botToggleSeats.map(s => (
                      <button key={s.id} type="button" className="club-button club-bar-btn" onClick={() => void setSeatBot(s.id, !s.bot)}>
                        {s.bot ? t.returnSeat(s.name) : t.handToBot(s.name)}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
          {(!room.spectator || room.isHost) && (
            <div className="club-table-bar-group" role="group" aria-label={t.reactLabel}>
              {(['thinking', 'nice', 'ready', 'gg'] as const).map(kind => (
                <button key={kind} type="button" className="club-button club-bar-btn club-react-btn" onClick={() => void sendReaction(kind)}>
                  {t.reactions[kind]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {activeReactions.length > 0 && (
        <div className="club-surface club-reaction-strip" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale} role="status" aria-live="polite">
          {activeReactions.map(r => (
            <span key={r.id} className="club-reaction-chip"><strong>{r.seatName}</strong>: {t.reactions[r.kind]}</span>
          ))}
        </div>
      )}
      {room.isHost && !room.partyId && matchOver && (
        <div className="club-surface club-postgame-switch" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
          <label>{lobbyText[preferences.uiLocale].playAnother}
            <select className="club-button club-inline-select" value={postGamePick} onChange={e => setPostGamePick(e.currentTarget.value as GameId)}>
              {gameIds.map(id => <option key={id} value={id}>{gameCatalog[id].name}</option>)}
            </select>
          </label>
          <button type="button" className="club-button" onClick={() => void switchGame(postGamePick)}>{lobbyText[preferences.uiLocale].switchAction}</button>
        </div>
      )}
      {gameNightEnabled && room.game && room.partyId && <nav className="club-surface club-match-party" lang={preferences.locale} aria-label={gameNightLabel[preferences.locale]}
        data-theme={preferences.afterHours ? 'after-hours' : 'daylight'}>
        <a className="club-button club-party-link" href={`/game-night/${room.partyId}`}>{gameNightReturn[preferences.locale]}</a>
      </nav>}
      {!lobby && room.isHost && room.hostOnly && (
        <div className="host-only-banner" role="status">
          Hosting only · {room.hostName}. Players join on their own screens.{' '}
          {room.game && <button type="button" className="club-button club-bar-btn" onClick={() => setTvMode(true)}>{t.tvView}</button>}
        </div>
      )}
      {!lobby && room.spectator && !room.hostOnly && room.game && (
        <div className="club-surface club-table-bar" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
          <button type="button" className="club-button club-bar-btn" onClick={() => setTvMode(true)}>{t.tvView}</button>
        </div>
      )}
      <Suspense fallback={<div className="ot-loading" role="status">{lobbyText[preferences.locale].openingTable}</div>}>
        {room.gameId === 'cipher' ? Cipher && <Cipher room={room} {...actions}/>
          : room.gameId === 'guildforge' ? Guildforge && <Guildforge room={room} {...actions}/>
          : standardGameIds.has(room.gameId) ? (() => {
            const Renderer = gameRenderers[room.gameId] as ComponentType<{ room: RoomView; send: typeof send; rematch: () => void; error: string }> | null;
            return Renderer ? <Renderer room={room} send={send} rematch={rematch} error={error}/> : null;
          })()
          : room.gameId === 'night-transit' ? <NightTransit room={room} {...actions} configure={configureNight} clubLobby={lobby}/>
          : room.gameId === 'starloom' ? <Starloom room={room} {...actions}/>
          : room.gameId === 'clockwork-couriers' ? <ClockworkCouriers room={room} {...actions}/>
          : room.gameId === 'wildways' ? <Wildways room={room} {...actions}/>
          : room.gameId === 'mosaic' ? <Mosaic room={room} {...actions}/>
          : room.gameId === 'werewolf' ? <Werewolf room={room} connected={connected} {...actions} configure={configureWerewolf} clubLobby={lobby}/>
          : room.gameId === 'tidecall' ? <Tidecall room={room} connected={connected} {...actions}/>
          : room.gameId === 'blackout' ? <Blackout room={room} {...actions}/>
          : room.gameId === 'saigon-grid' ? <SaigonGrid room={room} connected={connected} {...actions}/>
          : room.gameId === 'hearthlands' ? <Hearthlands room={room} connected={connected} {...actions}/>
          : null}
      </Suspense>
    </>;
  }
  if (deleted || (code && checkingInvitation)) {
    const text = lobbyText[preferences.locale];
    return <main className="club-surface club-table-status" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.locale}>
      {!deleted && recoveringInvitation && <ConnectionNotice preferences={preferences}
        retry={() => retryConnection.current()} retrying={!waitingRetry}/>}
      <header className="club-masthead"><div className="club-header-inner"><ClubWordmark/></div></header>
      {deleted ? <section className="club-opening">
        <h1>{text.closed}</h1>
        <p>{text.removed}</p>
        <button type="button" className="club-button" onClick={() => { setDeleted(false); setError(''); }}>{text.back}</button>
      </section> : !recoveringInvitation && <p className="club-opening" role="status">{text.openingTable}</p>}
    </main>;
  }
  return <Home previewAccess={previewAccess === true} preferences={preferences} gameId={gameId} setGameId={setGameId} pacing={pacing} setPacing={setPacing} name={name} setName={setName} code={code || ''} codeInput={codeInput} setCodeInput={setCodeInput} spectator={spectator} setSpectator={setSpectator} hostOnly={hostOnly} setHostOnly={setHostOnly} loading={loading} error={error} create={create} join={join}/>;
}

const lessonLanguage = new URLSearchParams(location.search).get('lang');
const lessonLocale = lessonLanguage === 'de' || lessonLanguage === 'vi' ? lessonLanguage : 'en';
const lessonOpening = { en: 'Opening the lesson…', de: 'Die Lektion wird geöffnet…', vi: 'Đang mở bài học…' };
const werewolfPracticeCopy = {
  en: { title: 'Werewolf solo practice is unavailable', body: 'Werewolf depends on live group deduction and spoken accusations rather than deterministic solo bots. Play the guided Werewolf lesson or host a live table of 8–18 players.', learn: 'Learn Werewolf', shelf: 'Back to game shelf' },
  de: { title: 'Keine Werwolf-Soloübung verfügbar', body: 'Werwolf lebt von echter Gruppen-Deduktion und offenen Diskussionen statt vorgefertigter Bots. Nutze die geführte Lektion oder eröffne einen Live-Tisch für 8–18 Personen.', learn: 'Werwolf lernen', shelf: 'Zurück zum Spieleregal' },
  vi: { title: 'Không có chế độ tập chơi Ma Sói một mình', body: 'Ma Sói dựa vào suy luận và tranh luận trực tiếp giữa người chơi thay vì máy đơn lẻ. Hãy mở bài học hướng dẫn hoặc tạo bàn chơi trực tiếp cho 8–18 người.', learn: 'Học chơi Ma Sói', shelf: 'Quay lại kệ trò chơi' },
};
function WerewolfPracticeNotice({ initialLocale }: { initialLocale: 'en' | 'de' | 'vi' }) {
  const { afterHours, locale } = useClubPreferences(true, initialLocale);
  const copy = werewolfPracticeCopy[locale];
  return <main className="club-surface club-table-status" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    <header className="club-masthead"><div className="club-header-inner"><ClubWordmark/></div></header>
    <section className="club-opening">
      <h1>{copy.title}</h1>
      <p>{copy.body}</p>
      <p className="club-table-actions">{werewolfTutorialEnabled && <a className="club-button" href={`/learn/werewolf?lang=${locale}`}>{copy.learn}</a>} <a className="club-button" href="/">{copy.shelf}</a></p>
    </section>
  </main>;
}

const inboxPartyId=location.pathname.match(/^\/party-inbox\/([a-f0-9]{48})$/)?.[1];
const asyncPartyId=location.pathname.match(/^\/async-mosaic\/([a-f0-9]{48})$/)?.[1];
const replayPartyId=location.pathname.match(/^\/mosaic-history\/([a-f0-9]{48})$/)?.[1];
const starloomHistoryPartyId = location.pathname.match(/^\/starloom-history\/([a-f0-9]{48})$/)?.[1];
const wildwaysHistoryPartyId = location.pathname.match(/^\/wildways-history\/([a-f0-9]{48})$/)?.[1];
const clockworkHistoryPartyId = location.pathname.match(/^\/clockwork-history\/([a-f0-9]{48})$/)?.[1];
const nightHistoryPartyId=location.pathname.match(/^\/night-transit-history\/([a-f0-9]{48})$/)?.[1];
const sharedReplayId=location.pathname.match(/^\/replay\/shared\/([a-f0-9]{32})$/)?.[1];
createRoot(document.getElementById('root')!).render(
  location.pathname === '/manage' ? <Suspense fallback={<p className="ot-loading" role="status">Opening the host register…</p>}><ManageTables/></Suspense>
    : LocalArchive && location.pathname === '/archive' ? <Suspense fallback={<p className="ot-loading" role="status">Opening archive…</p>}><LocalArchive/></Suspense>
    : location.pathname === '/couch' ? <Suspense fallback={<p className="ot-loading" role="status" lang={lessonLocale}>{lessonOpening[lessonLocale]}</p>}><CouchMode initialLocale={lessonLanguage === 'de' || lessonLanguage === 'vi' ? lessonLanguage : undefined}/></Suspense>
    : SharedReplay && sharedReplayId ? <Suspense fallback={<p className="ot-loading" role="status">Opening shared recap…</p>}><SharedReplay shareId={sharedReplayId}/></Suspense>
    : PartyInbox && inboxPartyId ? <Suspense><PartyInboxRoute partyId={inboxPartyId}/></Suspense>
    : AsyncMosaicQueue && location.pathname==='/async-mosaic-queue' ? <Suspense><AsyncMosaicQueueRoute/></Suspense>
    : AsyncMosaic && asyncPartyId ? <Suspense><AsyncMosaicRoute partyId={asyncPartyId}/></Suspense>
    : MosaicHistory && replayPartyId ? <Suspense><MosaicReplayRoute partyId={replayPartyId}/></Suspense>
    : StarloomHistory && starloomHistoryPartyId ? <Suspense><StarloomHistoryRoute partyId={starloomHistoryPartyId}/></Suspense>
    : WildwaysHistory && wildwaysHistoryPartyId ? <Suspense><WildwaysHistoryRoute partyId={wildwaysHistoryPartyId}/></Suspense>
    : ClockworkHistory && clockworkHistoryPartyId ? <Suspense><ClockworkHistoryRoute partyId={clockworkHistoryPartyId}/></Suspense>
    : NightTransitHistory && nightHistoryPartyId ? <Suspense><NightTransitHistoryRoute partyId={nightHistoryPartyId}/></Suspense>
    : GameNight && /^\/game-night(?:\/[a-f0-9]{48})?$/.test(location.pathname) ? <Suspense><GameNight/></Suspense>
    : Lesson ? <Suspense fallback={<p className="ot-loading" role="status" lang={lessonLocale}>{lessonOpening[lessonLocale]}</p>}><Lesson initialLocale={lessonLocale}/></Suspense>
    : !learningDisabled && location.pathname === '/practice/werewolf' ? <WerewolfPracticeNotice initialLocale={lessonLocale}/>
    : <App/>
);
