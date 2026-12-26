import { useState } from 'react';
import { adjacency, provinceIds, type Action, type CommandCard, type ProvinceId, type View } from '@opentaverns/crownlands/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { crownlandsText } from './crownlands-text';
import './crownlands.css';

export function CrownlandsBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = crownlandsText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const [selectedCard, setSelectedCard] = useState<CommandCard | null>(null);
  const [selectedProv, setSelectedProv] = useState<ProvinceId>('highvale');
  const activeCard = selectedCard && own?.hand.includes(selectedCard) ? selectedCard : (own?.hand[0] ?? null);
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="cl-board">
    <div className="cl-status">
      <strong>{t.round} {game.round} / {game.maxRounds} · {t.turn}: {activeName}</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="cl-error" role="alert">{error}</p>}

    {over && (
      <div className="cl-outcome">
        <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
        {isHost && rematch && <button type="button" className="cl-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    <section className="cl-panel" aria-label={t.provincesLabel}>
      <h2>{t.provincesLabel}</h2>
      <div className="cl-map">
        {provinceIds.map(prov => (
          <button
            key={prov}
            type="button"
            className="cl-province"
            data-selected={selectedProv === prov}
            aria-pressed={selectedProv === prov}
            onClick={() => setSelectedProv(prov)}
          >
            <strong>{t.provinces[prov]}</strong>
            <div className="cl-pips">
              {game.players.map(p => (
                <span key={p.id} className="cl-pip">{p.name.slice(0, 6)}: {game.influence[prov][p.id] ?? 0}</span>
              ))}
            </div>
            <span className="cl-adj">↔ {adjacency[prov].map(a => t.provinces[a]).join(', ')}</span>
          </button>
        ))}
      </div>
    </section>

    {own ? (
      <section className="cl-panel" aria-label={t.cardsLabel}>
        <h2>{t.cardsLabel} ({own.playsThisRound}/{game.commandsPerRound} {t.played})</h2>
        <div className="cl-hand">
          {own.hand.map(card => (
            <button
              key={card}
              type="button"
              className="cl-card"
              data-selected={activeCard === card}
              aria-pressed={activeCard === card}
              onClick={() => setSelectedCard(card)}
            >
              <strong>{t.cards[card].name}</strong>
              <span>{t.cards[card].desc}</span>
            </button>
          ))}
        </div>
        {myTurn && activeCard ? (
          <button
            type="button"
            className="cl-btn-primary"
            onClick={() => {
              playCue('card');
              send({ type: 'PLAY_COMMAND', card: activeCard, province: selectedProv, revision: game.revision });
            }}
          >
            {t.playBtn}: {t.cards[activeCard].name} → {t.provinces[selectedProv]}
          </button>
        ) : !over ? (
          <p role="status" className="cl-muted">{t.waiting}</p>
        ) : null}
      </section>
    ) : <p className="cl-muted">{t.spectator}</p>}

    {game.lastScoring && (
      <section className="cl-panel cl-scoring">
        <h3>{t.lastScored} ({t.round} {game.lastScoring.round})</h3>
        <ul>
          {game.lastScoring.entries.filter(e => e.winnerIds.length > 0).map(e => (
            <li key={e.province}>
              <strong>{t.provinces[e.province]}</strong>: {e.winnerIds.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ')} (+{e.points})
            </li>
          ))}
        </ul>
      </section>
    )}

    <section className="cl-panel cl-standings" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => (
          <li key={p.id}>
            <div>
              <strong>{p.name}</strong> {game.decreeHolder === p.id && <span className="cl-badge">· {t.decreeTag}</span>}
              {' '}· {p.handCount} {t.handLeft} ({p.playsThisRound}/{game.commandsPerRound})
            </div>
            <span>{p.score} {t.score}</span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Crownlands({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const t = crownlandsText[preferences.uiLocale];
  return <main className="cl" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="cl-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M4 19V7l4 4 4-6 4 6 4-4v12H4z"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="crownlands" locale={preferences.uiLocale} className="club-button"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? (
      <CrownlandsBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} />
    ) : <p role="status">{t.waiting}</p>}
  </main>;
}
