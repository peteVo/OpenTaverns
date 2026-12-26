import { useState } from 'react';
import type { Action, SignalType, View } from '@opentaverns/telegraph/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { telegraphText } from './telegraph-text';
import './telegraph.css';

const glyphs: Record<SignalType, string> = { dot: '●', dash: '▬', pulse: '◈', relay: '▲' };

export function TelegraphBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = telegraphText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  function onTileClick(r: number, c: number) {
    if (!myTurn) return;
    if (!selected) {
      setSelected([r, c]);
      return;
    }
    const [r1, c1] = selected;
    if (r1 === r && c1 === c) {
      setSelected(null);
      return;
    }
    if (Math.abs(r1 - r) + Math.abs(c1 - c) === 1) {
      playCue('click');
      setSelected(null);
      send({ type: 'SWAP', r1, c1, r2: r, c2: c, revision: game.revision });
    } else {
      setSelected([r, c]);
    }
  }

  return <section className="tg-board">
    <div className="tg-status">
      <strong>{t.round} {game.round} / {game.maxRounds} · {t.turn}: {activeName} ({t.target}: {game.targetScore})</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="tg-error" role="alert">{error}</p>}

    {over && (
      <div className="tg-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
        {isHost && rematch && <button type="button" className="tg-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    {own ? (
      <section className="tg-panel" aria-label={t.handLabel}>
        <h2>{t.handLabel}</h2>
        <div className="tg-patterns">
          {own.hand.map(card => (
            <div key={card.id} className="tg-pattern">
              <span className="tg-pattern-glyph" aria-hidden="true">{glyphs[card.signal]}</span>
              <div>
                <strong>{t.signals[card.signal]}</strong>
                <div className="tg-muted">{t.shapes[card.shape]}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    ) : <p className="tg-muted">{t.spectator}</p>}

    <section className="tg-panel" aria-label={t.boardLabel}>
      <h2>{t.boardLabel}</h2>
      <p className="tg-muted">{myTurn ? t.swapHint : over ? '' : t.waiting}</p>
      <div className="tg-grid">
        {game.board.map((row, r) => row.map((sig, c) => {
          const isSel = selected?.[0] === r && selected[1] === c;
          return (
            <button
              key={`${r}-${c}`}
              type="button"
              className="tg-cell"
              data-selected={isSel}
              aria-pressed={isSel}
              aria-label={`${t.signals[sig]} (${r + 1},${c + 1})`}
              disabled={!myTurn}
              onClick={() => onTileClick(r, c)}
            >
              <span aria-hidden="true">{glyphs[sig]}</span>
              <span>{t.signals[sig]}</span>
            </button>
          );
        }))}
      </div>
      {selected && <button type="button" className="tg-btn" onClick={() => setSelected(null)}>{t.swapReset}</button>}

      <h3>{t.rotateLabel}</h3>
      <div className="tg-rot-grid">
        {[0, 1, 2].map(r => [0, 1, 2].map(c => (
          <button
            key={`rot-${r}-${c}`}
            type="button"
            className="tg-btn"
            disabled={!myTurn}
            onClick={() => {
              playCue('click');
              setSelected(null);
              send({ type: 'ROTATE', row: r, col: c, revision: game.revision });
            }}
          >
            ↻ {r + 1},{c + 1}
          </button>
        )))}
      </div>
    </section>

    <section className="tg-panel tg-standings" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => (
          <li key={p.id}>
            <div><strong>{p.name}</strong> · {p.handCount} {t.patterns}</div>
            <span>{p.score} / {game.targetScore} {t.score}</span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Telegraph({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const t = telegraphText[preferences.uiLocale];
  return <main className="tg" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="tg-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M4 12h4l2-5 4 10 2-5h4"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="telegraph" locale={preferences.uiLocale} className="tg-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? (
      <TelegraphBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} />
    ) : <p role="status">{t.waiting}</p>}
  </main>;
}
