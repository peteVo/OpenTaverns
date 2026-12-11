import { useEffect, useReducer, useRef, useState } from 'react';
import { portsOf, type Direction, type Habitat, type Route } from '@opentaverns/wildways';
import type { RulesLocale } from '../Rules';
import { createWildwaysTutorial, wildwaysTutorialReducer, wildwaysTutorialView } from './wildways-model';
import { wildwaysText } from './wildways-tutorial-text';
import './wildways-tutorial.css';

const edges=[
  {x:0,y:-1,index:0}, {x:1,y:0,index:1}, {x:0,y:1,index:2}, {x:-1,y:0,index:3},
] as const;
const paths=['M15 15Q12 8 15 0','M15 15Q21 12 30 15','M15 15Q12 22 15 30','M15 15Q7 12 0 15'];
const symbols:Record<Habitat,string>={
  Meadow:'M7 23q3-6 7 0m3-8q3-6 7 0m-16-3q3-6 7 0m3 13q3-6 7 0',
  Forest:'M4 23 10 8l6 15Zm12-3 5-12 5 12Zm-6 3v3m11-6v3',
  Highland:'M3 23 11 8l8 15Zm11-3 5-11 8 14',
};
function Tile({habitat,route,ports}:{habitat:Habitat;route:Route|null;ports:Direction[]}) {
  return <svg viewBox="0 0 30 30" className={`wlt-tile wlt-${habitat.toLowerCase()}`} aria-hidden="true">
    <path d={symbols[habitat]} fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"/>
    {route&&<g className={route==='Trail'?'wlt-trail':'wlt-stream'}>{ports.map(direction=><path key={direction} d={paths[direction]}/>)}</g>}
  </svg>;
}

export default function WildwaysTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}) {
  const [locale,setLocale]=useState(initialLocale);
  const [state,dispatch]=useReducer(wildwaysTutorialReducer,0,createWildwaysTutorial);
  const firstTile=useRef<HTMLButtonElement>(null);
  const result=useRef<HTMLHeadingElement>(null);
  const t=wildwaysText[locale], view=wildwaysTutorialView(state), playing=view.phase==='playing';
  const chosen=view.market.find(p=>p?.id===view.selectedOfferId);
  const display=playing?view.preview:view.board;
  const origin=display.find(p=>p.x===0&&p.y===0);
  useEffect(()=>{
    if(view.phase!=='playing')result.current?.focus();
    else if(view.attempt>0)firstTile.current?.focus();
  },[view.attempt,view.phase]);
  return <main className="wildways-lesson" lang={locale}>
    <header className="wlt-bar"><a href="/">{t.exit}</a><label>{t.language}<select value={locale} onChange={event=>setLocale(event.target.value as RulesLocale)}>
      <option value="en" lang="en">English</option><option value="de" lang="de">Deutsch</option><option value="vi" lang="vi">Tiếng Việt</option>
    </select></label></header>
    <div className="wlt-body"><h1>{t.title}</h1><p>{t.objective}</p>
      {playing||view.phase==='complete'?<div className="wlt-work">
        {playing&&<div className="wlt-market"><h2>{t.market}</h2><div className="wlt-offers">
          {view.market.map((offer,i)=>offer&&<button type="button" ref={i===0?firstTile:undefined} key={offer.id}
            aria-label={`${t.tile} ${i+1}: ${t.habitat[offer.tile.habitat]}`}
            aria-pressed={offer.id===view.selectedOfferId} onClick={()=>dispatch({type:'select',offerId:offer.id})}>
            <Tile {...offer.tile}/><b>{t.habitat[offer.tile.habitat]}</b>
            {offer.tile.route&&<span>{t.route[offer.tile.route]}</span>}</button>)}
        </div>
        {chosen&&<div className="wlt-rotate">
          <Tile {...chosen.tile} ports={view.selectedPorts}/><p><strong>{t.habitat[chosen.tile.habitat]}</strong> · {t.angle}: {view.orientation*90}°
            {view.selectedPorts.length>0&&<small>{t.ports}: {view.selectedPorts.map(p=>t.compass[p]).join(', ')}</small>}</p>
          <div><button type="button" onClick={()=>dispatch({type:'rotate',direction:'counterclockwise'})}>{t.rotateLeft}</button>
          <button type="button" onClick={()=>dispatch({type:'rotate',direction:'clockwise'})}>{t.rotateRight}</button></div>
        </div>}
        </div>}
        <section className="wlt-map">
          <h2>{t.board}</h2>
          {playing&&<p role="status">{view.feedback?t.feedback[view.feedback]:t.steps[view.target?2:chosen?1:0]}</p>}
          <div className="wlt-grid" role="group" aria-label={t.board}>
            {origin&&<div className="wlt-origin" role="img" aria-label={`${t.origin}: ${t.habitat[origin.habitat]}`}><Tile {...origin}/><span>{t.origin}</span></div>}
            {edges.map(edge=>{
              const tile=display.find(p=>p.x===edge.x&&p.y===edge.y);
              const label=`${t.compass[edge.index]}: ${tile?t.habitat[tile.habitat]:t.empty}${playing&&tile?` · ${t.staged}`:''}`;
              const face=<><span>{t.compass[edge.index]}</span>{tile&&<Tile {...tile} ports={portsOf(tile,tile.orientation)}/>}</>;
              const className=`wlt-edge wlt-edge-${edge.index}`;
              return playing?<button key={edge.index} className={className} type="button" aria-label={label} aria-pressed={!!tile}
                onClick={()=>dispatch({type:'place',x:edge.x,y:edge.y})}>{face}</button>:
                tile?<div key={edge.index} className={className} role="img" aria-label={label}>{face}<span>{t.habitat[tile.habitat]}</span></div>:null;
            })}
          </div>
          {playing&&<><div className="wlt-actions">
            <button type="button" disabled={!view.target} onClick={()=>dispatch({type:'undo'})}>{t.undo}</button>
            <button type="button" className="wlt-primary" disabled={!view.canConfirm} onClick={()=>dispatch({type:'confirm',attempt:view.attempt,revision:view.revision,draftVersion:view.draftVersion})}>{t.confirm}</button>
          </div><details><summary>{t.hint}</summary><p>{t.hintText}</p></details>
          <details><summary>{t.rule}</summary><p>{t.ruleText}</p></details>
          <button type="button" className="wlt-link" onClick={()=>dispatch({type:'skip'})}>{t.skip}</button></>}
        </section>
        {view.phase==='complete'&&<section className="wlt-result"><h2 ref={result} tabIndex={-1}>{t.complete}</h2>
          <p>{t.completeText}</p><button className="wlt-primary" type="button" onClick={()=>dispatch({type:'retry'})}>{t.retry}</button></section>}
      </div>:<section className="wlt-result"><h2 ref={result} tabIndex={-1}>{t.skipped}</h2>
        <p>{t.skippedText}</p><button className="wlt-primary" type="button" onClick={()=>dispatch({type:'retry'})}>{t.retry}</button></section>}
    </div>
  </main>;
}
