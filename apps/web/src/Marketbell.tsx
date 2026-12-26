import { useState } from 'react';
import { goods, type Action, type GoodId, type View } from '@opentaverns/marketbell/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { marketbellText } from './marketbell-text';
import './marketbell.css';

export function MarketbellBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = marketbellText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const canOrder = !!own && !over && own.pendingOrder === null;
  const [commodity, setCommodity] = useState<GoodId>('spice');
  const [side, setSide] = useState<'BUY' | 'SELL' | 'HOLD'>('BUY');
  const [qty, setQty] = useState<1 | 2>(1);
  const effectiveQty = side === 'HOLD' ? 0 : qty;
  const validOrder = !!own && (side === 'HOLD' || (side === 'BUY' ? own.cash >= game.prices[commodity] * effectiveQty : own.holdings[commodity] >= effectiveQty));
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="mk-board">
    <div className="mk-status">
      <strong>{t.round} {game.round} / {game.maxRounds}</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="mk-error" role="alert">{error}</p>}
    {over && <div className="mk-outcome">
      <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
      {isHost && rematch && <button type="button" className="mk-btn-primary" onClick={rematch}>{t.playAgain}</button>}
    </div>}

    <section className="mk-panel" aria-label={t.marketLabel}>
      <h2>{t.marketLabel}</h2>
      <div className="mk-ticker">
        {goods.map(id => {
          const delta = game.news[id];
          return <div key={id} className="mk-good">
            <strong>{t.goods[id]}</strong>
            <span>{game.prices[id]}g</span>
            <small className={delta > 0 ? 'mk-up' : delta < 0 ? 'mk-down' : 'mk-muted'}>
              {delta > 0 ? '▲ +1' : delta < 0 ? '▼ −1' : '— 0'}
            </small>
          </div>;
        })}
      </div>
    </section>

    {own ? (
      <section className="mk-panel" aria-label={t.orderLabel}>
        <h2>{t.orderLabel} ({t.cash}: {own.cash}g)</h2>
        {canOrder ? (
          <form className="mk-form" onSubmit={e => {
            e.preventDefault();
            if (!validOrder) return;
            playCue('card');
            send({ type: 'SUBMIT_ORDER', commodity, side, qty: effectiveQty, revision: game.stepRevision });
          }}>
            <label>{t.marketLabel}
              <select value={commodity} onChange={e => setCommodity(e.currentTarget.value as GoodId)}>
                {goods.map(id => <option key={id} value={id}>{t.goods[id]} ({game.prices[id]}g · {own.holdings[id]})</option>)}
              </select>
            </label>
            <label>Order
              <select value={side} onChange={e => setSide(e.currentTarget.value as 'BUY' | 'SELL' | 'HOLD')}>
                <option value="BUY">{t.sideBuy}</option>
                <option value="SELL">{t.sideSell}</option>
                <option value="HOLD">{t.sideHold}</option>
              </select>
            </label>
            {side !== 'HOLD' && (
              <label>{t.qty}
                <select value={qty} onChange={e => setQty(Number(e.currentTarget.value) as 1 | 2)}>
                  <option value={1}>1</option><option value={2}>2</option>
                </select>
              </label>
            )}
            <button type="submit" className="mk-btn-primary" disabled={!validOrder}>{t.submit}</button>
          </form>
        ) : !over ? <p role="status">{t.locked}</p> : null}
      </section>
    ) : <p className="mk-muted">{t.spectator}</p>}

    {game.lastOrders && (
      <section className="mk-panel mk-last">
        <h2>{t.lastRound}</h2>
        <ul>{game.lastOrders.map(e => <li key={e.playerId}><strong>{e.name}</strong>: {e.order.side} {e.order.qty > 0 ? `${e.order.qty} ${t.goods[e.order.commodity]}` : ''}</li>)}</ul>
      </section>
    )}

    <section className="mk-panel mk-standings" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>{game.players.map(p => <li key={p.id}>
        <span><strong>{p.name}</strong> · {p.cash}g · {goods.map(id => `${p.holdings[id]}${t.goods[id][0]}`).join(' ')}</span>
        <span><strong>{p.score}g</strong> {!over && `· ${p.locked ? '✓' : t.waiting}`}</span>
      </li>)}</ul>
    </section>
  </section>;
}

export default function Marketbell({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void; rematch: () => void; error: string;
}) {
  const preferences = useClubPreferences();
  const t = marketbellText[preferences.uiLocale];
  return <main className="mk" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="mk-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M6 17h12l-1-8a5 5 0 0 0-10 0l-1 8zM10 17v1a2 2 0 0 0 4 0v-1"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="marketbell" locale={preferences.uiLocale} className="mk-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? <MarketbellBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
