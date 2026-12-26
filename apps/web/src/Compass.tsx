import type { Action, Suit, View } from '@opentaverns/compass/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import type { SupportedLocale } from './i18n/registry';
import { RulesButton } from './Rules';
import { playCue } from './sound';
import { compassText } from './compass-text';
import './compass.css';

const suitColor: Record<Suit, string> = {
  sun: '#b57c1c',
  tide: '#2b6f93',
  gale: '#3c7d63',
  ember: '#a83c32',
};

function SuitGlyph({ suit }: { suit: Suit }) {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    {suit === 'sun' && <circle cx="8" cy="8" r="5" fill={suitColor.sun} />}
    {suit === 'tide' && <path d="M2 10q3-4 6 0t6 0M2 6q3-4 6 0t6 0" fill="none" stroke={suitColor.tide} strokeWidth="2" />}
    {suit === 'gale' && <polygon points="8,2 14,13 2,13" fill={suitColor.gale} />}
    {suit === 'ember' && <polygon points="8,1 14,8 8,15 2,8" fill={suitColor.ember} />}
  </svg>;
}

export function CompassBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = compassText[locale];
  const self = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!self && !over && game.active === self.id;
  const nameOf = (id: string) => game.players.find(p => p.id === id)?.name ?? id;
  const winners = game.winners.map(nameOf).join(', ');

  return <section className="cp-board">
    <div className="cp-panel">
      <div className="cp-status">
        <strong>{t.round} {game.round} / {game.maxRounds}</strong>
        <span className={`cp-badge is-${game.trump}`}><SuitGlyph suit={game.trump} /> {t.trump}: {t[game.trump]}</span>
        {!over && <span>{t.turn}: <strong>{nameOf(game.active)}</strong></span>}
      </div>
      <p className="cp-muted">{game.lastSummary}</p>
    </div>

    {error && <p className="cp-error" role="alert">{error}</p>}

    {over && (
      <div className="cp-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winners}</h2>
        {isHost && rematch && <button type="button" className="cp-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    {game.phase === 'PLAY' && (
      <section className="cp-panel" aria-label={t.currentTrick}>
        <h2>{t.currentTrick}{game.trickLeadSuit ? ` · ${t.leadSuit}: ${t[game.trickLeadSuit]}` : ''}</h2>
        {game.trick.length > 0 ? (
          <div className="cp-trick">
            {game.trick.map(pc => (
              <div key={pc.playerId} className={`cp-card is-${pc.card.suit}`}>
                <SuitGlyph suit={pc.card.suit} />
                <strong>{pc.card.rank}</strong>
                <small>{nameOf(pc.playerId)}</small>
              </div>
            ))}
          </div>
        ) : <p className="cp-muted">{t.trickEmpty}</p>}
      </section>
    )}

    {self && game.phase === 'BID' && myTurn && (
      <section className="cp-panel" aria-label={t.bidPhase}>
        <h2>{t.bidPhase}</h2>
        {self.forbiddenBid !== null && <p className="cp-muted">{t.dealerHook} <strong>{self.forbiddenBid}</strong></p>}
        <div className="cp-bids" style={{ marginTop: 10 }}>
          {Array.from({ length: game.handSize + 1 }, (_, bid) => (
            <button key={bid} type="button" className="cp-btn-primary" disabled={bid === self.forbiddenBid}
              onClick={() => { playCue('click'); send({ type: 'BID', revision: game.revision, bid }); }}>
              {bid}
            </button>
          ))}
        </div>
      </section>
    )}

    {self ? (
      <section className="cp-panel" aria-label={t.yourHand}>
        <h2>{t.yourHand}</h2>
        {!myTurn && !over && <p className="cp-muted" style={{ marginBottom: 8 }}>{t.waiting}</p>}
        <div className="cp-hand">
          {self.hand.map(card => {
            const canPlay = myTurn && game.phase === 'PLAY' && self.legalCardIds.includes(card.id);
            return <button key={card.id} type="button" className={`cp-card is-${card.suit}`} disabled={!canPlay}
              aria-label={`${card.rank} ${t[card.suit]}`}
              onClick={() => { playCue('click'); send({ type: 'PLAY_CARD', revision: game.revision, cardId: card.id }); }}>
              <SuitGlyph suit={card.suit} />
              <strong>{card.rank}</strong>
              <small>{t[card.suit]}</small>
            </button>;
          })}
        </div>
      </section>
    ) : !over && <p className="cp-muted">{t.spectator}</p>}

    <section className="cp-panel" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul className="cp-players">
        {game.players.map(p => (
          <li key={p.id} className={`cp-player${p.id === game.active ? ' is-active' : ''}`}>
            <div className="cp-player-row">
              <strong>{p.name}{p.isDealer ? ` (${t.dealerTag})` : ''}</strong>
              <span>{p.score} {t.pts}</span>
            </div>
            <div className="cp-player-meta">
              <span>{t.bidLabel}: {p.bid ?? '—'}</span>
              <span>{t.tricksLabel}: {p.tricks}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Compass({ room, send, rematch, error }: {
  room: { game: unknown; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const game = room.game as View | null;
  const t = compassText[preferences.uiLocale];
  return <main className="club-surface cp" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="cp-head">
      <h1>{t.title}</h1>
      <nav>
        <RulesButton gameId="compass" locale={preferences.uiLocale} className="cp-btn" />
        <ClubPreferenceControls preferences={preferences} />
      </nav>
    </header>
    {game ? <CompassBoard game={game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
