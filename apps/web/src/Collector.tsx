import { useEffect, useRef, useState } from 'react';
import type { Action, Suit, View } from '@opentaverns/collector/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { collectorText, type Locale } from './collector-text';
import { playCue } from './sound';
import './collector.css';

type Props = {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; partyId?: string; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
};

export function SuitGlyph({ suit, className }: { suit: Suit; className?: string }) {
  return <svg className={className} viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
    {suit === 'amber' && <polygon points="16,2 28,12 23,29 9,29 4,12" />}
    {suit === 'botanical' && <path d="M16 3C7 8 4 19 16 29 28 19 25 8 16 3zm-1 9h2v13h-2z" />}
    {suit === 'ceramic' && <path d="M11 4h10l-1 5 6 7-3 12H9L6 16l6-7z" />}
    {suit === 'fossil' && <path d="M16 4a12 12 0 1 0 12 12 9 9 0 1 1-9-9 6 6 0 1 0 6 6 3 3 0 1 1-3-3z" fill="none" stroke="currentColor" strokeWidth="3" />}
    {suit === 'prism' && <polygon points="16,3 29,26 3,26" />}
  </svg>;
}

function validSelection(suits: Suit[]): { ok: boolean; points: number } {
  if (suits.length < 1 || suits.length > 4) return { ok: false, points: 0 };
  const unique = new Set(suits);
  if (unique.size === 1) return { ok: true, points: suits.length * suits.length };
  if (unique.size === suits.length && suits.length >= 2) return { ok: true, points: suits.length + 1 };
  return { ok: false, points: 0 };
}

export function CollectorBoard({ game, selfId, send, rematch, error, isHost, partyId, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; partyId?: string; locale: Locale;
}) {
  const t = collectorText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const mine = !!own && game.active === own.id && !over;
  const legal = mine ? own.legal : [];
  const [selected, setSelected] = useState<string[]>([]);
  const [posted, setPosted] = useState<number | null>(null);
  const statusRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setSelected([]);
    if (posted !== null && (posted !== game.revision || error)) {
      setPosted(null);
      if (document.activeElement === document.body) statusRef.current?.focus();
    }
  }, [game.revision, error, posted]);

  const busy = posted === game.revision;
  const submit = (action: Action) => {
    if (busy) return;
    setPosted(game.revision);
    playCue('card');
    send(action);
  };

  const toggleCard = (cardId: string) => {
    setSelected(curr => curr.includes(cardId) ? curr.filter(id => id !== cardId) : curr.length < 4 ? [...curr, cardId] : curr);
  };

  const chosenSuits = own ? selected.map(id => own.hand.find(c => c.id === id)?.suit).filter((s): s is Suit => !!s) : [];
  const preview = validSelection(chosenSuits);
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winners = game.players.filter(p => game.winners.includes(p.id)).map(p => p.name);
  const passAction = legal.find(a => a.type === 'PASS');
  const standings = [...game.players].sort((a, b) => b.score - a.score);

  return <>
    <section className="cl-status">
      <p>{t.round} {game.round} / {game.maxRounds} · {t.deck}: {game.deckCount}{!own && ` · ${t.spectator}`}</p>
      <h2 ref={statusRef} tabIndex={-1} aria-live="polite">{over ? t.results : mine ? t.turn : `${t.waiting} ${activeName}`}</h2>
    </section>
    {error && <p className="cl-error" role="alert">{t.stale}</p>}
    {busy && <p role="status">{t.sent}</p>}

    {over && <section className="cl-panel" aria-label={t.results}>
      <h3>{winners.length > 1 ? t.shared : t.winner}: {winners.join(', ')}</h3>
      <ol className="cl-seats">
        {standings.map(p => <li key={p.id}><strong>{p.name}</strong> — {p.score} {t.points}</li>)}
      </ol>
      {isHost && !partyId && rematch && <div className="cl-actions"><button type="button" className="cl-btn" onClick={rematch}>{t.playAgain}</button></div>}
    </section>}

    <section className="cl-panel" aria-label={t.commissions}>
      <h3>{t.commissions}</h3>
      <ul className="cl-commissions">
        {game.commissions.map(c => {
          const info = t.commissionNames[c.id];
          const claimer = c.claimedBy ? game.players.find(p => p.id === c.claimedBy)?.name : null;
          return <li key={c.id} data-claimed={c.claimedBy !== null}>
            <strong>{info.title} (+{c.points})</strong>
            <small>{info.desc} · {claimer ? `${t.claimedBy}: ${claimer}` : t.open}</small>
          </li>;
        })}
      </ul>
    </section>

    {!over && <section className="cl-panel" aria-label={t.gallery}>
      <h3>{t.gallery}</h3>
      <ul className="cl-grid">
        {game.gallery.map((card, slot) => {
          const draft = legal.find(a => a.type === 'DRAFT' && a.slot === slot);
          return <li key={slot} className={card ? `cl-specimen cl-suit-${card.suit}` : 'cl-specimen'}>
            {card ? <>
              <SuitGlyph suit={card.suit} className="cl-glyph" />
              <strong>{t.suits[card.suit]}</strong>
              {mine && draft && <button type="button" disabled={busy} onClick={() => submit(draft)} aria-label={`${t.draft}: ${t.suits[card.suit]}`}>{t.draft}</button>}
            </> : <span>{t.emptySlot}</span>}
          </li>;
        })}
      </ul>
      {mine && own.hand.length >= 6 && <p className="cl-hint">{t.handFull}</p>}
      {mine && passAction && <div className="cl-actions"><button type="button" className="cl-btn" disabled={busy} onClick={() => submit(passAction)}>{t.pass}</button></div>}
    </section>}

    {own && !over && <section className="cl-panel" aria-label={t.hand}>
      <h3>{t.hand} ({own.hand.length} / 6)</h3>
      <p className="cl-hint">{t.exhibitHint}</p>
      <ul className="cl-grid">
        {own.hand.map(card => {
          const isSelected = selected.includes(card.id);
          return <li key={card.id} className={`cl-specimen cl-suit-${card.suit}`} data-selected={isSelected}>
            <SuitGlyph suit={card.suit} className="cl-glyph" />
            <strong>{t.suits[card.suit]}</strong>
            {mine && <button type="button" className={isSelected ? 'cl-btn' : 'cl-btn cl-btn-secondary'} aria-pressed={isSelected} onClick={() => toggleCard(card.id)}>{t.suits[card.suit]}</button>}
          </li>;
        })}
      </ul>
      {mine && selected.length > 0 && <div className="cl-actions">
        <button type="button" className="cl-btn" disabled={busy || !preview.ok} onClick={() => submit({ type: 'EXHIBIT', cards: selected, revision: game.revision })}>
          {t.exhibitSelected}{preview.ok ? ` (+${preview.points} ${t.points})` : ''}
        </button>
        <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setSelected([])}>{t.clearSelection}</button>
      </div>}
    </section>}

    <section className="cl-panel" aria-label={t.showcase}>
      <h3>{t.showcase}</h3>
      <ul className="cl-seats">
        {game.players.map(p => {
          const counts = new Map<Suit, number>();
          for (const c of p.showcase) counts.set(c.suit, (counts.get(c.suit) ?? 0) + 1);
          return <li key={p.id} aria-current={p.id === game.active ? 'true' : undefined}>
            <strong>{p.name}</strong>{!p.connected && ` · ${t.away}`} — {p.score} {t.points} · {p.handCount} {t.cards}
            {counts.size > 0 && <div className="cl-badges">
              {[...counts.entries()].map(([suit, n]) => <span key={suit} className={`cl-badge cl-suit-${suit}`}>
                <SuitGlyph suit={suit} />{t.suits[suit]} ×{n}
              </span>)}
            </div>}
          </li>;
        })}
      </ul>
    </section>
  </>;
}

export default function Collector({ room, send, rematch, error }: Props) {
  const preferences = useClubPreferences();
  const { uiLocale: locale, afterHours } = preferences;
  return <main className="cl" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    <header className="cl-head">
      <h1>{collectorText[locale].title}</h1>
      <ClubPreferenceControls preferences={preferences} />
    </header>
    {room.game && <CollectorBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} partyId={room.partyId} locale={locale} />}
  </main>;
}
