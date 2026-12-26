import { useState } from 'react';
import type { Action, View } from '@opentaverns/beacon/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import type { SupportedLocale } from './i18n/registry';
import { RulesButton } from './Rules';
import { playCue } from './sound';
import { beaconText } from './beacon-text';
import './beacon.css';

export function BeaconBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = beaconText[locale];
  const [draft, setDraft] = useState('');
  const over = game.phase === 'GAME_OVER';
  const self = game.self?.id === selfId ? game.self : null;
  const nameOf = (id: string) => game.players.find(p => p.id === id)?.name ?? id;

  const submitClue = (e: React.FormEvent) => {
    e.preventDefault();
    const clue = draft.trim();
    if (!clue) return;
    playCue('click');
    send({ type: 'SUBMIT_CLUE', revision: game.revision, clue });
    setDraft('');
  };

  const submitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const guess = draft.trim();
    if (!guess) return;
    playCue('click');
    send({ type: 'GUESS', revision: game.revision, guess });
    setDraft('');
  };

  return <section className="bc-board">
    <div className="bc-panel">
      <div className="bc-status">
        <strong>{t.round} {game.round} / {game.maxRounds}</strong>
        <span>{t.score}: <strong>{game.score} / {game.targetScore}</strong></span>
        <span>{t.guesserTag}: <strong>{nameOf(game.guesserId)}</strong></span>
      </div>
      <p className="bc-muted">{game.lastSummary}</p>
    </div>

    {error && <p className="bc-error" role="alert">{error}</p>}

    {over && (
      <div className="bc-outcome">
        <h2>{game.result === 'win' ? t.crewWin : t.crewLoss} ({game.score} / {game.maxRounds})</h2>
        {isHost && rematch && <button type="button" className="bc-btn-primary" onClick={rematch}>{t.playAgain}</button>}
      </div>
    )}

    {game.phase === 'CLUE' && (
      <section className="bc-panel">
        {self && !self.isGuesser && game.secretWord ? (
          <>
            <div className="bc-secret">
              <span className="bc-muted">{t.secretLabel}</span>
              <strong>{game.secretWord}</strong>
            </div>
            {self.submitted ? (
              <p className="bc-muted">{t.cluesLocked} ({t.yourClue}: <strong>{self.ownClue}</strong>)</p>
            ) : (
              <>
                <p className="bc-muted">{t.clueGiverRole}</p>
                <form className="bc-form" onSubmit={submitClue}>
                  <input className="bc-input" type="text" value={draft} onChange={e => setDraft(e.target.value)}
                    placeholder={t.cluePlaceholder} aria-label={t.cluePlaceholder} maxLength={24} autoComplete="off" />
                  <button type="submit" className="bc-btn-primary" disabled={!draft.trim()}>{t.submitClue}</button>
                </form>
              </>
            )}
          </>
        ) : (
          <p className="bc-muted">{self?.isGuesser ? t.guesserRole : t.spectator}</p>
        )}
      </section>
    )}

    {game.phase === 'GUESS' && (
      <section className="bc-panel">
        <h2>{t.survivingClues}</h2>
        {game.visibleClues.length > 0 ? (
          <ul className="bc-clues">
            {game.visibleClues.map((clue, i) => <li key={`${clue}-${i}`} className="bc-clue">{clue}</li>)}
          </ul>
        ) : <p className="bc-muted">{t.noCluesLeft}</p>}
        {self?.isGuesser ? (
          <form className="bc-form" onSubmit={submitGuess}>
            <input className="bc-input" type="text" value={draft} onChange={e => setDraft(e.target.value)}
              placeholder={t.guessPlaceholder} aria-label={t.guessPlaceholder} maxLength={24} autoComplete="off" />
            <button type="submit" className="bc-btn-primary" disabled={!draft.trim()}>{t.submitGuess}</button>
            <button type="button" className="bc-btn" onClick={() => { playCue('click'); send({ type: 'PASS', revision: game.revision }); }}>{t.passBtn}</button>
          </form>
        ) : <p className="bc-muted">{t.waiting}</p>}
      </section>
    )}

    {game.lastRound && (game.phase === 'REVEAL' || game.phase === 'GAME_OVER') && (
      <section className="bc-panel">
        <h2>{t.revealedWord}: <strong>{game.lastRound.word}</strong></h2>
        <p className="bc-muted">
          {game.lastRound.guess ? `${t.youGuessed}: ${game.lastRound.guess} — ` : `${t.passed} — `}
          <strong>{game.lastRound.correct ? t.hit : t.miss}</strong>
        </p>
        <ul className="bc-clues" style={{ marginTop: 10 }}>
          {game.lastRound.clues.map((c, i) => (
            <li key={`${c.playerId}-${i}`} className={`bc-clue${c.canceled ? ' is-canceled' : ''}`}>
              {nameOf(c.playerId)}: {c.clue}{c.canceled ? ` (${t.canceled})` : ''}
            </li>
          ))}
        </ul>
        {game.phase === 'REVEAL' && self && (
          <div className="bc-form">
            <button type="button" className="bc-btn-primary" onClick={() => { playCue('click'); send({ type: 'NEXT_ROUND', revision: game.revision }); }}>
              {t.nextRound}
            </button>
          </div>
        )}
      </section>
    )}

    <section className="bc-panel" aria-label={t.crewLabel}>
      <h2>{t.crewLabel}</h2>
      <ul className="bc-players">
        {game.players.map(p => (
          <li key={p.id} className={`bc-player${p.isGuesser ? ' is-guesser' : ''}`}>
            <strong>{p.name}</strong>
            <span className="bc-tag">
              {p.isGuesser ? t.guesserTag : game.phase === 'CLUE' ? (p.submitted ? t.lockedTag : t.thinkingTag) : ''}
            </span>
          </li>
        ))}
      </ul>
    </section>
  </section>;
}

export default function Beacon({ room, send, rematch, error }: {
  room: { game: unknown; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
}) {
  const preferences = useClubPreferences();
  const game = room.game as View | null;
  const t = beaconText[preferences.uiLocale];
  return <main className="club-surface bc" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="bc-head">
      <h1>{t.title}</h1>
      <nav>
        <RulesButton gameId="beacon" locale={preferences.uiLocale} className="bc-btn" />
        <ClubPreferenceControls preferences={preferences} />
      </nav>
    </header>
    {game ? <BeaconBoard game={game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
