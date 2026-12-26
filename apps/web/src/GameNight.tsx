import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { gameCatalog, isNewGame } from '@opentaverns/game-catalog';
import { useNewGamesAccess } from './new-games-preview';
import type { PartyCommand, PartyRole, projectParty } from '../../server/src/party-model';
import type { PartyResult } from '../../server/src/party-result';
import { ClubPreferenceControls, ClubWordmark, useClubPreferences } from './ClubPreferences';
import { CopyInviteButton } from './InvitationCopy';
import { useGameNightAccess } from './game-night-preview';
import { archiveEnabled } from './archive-flags';
import { gameNightText } from './game-night-text';
import { partyInboxLabel, usePartyInboxAccess } from './party-inbox-preview';
import { asyncMosaicLabel, useAsyncMosaicAccess } from './async-mosaic-preview';
import { mosaicReplayLabel, useMosaicReplayAccess } from './mosaic-replay-preview';
import { starloomHistoryLabel, useStarloomHistoryAccess } from './starloom-history-preview';
import { wildwaysHistoryLabel, useWildwaysHistoryAccess } from './wildways-history-preview';
import { clockworkHistoryLabel, useClockworkHistoryAccess } from './clockwork-history-preview';
import { tidecallScorecardBuild,useTidecallScorecardAccess } from './tidecall-scorecard-preview';
import { blackoutRecapBuild, useBlackoutRecapAccess } from './blackout-recap-preview';
import { nightTransitHistoryLabel, useNightTransitHistoryAccess } from './night-transit-history-preview';
import { hearthlandsReviewBuild, saigonGridReviewBuild, usePartyReviewAccess, werewolfReviewBuild, type PartyReviewKind } from './party-review-preview';
import './game-night.css';

const TidecallScorecard=tidecallScorecardBuild?lazy(()=>import('./TidecallScorecard')):null;
const BlackoutRecap=blackoutRecapBuild?lazy(()=>import('./BlackoutRecap')):null;
const PartyReviewPanels=(hearthlandsReviewBuild||saigonGridReviewBuild||werewolfReviewBuild)?lazy(()=>import('./PartyReviewPanels')):null;

type PartySeries = { targetRounds: 3 | 5; completedRounds: number; finished: boolean; rotateHost: boolean; playlist?: (keyof typeof gameCatalog)[]; nextPlaylistGame?: keyof typeof gameCatalog | null; standings: { name: string; points: number; wins: number; rounds: number }[] };
type PartyTournament = { podSize: 2 | 3 | 4; round: number; pods: { tableIndex: number; playerIds: string[] }[] };
type PartyView = ReturnType<typeof projectParty> & {
  roomCode?: string | null;
  canCancel?: boolean;
  history?: { gameId: keyof typeof gameCatalog; result: PartyResult; completedAt: number }[];
  series?: PartySeries;
  tournament?: PartyTournament;
};
type RosterCommand = Exclude<PartyCommand, { type: 'join' | 'launch' }>;
type Message = 'missing' | 'invalid' | 'conflict' | 'offline' | 'failure';
const entryPath = '/game-night';
const endpoint = '/api/parties';
const invitationPattern = /^([a-f0-9]{48})\.([A-Za-z0-9_-]{64})$/;

class PartyRequestError extends Error {
  constructor(readonly status: number) { super('Game Night request failed.'); }
}

async function request<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    cache: 'no-store', signal,
    ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new PartyRequestError(response.status);
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export default function GameNight() {
  const allowed = useGameNightAccess();
  const newGamesAccess = useNewGamesAccess();
  const tidecallScorecardAllowed=useTidecallScorecardAccess();
  const blackoutRecapAllowed=useBlackoutRecapAccess();
  const inboxAllowed=usePartyInboxAccess();
  const asyncAllowed=useAsyncMosaicAccess();
  const replayAllowed=useMosaicReplayAccess();
  const nightHistoryAllowed=useNightTransitHistoryAccess();
  const starloomHistoryAllowed=useStarloomHistoryAccess();
  const wildwaysHistoryAllowed=useWildwaysHistoryAccess();
  const clockworkHistoryAllowed=useClockworkHistoryAccess();
  const reviewAccess=usePartyReviewAccess();
  const preferences = useClubPreferences();
  const { locale, afterHours } = preferences;
  const text = gameNightText[locale];
  const [partyId, setPartyId] = useState(() => /^\/game-night\/([a-f0-9]{48})$/.exec(location.pathname)?.[1] ?? '');
  const [party, setParty] = useState<PartyView | null>(null);
  const [entry, setEntry] = useState<'host' | 'join'>(() => partyId ? 'join' : 'host');
  const [name, setName] = useState('');
  const [role, setRole] = useState<PartyRole>('player');
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState('');
  const [nextHost, setNextHost] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [seriesRounds, setSeriesRounds] = useState<3 | 5>(3);
  const [seriesRotate, setSeriesRotate] = useState(true);
  const [playlistPick, setPlaylistPick] = useState<keyof typeof gameCatalog>('collector');
  const [playlistDraft, setPlaylistDraft] = useState<(keyof typeof gameCatalog)[]>([]);
  const [podSize, setPodSize] = useState<2 | 3 | 4>(4);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | ''>('');
  const [disconnected, setDisconnected] = useState(false);
  const [reading, setReading] = useState(Boolean(partyId));
  const writing = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const host = !!party && party.hostId === party.self.id;
  const launched = party?.phase === 'launched';
  const me = party?.members.find(member => member.id === party.self.id);

  useEffect(() => { document.documentElement.lang = locale; }, [locale]);

  function show(next: PartyView) {
    setParty(prior => prior?.id === next.id && (prior.revision > next.revision ||
      (prior.revision === next.revision && prior.roomCode === next.roomCode && prior.canCancel === next.canCancel && JSON.stringify(prior.series) === JSON.stringify(next.series) && JSON.stringify(prior.tournament) === JSON.stringify(next.tournament))) ? prior : next);
    if (!next.canCancel) setConfirmCancel(false);
    if (next.hostId !== next.self.id || next.phase !== 'open') {
      setInvite('');
      setConfirmClose(false);
      setNextHost('');
    }
  }

  useEffect(() => {
    if (!allowed || !partyId || busy) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      clearTimeout(timer);
      if (controller.signal.aborted || writing.current || document.hidden) return;
      refreshing = true;
      try {
        const next = await request<PartyView>(`${endpoint}/${partyId}`, undefined, controller.signal);
        if (controller.signal.aborted || writing.current) return;
        show(next);
        setDisconnected(false);
      } catch (error) {
        if (controller.signal.aborted || writing.current) return;
        if (error instanceof PartyRequestError && error.status === 404) {
          setParty(null);
          setInvite('');
          setConfirmClose(false);
          setConfirmCancel(false);
          setNextHost('');
          setDisconnected(false);
          setEntry('join');
          setMessage('missing');
          setPartyId('');
          history.replaceState(null, '', entryPath);
          return;
        }
        setDisconnected(true);
      } finally {
        refreshing = false;
        if (!controller.signal.aborted && !writing.current) {
          setReading(false);
          timer = setTimeout(() => void refresh(), 2500);
        }
      }
    };
    const wake = () => { if (!document.hidden) void refresh(); };
    void refresh();
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(timer);
      controller.abort();
      document.removeEventListener('visibilitychange', wake);
    };
  }, [allowed, partyId, busy]);

  async function act(action: () => Promise<void>) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setMessage('');
    try { await action(); }
    catch (error) {
      const status = error instanceof PartyRequestError ? error.status : 0;
      setMessage(status === 404 ? 'missing' : status === 409 ? 'conflict' : status === 400 ? 'invalid' : 'failure');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  async function enter() {
    const ticket = invitationPattern.exec(code.trim());
    if (entry === 'join' && !ticket) { setMessage('invalid'); return; }
    await act(async () => {
      const next = await request<PartyView>(ticket && entry === 'join' ? `${endpoint}/${ticket[1]}/join` : endpoint,
        { name, role, ...(entry === 'join' && ticket ? { invite: ticket[2] } : {}) });
      setPartyId(next.id);
      history.replaceState(null, '', `${entryPath}/${next.id}`);
      setCode('');
      show(next);
      heading.current?.focus();
    });
  }

  async function command(change: RosterCommand) {
    await act(async () => {
      const next = await request<PartyView | undefined>(`${endpoint}/${partyId}/command`, change);
      if (next) show(next);
      else {
        setPartyId('');
        setParty(null);
        setInvite('');
        setConfirmClose(false);
        setNextHost('');
        history.replaceState(null, '', entryPath);
        heading.current?.focus();
      }
    });
  }

  async function makeInvite() {
    await act(async () => {
      setInvite('');
      const issued = await request<{ invite: string }>(`${endpoint}/${partyId}/invite`, {});
      setInvite(`${partyId}.${issued.invite}`);
    });
  }

  async function launchMatch() {
    if (!party) return;
    await act(async () => {
      const { epoch, revision } = party;
      show(await request<PartyView>(`${endpoint}/${partyId}/launch`, { epoch, revision, requestId: crypto.randomUUID() }));
      heading.current?.focus();
    });
  }

  async function cancelMatch() {
    if (!party) return;
    await act(async () => {
      show(await request<PartyView>(`${endpoint}/${partyId}/cancel`, { epoch: party.epoch }));
      heading.current?.focus();
    });
  }

  async function configureSeries(body: { targetRounds: 3 | 5; rotateHost: boolean; playlist?: (keyof typeof gameCatalog)[] } | { clear: true }) {
    if (!party) return;
    await act(async () => {
      show(await request<PartyView>(`${endpoint}/${party.id}/series`, body));
      heading.current?.focus();
    });
  }

  async function configureTournament(body: { podSize: 2 | 3 | 4 } | { clear: true }) {
    if (!party) return;
    setBusy(true); setMessage('');
    try {
      show(await request<PartyView>(`${endpoint}/${party.id}/tournament`, body));
    } catch { setMessage('failure'); }
    finally { setBusy(false); }
  }

  function exportSeries(series: PartySeries) {
    const blob = new Blob([JSON.stringify({ partyId: party?.id, ...series }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `opentaverns-series-${(party?.id ?? 'club').slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const playerCount = party?.members.filter(member => member.role === 'player').length ?? 0;
  function resultLabel(result: PartyResult) {
    if (result.type === 'team') return text.wonBy(text.teams[result.winner]);
    if (result.type === 'players') return text.wonBy(new Intl.ListFormat(locale).format(result.winners));
    return text.noWinner;
  }
  const resultRows = party?.history?.slice().reverse().map(({ gameId, result, completedAt }, index) => <li key={`${gameId}-${completedAt}-${index}`}>
    <strong>{gameCatalog[gameId].name}</strong><span>{resultLabel(result)}</span>
  </li>);
  const hasGame = (id: keyof typeof gameCatalog) => !!party?.history?.some(entry => entry.gameId === id);
  const replayLinks = party ? [
    replayAllowed && hasGame('mosaic') && { href: `/mosaic-history/${party.id}`, label: mosaicReplayLabel[locale] },
    starloomHistoryAllowed && me?.role === 'player' && hasGame('starloom') && { href: `/starloom-history/${party.id}`, label: starloomHistoryLabel[locale] },
    wildwaysHistoryAllowed && me?.role === 'player' && hasGame('wildways') && { href: `/wildways-history/${party.id}`, label: wildwaysHistoryLabel[locale] },
    clockworkHistoryAllowed && me?.role === 'player' && hasGame('clockwork-couriers') && { href: `/clockwork-history/${party.id}`, label: clockworkHistoryLabel[locale] },
    nightHistoryAllowed && hasGame('night-transit') && { href: `/night-transit-history/${party.id}`, label: nightTransitHistoryLabel[locale] },
  ].filter((item): item is { href: string; label: string } => !!item) : [];
  const hasTidecallRecap = !!(TidecallScorecard && tidecallScorecardAllowed && me?.role === 'player' && hasGame('tidecall'));
  const hasBlackoutRecap = !!(BlackoutRecap && blackoutRecapAllowed && me?.role === 'player' && hasGame('blackout'));
  const reviewKinds: PartyReviewKind[] = PartyReviewPanels && me?.role === 'player'
    ? (['hearthlands', 'saigon-grid', 'werewolf'] as const).filter(kind => reviewAccess[kind] && hasGame(kind))
    : [];
  const hasRecaps = hasTidecallRecap || hasBlackoutRecap || reviewKinds.length > 0;
  return <main className="club-home night-party" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    <header className="club-masthead">
      <div className="club-header-inner">
        <ClubWordmark/>
        <nav aria-label={text.title}>
          <a href="/">{text.shelf}</a>
          <a href="/game-night" aria-current="page">{text.title}</a>
          {archiveEnabled && <a href="/archive">{text.archiveLink}</a>}
          <ClubPreferenceControls preferences={preferences}/>
        </nav>
      </div>
    </header>
    <div className="night-party-page">
      <h1 ref={heading} tabIndex={-1}>{text.title}</h1>
      {message && <p className="club-error night-party-notice" role="alert">{text[message]}</p>}
      {disconnected && <p className="night-party-notice" role="status">{text.offline}</p>}
      {allowed === null ? <p role="status">{text.loading}</p> : !allowed ? <p>{text.unavailable}</p> : reading ? <p role="status">{text.loading}</p> : !party || !me ? <>
        <p className="night-party-intro">{text.welcome}</p>
        <section className="club-entry night-party-entry" aria-label={text.title}>
          <div className="club-entry-switch" role="group" aria-label={text.title}>
            <button type="button" aria-pressed={entry === 'host'} onClick={() => { setEntry('host'); setCode(''); setMessage(''); }}>{text.host}</button>
            <button type="button" aria-pressed={entry === 'join'} onClick={() => { setEntry('join'); setMessage(''); }}>{text.join}</button>
          </div>
          <form className="club-form" onSubmit={event => { event.preventDefault(); void enter(); }}>
            <fieldset disabled={busy}>
              <label>{text.name}<input name="name" value={name} onChange={event => setName(event.target.value)} maxLength={24} required autoComplete="nickname"/></label>
              <label>{text.role}<select value={role} onChange={event => setRole(event.target.value as PartyRole)}>
                <option value="player">{text.player}</option><option value="spectator">{text.spectator}</option>
              </select></label>
              {entry === 'join' && <div>
                <label>{text.code}<input value={code} onChange={event => setCode(event.target.value)} maxLength={113}
                  aria-describedby="party-code-help" required autoComplete="off" autoCapitalize="off" spellCheck={false}/></label>
                <small id="party-code-help">{text.codeHelp}</small>
              </div>}
              <button type="submit" className="club-primary">{entry === 'join' ? text.join : text.host}</button>
            </fieldset>
          </form>
        </section>
      </> : <>
        {inboxAllowed && <a className="club-button" href={`/party-inbox/${party.id}`}>{partyInboxLabel[locale]}</a>}
        {asyncAllowed && <a className="club-button" href="/async-mosaic-queue">{{en:'My async turns',de:'Meine asynchronen Züge',vi:'Các lượt của tôi'}[locale]}</a>}
        {asyncAllowed && me.role==='player' && <a className="club-button" href={`/async-mosaic/${party.id}`}>{asyncMosaicLabel[locale]}</a>}
        {!launched && <p className="night-party-intro">{allowed.canLaunch ? text.matchScope : text.scope}</p>}
        {resultRows?.length ? <section className="night-party-results" aria-labelledby="party-results-title">
          <h2 id="party-results-title">{text.results}</h2>
          <ul>{resultRows[0]}</ul>
          {(replayLinks.length > 0 || hasRecaps) && <nav className="night-party-archive" aria-label={text.archiveNav}>
            {replayLinks.length > 0 && <div className="night-party-archive-group">
              <small>{text.replaysHeading}</small>
              <div className="night-party-archive-items">
                {replayLinks.map(item => <a key={item.href} className="club-button" href={item.href}>{item.label}</a>)}
              </div>
            </div>}
            {hasRecaps && <div className="night-party-archive-group">
              <small>{text.recapsHeading}</small>
              <div className="night-party-archive-items">
                {hasTidecallRecap && TidecallScorecard && <Suspense><TidecallScorecard key={party.id} partyId={party.id} locale={locale}/></Suspense>}
                {hasBlackoutRecap && BlackoutRecap && <Suspense><BlackoutRecap key={party.id} partyId={party.id} locale={locale}/></Suspense>}
                {reviewKinds.map(kind => PartyReviewPanels && <Suspense key={kind}><PartyReviewPanels gameId={kind} partyId={party.id} locale={locale}/></Suspense>)}
              </div>
            </div>}
          </nav>}
          {resultRows.length > 1 && <details><summary>{text.earlierResults}</summary><ul>{resultRows.slice(1)}</ul></details>}
        </section> : null}
        {(party.series || (host && !launched)) && <section className="night-party-series" aria-labelledby="party-series-title">
          <h2 id="party-series-title">{text.seriesHeading}</h2>
          {party.series ? <>
            <p>{party.series.finished ? text.seriesComplete : text.seriesProgress(party.series.completedRounds, party.series.targetRounds)}</p>
            <ol className="night-party-standings">
              {party.series.standings.map(row => <li key={row.name}><strong>{row.name}</strong><span>{row.points} {text.seriesPts} · {row.wins} {text.seriesWins}</span></li>)}
            </ol>
            {party.series.standings.length > 0 && party.series.completedRounds > 0 && (() => {
              const top = [...party.series.standings].sort((a, b) => b.wins - a.wins || b.points - a.points)[0]!;
              const distinctGames = new Set(party.history?.map(h => h.gameId) ?? []).size;
              return <div className="night-party-awards" aria-label={text.seriesAwards}>
                <small>{text.seriesAwards}: <strong>{text.awardTop}: {top.name} ({top.wins})</strong>{distinctGames > 1 ? ` · ${text.awardGames}: ${distinctGames} games` : ''}</small>
              </div>;
            })()}
            <div className="night-party-actions">
              <button type="button" className="night-party-button" onClick={() => exportSeries(party.series!)}>{text.seriesExport}</button>
              {!launched && party.series.nextPlaylistGame && party.tally.some(t => t.gameId === party.series!.nextPlaylistGame) && (
                <button type="button" className="night-party-button" disabled={busy}
                  onClick={() => void command({ type: 'vote', epoch: party.epoch, version: party.self.voteVersion, gameId: party.series!.nextPlaylistGame! })}>
                  {text.playlistVoteNext(gameCatalog[party.series.nextPlaylistGame].name)}
                </button>
              )}
              {host && !launched && <button type="button" className="night-party-button" disabled={busy} onClick={() => void configureSeries({ clear: true })}>{text.seriesClear}</button>}
            </div>
            {party.series.playlist && party.series.playlist.length > 0 && (
              <p className="night-party-playlist">
                {party.series.playlist.map((gid, i) => (
                  <span key={`${gid}-${i}`} data-current={i === party.series!.completedRounds || undefined}>
                    {i < party.series!.completedRounds ? '✓ ' : i === party.series!.completedRounds ? '▸ ' : ''}{gameCatalog[gid].name}{i < party.series!.playlist!.length - 1 ? ' → ' : ''}
                  </span>
                ))}
              </p>
            )}
          </> : <div className="night-party-actions">
            <label>{text.seriesRounds} <select aria-label={text.seriesRounds} value={seriesRounds} onChange={e => setSeriesRounds(Number(e.target.value) as 3 | 5)}>
              <option value={3}>3</option><option value={5}>5</option>
            </select></label>
            <label className="night-party-check"><input type="checkbox" checked={seriesRotate} onChange={e => setSeriesRotate(e.target.checked)}/> {text.seriesRotateHost}</label>
            {party.tally.length > 0 && (() => {
              const eligible = party.tally.map(t => t.gameId);
              const selected = eligible.includes(playlistPick) ? playlistPick : eligible[0]!;
              return (
                <>
                  <label>{text.playlistLabel} <select aria-label={text.playlistLabel} value={selected} onChange={e => setPlaylistPick(e.currentTarget.value as keyof typeof gameCatalog)}>
                    {eligible.map(gid => <option key={gid} value={gid}>{gameCatalog[gid].name}</option>)}
                  </select></label>
                  <button type="button" className="night-party-button" disabled={playlistDraft.length >= 5} onClick={() => {
                    setPlaylistDraft(cur => [...cur, selected].slice(0, 5));
                  }}>{text.playlistAdd} ({playlistDraft.length}/5)</button>
                </>
              );
            })()}
            <button type="button" className="night-party-button" disabled={busy} onClick={() => {
              const payload = playlistDraft.length >= 2 ? { targetRounds: seriesRounds, rotateHost: seriesRotate, playlist: playlistDraft } : { targetRounds: seriesRounds, rotateHost: seriesRotate };
              setPlaylistDraft([]);
              void configureSeries(payload);
            }}>{text.seriesStart}</button>
          </div>}
        </section>}
        {(party.tournament || (host && !launched && playerCount >= 4)) && <section className="night-party-series" aria-labelledby="party-tournament-title">
          <h2 id="party-tournament-title">{text.tournamentHeading}</h2>
          {party.tournament ? <>
            <p>{text.tournamentRound(party.tournament.round)}</p>
            <ul className="night-party-standings">
              {party.tournament.pods.map(pod => <li key={pod.tableIndex}>
                <strong>{text.tournamentTable(pod.tableIndex)}</strong>
                <span>{pod.playerIds.map(pid => party.members.find(m => m.id === pid)?.name ?? pid).join(', ')}</span>
              </li>)}
            </ul>
            {host && !launched && <div className="night-party-actions">
              <button type="button" className="night-party-button" disabled={busy || playerCount < 4} onClick={() => void configureTournament({ podSize })}>{text.tournamentGenerate}</button>
              <button type="button" className="night-party-button" disabled={busy} onClick={() => void configureTournament({ clear: true })}>{text.tournamentClear}</button>
            </div>}
          </> : <div className="night-party-actions">
            <label>{text.tournamentPodSize} <select aria-label={text.tournamentPodSize} value={podSize} onChange={e => setPodSize(Number(e.target.value) as 2 | 3 | 4)}>
              <option value={2}>2</option><option value={3}>3</option><option value={4}>4</option>
            </select></label>
            <button type="button" className="night-party-button" disabled={busy || playerCount < 4} onClick={() => void configureTournament({ podSize })}>{text.tournamentGenerate}</button>
          </div>}
          {playerCount < 4 && !party.tournament && <p>{text.tournamentNeedPlayers}</p>}
        </section>}
        <fieldset className="night-party-layout" disabled={busy || disconnected} aria-busy={busy}>
          <section aria-labelledby="party-roster-title">
            <h2 id="party-roster-title">{text.roster}</h2>
            <p className="night-party-count">{playerCount} {text.players} · {party.members.length - playerCount} {text.spectators}</p>
            <ul className="night-party-roster">
              {party.members.map(member => <li key={member.id}>
                <div><strong>{member.name}</strong> {member.id === party.self.id && <small>· {text.you}</small>}
                  {member.id === party.hostId && <small> · {text.hostBadge}</small>}</div>
                <span data-ready={member.ready}>{member.role === 'spectator' ? text.spectator : member.ready ? text.ready : text.waiting}</span>
              </li>)}
            </ul>
            {!launched && <div className="night-party-actions">
              {me.role === 'player' && <button className="club-primary" type="button" onClick={() => void command({ type: 'ready', epoch: party.epoch, version: party.self.readyVersion, ready: !me.ready })}>
                {me.ready ? text.markWaiting : text.markReady}
              </button>}
              <label>{text.changeRole}<select value={me.role} onChange={event => void command({ type: 'role', epoch: party.epoch, role: event.target.value as PartyRole })}>
                <option value="player">{text.player}</option><option value="spectator">{text.spectator}</option>
              </select></label>
            </div>}
          </section>
          <section aria-labelledby="party-ballot-title">
            <h2 id="party-ballot-title">{launched && party.launch ? gameCatalog[party.launch.gameId].name : text.ballot}</h2>
            {launched ? <>
              {party.roomCode ? <a className="club-primary night-party-open" href={`/t/${party.roomCode}`}>{text.openTable}</a> : <>
                <p role="status">{text.roomPending}</p>
                {host && allowed.canLaunch && <button className="night-party-button" type="button" onClick={() => void launchMatch()}>{text.retryLaunch}</button>}
              </>}
              {party.canCancel && <div className="night-party-cancel">
                {confirmCancel ? <div className="night-party-actions" role="group" aria-label={text.confirmCancelTable}>
                  <p>{text.confirmCancelTable}</p>
                  <button className="night-party-button" type="button" onClick={() => setConfirmCancel(false)}>{text.keepTable}</button>
                  <button className="club-primary" type="button" onClick={() => void cancelMatch()}>{text.cancelTable}</button>
                </div> : <button className="night-party-button" type="button" onClick={() => setConfirmCancel(true)}>{text.cancelTable}</button>}
              </div>}
            </> : <>
              {party.tally.length ? <ul className="night-party-ballot">{party.tally.filter(({ gameId }) => !isNewGame(gameId) || newGamesAccess !== false).map(({ gameId, votes }) => <li key={gameId}>
                <button type="button" aria-pressed={party.self.vote === gameId} onClick={() => void command({ type: 'vote', epoch: party.epoch, version: party.self.voteVersion, gameId })}>
                  <strong>{gameCatalog[gameId].name}</strong><span>{party.winner === gameId && <b>{text.leading} · </b>}{text.voteCount(votes)}</span>
                </button>
              </li>)}</ul> : <p>{text.noGames}</p>}
              <div className="night-party-actions">
                {party.self.vote && <button type="button" className="night-party-button" onClick={() => void command({ type: 'vote', epoch: party.epoch, version: party.self.voteVersion, gameId: null })}>{text.clearVote}</button>}
                {host && allowed.canLaunch && <button className="club-primary" type="button" onClick={() => void launchMatch()}
                  disabled={!party.winner || party.members.some(member => member.role === 'player' && !member.ready)}>{text.launch}</button>}
              </div>
            </>}
          </section>
          {!launched && <section className="night-party-desk" aria-label={host ? text.invitation : text.leave}>
            {host ? <>
              <div>
                <h2>{text.invitation}</h2>
                <p>{text.inviteHelp}</p>
                <div className="night-party-actions">
                  <button type="button" className="night-party-button" onClick={() => void makeInvite()}>{invite ? text.rotate : text.issue}</button>
                  {invite && <CopyInviteButton url={invite} label={text.copy} locale={locale} className="night-party-button" feedback={text}/>}
                </div>
              </div>
              <div>
                {party.members.length > 1 && <div className="night-party-actions">
                  <label>{text.pickHost}<select value={nextHost} onChange={event => setNextHost(event.target.value)}>
                    <option value="">{text.pickHost}</option>
                    {party.members.filter(member => member.id !== party.self.id).map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                  </select></label>
                  <button type="button" className="night-party-button" disabled={!party.members.some(member => member.id === nextHost)}
                    onClick={() => void command({ type: 'transfer-host', epoch: party.epoch, memberId: nextHost })}>{text.transfer}</button>
                </div>}
                {confirmClose ? <div role="group" aria-label={text.confirmClose} className="night-party-actions">
                  <p>{text.confirmClose}</p>
                  <button type="button" className="night-party-button" onClick={() => setConfirmClose(false)}>{text.cancel}</button>
                  <button type="button" className="club-primary" onClick={() => void command({ type: 'dissolve', epoch: party.epoch })}>{text.close}</button>
                </div> : <button type="button" className="night-party-button" onClick={() => setConfirmClose(true)}>{text.close}</button>}
              </div>
            </> : <button type="button" className="night-party-button" onClick={() => void command({ type: 'leave', epoch: party.epoch })}>{text.leave}</button>}
          </section>}
        </fieldset>
        {!launched && <p className="night-party-note">{text.resets}</p>}
      </>}
    </div>
    <footer className="club-footer"><a href="/">{text.shelf}</a></footer>
  </main>;
}
