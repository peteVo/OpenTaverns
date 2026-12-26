import { useState } from 'react';
import { GRID_SIZE, canPlaceTile, rotateShape, type Action, type CellKind, type Rotation, type View } from '@opentaverns/courtyard/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import type { SupportedLocale } from './i18n/registry';
import { RulesButton } from './Rules';
import { playCue } from './sound';
import { courtyardText } from './courtyard-text';
import './courtyard.css';

const glyph: Record<CellKind, string> = { stone: 'S', blossom: 'B', fountain: 'F' };

export function CourtyardBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = courtyardText[locale];
  const own = game.self?.id === selfId ? game.players.find(p => p.id === selfId) : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const [offerIdx, setOfferIdx] = useState(0);
  const [rotation, setRotation] = useState<Rotation>(0);
  const [pebbleMode, setPebbleMode] = useState(false);
  const safeOffer = game.offers[Math.min(offerIdx, Math.max(0, game.offers.length - 1))];
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winners = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="cy-board">
    <div className="cy-panel">
      <div className="cy-status">
        <strong>{t.round} {game.round} / {game.maxRounds}</strong>
        {!over && <span>{t.turn}: <strong>{activeName}</strong></span>}
      </div>
      <p className="cy-muted">{game.lastSummary}</p>
    </div>

    {error && <p className="cy-error" role="alert">{error}</p>}

    {over && (
      <div className="cy-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winners}</h2>
        {isHost && rematch && <button type="button" className="cy-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    <section className="cy-panel" aria-label={t.offersLabel}>
      <h2>{t.offersLabel}</h2>
      <div className="cy-offers">
        {game.offers.map((tile, i) => {
          const shape = rotateShape(tile.cells, rotation);
          const maxX = Math.max(...shape.map(c => c.x)) + 1;
          const maxY = Math.max(...shape.map(c => c.y)) + 1;
          return <button key={tile.id} type="button" className={`cy-offer${!pebbleMode && i === offerIdx ? ' is-active' : ''}`}
            onClick={() => { setPebbleMode(false); setOfferIdx(i); }}>
            <strong>{tile.name}</strong>
            <svg width={maxX * 16} height={maxY * 16} viewBox={`0 0 ${maxX * 16} ${maxY * 16}`} aria-hidden="true">
              {shape.map((c, ci) => (
                <rect key={ci} x={c.x * 16 + 1} y={c.y * 16 + 1} width="14" height="14"
                  fill={c.kind === 'blossom' ? '#b8536a' : c.kind === 'fountain' ? '#366c8a' : '#8c8273'} />
              ))}
            </svg>
          </button>;
        })}
      </div>
      <div className="cy-tools">
        <button type="button" className="cy-btn" onClick={() => setRotation(((rotation + 1) % 4) as Rotation)}>{t.rotateBtn} ({rotation * 90}°)</button>
        <button type="button" className={pebbleMode ? 'cy-btn-primary' : 'cy-btn'} onClick={() => setPebbleMode(p => !p)}>
          {pebbleMode ? t.tileMode : t.pebbleBtn}
        </button>
      </div>
    </section>

    {own ? (
      <section className="cy-panel" aria-label={t.gridLabel}>
        <h2>{t.gridLabel} ({own.score} {t.pts})</h2>
        {!myTurn && !over && <p className="cy-muted">{t.waiting}</p>}
        <div className="cy-grid">
          {own.grid.map((cell, idx) => {
            const x = idx % GRID_SIZE;
            const y = Math.floor(idx / GRID_SIZE);
            const canClick = myTurn && (pebbleMode ? cell === null : !!safeOffer && canPlaceTile(own.grid, safeOffer, rotation, x, y));
            return <button
              key={idx}
              type="button"
              className={`cy-cell${cell ? ` is-${cell}` : ''}`}
              disabled={!canClick}
              aria-label={`${x + 1},${y + 1} ${cell ? t[cell] : t.empty}`}
              onClick={() => {
                playCue('click');
                if (pebbleMode) send({ type: 'PEBBLE', revision: game.revision, x, y });
                else send({ type: 'PLACE_TILE', revision: game.revision, offerIndex: offerIdx, rotation, x, y });
              }}
            >
              {cell ? glyph[cell] : ''}
            </button>;
          })}
        </div>
      </section>
    ) : !over && <p className="cy-muted">{t.spectator}</p>}

    <section className="cy-panel" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul className="cy-players">
        {game.players.map(p => (
          <li key={p.id} className={`cy-player${p.id === game.active ? ' is-active' : ''}`}>
            <strong>{p.name}</strong><span>{p.score} {t.pts}</span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Courtyard({ room, send, rematch, error }: {
  room: { game: unknown; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const game = room.game as View | null;
  const t = courtyardText[preferences.uiLocale];
  return <main className="club-surface cy" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="cy-head">
      <h1>{t.title}</h1>
      <nav>
        <RulesButton gameId="courtyard" locale={preferences.uiLocale} className="cy-btn" />
        <ClubPreferenceControls preferences={preferences} />
      </nav>
    </header>
    {game ? <CourtyardBoard game={game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
