import { useEffect, useRef, useState } from 'react';
import { gameNightEnabled, gameNightLabel, useGameNightAccess } from './game-night-preview';
import { archiveEnabled } from './archive-flags';
import { gameCatalog, gameIds, isNewGame, type GameId } from '@opentaverns/game-catalog';
import { CatalogueArt } from './CatalogueArt';
import { catalogueGenres, catalogueMeta, catalogueText, shelfTags, type ShelfTag } from './catalogue-text';
import { RulesButton } from './Rules';
import { ClubPreferenceControls, ClubWordmark, type ClubPreferences } from './ClubPreferences';
import './catalogue.css';
import { ShelfLearningLinks } from './tutorials/ShelfLearningLinks';

const groupSizes = Array.from({ length: 18 }, (_, index) => index + 1);

type Props = {
  preferences: ClubPreferences;
  previewAccess: boolean;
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
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState<ShelfTag | 'all'>('all');
  const { afterHours, locale, uiLocale } = props.preferences;
  const text = catalogueText[uiLocale];
  const submitting = useRef(false);
  const entryRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const isHost = !code && entry === 'host';
  const selected = gameCatalog[gameId];
  const visibleGames: readonly GameId[] = props.previewAccess ? gameIds : gameIds.filter(id => !isNewGame(id));
  const query = search.trim().toLowerCase();
  const tagLabel: Record<ShelfTag, string> = {
    coop: text.tagCoop, party: text.tagParty, duel: text.tagDuel, strategy: text.tagStrategy, quick: text.tagQuick,
  };
  const compatible = visibleGames.filter(id => {
    const { name, minPlayers, maxPlayers } = gameCatalog[id];
    if (groupSize && !(groupSize >= minPlayers && groupSize <= maxPlayers)) return false;
    if (tag !== 'all' && !catalogueMeta[id].tags.includes(tag)) return false;
    if (query) {
      const hay = `${name} ${catalogueGenres[id][uiLocale]} ${catalogueGenres[id].en}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = uiLocale;
    return () => { document.documentElement.lang = previous; };
  }, [uiLocale]);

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
        <ClubWordmark/>
        <nav aria-label={text.navigation}>
          <a className="club-nav-shelf" href={code ? '/' : '#collection'} aria-current={!code ? 'page' : undefined}>{text.shelf}</a>
          {!code && <ClubMastheadLinks locale={uiLocale} archiveLabel={text.archive}/>}
          <ClubPreferenceControls preferences={props.preferences}/>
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
            <label>{text.choose}<select value={gameId} onChange={event => setGameId(event.target.value as GameId)}>{visibleGames.map(id => {
              const { name, minPlayers, maxPlayers } = gameCatalog[id];
              return <option key={id} value={id}>{name} · {minPlayers}–{maxPlayers} {text.playerRange}</option>;
            })}</select></label>
            {selected.pacing && <label>{text.pace}<select value={pacing} onChange={event => setPacing(event.target.value as Props['pacing'])}>
              <option value="RELAXED">{text.relaxed}</option><option value="STANDARD">{text.standard}</option><option value="FAST">{text.fast}</option>
            </select></label>}
            <label className="club-checkbox"><input type="checkbox" checked={hostOnly} onChange={event => setHostOnly(event.target.checked)}/><span>{text.hostOnly}<small>{text.hostHelp}</small></span></label>
            <div className="club-form-actions">
              <button type="submit" className="club-primary" name="create" disabled={loading}>{loading ? text.opening : text.create}</button>
              <div className="entry-game-note"><RulesButton gameId={gameId} label={text.rules} locale={uiLocale}/></div>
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
        <div className="club-shelf-tools">
          <input type="search" className="club-search" aria-label={text.search} placeholder={text.searchPlaceholder}
            value={search} onChange={event => setSearch(event.target.value)}/>
          <div className="club-tag-row" role="group" aria-label={text.category}>
            <button type="button" className="club-chip" aria-pressed={tag === 'all'} onClick={() => setTag('all')}>{text.allCategories}</button>
            {shelfTags.map(item => (
              <button key={item} type="button" className="club-chip" aria-pressed={tag === item} onClick={() => setTag(item)}>{tagLabel[item]}</button>
            ))}
          </div>
          <button type="button" className="club-chip club-random" disabled={compatible.length === 0} onClick={() => {
            if (!compatible.length) return;
            const pick = compatible[Math.floor(Math.random() * compatible.length)]!;
            choose(pick);
          }}>{text.randomGame}</button>
        </div>
        {compatible.length === 0 ? (
          <div className="club-empty-shelf" role="status">
            <p>{text.noMatches}</p>
            <button type="button" className="club-chip" onClick={() => { setSearch(''); setTag('all'); setGroupSize(0); }}>{text.clearFilters}</button>
          </div>
        ) : <div className="club-editions">{compatible.map(id => {
          const { name, minPlayers, maxPlayers } = gameCatalog[id];
          return <article className="club-edition" data-game={id} key={id}>
            <button className="club-cover game-volume" type="button" aria-label={text.chooseBox + ' ' + name} aria-pressed={gameId === id} onClick={() => choose(id)}>
              <span className="club-cover-title">{name}</span>
              <CatalogueArt game={id}/>
            </button>
            <div className="club-cover-details">
              <p>{minPlayers}–{maxPlayers} {text.playerRange} <span aria-hidden="true">·</span> {catalogueGenres[id][uiLocale]}</p>
              <p className="club-minutes">{catalogueMeta[id].minutes} {text.minutes}</p>
              <RulesButton gameId={id} label={text.rules + ' ' + name} className="edition-rules" locale={uiLocale}/>
              <ShelfLearningLinks gameId={id} locale={locale}/>
            </div>
          </article>;
        })}</div>}
      </section>}
    </div>

    <footer className="club-footer"><a href="/couch">{text.couch}</a> <a href="/manage">{text.register}</a></footer>
  </main>;
}

function ClubMastheadLinks({ locale, archiveLabel }: { locale: keyof typeof gameNightLabel; archiveLabel: string }) {
  const gameNightAccess = useGameNightAccess();
  const showGameNight = gameNightEnabled && gameNightAccess;
  return (
    <>
      {showGameNight && <a href="/game-night">{gameNightLabel[locale]}</a>}
      {archiveEnabled && <a href="/archive">{archiveLabel}</a>}
    </>
  );
}
