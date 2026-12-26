import { gameCatalog, type GameId } from '@opentaverns/game-catalog';
import { QRCodeSVG } from 'qrcode.react';
import { CatalogueArt } from './CatalogueArt';
import { ClubPreferenceControls, ClubWordmark, type ClubPreferences } from './ClubPreferences';
import { lobbyText } from './lobby-text';
import './tv-display.css';

type TvSeat = { id: string; name: string; connected: boolean; bot: boolean };
type TvReaction = { id: string; seatName: string; kind: 'thinking' | 'nice' | 'ready' | 'gg'; at: number };

type TvProps = {
  room: {
    gameId: GameId;
    code: string;
    inviteUrl: string;
    hostName: string;
    paused?: boolean;
    seats: TvSeat[];
    reactions?: TvReaction[];
    game: Record<string, unknown> | null;
  };
  preferences: ClubPreferences;
  onExit: () => void;
};

type PublicPlayerRow = { id: string; name: string; score: number | null; active: boolean; connected: boolean; bot: boolean };

function extractActiveId(game: Record<string, unknown> | null): string | null {
  if (!game) return null;
  if (typeof game.active === 'string') return game.active;
  if (typeof game.activePlayer === 'string') return game.activePlayer;
  if (typeof game.current === 'string') return game.current;
  if (typeof game.currentPlayer === 'string') return game.currentPlayer;
  if (typeof game.activeId === 'string') return game.activeId;
  return null;
}

function extractPlayers(seats: TvSeat[], game: Record<string, unknown> | null): PublicPlayerRow[] {
  const activeId = extractActiveId(game);
  const gamePlayers = Array.isArray(game?.players) ? (game!.players as Record<string, unknown>[]) : [];
  return seats.map(seat => {
    const gp = gamePlayers.find(p => p.id === seat.id);
    const rawScore = gp?.score ?? gp?.points ?? gp?.vp ?? gp?.gold ?? gp?.coins;
    const score = typeof rawScore === 'number' && Number.isFinite(rawScore) ? rawScore : null;
    return { id: seat.id, name: seat.name, score, active: seat.id === activeId, connected: seat.connected, bot: seat.bot };
  });
}

function extractPhaseLabel(game: Record<string, unknown> | null): string {
  if (!game) return 'Lobby';
  const phase = typeof game.phase === 'string' ? game.phase.toLowerCase().replaceAll('_', ' ') : 'Live';
  const round = typeof game.round === 'number' ? ` · Round ${game.round}` : typeof game.turn === 'number' ? ` · Turn ${game.turn}` : '';
  return `${phase}${round}`;
}

export default function TvDisplay({ room, preferences, onExit }: TvProps) {
  const t = lobbyText[preferences.uiLocale];
  const meta = gameCatalog[room.gameId];
  const rows = extractPlayers(room.seats, room.game);
  const activeRow = rows.find(r => r.active);
  const ranked = [...rows].sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.name.localeCompare(b.name));
  const hasScores = rows.some(r => r.score !== null);
  const reactions = room.reactions ?? [];

  return (
    <main className="club-surface tv-display" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
      <header className="tv-header">
        <ClubWordmark />
        <div className="tv-header-actions">
          <ClubPreferenceControls preferences={preferences} />
          <button type="button" className="club-button" onClick={onExit}>{t.exitTv}</button>
        </div>
      </header>

      <div className="tv-layout">
        <section className="tv-stage">
          <div className="tv-title-row">
            <div className="tv-cover" data-game={room.gameId}><CatalogueArt game={room.gameId} /></div>
            <div>
              <h1 className="tv-game-title">{meta.name}</h1>
              <p className="tv-phase">{extractPhaseLabel(room.game)}</p>
            </div>
          </div>

          {room.paused && (
            <div className="tv-pause-notice" role="status">{t.pausedBanner}</div>
          )}

          {activeRow && !room.paused && (
            <div className="tv-spotlight" role="status">
              <span className="tv-spotlight-label">{t.yourTurn.replace(/^It’s your turn$/, 'Active turn')}</span>
              <strong className="tv-spotlight-name">{activeRow.name}</strong>
            </div>
          )}

          <ol className="tv-roster" role="list">
            {(hasScores ? ranked : rows).map(row => (
              <li key={row.id} className={row.active ? 'is-active' : undefined}>
                <span className="tv-seat-name">{row.name}</span>
                <span className="tv-seat-meta">
                  {row.bot ? t.bot : row.connected ? t.connected : t.away}
                </span>
                {hasScores && <strong className="tv-seat-score">{row.score ?? '—'}</strong>}
              </li>
            ))}
          </ol>

          {reactions.length > 0 && (
            <div className="tv-reactions" role="status" aria-live="polite">
              {reactions.map(r => (
                <span key={r.id} className="tv-reaction-pill"><strong>{r.seatName}</strong>: {t.reactions[r.kind]}</span>
              ))}
            </div>
          )}
        </section>

        <aside className="tv-qr-panel" aria-label={t.invite}>
          <p className="tv-table-code">{t.table} <code>{room.code}</code></p>
          <div className="tv-qr-box">
            <QRCodeSVG value={room.inviteUrl} size={184} marginSize={3} title={t.scanned} />
          </div>
          <code className="tv-invite-url">{room.inviteUrl}</code>
        </aside>
      </div>
    </main>
  );
}
