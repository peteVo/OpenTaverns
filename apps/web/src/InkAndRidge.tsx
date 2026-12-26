import type { Action, Terrain, View } from '@opentaverns/ink-and-ridge/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { inkRidgeText } from './ink-and-ridge-text';
import './ink-and-ridge.css';

const glyphs: Record<Terrain, string> = { forest: '▲', river: '≈', ridge: '∧', village: '⌂' };

export function InkAndRidgeBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = inkRidgeText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const ownPlayer = own ? game.players.find(p => p.id === own.id) : null;
  const over = game.phase === 'GAME_OVER';
  const canMark = !!own && own.pending === null && !over;

  function mark(row: number, col: number) {
    if (!canMark) return;
    playCue('click');
    send({ type: 'MARK', row, col, revision: game.stepRevision });
  }

  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="ir-board">
    <div className="ir-status">
      <strong>{t.round} {game.round} / {game.maxRounds}</strong>
      {!over && <span className="ir-flip" data-terrain={game.currentTerrain}>
        {t.draw}: <strong>{glyphs[game.currentTerrain]} {t.terrains[game.currentTerrain]}</strong>
      </span>}
    </div>
    <p className="ir-summary">{game.lastSummary}</p>
    {error && <p className="ir-error" role="alert">{error}</p>}

    <div className="ir-charters" role="region" aria-label={t.chartersLabel}>
      <strong>{t.chartersLabel}:</strong>
      {game.activeCharters.map(ch => <span key={ch} className="ir-charter">{t.charters[ch]}</span>)}
    </div>

    {over && (
      <div className="ir-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
        {isHost && rematch && <button type="button" className="ir-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    {ownPlayer ? (
      <section aria-label={t.yourSheet} className="ir-sheet-wrap">
        <div className="ir-sheet-head">
          <h2>{t.yourSheet}</h2>
          <span>{ownPlayer.score} {t.score}</span>
        </div>
        {own?.pending && !over && <p className="ir-summary" role="status">{t.locked}</p>}
        <div className="ir-grid">
          {ownPlayer.grid.map((row, r) => row.map((cell, c) => {
            const isPending = own?.pending?.row === r && own?.pending?.col === c;
            const shown = cell ?? (isPending ? game.currentTerrain : null);
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className="ir-cell"
                data-terrain={shown ?? 'empty'}
                data-pending={isPending}
                disabled={!canMark || cell !== null}
                aria-label={`${r + 1},${c + 1} ${shown ? t.terrains[shown] : t.emptyCell}`}
                onClick={() => mark(r, c)}
              >
                <span aria-hidden="true">{shown ? glyphs[shown] : '·'}</span>
                <small>{shown ? t.terrains[shown] : t.emptyCell}</small>
              </button>
            );
          }))}
        </div>
      </section>
    ) : <p className="ir-summary">{t.spectator}</p>}

    <section aria-label={t.standings} className="ir-standings">
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => (
          <li key={p.id}>
            <strong>{p.name}</strong>
            <span>{p.score} {t.score} · {!over && (p.locked ? '✓' : t.waiting)}</span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function InkAndRidge({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const t = inkRidgeText[preferences.uiLocale];
  return <main className="ir" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="ir-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M3 18l5-9 4 6 4-8 5 11H3z"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="ink-and-ridge" locale={preferences.uiLocale} className="ir-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? (
      <InkAndRidgeBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} />
    ) : <p role="status">{t.waiting}</p>}
  </main>;
}
