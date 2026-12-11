import { useEffect, useReducer, useRef, useState } from 'react';
import type { Transport } from '@opentaverns/night-transit';
import type { RulesLocale } from '../Rules';
import { createNightTransitTutorial, nightTransitTutorialReducer, nightTransitTutorialView } from './night-transit-model';
import { nightTransitText } from './night-transit-tutorial-text';
import './night-transit-tutorial.css';

function RouteSample({mode}:{mode?:Transport}) {
  return <svg className={`ntl-sample ntl-${mode?.toLowerCase()??'empty'}`} viewBox="0 0 52 15" aria-hidden="true">
    <path d="M5 8h42"/><circle cx={5} cy={8} r={3}/><circle cx={47} cy={8} r={3}/>
  </svg>;
}

export default function NightTransitTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}) {
  const [locale,setLocale]=useState(initialLocale);
  const [state,dispatch]=useReducer(nightTransitTutorialReducer,0,createNightTransitTutorial);
  const firstRoute=useRef<HTMLButtonElement>(null);
  const result=useRef<HTMLHeadingElement>(null);
  const t=nightTransitText[locale],view=nightTransitTutorialView(state),staged=view.stagedRoute;
  const clue=view.publicClue;
  useEffect(()=>{
    if(view.phase!=='playing')result.current?.focus();
    else if(view.attempt>0)firstRoute.current?.focus();
  },[view.attempt,view.phase]);
  return <main className="night-transit-lesson" lang={locale}>
    <header className="ntl-bar"><a href="/">{t.exit}</a><label>{t.language}<select value={locale} onChange={event=>setLocale(event.target.value as RulesLocale)}>
      <option value="en" lang="en">English</option><option value="de" lang="de">Deutsch</option><option value="vi" lang="vi">Tiếng Việt</option>
    </select></label></header>
    <div className="ntl-body"><h1>{t.title}</h1><p>{t.objective}</p>
      {view.phase==='playing'?<div className="ntl-work"><section className="ntl-choices">
        <h2>{t.choose}</h2><p role="status">{view.feedback?t.feedback[view.feedback]:staged?t.pending:t.available}</p>
        <div className="ntl-routes">{view.routes.map((route,index)=>
          <button key={`${route.to}:${route.transport}`} type="button" ref={index===0?firstRoute:undefined}
            aria-label={t.route(t.modes[route.transport],route.to)}
            aria-pressed={route.to===staged?.to&&route.transport===staged.transport}
            onClick={()=>dispatch({type:'stage',to:route.to,transport:route.transport})}>
            <RouteSample mode={route.transport}/><span><b>{t.station} {route.to}</b><small>{route.name}</small></span><span>{t.modes[route.transport]}</span>
          </button>)}</div>
      </section><section className="ntl-preview">
        <h2>{t.diagram}</h2>
        <div className="ntl-diagram">
          <div className="ntl-station"><span>{t.from}</span><b>{view.station.id}</b><small>{view.station.name}</small></div>
          <div className="ntl-line"><RouteSample mode={staged?.transport}/>{staged&&<span>{t.modes[staged.transport]}</span>}</div>
          <div className="ntl-station"><span>{t.to}</span><b>{staged?.to??'—'}</b>{staged&&<small>{staged.name}</small>}</div>
        </div>
        <div className="ntl-actions">
          <button type="button" disabled={!staged} onClick={()=>dispatch({type:'undo'})}>{t.clear}</button>
          <button type="button" className="ntl-primary" disabled={!view.canConfirm}
            onClick={()=>dispatch({type:'confirm',attempt:view.attempt,revision:view.revision,draftVersion:view.draftVersion})}>{t.confirm}</button>
        </div>
      </section><div className="ntl-notes">
        <details><summary>{t.hint}</summary>
          {view.guidedRoute&&<p>{t.example(t.modes[view.guidedRoute.transport],view.guidedRoute.to)}</p>}<p>{t.hintText}</p></details>
        <details><summary>{t.clueRules}</summary><p>{t.clueText}</p></details>
        <button type="button" className="ntl-link" onClick={()=>dispatch({type:'skip'})}>{t.skip}</button>
      </div></div>:<section className="ntl-result">
        <h2 ref={result} tabIndex={-1}>{view.phase==='complete'?t.complete:t.skipped}</h2>
        {view.phase==='complete'?<div className="ntl-evidence">
          <section aria-labelledby="ntl-private-heading">
            <h3 id="ntl-private-heading">{t.privateTitle}</h3><div className="ntl-private-station"><b>{t.station} {view.station.id}</b><p>{view.station.name}</p></div>
          </section>
          {clue&&<section aria-labelledby="ntl-public-heading">
            <h3 id="ntl-public-heading">{t.publicTitle}</h3><p><strong>{t.publicStep(clue.step)} · {t.modes[clue.transport]}</strong></p>
            <p>{clue.sighting!==null?t.sighting(clue.sighting):t.noSighting}</p>
          </section>}
        </div>:<p>{t.skippedText}</p>}
        <button type="button" className="ntl-primary" onClick={()=>dispatch({type:'retry'})}>{t.retry}</button>
      </section>}
    </div>
  </main>;
}
