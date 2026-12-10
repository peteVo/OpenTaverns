import { useEffect, useRef, useState } from 'react';
import { gameCatalog, gameIds, type GameId } from '@opentaverns/game-catalog';
import { CatalogueArt } from './CatalogueArt';
import { catalogueGenres, catalogueText } from './catalogue-text';
import { RulesButton, type RulesLocale } from './Rules';
import './catalogue.css';

const groupSizes = Array.from({ length: 17 }, (_, index) => index + 2);
const targetMinutes: Partial<Record<GameId, string>> = { mosaic: '15–25', 'clockwork-couriers': '20–30', 'night-transit': '25–45', starloom: '20–35' };

type Props = {
  gameId: GameId; setGameId: (id: GameId) => void;
  pacing: 'RELAXED' | 'STANDARD' | 'FAST'; setPacing: (pace: Props['pacing']) => void;
  name: string; setName: (name: string) => void;
  code: string; codeInput: string; setCodeInput: (code: string) => void;
  spectator: boolean; setSpectator: (watch: boolean) => void;
  hostOnly: boolean; setHostOnly: (hostOnly: boolean) => void;
  loading: boolean; error: string; create: () => Promise<void>; join: () => Promise<void>;
};

export default function Home(props: Props) {
  const { gameId, setGameId, name, setName, code, codeInput, setCodeInput, pacing, setPacing, loading, error, spectator, setSpectator, hostOnly, setHostOnly, create, join } = props;
  const [entry, setEntry] = useState<'host' | 'join'>('host');
  const [groupSize, setGroupSize] = useState(0);
  const [afterHours, setAfterHours] = useState(() => localStorage.getItem('opentaverns.club.theme') === 'after-hours');
  const [locale, setLocale] = useState<RulesLocale>(() => {
    const stored = localStorage.getItem('opentaverns.club.language');
    return stored === 'de' || stored === 'vi' ? stored : 'en';
  });
  const text = catalogueText[locale];
  const submitting = useRef(false);
  const entryRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const isHost = !code && entry === 'host';
  const selected = gameCatalog[gameId];
  const compatible = gameIds.filter(id => {
    const { minPlayers, maxPlayers } = gameCatalog[id];
    return !groupSize || groupSize >= minPlayers && groupSize <= maxPlayers;
  });

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = locale;
    localStorage.setItem('opentaverns.club.language', locale);
    return () => { document.documentElement.lang = previous; };
  }, [locale]);

  function toggleTheme() {
    const next = !afterHours;
    setAfterHours(next);
    localStorage.setItem('opentaverns.club.theme', next ? 'after-hours' : 'daylight');
  }

  function choose(id: GameId) {
    setGameId(id);
    setEntry('host');
    requestAnimationFrame(() => {
      nameRef.current?.focus({ preventScroll: true });
      entryRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    try { await (isHost ? create() : join()); }
    finally { submitting.current = false; }
  }

  return <main className="club-home" data-theme={afterHours ? 'after-hours' : 'daylight'}>
    <a className="skip-link" href="#table-entry">{text.skip}</a>
    <header className="club-masthead">
      <div className="club-header-inner">
        <a className="club-wordmark" href="/">
          <svg viewBox="0 0 42 38" aria-hidden="true"><path fill="currentColor" d="M16 1h16v16H16zM1 22h16v16H1zM25 22h16v16H25z"/><circle cx="24" cy="9" r="3"/><circle cx="9" cy="30" r="3"/><circle cx="33" cy="30" r="3"/></svg>
          OpenTaverns
        </a>
        <nav aria-label={text.navigation}>
          <a href={code ? '/' : '#collection'}>{text.shelf}</a>
          <select className="club-language" aria-label={text.language} value={locale} onChange={event => setLocale(event.target.value as RulesLocale)}>
            <option value="en" lang="en">EN</option><option value="de" lang="de">DE</option><option value="vi" lang="vi">VI</option>
          </select>
          <button type="button" className="club-theme" aria-label={text.theme} aria-pressed={afterHours} onClick={toggleTheme}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2a8.8 8.8 0 1 0 8.4 12A9.9 9.9 0 0 1 13.5 2Z"/></svg><span>{text.theme}</span>
          </button>
        </nav>
      </div>
    </header>

    <div className="club-layout" data-invitation={!!code}>
      <section className="club-entry" id="table-entry" ref={entryRef} aria-labelledby="entry-heading" tabIndex={-1}>
        {!code && <div className="club-entry-switch" role="group" aria-label={text.entry}>
          <button type="button" aria-pressed={isHost} onClick={() => setEntry('host')}>{text.host}</button>
          <button type="button" aria-pressed={!isHost} onClick={() => {
            setEntry('join');
            requestAnimationFrame(() => (name ? codeRef : nameRef).current?.focus());
          }}>{text.join}</button>
        </div>}
        <h2 id="entry-heading">{code ? text.invitationHeading : isHost ? text.hostHeading : text.joinHeading}</h2>
        <form className="entry-form club-form" aria-busy={loading} onSubmit={event => { event.preventDefault(); void submit(); }}>
          <label>{text.name}<input ref={nameRef} value={name} maxLength={24} onChange={event => setName(event.target.value)} placeholder={text.nameHint} autoComplete="nickname" aria-describedby={error ? 'entry-error' : undefined}/></label>
          {isHost ? <>
            <label>{text.choose}<select value={gameId} onChange={event => setGameId(event.target.value as GameId)}>{gameIds.map(id => {
              const { name, minPlayers, maxPlayers } = gameCatalog[id];
              return <option key={id} value={id}>{name} · {minPlayers}–{maxPlayers} {text.playerRange}</option>;
            })}</select></label>
            {selected.pacing && <label>{text.pace}<select value={pacing} onChange={event => setPacing(event.target.value as Props['pacing'])}>
              <option value="RELAXED">{text.relaxed}</option><option value="STANDARD">{text.standard}</option><option value="FAST">{text.fast}</option>
            </select></label>}
            <label className="club-checkbox"><input type="checkbox" checked={hostOnly} onChange={event => setHostOnly(event.target.checked)}/><span>{text.hostOnly}<small>{text.hostHelp}</small></span></label>
            <div className="club-form-actions">
              <button type="submit" className="club-primary" name="create" disabled={loading}>{loading ? text.opening : text.create}</button>
              <div className="entry-game-note"><RulesButton gameId={gameId} label={text.rules} locale={locale}/></div>
            </div>
          </> : <>
            <label>{text.tableCode}<input ref={codeRef} value={code || codeInput} readOnly={!!code} maxLength={6} onChange={event => setCodeInput(event.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={text.placeholderCode}/></label>
            <label className="club-checkbox"><input type="checkbox" checked={spectator} onChange={event => setSpectator(event.target.checked)}/>{text.watch}</label>
            <button type="submit" className="club-primary" name="join" disabled={loading}>{loading ? text.joining : text.joinAction}</button>
          </>}
          {error && <p className="club-error" id="entry-error" role="alert">{error}</p>}
        </form>
      </section>

      {!code && <section className="club-shelf" id="collection" aria-labelledby="shelf-title">
        <div className="club-shelf-heading">
          <h1 id="shelf-title">{text.shelf}</h1>
          <label>{text.players}<select aria-label={text.players} value={groupSize} onChange={event => setGroupSize(Number(event.target.value))}>
            <option value={0}>{text.anyGroup}</option>{groupSizes.map(number => <option key={number} value={number}>{number}</option>)}
          </select></label>
        </div>
        <div className="club-editions">{compatible.map(id => {
          const { name, minPlayers, maxPlayers } = gameCatalog[id];
          return <article className="club-edition" data-game={id} key={id}>
            <button className="club-cover game-volume" type="button" aria-label={text.chooseBox + ' ' + name} aria-pressed={gameId === id} onClick={() => choose(id)}>
              <span className="club-cover-title">{name}</span>
              <CatalogueArt game={id}/>
            </button>
            <div className="club-cover-details">
              <p>{minPlayers}–{maxPlayers} {text.playerRange} <span aria-hidden="true">·</span> {catalogueGenres[id][locale]}</p>
              {targetMinutes[id] && <p>{targetMinutes[id]} {text.minutes}</p>}
              <RulesButton gameId={id} label={text.rules + ' ' + name} className="edition-rules" locale={locale}/>
            </div>
          </article>;
        })}</div>
      </section>}
    </div>

    <footer className="club-footer"><a href="/manage">{text.register}</a></footer>
  </main>;
}
