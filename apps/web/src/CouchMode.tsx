import { useState } from 'react';
import { applyAction as applyCollector, createGame as createCollector, project as projectCollector, type Action as CollectorAction, type Game as CollectorGame } from '@opentaverns/collector';
import { applyAction as applyLabyrinth, createGame as createLabyrinth, project as projectLabyrinth, type Action as LabyrinthAction, type Game as LabyrinthGame } from '@opentaverns/labyrinth';
import { applyAction as applyDeepvault, createGame as createDeepvault, project as projectDeepvault, type Action as DeepvaultAction, type Game as DeepvaultGame } from '@opentaverns/deepvault';
import { applyAction as applyGuildforge, createGame as createGuildforge, project as projectGuildforge, type Action as GuildforgeAction, type Game as GuildforgeGame } from '@opentaverns/guildforge';
import { gameCatalog } from '@opentaverns/game-catalog';
import { CollectorBoard } from './Collector';
import { LabyrinthBoard } from './Labyrinth';
import { DeepvaultBoard } from './Deepvault';
import Guildforge from './Guildforge';
import { ClubPreferenceControls, ClubWordmark, useClubPreferences } from './ClubPreferences';
import type { RulesLocale } from './Rules';
import './catalogue.css';
import './couch-mode.css';

type CouchGameId = 'collector' | 'labyrinth' | 'deepvault' | 'guildforge';
const couchGameIds: readonly CouchGameId[] = ['collector', 'labyrinth', 'deepvault', 'guildforge'];

type CouchState =
  | { id: 'collector'; game: CollectorGame }
  | { id: 'labyrinth'; game: LabyrinthGame }
  | { id: 'deepvault'; game: DeepvaultGame }
  | { id: 'guildforge'; game: GuildforgeGame };

const copy: Record<RulesLocale, {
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
    intro: 'Play locally on one device with 2–4 players. Zero network calls and zero saved data — a privacy curtain hides hands between turns.',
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
    intro: 'Spielt lokal auf einem Gerät zu zweit bis viert. Ohne Netzwerk und ohne Speicherung – ein Sichtschutz trennt die Züge.',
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
    intro: 'Chơi trực tiếp trên một thiết bị cho 2–4 người. Không gọi mạng và không lưu dữ liệu — màn che giữ kín tay bài giữa các lượt.',
    back: 'Về kệ trò chơi',
    gameLabel: 'Chọn trò chơi',
    playersLabel: 'Số người',
    playerName: n => `Người chơi ${n}`,
    start: 'Bắt đầu chơi chung',
    passTitle: name => `Chuyển máy cho ${name}`,
    passHint: 'Các người chơi khác vui lòng không nhìn trước khi mở bài riêng.',
    reveal: 'Chạm để xem',
    newSetup: 'Đổi trò chơi / ghế',
    activeSeat: name => `Đang xem: ${name}`,
    roundOver: 'Ván đấu kết thúc — mọi người đều có thể xem bảng điểm.',
  },
};

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;

function nextSeat(state: CouchState): string | null {
  if (state.game.phase === 'GAME_OVER') return null;
  if (state.id === 'deepvault') {
    const waiting = state.game.players.find(p => p.inCave && p.pending === null);
    return waiting?.id ?? null;
  }
  return state.game.active;
}

function createCouchState(id: CouchGameId, names: string[], seed: number): CouchState {
  const seats = names.map((name, i) => ({ id: `seat-${i + 1}`, name: name.trim() || `Player ${i + 1}` }));
  if (id === 'collector') return { id, game: createCollector(seats, seed) };
  if (id === 'labyrinth') return { id, game: createLabyrinth(seats, seed) };
  if (id === 'deepvault') return { id, game: createDeepvault(seats, seed) };
  return { id, game: createGuildforge(seats, seed) };
}

export default function CouchMode({ initialLocale }: { initialLocale?: RulesLocale }) {
  const preferences = useClubPreferences(true, initialLocale);
  const { locale, afterHours } = preferences;
  const t = copy[locale];

  const [gameId, setGameId] = useState<CouchGameId>('collector');
  const [count, setCount] = useState(2);
  const [names, setNames] = useState<string[]>(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  const [match, setMatch] = useState<CouchState | null>(null);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const [error, setError] = useState('');

  const activeSeat = match ? nextSeat(match) : null;
  const over = match?.game.phase === 'GAME_OVER';
  const activeName = match && activeSeat ? match.game.players.find(p => p.id === activeSeat)?.name ?? activeSeat : '';
  const showCurtain = !!match && !over && activeSeat !== null && revealedFor !== activeSeat;

  function startMatch(nextId: CouchGameId = gameId) {
    const selectedNames = names.slice(0, count).map((n, i) => n.trim() || t.playerName(i + 1));
    setError('');
    setRevealedFor(null);
    setMatch(createCouchState(nextId, selectedNames, randomSeed()));
  }

  function applyMove(seatId: string, action: CollectorAction | LabyrinthAction | DeepvaultAction | GuildforgeAction) {
    if (!match) return;
    setError('');
    try {
      let next: CouchState;
      if (match.id === 'collector') next = { id: 'collector', game: applyCollector(match.game, seatId, action as CollectorAction) };
      else if (match.id === 'labyrinth') next = { id: 'labyrinth', game: applyLabyrinth(match.game, seatId, action as LabyrinthAction) };
      else if (match.id === 'deepvault') next = { id: 'deepvault', game: applyDeepvault(match.game, seatId, action as DeepvaultAction) };
      else next = { id: 'guildforge', game: applyGuildforge(match.game, seatId, action as GuildforgeAction) };
      const afterSeat = nextSeat(next);
      setMatch(next);
      if (afterSeat !== seatId) setRevealedFor(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action rejected.');
    }
  }

  return <main className="club-surface couch-page" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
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
            <select value={gameId} onChange={e => setGameId(e.currentTarget.value as CouchGameId)}>
              {couchGameIds.map(id => <option key={id} value={id}>{gameCatalog[id].name}</option>)}
            </select>
          </label>
          <label>
            {t.playersLabel}
            <select value={count} onChange={e => setCount(Number(e.currentTarget.value))}>
              {[2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <div className="couch-names">
            {Array.from({ length: count }, (_, i) => (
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
          {match.id === 'collector' && (
            <CollectorBoard
              game={projectCollector(match.game, over ? null : activeSeat)}
              selfId={over ? null : activeSeat}
              send={action => activeSeat && applyMove(activeSeat, action)}
              rematch={() => startMatch('collector')}
              error={error}
              isHost={true}
              locale={locale}
            />
          )}
          {match.id === 'labyrinth' && (
            <LabyrinthBoard
              game={projectLabyrinth(match.game, over ? null : activeSeat)}
              selfId={over ? null : activeSeat}
              send={action => activeSeat && applyMove(activeSeat, action)}
              rematch={() => startMatch('labyrinth')}
              error={error}
              isHost={true}
              locale={locale}
            />
          )}
          {match.id === 'deepvault' && (
            <DeepvaultBoard
              game={projectDeepvault(match.game, over ? null : activeSeat)}
              selfId={over ? null : activeSeat}
              send={action => activeSeat && applyMove(activeSeat, action)}
              rematch={() => startMatch('deepvault')}
              error={error}
              isHost={true}
              locale={locale}
            />
          )}
          {match.id === 'guildforge' && (
            <Guildforge
              room={{
                game: projectGuildforge(match.game, over ? null : activeSeat),
                self: over ? null : activeSeat,
                code: '',
                matchId: 'couch',
                spectator: over,
                isHost: true,
              }}
              send={action => activeSeat && applyMove(activeSeat, action)}
              rematch={() => startMatch('guildforge')}
              error={error}
            />
          )}
        </section>
      )}
    </div>
  </main>;
}
