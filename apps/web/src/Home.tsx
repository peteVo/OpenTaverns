import { useEffect, useRef, useState } from 'react';
import { gameNightEnabled, gameNightLabel, useGameNightAccess } from './game-night-preview';
import { gameCatalog, gameIds, releasedGameIds, type GameId } from '@opentaverns/game-catalog';
import { CatalogueArt } from './CatalogueArt';
import { catalogueGenres, catalogueText } from './catalogue-text';
import { RulesButton } from './Rules';
import { ClubPreferenceControls, ClubWordmark, type ClubPreferences } from './ClubPreferences';
import './catalogue.css';
import { starloomPracticeEnabled, tidecallPracticeEnabled, cipherTutorialEnabled, guildforgePracticeEnabled, guildforgeTutorialEnabled, hearthlandsTutorialEnabled, mosaicPracticeEnabled, saigonGridTutorialEnabled, werewolfTutorialEnabled, blackoutTutorialEnabled, clockworkPracticeEnabled, clockworkTutorialEnabled, mosaicTutorialEnabled, nightTransitPracticeEnabled, nightTransitTutorialEnabled, starloomTutorialEnabled, tidecallTutorialEnabled, wildwaysPracticeEnabled, wildwaysTutorialEnabled } from './tutorials/preview-flags';

const starloomPracticeLabel = { en: 'Practice Starloom solo', de: 'Starloom allein üben', vi: 'Tập chơi Starloom một mình' };
const tidecallPracticeLabel = { en: 'Practice Tidecall solo', de: 'Tidecall allein üben', vi: 'Tập chơi Tidecall một mình' };
const mosaicPracticeLabel = { en: 'Practice Mosaic solo', de: 'Mosaic allein üben', vi: 'Tập chơi Mosaic một mình' };
const wildwaysPracticeLabel = { en: 'Practice Wildways solo', de: 'Wildways allein üben', vi: 'Tập chơi Wildways một mình' };
const clockworkPracticeLabel = { en: 'Practice Clockwork Couriers solo', de: 'Clockwork Couriers allein üben', vi: 'Tập chơi Clockwork Couriers một mình' };
const cipherLessonLabel = { en: 'Learn Cipher', de: 'Cipher lernen', vi: 'Học chơi Cipher' };
const guildforgeLessonLabel = { en: 'Learn Guildforge', de: 'Guildforge lernen', vi: 'Học chơi Guildforge' };
const guildforgePracticeLabel = { en: 'Practice Guildforge solo', de: 'Guildforge allein üben', vi: 'Tập chơi Guildforge một mình' };
const hearthlandsLessonLabel = { en: 'Learn Hearthlands', de: 'Hearthlands lernen', vi: 'Học chơi Hearthlands' };
const mosaicLessonLabel = { en: 'Learn Mosaic', de: 'Mosaic lernen', vi: 'Học chơi Mosaic' };
const clockworkLessonLabel = { en: 'Learn Clockwork Couriers', de: 'Clockwork Couriers lernen', vi: 'Học chơi Clockwork Couriers' };
const starloomLessonLabel = { en: 'Learn Starloom', de: 'Starloom lernen', vi: 'Học chơi Starloom' };
const wildwaysLessonLabel = { en: 'Learn Wildways', de: 'Wildways lernen', vi: 'Học chơi Wildways' };
const nightTransitPracticeLabel = { en: 'Practice Night Transit solo', de: 'Night Transit allein üben', vi: 'Tập chơi Night Transit một mình' };
const nightTransitLessonLabel = { en: 'Learn Night Transit', de: 'Night Transit lernen', vi: 'Học chơi Night Transit' };
const tidecallLessonLabel = { en: 'Learn Tidecall', de: 'Tidecall lernen', vi: 'Học chơi Tidecall' };

const saigonGridLessonLabel = { en: 'Learn Saigon Grid', de: 'Saigon Grid lernen', vi: 'Học chơi Saigon Grid' };

const werewolfLessonLabel = { en: 'Learn Werewolf', de: 'Werewolf lernen', vi: 'Học chơi Werewolf' };

const blackoutLessonLabel = { en: 'Blackout: Seal a response', de: 'Blackout: Antwort versiegeln', vi: 'Blackout: Niêm phong phản hồi' };

const groupSizes = Array.from({ length: 17 }, (_, index) => index + 2);
const targetMinutes: Partial<Record<GameId, string>> = { mosaic: '15–25', 'clockwork-couriers': '20–30', 'night-transit': '25–45', starloom: '20–35' };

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
  const { afterHours, locale } = props.preferences;
  const text = catalogueText[locale];
  const submitting = useRef(false);
  const entryRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const isHost = !code && entry === 'host';
  const selected = gameCatalog[gameId];
  const visibleGames: readonly GameId[] = props.previewAccess ? gameIds : releasedGameIds;
  const compatible = visibleGames.filter(id => {
    const { minPlayers, maxPlayers } = gameCatalog[id];
    return !groupSize || groupSize >= minPlayers && groupSize <= maxPlayers;
  });

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = locale;
    return () => { document.documentElement.lang = previous; };
  }, [locale]);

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
          <a href={code ? '/' : '#collection'}>{text.shelf}</a>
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
              <div className="entry-game-note"><RulesButton gameId={gameId} label={text.rules} locale={locale}/></div>
            </div>
          </> : <>
            <label>{text.tableCode}<input ref={codeRef} value={code || codeInput} readOnly={!!code} maxLength={6} onChange={event => setCodeInput(event.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={text.placeholderCode}/></label>
            <label className="club-checkbox"><input type="checkbox" checked={spectator} onChange={event => setSpectator(event.target.checked)}/>{text.watch}</label>
            <button type="submit" className="club-primary" name="join" disabled={loading}>{loading ? text.joining : text.joinAction}</button>
          </>}
          {error && <p className="club-error" id="entry-error" role="alert">{error}</p>}
        </form>
        {gameNightEnabled && !code && <GameNightEntry locale={locale}/>}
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
              {starloomPracticeEnabled && id === 'starloom' && <a className="edition-lesson" href={`/practice/starloom?lang=${locale}`}>{starloomPracticeLabel[locale]}</a>}
              {tidecallPracticeEnabled && id === 'tidecall' && <a className="edition-lesson" href={`/practice/tidecall?lang=${locale}`}>{tidecallPracticeLabel[locale]}</a>}
              {mosaicPracticeEnabled && id === 'mosaic' && <a className="edition-lesson" href={`/practice/mosaic?lang=${locale}`}>{mosaicPracticeLabel[locale]}</a>}
              {wildwaysPracticeEnabled && id === 'wildways' && <a className="edition-lesson" href={`/practice/wildways?lang=${locale}`}>{wildwaysPracticeLabel[locale]}</a>}
              {clockworkPracticeEnabled && id === 'clockwork-couriers' && <a className="edition-lesson" href={`/practice/clockwork-couriers?lang=${locale}`}>{clockworkPracticeLabel[locale]}</a>}
              {hearthlandsTutorialEnabled && id === 'hearthlands' && <a className="edition-lesson" href={`/learn/hearthlands?lang=${locale}`}>{hearthlandsLessonLabel[locale]}</a>}
              {mosaicTutorialEnabled && id === 'mosaic' && <a className="edition-lesson" href={`/learn/mosaic?lang=${locale}`}>{mosaicLessonLabel[locale]}</a>}
              {clockworkTutorialEnabled && id === 'clockwork-couriers' && <a className="edition-lesson" href={`/learn/clockwork-couriers?lang=${locale}`}>{clockworkLessonLabel[locale]}</a>}
              {starloomTutorialEnabled && id === 'starloom' && <a className="edition-lesson" href={`/learn/starloom?lang=${locale}`}>{starloomLessonLabel[locale]}</a>}
              {wildwaysTutorialEnabled && id === 'wildways' && <a className="edition-lesson" href={`/learn/wildways?lang=${locale}`}>{wildwaysLessonLabel[locale]}</a>}
              {nightTransitPracticeEnabled && id === 'night-transit' && <a className="edition-lesson" href={`/practice/night-transit?lang=${locale}`}>{nightTransitPracticeLabel[locale]}</a>}
              {nightTransitTutorialEnabled && id === 'night-transit' && <a className="edition-lesson" href={`/learn/night-transit?lang=${locale}`}>{nightTransitLessonLabel[locale]}</a>}
              {cipherTutorialEnabled && id === 'cipher' && <a className="edition-lesson" href={`/learn/cipher?lang=${locale}`}>{cipherLessonLabel[locale]}</a>}
              {guildforgeTutorialEnabled && id === 'guildforge' && <a className="edition-lesson" href={`/learn/guildforge?lang=${locale}`}>{guildforgeLessonLabel[locale]}</a>}
              {guildforgePracticeEnabled && id === 'guildforge' && <a className="edition-lesson" href={`/practice/guildforge?lang=${locale}`}>{guildforgePracticeLabel[locale]}</a>}
              {tidecallTutorialEnabled && id === 'tidecall' && <a className="edition-lesson" href={`/learn/tidecall?lang=${locale}`}>{tidecallLessonLabel[locale]}</a>}
              {saigonGridTutorialEnabled && id === 'saigon-grid' && <a className="edition-lesson" href={`/learn/saigon-grid?lang=${locale}`}>{saigonGridLessonLabel[locale]}</a>}
              {werewolfTutorialEnabled && id === 'werewolf' && <a className="edition-lesson" href={`/learn/werewolf?lang=${locale}`}>{werewolfLessonLabel[locale]}</a>}
              {blackoutTutorialEnabled && id === 'blackout' && <a className="edition-lesson" href={`/learn/blackout?lang=${locale}`}>{blackoutLessonLabel[locale]}</a>}
            </div>
          </article>;
        })}</div>
      </section>}
    </div>

    <footer className="club-footer"><a href="/manage">{text.register}</a></footer>
  </main>;
}

function GameNightEntry({ locale }: { locale: keyof typeof gameNightLabel }) {
  return useGameNightAccess() ? <p className="entry-game-note"><a href="/game-night">{gameNightLabel[locale]}</a></p> : null;
}
