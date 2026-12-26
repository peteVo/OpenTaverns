import { useEffect, useRef, useState } from 'react';
import type { Action, View } from '@opentaverns/deepvault/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { deepvaultText, type Locale } from './deepvault-text';
import { playCue } from './sound';
import './deepvault.css';

type Props = {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; partyId?: string; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
};

export function DeepvaultBoard({ game, selfId, send, rematch, error, isHost, partyId, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; partyId?: string; locale: Locale;
}) {
  const t = deepvaultText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const [posted, setPosted] = useState<number | null>(null);
  const statusRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (posted !== null && (posted !== game.revision || error)) {
      setPosted(null);
      if (document.activeElement === document.body) statusRef.current?.focus();
    }
  }, [game.revision, error, posted]);

  const busy = posted === game.revision;
  const lock = (choice: 'PRESS' | 'RETREAT') => {
    if (busy || !own?.legal.length) return;
    setPosted(game.revision);
    playCue('turn');
    send({ type: 'DECIDE', choice, revision: game.stepRevision });
  };
  const winners = game.players.filter(p => game.winners.includes(p.id)).map(p => p.name);
  const standings = [...game.players].sort((a, b) => b.banked - a.banked);

  return <>
    <section className="dv-status">
      <p>{t.expedition} {game.expedition} / {game.maxExpeditions} · {t.deck}: {game.deckCount} · {t.trailGems}: {game.trailGems} · {t.trailArtifacts}: {game.trailArtifacts}{!own && ` · ${t.spectator}`}</p>
      <h2 ref={statusRef} tabIndex={-1} aria-live="polite">{over ? t.results : own?.pending ? t.locked : own && !own.inCave ? t.camped : t.choosePrompt}</h2>
    </section>
    {error && <p className="dv-error" role="alert">{t.stale}</p>}
    {busy && <p role="status">{t.sent}</p>}

    {over && <section className="dv-panel" aria-label={t.results}>
      <h3>{winners.length > 1 ? t.shared : t.winner}: {winners.join(', ')}</h3>
      <ol className="dv-seats">{standings.map(p => <li key={p.id}><strong>{p.name}</strong><span>{p.banked} {t.banked}</span></li>)}</ol>
      {isHost && !partyId && rematch && <div className="dv-actions" style={{ marginTop: 12 }}><button type="button" className="dv-btn" onClick={rematch}>{t.playAgain}</button></div>}
    </section>}

    {own && !over && own.inCave && own.pending === null && <section className="dv-panel" aria-label={t.choosePrompt}>
      <div className="dv-actions">
        <button type="button" className="dv-btn" disabled={busy} onClick={() => lock('PRESS')}>{t.press}</button>
        <button type="button" className="dv-btn dv-btn-safe" disabled={busy} onClick={() => lock('RETREAT')}>{t.retreat}</button>
      </div>
    </section>}

    <section className="dv-panel" aria-label={t.trail}>
      <h3>{t.trail}</h3>
      <ul className="dv-trail">
        {game.trail.map(card => <li key={card.id} className={`dv-card dv-card-${card.kind}`}>
          {card.kind === 'treasure' && t.treasureCard(card.value)}
          {card.kind === 'artifact' && t.artifactCard(card.value)}
          {card.kind === 'hazard' && t.hazards[card.hazard]}
        </li>)}
      </ul>
    </section>

    <section className="dv-panel" aria-label={t.delvers}>
      <h3>{t.delvers}</h3>
      <ul className="dv-seats">
        {game.players.map(p => <li key={p.id}>
          <span><strong>{p.name}</strong>{!p.connected && ` · ${t.away}`}</span>
          <span>{p.banked} {t.banked} · {p.carried} {t.carried} · {p.inCave ? (p.locked ? t.sealed : t.thinking) : t.atCamp}</span>
        </li>)}
      </ul>
    </section>
  </>;
}

export default function Deepvault({ room, send, rematch, error }: Props) {
  const preferences = useClubPreferences();
  const { uiLocale: locale, afterHours } = preferences;
  return <main className="dv" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    <header className="dv-head">
      <h1>{deepvaultText[locale].title}</h1>
      <ClubPreferenceControls preferences={preferences} />
    </header>
    {room.game && <DeepvaultBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} partyId={room.partyId} locale={locale} />}
  </main>;
}
