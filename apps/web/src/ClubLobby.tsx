import { useEffect, useRef, useState, type ReactNode } from 'react';
import { gameCatalog, gameIds, type GameId } from '@opentaverns/game-catalog';
import type { AnyPreset } from '@opentaverns/game-catalog/presets';
import { QRCodeSVG } from 'qrcode.react';
import { CatalogueArt } from './CatalogueArt';
import { ClubPreferenceControls, ClubWordmark, type ClubPreferences } from './ClubPreferences';
import { CopyInviteButton } from './InvitationCopy';
import { RulesButton } from './Rules';
import { catalogueGenres, catalogueText } from './catalogue-text';
import { gameNightEnabled, gameNightLabel, gameNightReturn } from './game-night-preview';
import { lobbyText } from './lobby-text';
import './club-lobby.css';

type Seat = { id: string; name: string; connected: boolean; bot: boolean };
type LobbyRoom = {
  gameId: GameId; code: string; inviteUrl: string; seats: Seat[]; partyId?: string;
  presetId?: string;
  cipherCustomWordCount?: number;
  botDifficulty?: 'casual' | 'standard';
  host: string; hostName: string; hostOnly: boolean; isHost: boolean; self: string | null; spectator: boolean;
};

export type LobbyOptions = {
  preferences: ClubPreferences;
  connected: boolean;
  retry?: () => void;
};

type Props = LobbyOptions & {
  room: LobbyRoom;
  error: string;
  start: () => Promise<void>;
  manageBot: (seat?: string, difficulty?: 'casual' | 'standard') => Promise<void>;
  kickSeat?: (seatId: string) => Promise<void>;
  switchGame?: (gameId: GameId) => Promise<void>;
  selectPreset?: (presetId: string) => Promise<void>;
  saveCustomWords?: (words: string[] | null) => Promise<void>;
  settings?: ReactNode;
  setupReady?: boolean;
  assignments?: ReadonlyMap<string, string>;
};

const startLabels: Partial<Record<GameId, string>> = {
  'clockwork-couriers': 'Begin deliveries', starloom: 'Start observing', 'night-transit': 'Begin pursuit',
};

export function ConnectionNotice({ preferences, retry, retrying = false }: Pick<LobbyOptions, 'preferences' | 'retry'> & { retrying?: boolean }) {
  const text = lobbyText[preferences.uiLocale];
  return <div className="club-connection club-surface" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <span role="status">{text.reconnecting}</span>
    {retry && <button type="button" className="club-button" aria-disabled={retrying || undefined}
      onClick={() => { if (!retrying) retry(); }}>{text.retry}</button>}
  </div>;
}

export function ClubLobby({ room, preferences, connected, retry, error, start, manageBot, kickSeat, switchGame, selectPreset, saveCustomWords, settings, setupReady = true, assignments }: Props) {
  const { uiLocale: locale, afterHours } = preferences;
  const text = lobbyText[locale];
  const { name, minPlayers, maxPlayers } = gameCatalog[room.gameId];
  const [busy, setBusy] = useState<'start' | 'seats' | 'kick' | 'switch' | 'preset' | 'words' | null>(null);
  const [botDiff, setBotDiff] = useState<'casual' | 'standard'>(room.botDifficulty ?? 'standard');
  const [nextGame, setNextGame] = useState<GameId>(room.gameId);
  const [gamePresets, setGamePresets] = useState<readonly AnyPreset[]>([]);
  const [rawWords, setRawWords] = useState('');
  const actionPending = useRef(false);
  const parsedWords = [...new Set(rawWords.split(/[,\n]+/).map(w => w.trim()).filter(Boolean))];
  useEffect(() => {
    if (room.gameId === 'werewolf' || room.gameId === 'night-transit') { setGamePresets([]); return; }
    let alive = true;
    void import('@opentaverns/game-catalog/presets').then(mod => {
      if (alive) setGamePresets(mod.presetsForGame(room.gameId));
    });
    return () => { alive = false; };
  }, [room.gameId]);
  const hasAway = room.seats.some(seat => !seat.bot && !seat.connected);
  const ready = connected && room.seats.length >= minPlayers && room.seats.length <= maxPlayers && !hasAway && setupReady;
  const startLabel = (locale === 'en' ? startLabels[room.gameId] : undefined) ?? text.start(name);
  const readiness = room.seats.length < minPlayers ? text.minimum(minPlayers)
    : hasAway ? (room.partyId ? text.partyAwayHint : text.awayHint) : setupReady ? text.enough : text.unsaved;

  async function act(kind: 'start' | 'seats' | 'kick' | 'switch' | 'preset' | 'words', target?: string) {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(kind);
    try {
      if (kind === 'start') await start();
      else if (kind === 'seats') await manageBot(target, botDiff);
      else if (kind === 'kick' && kickSeat && target) await kickSeat(target);
      else if (kind === 'switch' && switchGame && target) await switchGame(target as GameId);
      else if (kind === 'preset' && selectPreset && target) await selectPreset(target);
      else if (kind === 'words' && saveCustomWords) await saveCustomWords(target === 'clear' ? null : parsedWords);
    }
    finally { actionPending.current = false; setBusy(null); }
  }

  return <main className="club-surface club-lobby" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    {!connected && <ConnectionNotice preferences={preferences} retry={retry}/>}
    <header className="club-masthead">
      <div className="club-header-inner">
        <ClubWordmark/>
        <nav className="club-lobby-nav" aria-label={catalogueText[locale].navigation}>
          <ClubPreferenceControls preferences={preferences}/>
        </nav>
      </div>
    </header>
    <div className="club-lobby-layout">
      <div className="club-lobby-intro">
        <div className="club-table-title">
          <div className="club-edition club-table-illustration" data-game={room.gameId}><CatalogueArt game={room.gameId}/></div>
          <div><h1>{name}</h1><p>{catalogueGenres[room.gameId][locale]} · {minPlayers}–{maxPlayers} {catalogueText[locale].playerRange}</p></div>
        </div>
        {room.isHost && room.hostOnly
          ? <p className="club-table-role"><strong>{text.hostOnly}</strong> · {room.hostName}</p>
          : room.spectator && <p className="club-table-role">{text.spectator}</p>}
      </div>
      <aside className="club-invite-ticket" aria-labelledby="invite-heading">
        <div className="club-invite-heading">
          <h2 id="invite-heading">{room.partyId ? gameNightLabel[locale] : text.invite}</h2>
          <p className="club-table-code"><span>{text.table}</span> <code>{room.code}</code></p>
        </div>
        <div className="club-invite-actions">
          {room.partyId ? gameNightEnabled && <a className="club-button club-party-link" href={`/game-night/${room.partyId}`}>{gameNightReturn[locale]}</a>
            : <CopyInviteButton url={room.inviteUrl} className="club-button" locale={locale}/>}
          <RulesButton className="club-button" gameId={room.gameId} label={text.rules} locale={locale}/>
        </div>
        {!room.partyId && <details open className="club-invite-scan">
          <summary>{text.scanned}</summary>
          <QRCodeSVG value={room.inviteUrl} size={132} marginSize={3} title={text.scanned}/>
          <code className="club-invite-url">{room.inviteUrl}</code>
        </details>}
      </aside>
      <div className="club-lobby-main">
        <section className="club-seat-section" aria-labelledby="seat-heading">
          <div className="club-section-heading"><h2 id="seat-heading">{text.players}</h2><span>{room.seats.length} / {maxPlayers}</span></div>
          {room.seats.length === 0 && <p className="club-table-note">{text.empty}</p>}
          <ol className="club-roster" role="list">
            {room.seats.map(seat => <li key={seat.id}>
              <span className="club-seat-name">{seat.name}{seat.id === room.self && <small> · {text.you}</small>}{assignments?.get(seat.id) && <small className="club-assignment">{assignments.get(seat.id)}</small>}</span>
              <span className="club-seat-state" data-away={!seat.bot && !seat.connected}>{seat.bot ? text.bot : seat.connected ? text.connected : text.away}{seat.id === room.host ? ` · ${text.host}` : ''}</span>
              {room.isHost && !room.partyId && !seat.connected && !seat.bot && seat.id !== room.host &&
                <button className="club-button club-seat-replace" type="button" disabled={!connected || !!busy} onClick={() => void act('seats', seat.id)}>{text.replaceSeat(seat.name)}</button>}
              {room.isHost && !room.partyId && kickSeat && seat.id !== room.host &&
                <button className="club-button club-seat-remove" type="button" disabled={!connected || !!busy} onClick={() => void act('kick', seat.id)}>{text.removeSeat(seat.name)}</button>}
            </li>)}
          </ol>
          {room.isHost ? <>
            <div className="club-table-actions">
              <button className="club-primary" type="button" disabled={!ready || !!busy} onClick={() => void act('start')}>{busy === 'start' ? text.opening : startLabel}</button>
              {!room.partyId && <>
                <select className="club-button club-inline-select" aria-label={text.botDifficulty} value={botDiff} onChange={e => setBotDiff(e.currentTarget.value as 'casual' | 'standard')}>
                  <option value="casual">{text.botCasual}</option>
                  <option value="standard">{text.botStandard}</option>
                </select>
                <button className="club-button" type="button" disabled={!connected || !!busy || room.seats.length >= maxPlayers} onClick={() => void act('seats')}>{text.add}</button>
              </>}
            </div>
            {!room.partyId && switchGame && (
              <div className="club-switch-game">
                <label>{text.switchGame}
                  <select className="club-button club-inline-select" value={nextGame} onChange={e => setNextGame(e.currentTarget.value as GameId)}>
                    {gameIds.map(id => <option key={id} value={id}>{gameCatalog[id].name} · {gameCatalog[id].minPlayers}–{gameCatalog[id].maxPlayers}</option>)}
                  </select>
                </label>
                <button className="club-button" type="button" disabled={!connected || !!busy || nextGame === room.gameId} onClick={() => void act('switch', nextGame)}>{text.switchAction}</button>
              </div>
            )}
            {connected && <p className="club-table-note">{readiness}{!setupReady && <> <a href="#club-game-setup">{text.settings}</a></>}</p>}
          </> : <p className="club-table-note">{text.waiting}</p>}
          {error && <p className="club-error" role="alert">{error}</p>}
        </section>
        {gamePresets.length > 0 && (
          <section className="club-game-setup" aria-labelledby="preset-heading">
            <h2 id="preset-heading">{text.presets}</h2>
            <div className="club-presets" role="group" aria-label={text.presets}>
              {gamePresets.map(preset => {
                const active = room.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`club-button club-preset-pill${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    disabled={!room.isHost || !connected || !!busy || !selectPreset}
                    title={preset.descriptions[locale]}
                    onClick={() => void act('preset', preset.id)}
                  >
                    {preset.labels[locale]}
                  </button>
                );
              })}
            </div>
            {room.presetId && <p className="club-table-note">{gamePresets.find(p => p.id === room.presetId)?.descriptions[locale]}</p>}
          </section>
        )}
        {room.gameId === 'cipher' && room.isHost && !room.partyId && saveCustomWords && (
          <details className="club-game-setup club-custom-words">
            <summary>{text.customWords}{room.cipherCustomWordCount ? ` · ${text.customWordsActive(room.cipherCustomWordCount)}` : ''}</summary>
            <div className="club-setup-fields">
              <p className="club-table-note">{text.customWordsHint} ({parsedWords.length} / 25 min)</p>
              <textarea
                rows={4}
                value={rawWords}
                onChange={e => setRawWords(e.currentTarget.value)}
                aria-label={text.customWords}
              />
              <div className="club-table-bar-group">
                <button type="button" className="club-button" disabled={!connected || !!busy || parsedWords.length < 25} onClick={() => void act('words', 'save')}>{text.customWordsSave}</button>
                <button type="button" className="club-button" disabled={!connected || !!busy || (!rawWords && !room.cipherCustomWordCount)} onClick={() => { setRawWords(''); void act('words', 'clear'); }}>{text.customWordsClear}</button>
              </div>
            </div>
          </details>
        )}
        {settings && <section className="club-game-setup" id="club-game-setup" aria-labelledby="setup-heading">
          <h2 id="setup-heading">{text.settings}</h2>
          {settings}
        </section>}
      </div>
    </div>
  </main>;
}
