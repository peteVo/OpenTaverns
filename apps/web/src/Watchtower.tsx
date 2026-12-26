import { useState } from 'react';
import { trackIds, type Action, type TrackId, type View } from '@opentaverns/watchtower/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { watchtowerText } from './watchtower-text';
import './watchtower.css';

type Props = {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
};

export function WatchtowerBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = watchtowerText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const mine = !!own && game.active === own.id && !over;
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const chosen = own?.hand.find(c => c.id === selectedCard) ?? own?.hand[0] ?? null;

  function play(track: TrackId) {
    if (!mine || !chosen) return;
    playCue('card');
    send({ type: 'PLAY_CARD', cardId: chosen.id, track, revision: game.revision });
    setSelectedCard(null);
  }

  return <section className="wt-board">
    <div className="wt-status">
      <strong>{t.watch} {game.watch} / {game.maxWatches}</strong>
      {game.activeThreat && !over && (
        <span className="wt-threat" role="status">
          {t.threat}: {t.tracks[game.activeThreat.track]} (−{game.activeThreat.damage} {t.damage})
        </span>
      )}
    </div>
    <p className="wt-summary">{game.lastSummary}</p>
    {error && <p className="wt-error" role="alert">{error}</p>}

    {over && (
      <div className="wt-outcome" data-outcome={game.result}>
        <h2>{game.result === 'win' ? t.win : t.loss}</h2>
        {isHost && rematch && <button type="button" className="wt-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    <section aria-label={t.tracksLabel} className="wt-tracks">
      {trackIds.map(id => {
        const val = game.integrity[id];
        const threatened = !over && game.activeThreat?.track === id && game.activeThreat.damage > 0;
        return <div key={id} className="wt-track" data-low={val <= 1} data-threat={threatened}>
          <div className="wt-track-head">
            <strong>{t.tracks[id]}</strong>
            <span>{val} / {game.maxIntegrity}</span>
          </div>
          <div className="wt-pips" aria-hidden="true">
            {Array.from({ length: game.maxIntegrity }, (_, idx) => (
              <span key={idx} data-filled={idx < val} />
            ))}
          </div>
          {mine && chosen && (
            <button type="button" className="wt-btn" onClick={() => play(id)}>
              {t.playOn(t.tracks[id])}
            </button>
          )}
        </div>;
      })}
    </section>

    <section aria-label={t.players} className="wt-roster">
      <ul>
        {game.players.map(p => (
          <li key={p.id} data-active={game.active === p.id}>
            <strong>{p.name}</strong>
            <span>{p.handCount} {t.cards}</span>
          </li>
        ))}
      </ul>
    </section>

    {own ? (
      <section aria-label={t.handLabel} className="wt-hand">
        <h2>{t.handLabel}</h2>
        {!mine && !over && <p>{t.waiting}</p>}
        <div className="wt-cards">
          {own.hand.map(card => (
            <button
              key={card.id}
              type="button"
              className="wt-card"
              aria-pressed={chosen?.id === card.id}
              disabled={!mine}
              onClick={() => setSelectedCard(card.id)}
            >
              <strong>{t.kinds[card.kind]} +{card.power}</strong>
              <small>{card.track === 'any' ? t.anyTrack : t.tracks[card.track]}</small>
            </button>
          ))}
        </div>
        {mine && (
          <button
            type="button"
            className="wt-btn"
            onClick={() => { playCue('turn'); send({ type: 'REST', revision: game.revision }); setSelectedCard(null); }}
          >
            {t.rest}
          </button>
        )}
      </section>
    ) : <p className="wt-summary">{t.spectator}</p>}
  </section>;
}

export default function Watchtower({ room, send, rematch, error }: Props) {
  const preferences = useClubPreferences();
  const t = watchtowerText[preferences.uiLocale];
  return <main className="wt" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="wt-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M5 20V8l3-3h8l3 3v12M9 20v-5h6v5M7 5V3m5 2V3m5 2V3"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="watchtower" locale={preferences.uiLocale} className="wt-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? (
      <WatchtowerBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} />
    ) : <p role="status">{t.waiting}</p>}
  </main>;
}
