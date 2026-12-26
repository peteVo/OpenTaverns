import type { Action, View } from '@opentaverns/lanterns/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { lanternsText } from './lanterns-text';
import './lanterns.css';

export function LanternsBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = lanternsText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const legalSet = new Set(own?.legalCardIds ?? []);
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const seatName = (id: string) => game.players.find(p => p.id === id)?.name ?? id;

  return <section className="lt-board">
    <div className="lt-status">
      <div className="lt-status-row">
        <strong>{t.trick} {game.trickNumber} / {game.maxTricks}</strong>
        <span>{t.trump}: <strong className={`lt-suit-${game.trump}`}>{t.suits[game.trump].glyph} {t.suits[game.trump].name}</strong></span>
        <span>{t.lead}: <strong>{game.leadSuit ? `${t.suits[game.leadSuit].glyph} ${t.suits[game.leadSuit].name}` : t.none}</strong></span>
        {!over && <span>{t.turn}: <strong>{activeName}</strong></span>}
      </div>
      <p className="lt-muted">{game.lastSummary}</p>
    </div>

    {error && <p className="lt-error" role="alert">{error}</p>}

    {over && (
      <div className="lt-outcome" data-result={game.result}>
        <h2>{game.result === 'win' ? t.win : t.loss}</h2>
        {isHost && rematch && <button type="button" className="lt-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    <section className="lt-panel" aria-label={t.missionsLabel}>
      <h2>{t.missionsLabel}</h2>
      <ul className="lt-missions">
        {game.missions.map(m => {
          const state = m.completed ? 'done' : m.failed ? 'fail' : 'open';
          const suit = t.suits[m.suit];
          return <li key={m.id} className="lt-mission" data-state={state}>
            <div>
              <strong className={`lt-suit-${m.suit}`}>{suit.glyph} {suit.name} {m.rank}</strong>
              <div className="lt-muted">→ {seatName(m.assignedTo)}</div>
            </div>
            <span className="lt-mission-badge">{state === 'done' ? t.missionDone : state === 'fail' ? t.missionFail : t.missionOpen}</span>
          </li>;
        })}
      </ul>
    </section>

    <section className="lt-panel" aria-label={t.trickLabel}>
      <h2>{t.trickLabel}</h2>
      <div className="lt-trick">
        {game.trick.length === 0 ? <p className="lt-muted">{t.none}</p> : game.trick.map(play => {
          const suit = t.suits[play.card.suit];
          return <div key={play.seatId} className={`lt-trick-card lt-suit-${play.card.suit}`}>
            <strong>{suit.glyph} {suit.name} {play.card.rank}</strong>
            <small className="lt-muted">{seatName(play.seatId)}</small>
          </div>;
        })}
      </div>
    </section>

    {own ? (
      <section className="lt-panel" aria-label={t.handLabel}>
        <div className="lt-status-row">
          <h2>{t.handLabel}</h2>
          {myTurn && <span className="lt-muted">{t.mustFollow}</span>}
        </div>
        {!myTurn && !over && <p className="lt-muted">{t.waiting}</p>}
        <div className="lt-hand">
          {own.hand.map(card => {
            const suit = t.suits[card.suit];
            const legal = myTurn && legalSet.has(card.id);
            return <button
              key={card.id}
              type="button"
              className={`lt-card lt-suit-${card.suit}`}
              data-legal={legal}
              disabled={!legal}
              aria-label={`${t.playCard} ${suit.name} ${card.rank}`}
              onClick={() => {
                playCue('card');
                send({ type: 'PLAY_CARD', cardId: card.id, revision: game.revision });
              }}
            >
              <strong>{suit.glyph} {card.rank}</strong>
              <small>{suit.name}</small>
            </button>;
          })}
        </div>
      </section>
    ) : <p className="lt-muted">{t.spectator}</p>}

    <section className="lt-panel lt-roster" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => (
          <li key={p.id} data-active={game.active === p.id}>
            <strong>{p.name}</strong>
            <span className="lt-muted">{p.handCount} {t.cards} · {p.tricksWon} {t.tricksWon}</span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Lanterns({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void; rematch: () => void; error: string;
}) {
  const preferences = useClubPreferences();
  const t = lanternsText[preferences.uiLocale];
  return <main className="lt" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="lt-head">
      <div>
        <a href="/">OpenTaverns</a>
        <h1>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6 }}>
            <path d="M9 3h6m-5 0v3h4V3M7 9a5 5 0 0 1 10 0v6a5 5 0 0 1-10 0V9Zm-2 3h14M10 21h4" />
          </svg>
          {t.title}
        </h1>
      </div>
      <nav>
        <RulesButton gameId="lanterns" locale={preferences.uiLocale} className="lt-btn" />
        <ClubPreferenceControls preferences={preferences} />
      </nav>
    </header>
    {room.game ? (
      <LanternsBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} />
    ) : <p role="status">{t.waiting}</p>}
  </main>;
}
