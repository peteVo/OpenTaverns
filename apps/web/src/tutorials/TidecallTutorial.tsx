import { useEffect, useReducer, useRef, useState } from 'react';
import type { Suit } from '@opentaverns/tidecall/client';
import type { RulesLocale } from '../Rules';
import { tidecallLessonText } from './tidecall-tutorial-text';
import { createTidecallTutorial, tidecallTutorialReducer, tidecallTutorialView } from './tidecall-model';
import './tidecall-tutorial.css';

const marks: Record<Suit, string> = {
  WAVE: 'M3 9Q7 3 12 9T21 9M3 16Q7 10 12 16T21 16',
  WIND: 'M2 7h13q5 0 5-4M2 12h20M2 17h12q4 0 4 4',
  REEF: 'm12 2 9 10-9 10-9-10ZM3 12h18M12 2v20',
  SUN: 'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
};

function Card({ suit, rank, name, publicCard = false }: { suit: Suit; rank: number; name: string; publicCard?: boolean }) {
  return <span className={'tcl-card tcl-' + suit.toLowerCase()} role={publicCard ? 'img' : undefined} aria-label={publicCard ? `${name} ${rank}` : undefined}>
    <span className="tcl-card-rank">{rank}</span>
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d={marks[suit]}/>{suit === 'SUN' && <circle cx="12" cy="12" r="4"/>}
    </svg>
    <span className="tcl-card-suit">{name}</span>
  </span>;
}

export default function TidecallTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState(initialLocale);
  const [state, dispatch] = useReducer(tidecallTutorialReducer, 0, createTidecallTutorial);
  const view = tidecallTutorialView(state);
  const t = tidecallLessonText[locale];
  const leadName = t.suits[view.leadSuit ?? 'SUN'];
  const firstCard = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const playing = view.phase === 'playing';
  useEffect(() => {
    if (!playing) result.current?.focus();
    else if (view.attempt > 0) firstCard.current?.focus();
  }, [playing, view.attempt]);
  return <main className="tidecall-lesson" lang={locale}>
    <header className="tcl-bar"><a href="/#collection"><span aria-hidden="true">←</span> {t.exit}</a>
      <label>{t.language}<select value={locale} onChange={event => setLocale(event.target.value as RulesLocale)}>
        <option value="en" lang="en">English</option><option value="de" lang="de">Deutsch</option><option value="vi" lang="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div className="tcl-page">
      <p className="tcl-edition">{t.edition}</p><h1>{t.title}</h1><p className="tcl-objective">{t.objective}</p>
      <div className="tcl-work">
        <section className="tcl-trick" aria-labelledby="tcl-public">
          <h2 id="tcl-public">{t.trick}</h2>
          <div className="tcl-chart">
            <svg className="tcl-contours" viewBox="0 0 440 170" preserveAspectRatio="none" aria-hidden="true">
              {[0, 1, 2, 3, 4].map(ring => <ellipse key={ring} cx="220" cy="85" rx={77 + ring * 37} ry={23 + ring * 15}/>)}
            </svg>
            {view.trickCards.map((card, index) => <div key={index} className="tcl-played">
              <Card suit={card.suit} rank={card.rank} name={t.suits[card.suit]} publicCard/>
              <span>{card.learner ? t.played : t.lead}</span>
            </div>)}
          </div>
        </section>
        {playing ? <div className="tcl-actions"><section aria-labelledby="tcl-hand">
          <h2 id="tcl-hand">{t.hand}</h2><p>{t.choose}</p>
          <div className="tcl-hand">{view.hand.map((card, index) => <button key={card.id} ref={index === 0 ? firstCard : undefined}
            aria-label={`${t.suits[card.suit]} ${card.rank}`} aria-pressed={view.selectedCard === card.id}
            onClick={() => dispatch({ type: 'select-card', card: card.id })}>
            <Card suit={card.suit} rank={card.rank} name={t.suits[card.suit]}/>
          </button>)}</div></section>
          {view.feedback && <p className="tcl-feedback" role="alert">{view.feedback === 'follow-suit' ? t['follow-suit'](leadName) : t[view.feedback]}</p>}
          <button className="tcl-confirm" disabled={!view.canConfirm} onClick={() =>
            dispatch({ type: 'confirm', attempt: view.attempt, revision: view.revision, draftVersion: view.draftVersion })}>{t.confirm}</button>
          <details><summary>{t.hint}</summary><p>{t.hintBody(leadName)}</p></details>
        </div> : <section className="tcl-result">
          <h2 ref={result} tabIndex={-1}>{view.phase === 'complete' ? t.complete : t.skipped}</h2>
          <p role="status">{view.phase === 'complete' ? t.success(leadName) : t.skippedBody}</p>
        </section>}
      </div>
      <footer className="tcl-footer"><p>{t.local}</p><div>
        <button onClick={() => dispatch({ type: 'retry' })}>{t.retry}</button>
        {playing && <button onClick={() => dispatch({ type: 'skip' })}>{t.skip}</button>}
      </div></footer>
    </div>
  </main>;
}
