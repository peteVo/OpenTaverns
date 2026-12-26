import { useState } from 'react';
import type { Action, Suit, View } from '@opentaverns/gilded-bid/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { gildedBidText } from './gilded-bid-text';
import './gilded-bid.css';

const glyphs: Record<Suit, string> = { crown: '♛', chalice: '♜', folio: '▣', gem: '◆' };

export function GildedBidBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = gildedBidText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const canBid = !!own && own.pendingBid === null && !over;
  const [amount, setAmount] = useState(5);
  const clamped = Math.max(0, Math.min(amount, own?.maxBid ?? 0));
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="gb-board">
    <div className="gb-status">
      <strong>{t.round} {game.round} / {game.maxRounds}</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="gb-error" role="alert">{error}</p>}

    {over && (
      <div className="gb-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
        {isHost && rematch && <button type="button" className="gb-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    {!over && (
      <section aria-label={t.lotLabel} className="gb-lot">
        <h2>{t.lotLabel}</h2>
        <div className="gb-cards">
          {game.lot.map(item => (
            <div key={item.id} className="gb-card" data-suit={item.suit}>
              <span aria-hidden="true">{glyphs[item.suit]}</span>
              <strong>{t.suits[item.suit]}</strong>
              <span>+{item.value}</span>
            </div>
          ))}
        </div>
      </section>
    )}

    {own ? (
      <section className="gb-bid-box">
        {canBid ? (
          <form className="gb-form" onSubmit={e => {
            e.preventDefault();
            playCue('card');
            send({ type: 'BID', amount: clamped, revision: game.stepRevision });
          }}>
            <label>
              {t.bidLabel} (0–{own.maxBid})
              <input
                type="number"
                min={0}
                max={own.maxBid}
                value={clamped}
                onChange={e => setAmount(Number(e.currentTarget.value))}
              />
            </label>
            <button type="submit" className="gb-btn-primary">{t.submitBid}</button>
          </form>
        ) : !over ? (
          <p role="status">{t.locked}</p>
        ) : null}
      </section>
    ) : <p className="gb-muted">{t.spectator}</p>}

    {game.lastResult && (
      <section className="gb-last">
        <h3>{t.lastLot} ({t.round} {game.lastResult.round})</h3>
        <p>{game.lastResult.winnerId ? t.wonLot(game.players.find(p => p.id === game.lastResult!.winnerId)?.name ?? '', game.lastResult.winningBid) : t.unsold}</p>
        <ul>
          {game.lastResult.bids.map(b => <li key={b.playerId}>{b.name}: {b.amount}{t.guilders}</li>)}
        </ul>
      </section>
    )}

    <section aria-label={t.standings} className="gb-standings">
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => (
          <li key={p.id}>
            <div><strong>{p.name}</strong> · {p.guilders}{t.guilders} · {p.items.length} {p.items.map(i => glyphs[i.suit]).join(' ')}</div>
            <span>{p.score} {t.score} {!over && `· ${p.locked ? '✓' : t.waiting}`}</span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function GildedBid({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const t = gildedBidText[preferences.uiLocale];
  return <main className="gb" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="gb-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M4 17h16l-2-9-4 4-2-6-2 6-4-4-2 9zM5 20h14"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="gilded-bid" locale={preferences.uiLocale} className="club-button"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? (
      <GildedBidBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} />
    ) : <p role="status">{t.waiting}</p>}
  </main>;
}
