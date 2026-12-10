import { useEffect, useReducer, useRef, useState } from 'react';
import { tracks, type Color } from '@opentaverns/starloom/client';
import type { RulesLocale } from '../Rules';
import { createStarloomTutorial, starloomTutorialReducer, starloomTutorialView } from './starloom-model';
import { starloomLessonText } from './starloom-tutorial-text';
import './starloom-tutorial.css';

const markings: Record<Color, string> = {
  Azure: 'M1 15h18M5 11h10M8 7h4',
  Violet: 'm2 14 8-10 8 10-8-4Z',
  Amber: 'M3 9h14M10 2v14M5 4l10 10M15 4 5 14',
  Teal: 'M2 14 9 2l9 12ZM6 14l4-7 4 7',
};
const results = ['insight', 'energy', 'prestige'] as const;

export default function StarloomTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState(initialLocale);
  const [state, dispatch] = useReducer(starloomTutorialReducer, 0, createStarloomTutorial);
  const firstDie = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const view = starloomTutorialView(state);
  const t = starloomLessonText[locale];
  const playing = view.phase === 'playing';
  useEffect(() => {
    if (!playing) result.current?.focus();
    else if (view.attempt > 0) firstDie.current?.focus();
  }, [playing, view.attempt]);
  return <main className="starloom-lesson" lang={locale}>
    <header className="stl-bar"><a href="/#collection"><span aria-hidden="true">←</span> {t.exit}</a>
      <label>{t.language}<select value={locale} onChange={event => setLocale(event.target.value as RulesLocale)}>
        <option value="en" lang="en">English</option><option value="de" lang="de">Deutsch</option><option value="vi" lang="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div className="stl-page">
      <div className="stl-heading"><p className="stl-edition">{t.edition}</p><h1>{t.title}</h1><p>{t.objective}</p></div>
      {playing ? <div className="stl-work">
        <section className="stl-instruments" aria-labelledby="stl-tray">
          <h2 id="stl-tray">{t.tray}</h2>
          <div className="stl-dice">{view.dice.map((die, index) => <button key={die.id} ref={index === 0 ? firstDie : undefined}
            className={'stl-die stl-' + die.color.toLowerCase()}
            aria-label={`${t.colors[die.color]} ${die.value}, ${t.die} ${index + 1}`}
            aria-pressed={view.selectedDie === die.id} disabled={!die.available} onClick={() => dispatch({ type: 'select-die', die: die.id })}>
            <span className="stl-die-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <b aria-hidden="true">{die.value}</b>
            <svg viewBox="0 0 20 18" aria-hidden="true"><path d={markings[die.color]} fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
          </button>)}</div>
          <fieldset><legend>{t.track}</legend><div className="stl-controls">
            {tracks.map(track => <button key={track} aria-pressed={view.selectedTrack === track} onClick={() => dispatch({ type: 'select-track', track })}>{t.tracks[track]}</button>)}
          </div></fieldset>
          <fieldset><legend>{t.focus}</legend><div className="stl-controls stl-focus">
            {([-1, 0, 1] as const).map(focus => <button key={focus} aria-pressed={view.selectedFocus === focus}
              disabled={!view.selectedDie || !view.legalFocus.includes(focus)}
              onClick={() => dispatch({ type: 'select-focus', focus })}>{focus < 0 ? '−1' : focus > 0 ? '+1' : t.noFocus}</button>)}
          </div></fieldset>
        </section>
        <section className="stl-draft" aria-labelledby="stl-preview">
          <h2 id="stl-preview">{t.preview}</h2>
          <div className="stl-readout" role="status" aria-atomic="true">
            {view.preview ? <dl>
              <div><dt>{t.adjustedValue}</dt><dd>{view.preview.adjustedValue}</dd></div>
              {results.filter(resource => view.preview!.output[resource]).map(resource =>
                <div key={resource}><dt>{t.resources[resource]}</dt><dd>+{view.preview!.output[resource]}</dd></div>)}
              <div><dt>{t.cost}</dt><dd>{Math.abs(view.selectedFocus)}</dd></div>
            </dl> : <p>{t.unselected}</p>}
          </div>
          <p className="stl-remaining">{t.focusLeft}: <strong>{view.focusRemaining}</strong></p>
          <details><summary>{t.hint}</summary><p>{t.hintBody}</p></details>
          {view.feedback && <p className="stl-feedback" role="alert">{t[view.feedback]}</p>}
          <button className="stl-confirm" disabled={!view.canConfirm} onClick={() =>
            dispatch({ type: 'confirm', attempt: view.attempt, revision: view.revision, draftVersion: view.draftVersion })}>{t.confirm}</button>
        </section>
      </div> : <section className="stl-result">
        <h2 ref={result} tabIndex={-1}>{view.phase === 'complete' ? t.complete : t.skipped}</h2>
        <p role="status">{view.phase === 'complete' ? t.victory : t.skippedBody}</p>
      </section>}
      <footer className="stl-footer"><p>{t.local}</p><div>
        <button onClick={() => dispatch({ type: 'retry' })}>{t.retry}</button>
        {playing && <button onClick={() => dispatch({ type: 'skip' })}>{t.skip}</button>}
      </div></footer>
    </div>
  </main>;
}
