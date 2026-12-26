import { useState } from 'react';
import type { Action, View } from '@opentaverns/chalice/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import type { SupportedLocale } from './i18n/registry';
import { RulesButton } from './Rules';
import { playCue } from './sound';
import { chaliceText } from './chalice-text';
import './chalice.css';

export function ChaliceBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = chaliceText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const [bidCount, setBidCount] = useState(1);
  const clampedBid = own ? Math.max(own.minBid, Math.min(Math.max(own.minBid, own.maxBid), bidCount)) : 1;
  const phaseName = game.phase === 'OPENING' ? t.phaseOpening : game.phase === 'STACK_OR_BID' ? t.phaseStack : game.phase === 'BIDDING' ? t.phaseBid : t.phaseReveal;
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winnerName = game.players.find(p => p.id === game.winner)?.name ?? '';

  return <section className="ch-board">
    <div className="ch-panel">
      <div className="ch-status">
        <strong>{t.round} {game.round}</strong>
        <span>{phaseName}</span>
        <span>{t.stacked}: <strong>{game.totalStacked}</strong></span>
        {game.currentBid > 0 && <span>{t.bid}: <strong>{game.currentBid}</strong></span>}
        {!over && <span>{t.turn}: <strong>{activeName}</strong></span>}
      </div>
      <p className="ch-muted">{game.lastSummary}</p>
    </div>

    {error && <p className="ch-error" role="alert">{error}</p>}

    {over && (
      <div className="ch-outcome">
        <h2>{t.winner}: {winnerName}</h2>
        {isHost && rematch && <button type="button" className="ch-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    <section className="ch-panel" aria-label={t.players}>
      <h2>{t.players}</h2>
      <ul className="ch-stacks">
        {game.players.map(p => {
          const canFlip = myTurn && game.phase === 'REVEAL' && !p.eliminated && p.unflippedCount > 0 && (!own?.mustFlipSelf || p.id === own.id);
          return <li key={p.id} className={`ch-stack${p.id === game.active ? ' is-active' : ''}${p.eliminated ? ' is-out' : ''}`}>
            <div className="ch-row">
              <strong>{p.name}</strong>
              <span>{p.eliminated ? t.out : `${p.points} ${t.points}`}</span>
            </div>
            <div className="ch-tokens">
              {p.flippedTop.map((c, i) => <span key={`f${i}`} className={`ch-token is-${c}`}>{c === 'rose' ? 'R' : 'S'}</span>)}
              {Array.from({ length: p.unflippedCount }, (_, i) => <span key={`u${i}`} className="ch-token" aria-label={t.hidden}>?</span>)}
            </div>
            <small className="ch-muted">
              {p.passed && game.phase === 'BIDDING' ? t.passed : `${p.handCount} · ${p.stackCount}`}
            </small>
            {canFlip && (
              <button type="button" className="ch-btn-primary" onClick={() => { playCue('click'); send({ type: 'FLIP', revision: game.revision, targetId: p.id }); }}>
                {t.flipBtn(p.name)}
              </button>
            )}
          </li>;
        })}
      </ul>
    </section>

    {own ? (
      <section className="ch-panel" aria-label={t.handLabel}>
        <h2>{t.handLabel}</h2>
        {!myTurn && !over && <p className="ch-muted">{t.waiting}</p>}
        {myTurn && game.phase === 'REVEAL' && own.mustFlipSelf && <p className="ch-muted">{t.mustSelf}</p>}
        {myTurn && (game.phase === 'OPENING' || game.phase === 'STACK_OR_BID') && <p className="ch-muted">{t.placeHint}</p>}
        <div className="ch-hand">
          {own.hand.map((c, idx) => (
            <button
              key={`${c}-${idx}`}
              type="button"
              className={`ch-btn ${c === 'rose' ? 'is-rose' : 'is-skull'}`}
              disabled={!myTurn || !own.canPlace}
              onClick={() => { playCue('click'); send({ type: 'PLACE_COASTER', revision: game.revision, index: idx }); }}
            >
              {c === 'rose' ? t.rose : t.skull}
            </button>
          ))}
        </div>
        {myTurn && (game.phase === 'STACK_OR_BID' || game.phase === 'BIDDING') && own.maxBid >= own.minBid && (
          <div className="ch-bid-row">
            <input type="number" min={own.minBid} max={own.maxBid} value={clampedBid} aria-label={t.bid}
              onChange={e => setBidCount(Number(e.currentTarget.value))} />
            <button type="button" className="ch-btn-primary" onClick={() => { playCue('click'); send({ type: 'BID', revision: game.revision, count: clampedBid }); }}>
              {t.bidBtn} ({clampedBid})
            </button>
            {game.phase === 'BIDDING' && (
              <button type="button" className="ch-btn" onClick={() => { playCue('click'); send({ type: 'PASS', revision: game.revision }); }}>
                {t.passBtn}
              </button>
            )}
          </div>
        )}
      </section>
    ) : !over && <p className="ch-muted">{t.spectator}</p>}
  </section>;
}

export default function Chalice({ room, send, rematch, error }: {
  room: { game: unknown; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const game = room.game as View | null;
  const t = chaliceText[preferences.uiLocale];
  return <main className="club-surface ch" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="ch-head">
      <h1>{t.title}</h1>
      <nav>
        <RulesButton gameId="chalice" locale={preferences.uiLocale} className="ch-btn" />
        <ClubPreferenceControls preferences={preferences} />
      </nav>
    </header>
    {game ? <ChaliceBoard game={game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
