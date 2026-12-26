import { useState } from 'react';
import type { Action, View } from '@opentaverns/ironbridge/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { ironbridgeText } from './ironbridge-text';
import './ironbridge.css';

export function IronbridgeBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = ironbridgeText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const [span, setSpan] = useState(2);
  const [cardId, setCardId] = useState<string | null>(null);
  const activeCard = own?.hand.find(c => c.id === cardId) ?? own?.hand[0] ?? null;
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="ib-board">
    <div className="ib-status">
      <strong>{t.clash} {game.clash} / {game.maxClashes} · {t.turn}: {activeName}</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="ib-error" role="alert">{error}</p>}
    {over && <div className="ib-outcome">
      <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
      {isHost && rematch && <button type="button" className="ib-btn-primary" onClick={rematch}>{t.playAgain}</button>}
    </div>}

    <section className="ib-panel" aria-label={t.bridgeLabel}>
      <h2>{t.bridgeLabel}</h2>
      <div className="ib-bridge">
        {game.spans.map((val, idx) => {
          const owner = val >= 2 ? 'vanguard' : val <= -2 ? 'sappers' : 'neutral';
          const pct = ((val + 3) / 6) * 100;
          return <button key={idx} type="button" className="ib-span" data-owner={owner} data-selected={span === idx}
            aria-pressed={span === idx} onClick={() => setSpan(idx)}>
            <strong>{t.span} {idx + 1}</strong>
            <div className="ib-meter" aria-hidden="true"><div className="ib-pin" style={{ left: `${pct}%` }} /></div>
            <span>{val > 0 ? `+${val}` : val}</span>
          </button>;
        })}
      </div>
    </section>

    {own ? (
      <section className="ib-panel" aria-label={t.handLabel}>
        <h2>{t.handLabel} ({t.factions[own.faction]})</h2>
        <div className="ib-hand">
          {own.hand.map(c => <button key={c.id} type="button" className="ib-card"
            data-selected={activeCard?.id === c.id} aria-pressed={activeCard?.id === c.id}
            onClick={() => setCardId(c.id)}>
            <strong>{t.cards[c.kind].name}</strong>
            <span>{t.cards[c.kind].desc}</span>
          </button>)}
        </div>
        {myTurn && activeCard ? (
          <button type="button" className="ib-btn-primary" onClick={() => {
            playCue('card');
            send({ type: 'PLAY_CARD', cardId: activeCard.id, span, revision: game.revision });
            setCardId(null);
          }}>{t.playBtn}: {t.cards[activeCard.kind].name} → {t.span} {span + 1}</button>
        ) : !over ? <p className="ib-muted">{t.waiting}</p> : null}
      </section>
    ) : <p className="ib-muted">{t.spectator}</p>}

    <section className="ib-panel ib-standings" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>{game.players.map(p => <li key={p.id}>
        <span><strong>{p.name}</strong> ({t.factions[p.faction]}) · {p.handCount} cards</span>
        <strong>{p.controlled} / 3 {t.controlled}</strong>
      </li>)}</ul>
    </section>
  </section>;
}

export default function Ironbridge({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void; rematch: () => void; error: string;
}) {
  const preferences = useClubPreferences();
  const t = ironbridgeText[preferences.uiLocale];
  return <main className="ib" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="ib-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M2 16h20M4 16V10l8-5 8 5v6M8 16v-4m8 4v-4"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="ironbridge" locale={preferences.uiLocale} className="ib-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? <IronbridgeBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
