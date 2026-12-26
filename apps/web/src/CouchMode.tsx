import { useState } from 'react';
import { applyAction as applyCollector, createGame as createCollector, project as projectCollector, type Action as CollectorAction, type Game as CollectorGame } from '@opentaverns/collector';
import { applyAction as applyLabyrinth, createGame as createLabyrinth, project as projectLabyrinth, type Action as LabyrinthAction, type Game as LabyrinthGame } from '@opentaverns/labyrinth';
import { applyAction as applyDeepvault, createGame as createDeepvault, project as projectDeepvault, type Action as DeepvaultAction, type Game as DeepvaultGame } from '@opentaverns/deepvault';
import { applyAction as applyGuildforge, createGame as createGuildforge, project as projectGuildforge, type Action as GuildforgeAction, type Game as GuildforgeGame } from '@opentaverns/guildforge';
import { applyAction as applyGildedBid, createGame as createGildedBid, project as projectGildedBid, type Action as GildedBidAction, type Game as GildedBidGame } from '@opentaverns/gilded-bid';
import { applyAction as applyCrownlands, createGame as createCrownlands, project as projectCrownlands, type Action as CrownlandsAction, type Game as CrownlandsGame } from '@opentaverns/crownlands';
import { applyAction as applyTelegraph, createGame as createTelegraph, project as projectTelegraph, type Action as TelegraphAction, type Game as TelegraphGame } from '@opentaverns/telegraph';
import { applyAction as applyInkRidge, createGame as createInkRidge, project as projectInkRidge, type Action as InkRidgeAction, type Game as InkRidgeGame } from '@opentaverns/ink-and-ridge';
import { applyAction as applyWatchtower, createGame as createWatchtower, project as projectWatchtower, type Action as WatchtowerAction, type Game as WatchtowerGame } from '@opentaverns/watchtower';
import { applyAction as applyMosaic, createGame as createMosaic, project as projectMosaic, type DraftAction as MosaicAction, type Game as MosaicGame } from '@opentaverns/mosaic';
import { applyAction as applyStarloom, createGame as createStarloom, project as projectStarloom, type Action as StarloomAction, type Game as StarloomGame } from '@opentaverns/starloom';
import { applyAction as applyRailwright, createGame as createRailwright, project as projectRailwright, type Action as RailwrightAction, type Game as RailwrightGame } from '@opentaverns/railwright';
import { applyAction as applyMillbrook, createGame as createMillbrook, project as projectMillbrook, type Action as MillbrookAction, type Game as MillbrookGame } from '@opentaverns/millbrook';
import { applyAction as applyMarketbell, createGame as createMarketbell, project as projectMarketbell, type Action as MarketbellAction, type Game as MarketbellGame } from '@opentaverns/marketbell';
import { applyAction as applyIronbridge, createGame as createIronbridge, project as projectIronbridge, type Action as IronbridgeAction, type Game as IronbridgeGame } from '@opentaverns/ironbridge';
import { applyAction as applyLanterns, createGame as createLanterns, project as projectLanterns, type Action as LanternsAction, type Game as LanternsGame } from '@opentaverns/lanterns';
import { applyAction as applyChalice, createGame as createChalice, project as projectChalice, type Action as ChaliceAction, type Game as ChaliceGame } from '@opentaverns/chalice';
import { applyAction as applyScriptorium, createGame as createScriptorium, project as projectScriptorium, type Action as ScriptoriumAction, type Game as ScriptoriumGame } from '@opentaverns/scriptorium';
import { applyAction as applyCourtyard, createGame as createCourtyard, project as projectCourtyard, type Action as CourtyardAction, type Game as CourtyardGame } from '@opentaverns/courtyard';
import { applyAction as applyCompass, createGame as createCompass, project as projectCompass, type Action as CompassAction, type Game as CompassGame } from '@opentaverns/compass';
import { applyAction as applyWildways, createGame as createWildways, project as projectWildways, type Action as WildwaysAction, type Game as WildwaysGame } from '@opentaverns/wildways';
import { applyAction as applyTidecall, createGame as createTidecall, project as projectTidecall, type Action as TidecallAction, type Game as TidecallGame } from '@opentaverns/tidecall';
import { applyAction as applySaigonGrid, createGame as createSaigonGrid, project as projectSaigonGrid, type Action as SaigonGridAction, type Game as SaigonGridGame } from '@opentaverns/saigon-grid';
import { gameCatalog } from '@opentaverns/game-catalog';
import { CollectorBoard } from './Collector';
import { LabyrinthBoard } from './Labyrinth';
import { DeepvaultBoard } from './Deepvault';
import Guildforge from './Guildforge';
import { GildedBidBoard } from './GildedBid';
import { CrownlandsBoard } from './Crownlands';
import { TelegraphBoard } from './Telegraph';
import { InkAndRidgeBoard } from './InkAndRidge';
import { WatchtowerBoard } from './Watchtower';
import Mosaic from './Mosaic';
import Starloom from './Starloom';
import { RailwrightBoard } from './Railwright';
import { MillbrookBoard } from './Millbrook';
import { MarketbellBoard } from './Marketbell';
import { IronbridgeBoard } from './Ironbridge';
import { LanternsBoard } from './Lanterns';
import { ChaliceBoard } from './Chalice';
import { ScriptoriumBoard } from './Scriptorium';
import { CourtyardBoard } from './Courtyard';
import { CompassBoard } from './Compass';
import Wildways from './Wildways';
import Tidecall from './Tidecall';
import SaigonGrid from './SaigonGrid';
import { ClubPreferenceControls, ClubWordmark, useClubPreferences } from './ClubPreferences';
import type { RulesLocale } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import './catalogue.css';
import './couch-mode.css';

export const couchGameIds = [
  'collector', 'labyrinth', 'deepvault', 'guildforge',
  'gilded-bid', 'crownlands', 'telegraph', 'ink-and-ridge',
  'watchtower', 'mosaic', 'starloom', 'railwright', 'millbrook', 'marketbell', 'ironbridge',
  'lanterns', 'wildways', 'tidecall', 'saigon-grid', 'chalice', 'scriptorium', 'courtyard', 'compass',
] as const;
export type CouchGameId = typeof couchGameIds[number];

type CouchState =
  | { id: 'collector'; game: CollectorGame }
  | { id: 'labyrinth'; game: LabyrinthGame }
  | { id: 'deepvault'; game: DeepvaultGame }
  | { id: 'guildforge'; game: GuildforgeGame }
  | { id: 'gilded-bid'; game: GildedBidGame }
  | { id: 'crownlands'; game: CrownlandsGame }
  | { id: 'telegraph'; game: TelegraphGame }
  | { id: 'ink-and-ridge'; game: InkRidgeGame }
  | { id: 'watchtower'; game: WatchtowerGame }
  | { id: 'mosaic'; game: MosaicGame }
  | { id: 'starloom'; game: StarloomGame }
  | { id: 'railwright'; game: RailwrightGame }
  | { id: 'millbrook'; game: MillbrookGame }
  | { id: 'marketbell'; game: MarketbellGame }
  | { id: 'ironbridge'; game: IronbridgeGame }
  | { id: 'lanterns'; game: LanternsGame }
  | { id: 'wildways'; game: WildwaysGame }
  | { id: 'tidecall'; game: TidecallGame }
  | { id: 'saigon-grid'; game: SaigonGridGame }
  | { id: 'chalice'; game: ChaliceGame }
  | { id: 'scriptorium'; game: ScriptoriumGame }
  | { id: 'courtyard'; game: CourtyardGame }
  | { id: 'compass'; game: CompassGame };

type AnyCouchAction =
  | CollectorAction | LabyrinthAction | DeepvaultAction | GuildforgeAction
  | GildedBidAction | CrownlandsAction | TelegraphAction | InkRidgeAction
  | WatchtowerAction | MosaicAction | StarloomAction | RailwrightAction | MillbrookAction | MarketbellAction | IronbridgeAction
  | LanternsAction | WildwaysAction | TidecallAction | SaigonGridAction | ChaliceAction | ScriptoriumAction | CourtyardAction | CompassAction;

const copy: Record<SupportedLocale, {
  title: string;
  intro: string;
  back: string;
  gameLabel: string;
  playersLabel: string;
  playerName: (n: number) => string;
  start: string;
  passTitle: (name: string) => string;
  passHint: string;
  reveal: string;
  newSetup: string;
  activeSeat: (name: string) => string;
  roundOver: string;
}> = {
  en: {
    title: 'Pass & play (Couch Mode)',
    intro: 'Play 23 games locally on one device. Zero network calls and zero saved data — a privacy curtain hides hands and bids between turns.',
    back: 'Game shelf',
    gameLabel: 'Choose a game',
    playersLabel: 'Players',
    playerName: n => `Player ${n}`,
    start: 'Start pass & play',
    passTitle: name => `Pass device to ${name}`,
    passHint: 'Make sure other players look away before revealing this seat’s private view.',
    reveal: 'Tap to reveal',
    newSetup: 'Change game / seats',
    activeSeat: name => `Viewing as ${name}`,
    roundOver: 'Match complete — all seats may view the final standings.',
  },
  de: {
    title: 'Gemeinsam am Gerät',
    intro: 'Spielt 23 Spiele lokal auf einem Gerät. Ohne Netzwerk und ohne Speicherung – ein Sichtschutz trennt die Züge.',
    back: 'Zur Spieleauswahl',
    gameLabel: 'Spiel wählen',
    playersLabel: 'Personen',
    playerName: n => `Person ${n}`,
    start: 'Partie starten',
    passTitle: name => `Gerät an ${name} geben`,
    passHint: 'Alle anderen kurz wegschauen, bevor die geheime Ansicht geöffnet wird.',
    reveal: 'Antippen zum Aufdecken',
    newSetup: 'Spiel / Plätze ändern',
    activeSeat: name => `Ansicht: ${name}`,
    roundOver: 'Partie beendet – alle dürfen das Ergebnis sehen.',
  },
  vi: {
    title: 'Chơi chung một máy',
    intro: 'Chơi 23 trò chơi trực tiếp trên một thiết bị. Không gọi mạng và không lưu dữ liệu — màn che giữ kín tay bài giữa các lượt.',
    back: 'Về kệ trò chơi',
    gameLabel: 'Chọn trò chơi',
    playersLabel: 'Số người',
    playerName: n => `Người chơi ${n}`,
    start: 'Bắt đầu chơi chung',
    passTitle: name => `Chuyển máy cho ${name}`,
    passHint: 'Các người chơi khác vui lòng không nhìn trước khi mở góc nhìn riêng.',
    reveal: 'Chạm để xem',
    newSetup: 'Đổi trò chơi / ghế',
    activeSeat: name => `Đang xem: ${name}`,
    roundOver: 'Ván đấu kết thúc — mọi người đều có thể xem bảng điểm.',
  },
  fr: {
    title: 'Sur un appareil (Mode salon)',
    intro: 'Jouez à 23 jeux en local sur un seul appareil. Sans réseau ni sauvegarde — un écran cache les mains et mises entre les tours.',
    back: 'Bibliothèque',
    gameLabel: 'Choisir un jeu',
    playersLabel: 'Joueurs',
    playerName: n => `Joueur ${n}`,
    start: 'Lancer la partie',
    passTitle: name => `Passez l’appareil à ${name}`,
    passHint: 'Assurez-vous que les autres détournent le regard avant d’afficher cette vue privée.',
    reveal: 'Toucher pour révéler',
    newSetup: 'Changer de jeu / places',
    activeSeat: name => `Vue de ${name}`,
    roundOver: 'Partie terminée — tout le monde peut voir le classement.',
  },
  es: {
    title: 'Un dispositivo (Modo sofá)',
    intro: 'Juega 23 títulos localmente en un dispositivo. Sin red ni datos guardados — una cortina oculta manos y pujas entre turnos.',
    back: 'Estantería',
    gameLabel: 'Elegir juego',
    playersLabel: 'Jugadores',
    playerName: n => `Jugador ${n}`,
    start: 'Iniciar partida',
    passTitle: name => `Pasa el dispositivo a ${name}`,
    passHint: 'Asegúrate de que los demás no miren antes de mostrar esta vista privada.',
    reveal: 'Toca para revelar',
    newSetup: 'Cambiar juego / plazas',
    activeSeat: name => `Viendo como ${name}`,
    roundOver: 'Partida terminada — todos pueden ver la clasificación.',
  },
};

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;

function seatBounds(id: CouchGameId): [number, number] {
  const { minPlayers, maxPlayers } = gameCatalog[id];
  return [minPlayers, Math.min(maxPlayers, 6)];
}

function nextSeat(state: CouchState): string | null {
  if (state.game.phase === 'GAME_OVER' || state.game.phase === 'MATCH_OVER') return null;
  if (state.id === 'deepvault') {
    return state.game.players.find(p => p.inCave && p.pending === null)?.id ?? null;
  }
  if (state.id === 'gilded-bid') {
    return state.game.players.find(p => p.pendingBid === null)?.id ?? null;
  }
  if (state.id === 'ink-and-ridge') {
    return state.game.players.find(p => p.pending === null)?.id ?? null;
  }
  if (state.id === 'marketbell') {
    return state.game.players.find(p => p.pendingOrder === null)?.id ?? null;
  }
  if (state.id === 'tidecall') {
    const g = state.game;
    if (g.phase === 'FORECAST_REQUIRED') return g.players.find(p => p.forecast === null)?.id ?? null;
    if (g.phase === 'COMPASS_REQUIRED') return g.players.find(p => p.compassDecision === null && !p.compassUsed)?.id ?? null;
    if (g.phase === 'TRICK_PLAY') return g.trick.current ?? null;
    return g.players[0]?.id ?? null;
  }
  if (state.id === 'saigon-grid') {
    const g = state.game;
    if (g.trade && g.phase !== 'AUCTION') return g.trade.to;
    if (g.phase === 'AUCTION' && g.auction) return g.auction.active.find(id => id !== g.auction!.leader) ?? g.active;
    return g.active;
  }
  return state.game.active;
}

function createCouchState(id: CouchGameId, names: string[], seed: number): CouchState {
  const seats = names.map((name, i) => ({ id: `seat-${i + 1}`, name: name.trim() || `Player ${i + 1}` }));
  switch (id) {
    case 'collector': return { id, game: createCollector(seats, seed) };
    case 'labyrinth': return { id, game: createLabyrinth(seats, seed) };
    case 'deepvault': return { id, game: createDeepvault(seats, seed) };
    case 'guildforge': return { id, game: createGuildforge(seats, seed) };
    case 'gilded-bid': return { id, game: createGildedBid(seats, seed) };
    case 'crownlands': return { id, game: createCrownlands(seats, seed) };
    case 'telegraph': return { id, game: createTelegraph(seats, seed) };
    case 'ink-and-ridge': return { id, game: createInkRidge(seats, seed) };
    case 'watchtower': return { id, game: createWatchtower(seats, seed) };
    case 'mosaic': return { id, game: createMosaic(seats, seed) };
    case 'starloom': return { id, game: createStarloom(seats, seed) };
    case 'railwright': return { id, game: createRailwright(seats, seed) };
    case 'millbrook': return { id, game: createMillbrook(seats, seed) };
    case 'marketbell': return { id, game: createMarketbell(seats, seed) };
    case 'ironbridge': return { id, game: createIronbridge(seats, seed) };
    case 'lanterns': return { id, game: createLanterns(seats, seed) };
    case 'wildways': return { id, game: createWildways(seats, seed) };
    case 'tidecall': return { id, game: createTidecall(seats, seed, 'RELAXED') };
    case 'saigon-grid': return { id, game: createSaigonGrid(seats, seed) };
    case 'chalice': return { id, game: createChalice(seats, seed) };
    case 'scriptorium': return { id, game: createScriptorium(seats, seed) };
    case 'courtyard': return { id, game: createCourtyard(seats, seed) };
    case 'compass': return { id, game: createCompass(seats, seed) };
  }
}

export default function CouchMode({ initialLocale }: { initialLocale?: RulesLocale }) {
  const preferences = useClubPreferences(true, initialLocale);
  const { locale, uiLocale, afterHours } = preferences;
  const t = copy[uiLocale];

  const [gameId, setGameId] = useState<CouchGameId>('collector');
  const [count, setCount] = useState(2);
  const [names, setNames] = useState<string[]>(['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6']);
  const [match, setMatch] = useState<CouchState | null>(null);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [minP, maxP] = seatBounds(gameId);
  const playerOptions = Array.from({ length: maxP - minP + 1 }, (_, i) => minP + i);
  const safeCount = Math.max(minP, Math.min(maxP, count));
  const activeSeat = match ? nextSeat(match) : null;
  const over = match?.game.phase === 'GAME_OVER' || match?.game.phase === 'MATCH_OVER';
  const activeName = match && activeSeat ? match.game.players.find(p => p.id === activeSeat)?.name ?? activeSeat : '';
  const showCurtain = !!match && !over && activeSeat !== null && revealedFor !== activeSeat && safeCount > 1;

  function startMatch(nextId: CouchGameId = gameId) {
    const [nextMin, nextMax] = seatBounds(nextId);
    const useCount = Math.max(nextMin, Math.min(nextMax, count));
    const selectedNames = names.slice(0, useCount).map((n, i) => n.trim() || t.playerName(i + 1));
    setError('');
    setRevealedFor(null);
    setMatch(createCouchState(nextId, selectedNames, randomSeed()));
  }

  function applyMove(seatId: string, action: AnyCouchAction) {
    if (!match) return;
    setError('');
    try {
      let next: CouchState;
      switch (match.id) {
        case 'collector': next = { id: 'collector', game: applyCollector(match.game, seatId, action as CollectorAction) }; break;
        case 'labyrinth': next = { id: 'labyrinth', game: applyLabyrinth(match.game, seatId, action as LabyrinthAction) }; break;
        case 'deepvault': next = { id: 'deepvault', game: applyDeepvault(match.game, seatId, action as DeepvaultAction) }; break;
        case 'guildforge': next = { id: 'guildforge', game: applyGuildforge(match.game, seatId, action as GuildforgeAction) }; break;
        case 'gilded-bid': next = { id: 'gilded-bid', game: applyGildedBid(match.game, seatId, action as GildedBidAction) }; break;
        case 'crownlands': next = { id: 'crownlands', game: applyCrownlands(match.game, seatId, action as CrownlandsAction) }; break;
        case 'telegraph': next = { id: 'telegraph', game: applyTelegraph(match.game, seatId, action as TelegraphAction) }; break;
        case 'ink-and-ridge': next = { id: 'ink-and-ridge', game: applyInkRidge(match.game, seatId, action as InkRidgeAction) }; break;
        case 'watchtower': next = { id: 'watchtower', game: applyWatchtower(match.game, seatId, action as WatchtowerAction) }; break;
        case 'mosaic': next = { id: 'mosaic', game: applyMosaic(match.game, seatId, action as MosaicAction) }; break;
        case 'starloom': next = { id: 'starloom', game: applyStarloom(match.game, seatId, action as StarloomAction) }; break;
        case 'railwright': next = { id: 'railwright', game: applyRailwright(match.game, seatId, action as RailwrightAction) }; break;
        case 'millbrook': next = { id: 'millbrook', game: applyMillbrook(match.game, seatId, action as MillbrookAction) }; break;
        case 'marketbell': next = { id: 'marketbell', game: applyMarketbell(match.game, seatId, action as MarketbellAction) }; break;
        case 'ironbridge': next = { id: 'ironbridge', game: applyIronbridge(match.game, seatId, action as IronbridgeAction) }; break;
        case 'lanterns': next = { id: 'lanterns', game: applyLanterns(match.game, seatId, action as LanternsAction) }; break;
        case 'wildways': next = { id: 'wildways', game: applyWildways(match.game, seatId, action as WildwaysAction) }; break;
        case 'tidecall': next = { id: 'tidecall', game: applyTidecall(match.game, seatId, action as TidecallAction) }; break;
        case 'saigon-grid': next = { id: 'saigon-grid', game: applySaigonGrid(match.game, seatId, action as SaigonGridAction) }; break;
        case 'chalice': next = { id: 'chalice', game: applyChalice(match.game, seatId, action as ChaliceAction) }; break;
        case 'scriptorium': next = { id: 'scriptorium', game: applyScriptorium(match.game, seatId, action as ScriptoriumAction) }; break;
        case 'courtyard': next = { id: 'courtyard', game: applyCourtyard(match.game, seatId, action as CourtyardAction) }; break;
        case 'compass': next = { id: 'compass', game: applyCompass(match.game, seatId, action as CompassAction) }; break;
      }
      const afterSeat = nextSeat(next);
      setMatch(next);
      if (afterSeat !== seatId) setRevealedFor(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action rejected.');
    }
  }

  const fakeSeats = match ? match.game.players.map(p => ({ id: p.id, name: p.name, connected: true, bot: false })) : [];

  return <main className="club-surface couch-page" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={uiLocale}>
    <header className="club-masthead">
      <div className="club-header-inner">
        <ClubWordmark />
        <nav>
          <a href="/">{t.back}</a>
          <ClubPreferenceControls preferences={preferences} />
        </nav>
      </div>
    </header>

    <div className="couch-shell">
      <div className="couch-head">
        <div>
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
        </div>
        {match && (
          <button type="button" className="couch-btn" onClick={() => { setMatch(null); setRevealedFor(null); setError(''); }}>
            {t.newSetup}
          </button>
        )}
      </div>

      {!match ? (
        <form className="couch-setup" onSubmit={e => { e.preventDefault(); startMatch(); }}>
          <label>
            {t.gameLabel}
            <select value={gameId} onChange={e => {
              const nextId = e.currentTarget.value as CouchGameId;
              const [lo, hi] = seatBounds(nextId);
              setGameId(nextId);
              setCount(cur => Math.max(lo, Math.min(hi, cur)));
            }}>
              {couchGameIds.map(id => <option key={id} value={id}>{gameCatalog[id].name}</option>)}
            </select>
          </label>
          <label>
            {t.playersLabel}
            <select value={safeCount} onChange={e => setCount(Number(e.currentTarget.value))}>
              {playerOptions.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <div className="couch-names">
            {Array.from({ length: safeCount }, (_, i) => (
              <label key={i}>
                {t.playerName(i + 1)}
                <input
                  value={names[i] ?? ''}
                  maxLength={24}
                  onChange={e => {
                    const value = e.currentTarget.value;
                    setNames(cur => cur.map((item, idx) => idx === i ? value : item));
                  }}
                />
              </label>
            ))}
          </div>
          <button type="submit" className="club-primary">{t.start}</button>
        </form>
      ) : showCurtain ? (
        <section className="couch-curtain" role="region" aria-label={t.passTitle(activeName)}>
          <h2>{t.passTitle(activeName)}</h2>
          <p>{t.passHint}</p>
          <button type="button" className="club-primary couch-reveal" onClick={() => setRevealedFor(activeSeat)}>
            {t.reveal}
          </button>
        </section>
      ) : (
        <section className="couch-stage">
          <p className="couch-seat-banner" role="status">
            {over ? t.roundOver : t.activeSeat(activeName)}
          </p>
          {match.id === 'collector' && <CollectorBoard game={projectCollector(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('collector')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'labyrinth' && <LabyrinthBoard game={projectLabyrinth(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('labyrinth')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'deepvault' && <DeepvaultBoard game={projectDeepvault(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('deepvault')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'gilded-bid' && <GildedBidBoard game={projectGildedBid(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('gilded-bid')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'crownlands' && <CrownlandsBoard game={projectCrownlands(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('crownlands')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'telegraph' && <TelegraphBoard game={projectTelegraph(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('telegraph')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'ink-and-ridge' && <InkAndRidgeBoard game={projectInkRidge(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('ink-and-ridge')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'watchtower' && <WatchtowerBoard game={projectWatchtower(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('watchtower')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'railwright' && <RailwrightBoard game={projectRailwright(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('railwright')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'millbrook' && <MillbrookBoard game={projectMillbrook(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('millbrook')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'marketbell' && <MarketbellBoard game={projectMarketbell(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('marketbell')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'ironbridge' && <IronbridgeBoard game={projectIronbridge(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('ironbridge')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'lanterns' && <LanternsBoard game={projectLanterns(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('lanterns')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'chalice' && <ChaliceBoard game={projectChalice(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('chalice')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'scriptorium' && <ScriptoriumBoard game={projectScriptorium(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('scriptorium')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'courtyard' && <CourtyardBoard game={projectCourtyard(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('courtyard')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'compass' && <CompassBoard game={projectCompass(match.game, over ? null : activeSeat)} selfId={over ? null : activeSeat} send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('compass')} error={error} isHost={true} locale={uiLocale} />}
          {match.id === 'wildways' && (
            <Wildways
              room={{ partyId: undefined, matchId: 'couch', code: 'COUCH', gameId: 'wildways', inviteUrl: '', host: 'seat-1', hostName: fakeSeats[0]?.name ?? '', hostOnly: false, isHost: true, self: over ? null : activeSeat, spectator: over, seats: fakeSeats, game: projectWildways(match.game), deadlineAt: null }}
              send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('wildways')} error={error} practiceLocale={locale}
            />
          )}
          {match.id === 'tidecall' && (
            <Tidecall
              skipStorage={true}
              room={{ partyId: undefined, matchId: 'couch', code: 'COUCH', inviteUrl: '', host: 'seat-1', hostName: fakeSeats[0]?.name ?? '', hostOnly: false, isHost: true, self: over ? null : activeSeat, seats: fakeSeats, game: projectTidecall(match.game, over ? null : activeSeat), deadlineAt: null }}
              connected={true} send={a => activeSeat && applyMove(activeSeat, a)} start={() => {}} rematch={() => startMatch('tidecall')} manageBot={() => {}} error={error}
            />
          )}
          {match.id === 'saigon-grid' && (
            <SaigonGrid
              room={{ partyId: undefined, matchId: 'couch', code: 'COUCH', inviteUrl: '', gameId: 'saigon-grid', host: 'seat-1', hostName: fakeSeats[0]?.name ?? '', hostOnly: false, isHost: true, self: over ? null : activeSeat, spectator: over, seats: fakeSeats, game: projectSaigonGrid(match.game) }}
              connected={true} send={a => activeSeat && applyMove(activeSeat, a)} start={() => {}} manageBot={async () => {}} error={error}
            />
          )}
          {match.id === 'guildforge' && (
            <Guildforge
              room={{ game: projectGuildforge(match.game, over ? null : activeSeat), self: over ? null : activeSeat, code: '', matchId: 'couch', spectator: over, isHost: true }}
              send={a => activeSeat && applyMove(activeSeat, a)} rematch={() => startMatch('guildforge')} error={error}
            />
          )}
          {match.id === 'mosaic' && (
            <Mosaic
              skipStorage={true}
              room={{ code: 'COUCH', matchId: 'couch', inviteUrl: '', host: 'seat-1', hostName: fakeSeats[0]?.name ?? '', hostOnly: false, isHost: true, self: over ? null : activeSeat, seats: fakeSeats, game: projectMosaic(match.game), deadlineAt: null }}
              send={a => activeSeat && applyMove(activeSeat, a)} start={() => {}} rematch={() => startMatch('mosaic')} manageBot={() => {}} error={error}
            />
          )}
          {match.id === 'starloom' && (
            <Starloom
              room={{ code: 'COUCH', matchId: 'couch', inviteUrl: '', host: 'seat-1', isHost: true, self: over ? null : activeSeat, spectator: over, seats: fakeSeats, game: projectStarloom(match.game), deadlineAt: null }}
              send={a => activeSeat && applyMove(activeSeat, a)} start={() => {}} rematch={() => startMatch('starloom')} manageBot={() => {}} error={error}
            />
          )}
        </section>
      )}
    </div>
  </main>;
}
