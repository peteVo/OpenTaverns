import { cardDefs, marketCardIds, type Action, type View } from '@opentaverns/scriptorium/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import type { SupportedLocale } from './i18n/registry';
import { RulesButton } from './Rules';
import { playCue } from './sound';
import { scriptoriumText } from './scriptorium-text';
import './scriptorium.css';

export function ScriptoriumBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = scriptoriumText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const hasAutoCoin = !!own && own.hand.some(c => cardDefs[c].autoCoin);
  const winners = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="sc-board">
    <div className="sc-panel">
      <div className="sc-status">
        <strong>{t.turn} {game.turn}</strong>
        <span>{t.coin}: <strong>{game.coin}</strong></span>
        <span>{t.buys}: <strong>{game.buys}</strong></span>
        <span>{t.empty}: <strong>{game.emptyPiles} / 3</strong></span>
      </div>
      <p className="sc-muted">{game.lastSummary}</p>
    </div>

    {error && <p className="sc-error" role="alert">{error}</p>}

    {over && (
      <div className="sc-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winners}</h2>
        {isHost && rematch && <button type="button" className="sc-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    <section className="sc-panel" aria-label={t.marketLabel}>
      <h2>{t.marketLabel}</h2>
      <div className="sc-grid">
        {marketCardIds.map(id => {
          const def = cardDefs[id];
          const qty = game.supply[id];
          const canBuy = myTurn && game.buys > 0 && qty > 0 && game.coin >= def.cost;
          return <div key={id} className="sc-card">
            <div className="sc-row"><strong>{t.cards[id].name}</strong><span>{def.cost}</span></div>
            <small>{t.cards[id].effect} · ×{qty}</small>
            <button type="button" className={canBuy ? 'sc-btn-primary' : 'sc-btn'} disabled={!canBuy}
              onClick={() => { playCue('click'); send({ type: 'BUY_CARD', revision: game.revision, cardId: id }); }}>
              {t.buyBtn}
            </button>
          </div>;
        })}
      </div>
    </section>

    {own ? (
      <section className="sc-panel" aria-label={t.handLabel}>
        <h2>{t.handLabel} ({own.hand.length})</h2>
        {!myTurn && !over && <p className="sc-muted">{t.waiting}</p>}
        <div className="sc-hand">
          {own.hand.map((cid, i) => {
            const canPlay = myTurn && (cardDefs[cid].coin > 0 || cardDefs[cid].draw > 0);
            return <button key={`${cid}-${i}`} type="button" className="sc-btn" disabled={!canPlay}
              onClick={() => { playCue('click'); send({ type: 'PLAY_CARD', revision: game.revision, cardId: cid }); }}>
              <strong>{t.cards[cid].name}</strong> · <small>{t.cards[cid].effect}</small>
            </button>;
          })}
        </div>
        {myTurn && (
          <div className="sc-actions">
            {hasAutoCoin && (
              <button type="button" className="sc-btn-primary" onClick={() => { playCue('click'); send({ type: 'PLAY_ALL_COIN', revision: game.revision }); }}>
                {t.playAll}
              </button>
            )}
            <button type="button" className="sc-btn" onClick={() => { playCue('click'); send({ type: 'END_TURN', revision: game.revision }); }}>
              {t.endTurn}
            </button>
          </div>
        )}
      </section>
    ) : !over && <p className="sc-muted">{t.spectator}</p>}

    <section className="sc-panel" aria-label={t.playersLabel}>
      <h2>{t.playersLabel}</h2>
      <ul className="sc-players">
        {game.players.map(p => (
          <li key={p.id} className={`sc-player${p.id === game.active ? ' is-active' : ''}`}>
            <div className="sc-row"><strong>{p.name}</strong><strong>{p.vp} {t.vp}</strong></div>
            <small className="sc-muted">{p.drawCount} {t.deck} · {p.discardCount} {t.discard}</small>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Scriptorium({ room, send, rematch, error }: {
  room: { game: unknown; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const game = room.game as View | null;
  const t = scriptoriumText[preferences.uiLocale];
  return <main className="club-surface sc" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="sc-head">
      <h1>{t.title}</h1>
      <nav>
        <RulesButton gameId="scriptorium" locale={preferences.uiLocale} className="sc-btn" />
        <ClubPreferenceControls preferences={preferences} />
      </nav>
    </header>
    {game ? <ScriptoriumBoard game={game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
