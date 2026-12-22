import { useEffect, useMemo, useRef, useState } from 'react';
import { gameCatalog, gameIds, type GameId } from '@opentaverns/game-catalog';
import { ClubPreferenceControls, ClubWordmark, useClubPreferences } from './ClubPreferences';
import { archiveEnabled } from './archive-flags';
import { gameNightEnabled, useGameNightAccess } from './game-night-preview';
import { archiveText } from './archive-text';
import {
  clearLearningMilestones,
  loadLearningMilestones,
  playablePracticeIds,
  summarizeLearningMilestones,
  toggleLearningMilestone,
  type LearningMilestoneState,
} from './learning-milestones';
import { learningDisabled, werewolfTutorialEnabled } from './tutorials/preview-flags';
import './catalogue.css';
import './archive.css';

type ArchiveOutcome = 'win' | 'shared-win' | 'team-win' | 'loss' | 'no-winner';
type LiveAchievementId =
  | 'first-match'
  | 'first-victory'
  | 'game-night-guest'
  | 'shelf-explorer'
  | 'shared-triumph'
  | 'five-tables';

type ArchiveEntry = {
  matchId: string;
  gameId: GameId;
  completedAt: number;
  source: 'table' | 'game-night';
  partyId?: string;
  playerCount: number;
  botCount: number;
  outcome: ArchiveOutcome;
  winningTeam?: string;
};

type ArchiveGameStat = {
  gameId: GameId;
  matches: number;
  wins: number;
  sharedWins: number;
  teamWins: number;
  losses: number;
  noWinners: number;
  lastPlayedAt: number;
};

type ArchivePayload = {
  version: 1;
  hasSession: boolean;
  retentionDays: number;
  maxEntries: number;
  entries: ArchiveEntry[];
  stats: {
    totals: {
      matches: number;
      wins: number;
      sharedWins: number;
      teamWins: number;
      losses: number;
      noWinners: number;
      gameNightMatches: number;
      distinctGames: number;
    };
    byGame: ArchiveGameStat[];
    achievements: { id: LiveAchievementId; unlocked: boolean; unlockedAt: number | null }[];
  };
  parties: {
    partyId: string;
    role: 'player' | 'spectator';
    resultCount: number;
    lastResultAt: number | null;
  }[];
};

type ReplayShareStatus = {
  matchId: string;
  selfConsented: boolean;
  consentedCount: number;
  requiredCount: number;
  allConsented: boolean;
  shareId: string | null;
};

type ShareRowState = {
  open: boolean;
  loading: boolean;
  unavailable: boolean;
  copied: boolean;
  status: ReplayShareStatus | null;
};

function SealMark({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      {active && <path d="M5.2 8.2 7.1 10.1 11 6" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

function OutcomeMark({ outcome }: { outcome: ArchiveOutcome }) {
  if (outcome === 'win') {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M8 2.2 9.7 5.8l3.8.5-2.8 2.6.7 3.8L8 10.8 4.6 12.7l.7-3.8-2.8-2.6 3.8-.5Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (outcome === 'shared-win' || outcome === 'team-win') {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M3.5 13V3m0 1.2h8.2l-1.8 2.8 1.8 2.8H3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (outcome === 'loss') {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 8h8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="8" cy="8" r="4.5" />
    </svg>
  );
}

export default function Archive() {
  const preferences = useClubPreferences();
  const gameNightAccess = useGameNightAccess();
  const showGameNight = gameNightEnabled && gameNightAccess;
  const { locale, uiLocale, afterHours } = preferences;
  const t = archiveText[uiLocale];

  const [enabled, setEnabled] = useState<boolean | null>(archiveEnabled ? null : false);
  const [data, setData] = useState<ArchivePayload | null>(null);
  const [loading, setLoading] = useState(archiveEnabled);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [gameFilter, setGameFilter] = useState<'all' | GameId>('all');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [learning, setLearning] = useState<LearningMilestoneState>(() => loadLearningMilestones());
  const [shares, setShares] = useState<Record<string, ShareRowState>>({});

  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const keepButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousLang = document.documentElement.lang;
    const previousTitle = document.title;
    document.documentElement.lang = uiLocale;
    document.title = `${t.pageTitle} · OpenTaverns`;
    return () => {
      document.documentElement.lang = previousLang;
      document.title = previousTitle;
    };
  }, [uiLocale, t.pageTitle]);

  useEffect(() => {
    if (!archiveEnabled) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    void (async () => {
      try {
        const probe = await fetch('/api/previews/local-archive', {
          cache: 'no-store',
          mode: 'same-origin',
          redirect: 'error',
          signal: controller.signal,
        });
        if (!probe.ok) throw Error();
        const probeData = await probe.json() as { enabled?: boolean };
        if (controller.signal.aborted) return;
        if (!probeData.enabled) {
          setEnabled(false);
          setLoading(false);
          return;
        }
        setEnabled(true);
        const res = await fetch('/api/archive', {
          cache: 'no-store',
          mode: 'same-origin',
          redirect: 'error',
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const payload = await res.json() as ArchivePayload;
        if (!payload || payload.version !== 1 || !Array.isArray(payload.entries)) throw Error();
        if (!controller.signal.aborted) {
          setData(payload);
          setLoading(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoadError(true);
          setLoading(false);
        }
      }
    })();
    return () => controller.abort();
  }, [reloadNonce]);

  const learningSummary = useMemo(() => summarizeLearningMilestones(learning), [learning]);

  const visibleEntries = useMemo(() => {
    if (!data) return [];
    return gameFilter === 'all' ? data.entries : data.entries.filter(e => e.gameId === gameFilter);
  }, [data, gameFilter]);

  const formatWhen = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' });

  async function toggleShare(matchId: string) {
    const existing = shares[matchId];
    if (existing?.open) {
      setShares(cur => ({ ...cur, [matchId]: { ...existing, open: false } }));
      return;
    }
    setShares(cur => ({ ...cur, [matchId]: { open: true, loading: true, unavailable: false, copied: false, status: existing?.status ?? null } }));
    try {
      const res = await fetch(`/api/replay-share/${matchId}`, { cache: 'no-store', mode: 'same-origin', redirect: 'error' });
      if (!res.ok) {
        setShares(cur => ({ ...cur, [matchId]: { open: true, loading: false, unavailable: true, copied: false, status: null } }));
        return;
      }
      const status = await res.json() as ReplayShareStatus;
      setShares(cur => ({ ...cur, [matchId]: { open: true, loading: false, unavailable: false, copied: false, status } }));
    } catch {
      setShares(cur => ({ ...cur, [matchId]: { open: true, loading: false, unavailable: true, copied: false, status: null } }));
    }
  }

  async function updateShareConsent(matchId: string, consented: boolean) {
    const existing = shares[matchId];
    setShares(cur => ({ ...cur, [matchId]: { open: true, loading: true, unavailable: false, copied: false, status: existing?.status ?? null } }));
    try {
      const res = await fetch(`/api/replay-share/${matchId}/consent`, {
        method: 'POST',
        cache: 'no-store',
        mode: 'same-origin',
        redirect: 'error',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ consented }),
      });
      if (!res.ok) throw Error();
      const status = await res.json() as ReplayShareStatus;
      setShares(cur => ({ ...cur, [matchId]: { open: true, loading: false, unavailable: false, copied: false, status } }));
    } catch {
      setShares(cur => ({ ...cur, [matchId]: { open: true, loading: false, unavailable: true, copied: false, status: existing?.status ?? null } }));
    }
  }

  async function copyShareLink(matchId: string, shareId: string) {
    const href = `${location.origin}/replay/shared/${shareId}`;
    try {
      await navigator.clipboard.writeText(href);
      setShares(cur => cur[matchId] ? { ...cur, [matchId]: { ...cur[matchId]!, copied: true } } : cur);
    } catch {
      // Link remains directly visible & selectable inside the anchor element.
    }
  }

  async function handleExport() {
    setActionError('');
    try {
      const res = await fetch('/api/archive/export', {
        cache: 'no-store',
        mode: 'same-origin',
        redirect: 'error',
      });
      if (!res.ok) throw Error();
      const serverExport = await res.json() as Record<string, unknown>;
      const combined = {
        ...serverExport,
        learning: {
          ...learning,
          summary: learningSummary,
        },
      };
      const blob = new Blob([JSON.stringify(combined, null, 2) + '\n'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'opentaverns-local-archive.json';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setActionError(t.exportError);
    }
  }

  async function handleClear() {
    setClearing(true);
    setActionError('');
    setStatusMessage('');
    try {
      const res = await fetch('/api/archive/clear', {
        method: 'POST',
        mode: 'same-origin',
        redirect: 'error',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      if (!res.ok) throw Error();
      const result = await res.json() as { cleared: number };
      setLearning(clearLearningMilestones());
      setConfirmClear(false);
      setStatusMessage(t.clearDone(result.cleared));
      setReloadNonce(n => n + 1);
      requestAnimationFrame(() => clearButtonRef.current?.focus());
    } catch {
      setActionError(t.clearError);
    } finally {
      setClearing(false);
    }
  }

  if (enabled === false) {
    return (
      <main className="club-surface archive-page" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
        <header className="club-masthead">
          <div className="club-header-inner">
            <ClubWordmark />
            <nav aria-label={t.pageTitle}>
              <a href="/">{t.shelf}</a>
              {showGameNight && <a href="/game-night">{t.gameNight}</a>}
              <a href="/archive" aria-current="page">{t.navArchive}</a>
              <ClubPreferenceControls preferences={preferences} />
            </nav>
          </div>
        </header>
        <div className="archive-shell">
          <p className="archive-status" role="status">{t.unavailable}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="club-surface archive-page" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
      <header className="club-masthead">
        <div className="club-header-inner">
          <ClubWordmark />
          <nav aria-label={t.pageTitle}>
            <a href="/">{t.shelf}</a>
            {showGameNight && <a href="/game-night">{t.gameNight}</a>}
            <a href="/archive" aria-current="page">{t.navArchive}</a>
            <ClubPreferenceControls preferences={preferences} />
          </nav>
        </div>
      </header>

      <div className="archive-shell">
        <div className="archive-head">
          <div>
            <h1>{t.pageTitle}</h1>
            <p>{t.intro}</p>
          </div>
          {!loadError && data && (
            <div className="archive-actions">
              <button type="button" className="archive-btn" onClick={() => void handleExport()}>
                {t.exportAction}
              </button>
              <button
                ref={clearButtonRef}
                type="button"
                className="archive-btn archive-btn-danger"
                onClick={() => {
                  setConfirmClear(true);
                  requestAnimationFrame(() => keepButtonRef.current?.focus());
                }}
              >
                {t.clearAction}
              </button>
            </div>
          )}
        </div>

        <aside className="archive-notice" aria-label={t.pageTitle}>
          <p>{t.scopeNote}</p>
          {data && <small>{t.retentionNote(data.retentionDays, data.maxEntries)}</small>}
        </aside>

        {confirmClear && (
          <div className="archive-confirm" role="region" aria-label={t.confirmClear}>
            <p>{t.confirmClear}</p>
            <div className="archive-actions">
              <button
                ref={keepButtonRef}
                type="button"
                className="archive-btn"
                disabled={clearing}
                onClick={() => {
                  setConfirmClear(false);
                  requestAnimationFrame(() => clearButtonRef.current?.focus());
                }}
              >
                {t.confirmClearNo}
              </button>
              <button
                type="button"
                className="club-primary archive-btn"
                disabled={clearing}
                onClick={() => void handleClear()}
              >
                {clearing ? t.clearing : t.confirmClearYes}
              </button>
            </div>
          </div>
        )}

        {statusMessage && <p className="archive-status" role="status">{statusMessage}</p>}
        {actionError && <p className="archive-alert" role="alert">{actionError}</p>}

        {loading && !data && <p className="archive-status" role="status">{t.loading}</p>}

        {loadError && (
          <div className="archive-alert" role="alert">
            <span>{t.loadError}</span>
            <button type="button" className="archive-btn" onClick={() => setReloadNonce(n => n + 1)}>
              {t.retry}
            </button>
          </div>
        )}

        {data && (
          <>
            <section className="archive-section" aria-labelledby="archive-summary-title">
              <h2 id="archive-summary-title">{t.summaryHeading}</h2>
              {!data.entries.length ? (
                <p className="archive-status" role="status">
                  {data.hasSession ? t.emptyNoMatches : t.emptyNoSession}
                </p>
              ) : (
                <>
                  <div className="archive-ledger-bar">
                    <div className="archive-ledger-cell">
                      <span>{t.totalMatches}</span>
                      <strong>{data.stats.totals.matches}</strong>
                    </div>
                    <div className="archive-ledger-cell">
                      <span>{t.totalWins}</span>
                      <strong>{data.stats.totals.wins}</strong>
                    </div>
                    <div className="archive-ledger-cell">
                      <span>{t.totalSharedWins}</span>
                      <strong>{data.stats.totals.sharedWins + data.stats.totals.teamWins}</strong>
                    </div>
                    <div className="archive-ledger-cell">
                      <span>{t.totalLosses}</span>
                      <strong>{data.stats.totals.losses}</strong>
                    </div>
                    <div className="archive-ledger-cell">
                      <span>{t.totalGameNight}</span>
                      <strong>{data.stats.totals.gameNightMatches}</strong>
                    </div>
                    <div className="archive-ledger-cell">
                      <span>{t.distinctGames}</span>
                      <strong>{data.stats.totals.distinctGames} / {gameIds.length}</strong>
                    </div>
                  </div>

                  <h3>{t.byGameHeading}</h3>
                  <table className="archive-table">
                    <thead>
                      <tr>
                        <th>{t.colGame}</th>
                        <th className="num">{t.colMatches}</th>
                        <th className="num">{t.colWins}</th>
                        <th className="num">{t.colShared}</th>
                        <th className="num">{t.colLosses}</th>
                        <th className="num">{t.colLastPlayed}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.stats.byGame.map(row => (
                        <tr key={row.gameId}>
                          <td className="archive-cell-game">{gameCatalog[row.gameId].name}</td>
                          <td className="num" data-label={t.colMatches}>{row.matches}</td>
                          <td className="num" data-label={t.colWins}>{row.wins}</td>
                          <td className="num" data-label={t.colShared}>{row.sharedWins + row.teamWins}</td>
                          <td className="num" data-label={t.colLosses}>{row.losses}</td>
                          <td className="num" data-label={t.colLastPlayed}>{formatWhen(row.lastPlayedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>

            <section className="archive-section" aria-labelledby="archive-achievements-title">
              <h2 id="archive-achievements-title">{t.achievementsHeading}</h2>
              <ul className="archive-achievements">
                {data.stats.achievements.map(item => {
                  const copy = t.liveAchievements[item.id];
                  return (
                    <li key={item.id} className="archive-achievement" data-unlocked={item.unlocked}>
                      <div className="archive-achievement-head">
                        <strong>{copy.title}</strong>
                        <span className="archive-badge" data-unlocked={item.unlocked}>
                          <SealMark active={item.unlocked} />
                          <span>{item.unlocked ? t.unlocked : t.locked}</span>
                        </span>
                      </div>
                      <p>{copy.desc}</p>
                    </li>
                  );
                })}
              </ul>
            </section>

            {data.entries.length > 0 && (
              <section className="archive-section" aria-labelledby="archive-matches-title">
                <div className="archive-section-head">
                  <h2 id="archive-matches-title">{t.matchesHeading}</h2>
                  <label className="archive-filter">
                    <span>{t.filterGame}</span>
                    <select
                      value={gameFilter}
                      onChange={e => setGameFilter(e.target.value as 'all' | GameId)}
                    >
                      <option value="all">{t.allGames}</option>
                      {data.stats.byGame.map(item => (
                        <option key={item.gameId} value={item.gameId}>
                          {gameCatalog[item.gameId].name} ({item.matches})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <ul className="archive-list">
                  {visibleEntries.map(entry => {
                    const teamLabel = entry.winningTeam ? t.teams[entry.winningTeam] ?? entry.winningTeam : '';
                    const share = shares[entry.matchId];
                    return (
                      <li key={entry.matchId}>
                        <div className="archive-row-main">
                          <span className="archive-badge" data-outcome={entry.outcome}>
                            <OutcomeMark outcome={entry.outcome} />
                            <span>{t.outcomes[entry.outcome]}{teamLabel ? ` · ${teamLabel}` : ''}</span>
                          </span>
                          <strong>{gameCatalog[entry.gameId].name}</strong>
                        </div>
                        <div className="archive-row-meta">
                          <span>{entry.source === 'game-night' ? t.sourceGameNight : t.sourceTable}</span>
                          <span>{t.playersCount(entry.playerCount, entry.botCount)}</span>
                          <span>{formatWhen(entry.completedAt)}</span>
                          {entry.partyId && (
                            <a className="archive-party-link" href={`/game-night/${entry.partyId}`}>
                              {t.partyLink}
                            </a>
                          )}
                          <button
                            type="button"
                            className="archive-btn"
                            aria-expanded={!!share?.open}
                            onClick={() => void toggleShare(entry.matchId)}
                          >
                            {t.shareToggle}
                          </button>
                        </div>
                        {share?.open && (
                          <div className="archive-share-box" role="status">
                            {share.loading ? (
                              <span>{t.shareLoading}</span>
                            ) : share.unavailable || !share.status ? (
                              <span>{t.shareUnavailable}</span>
                            ) : (
                              <>
                                <span>{t.shareStatus(share.status.consentedCount, share.status.requiredCount)}</span>
                                <button
                                  type="button"
                                  className="archive-btn"
                                  onClick={() => void updateShareConsent(entry.matchId, !share.status!.selfConsented)}
                                >
                                  {share.status.selfConsented ? t.shareRevoke : t.shareGrant}
                                </button>
                                {share.status.allConsented && share.status.shareId && (
                                  <>
                                    <span>{t.shareReady}</span>
                                    <a className="archive-share-link" href={`/replay/shared/${share.status.shareId}`}>
                                      /replay/shared/{share.status.shareId}
                                    </a>
                                    <button
                                      type="button"
                                      className="archive-btn"
                                      onClick={() => void copyShareLink(entry.matchId, share.status!.shareId!)}
                                    >
                                      {share.copied ? t.shareCopied : t.shareCopy}
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {data.parties.length > 0 && (
              <section className="archive-section" aria-labelledby="archive-parties-title">
                <h2 id="archive-parties-title">{t.partiesHeading}</h2>
                <p className="archive-section-note">{t.partiesNote}</p>
                <ul className="archive-list">
                  {data.parties.map(party => (
                    <li key={party.partyId}>
                      <div className="archive-row-main">
                        <a className="archive-party-link" href={`/game-night/${party.partyId}`}>
                          {t.partyLink} · {party.partyId.slice(0, 8)}
                        </a>
                        <span>{party.role === 'player' ? t.partyRolePlayer : t.partyRoleSpectator}</span>
                      </div>
                      <div className="archive-row-meta">
                        <span>{t.partyResults(party.resultCount)}</span>
                        {party.lastResultAt && <span>{formatWhen(party.lastResultAt)}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        <section className="archive-section" aria-labelledby="archive-workshop-title">
          <div className="archive-workshop-band">
            <div>
              <h2 id="archive-workshop-title">{t.workshopHeading}</h2>
              <p className="archive-section-note">{t.workshopScope}</p>
            </div>
            <div className="archive-workshop-stats">
              <span>{t.lessonsDone(learningSummary.lessonCount, gameIds.length)}</span>
              <span>{t.practicesDone(learningSummary.practiceCount, playablePracticeIds.length)}</span>
            </div>

            <h3>{t.learningAchievementsHeading}</h3>
            <ul className="archive-achievements">
              {learningSummary.achievements.map(item => {
                const copy = t.learningAchievements[item.id];
                return (
                  <li key={item.id} className="archive-achievement" data-unlocked={item.unlocked}>
                    <div className="archive-achievement-head">
                      <strong>{copy.title}</strong>
                      <span className="archive-badge" data-unlocked={item.unlocked}>
                        <SealMark active={item.unlocked} />
                        <span>{item.unlocked ? t.unlocked : t.locked}</span>
                      </span>
                    </div>
                    <p>{copy.desc}</p>
                  </li>
                );
              })}
            </ul>

            <ul className="archive-workshop-grid">
              {gameIds.map(id => {
                const supportsSolo = (playablePracticeIds as readonly GameId[]).includes(id);
                const lessonChecked = learning.lessons.includes(id);
                const practiceChecked = learning.practices.includes(id);
                return (
                  <li key={id} className="archive-workshop-row">
                    <div className="archive-workshop-title">
                      <strong>{gameCatalog[id].name}</strong>
                      {!learningDisabled && (id !== 'werewolf' || werewolfTutorialEnabled) && (
                        <a href={`/learn/${id}?lang=${locale}`}>{t.openLesson}</a>
                      )}
                      {!learningDisabled && supportsSolo ? (
                        <a href={`/practice/${id}?lang=${locale}`}>{t.openPractice}</a>
                      ) : !supportsSolo ? (
                        <small>{t.werewolfSoloUnavailable}</small>
                      ) : null}
                    </div>
                    <div className="archive-workshop-checks">
                      <label className="archive-check">
                        <input
                          type="checkbox"
                          checked={lessonChecked}
                          onChange={() => setLearning(cur => toggleLearningMilestone(cur, 'lesson', id))}
                        />
                        <span>{t.markLesson}</span>
                      </label>
                      {supportsSolo && (
                        <label className="archive-check">
                          <input
                            type="checkbox"
                            checked={practiceChecked}
                            onChange={() => setLearning(cur => toggleLearningMilestone(cur, 'practice', id))}
                          />
                          <span>{t.markPractice}</span>
                        </label>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
