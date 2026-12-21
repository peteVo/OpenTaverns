import { useEffect, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import type { Family } from '@opentaverns/mosaic/client';
import type { RulesLocale } from '../Rules';
import { createMosaicTutorial, mosaicTutorialReducer, mosaicTutorialView } from './mosaic-model';
import { PracticeDifficultyBar } from './PracticeDifficultyBar';
import { lessonText } from './mosaic-tutorial-text';
import type { PracticeCopy } from './mosaic-practice-text';
import './mosaic-tutorial.css';

const coordinate = (i: number) => String.fromCharCode(65 + i % 5) + (1 + Math.floor(i / 5));
const paths: Record<Family,string> = {
  Tide:'M2 7 Q6 3 10 7 T18 7 M2 13 Q6 9 10 13 T18 13',
  Fern:'M5 17 14 3 M8 12 4 9 M10 9 16 8 M11 7 8 4',
  Ember:'M10 2 17 12 12 17 5 16 3 11Z M10 9 13 13 10 16 7 13Z',
  Ochre:'M10 1v18 M1 10h18 M4 4l12 12 M4 16 16 4',
  Orchid:'M10 10Q-1 0 7 2Q10 3 10 10Q18-1 18 7Q17 10 10 10Q21 20 13 18Q10 17 10 10Q2 21 2 13Q3 10 10 10',
};
function Tile({family}:{family:Family}) {
  return <svg className={'ml-tile ml-'+family.toLowerCase()} viewBox="0 0 20 20" aria-hidden="true"><path d={paths[family]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
export default function MosaicTutorial({initialLocale='en',practice}:{initialLocale?:RulesLocale;practice?:Record<RulesLocale,PracticeCopy>}) {
  const [locale,setLocale]=useState<RulesLocale>(initialLocale);
  const [state,dispatch]=useReducer(mosaicTutorialReducer,0,(attempt)=>createMosaicTutorial(attempt,practice?'practice':'lesson'));
  const [cursor,setCursor]=useState(12);
  const buttons=useRef<Array<HTMLButtonElement|null>>([]);
  const paletteStart=useRef<HTMLButtonElement>(null);
  const result=useRef<HTMLHeadingElement>(null);
  const t=lessonText[locale], view=mosaicTutorialView(state), playing=view.phase==='playing';
  const p=practice?.[locale];
  const step=!view.selectedOfferId?0:1+view.placements.length;
  // Changing the language must not reset focus or start a new lesson.
  useEffect(()=>{
    if(view.phase!=='playing')result.current?.focus();
    else if(view.attempt>0 || (practice && view.revision>0))paletteStart.current?.focus();
  },[view.attempt,view.phase,view.revision,practice]);
  function finishedBoard(board: typeof view.board, label:string){
    return <div className="ml-finished-board" role="group" aria-label={label}>{board.map((tile,i)=><span key={i}>
      {tile&&<><Tile family={tile.family}/><span className="ml-sr">{coordinate(i)}: {t.family[tile.family]}</span></>}</span>)}</div>;
  }
  function focusCell(i:number){setCursor(i);buttons.current[i]?.focus();}
  function move(e:KeyboardEvent<HTMLButtonElement>,i:number) {
    const row=Math.floor(i/5),col=i%5;
    const target=({ArrowUp:Math.max(0,row-1)*5+col,ArrowDown:Math.min(4,row+1)*5+col,
      ArrowLeft:row*5+Math.max(0,col-1),ArrowRight:row*5+Math.min(4,col+1),Home:row*5,End:row*5+4} as Record<string,number>)[e.key];
    if(target!==undefined){e.preventDefault();focusCell(target);}
  }
  function retry(){
    dispatch({type:'retry'});setCursor(12);
  }
  function finish(type:'skip'|'confirm'){
    dispatch(type==='skip'?{type}:{type,attempt:view.attempt,revision:view.revision,draftVersion:view.draftVersion});
  }
  return <main className="mosaic-lesson" lang={locale}>
    <header className="ml-bar"><a href="/"><span aria-hidden="true">←</span> {t.exit}</a>
      <label>{p?.language??t.language}<select value={locale} onChange={e=>setLocale(e.target.value as RulesLocale)}>
        <option value="en" lang="en">English</option><option value="de" lang="de">Deutsch</option><option value="vi" lang="vi">Tiếng Việt</option>
      </select></label></header>
    <div className="ml-page"><h1>{p?.title??t.title}</h1><p className="ml-objective">{p?.objective??t.objective}</p>
      {p && playing && <>
        <PracticeDifficultyBar difficulty={state.difficulty} onChange={difficulty=>dispatch({type:'difficulty',difficulty})} locale={locale}/>
        <p role="status">{p.round} {view.round} / 10 · {p.guide}: {view.guideTotal}</p>
      </>}
      {playing ? <div className="ml-work"><div className="ml-tools">
        <h2>{t.market}</h2><div className="ml-market">
          {view.market.map((p,i)=>p&&<button key={p.id} ref={i===0?paletteStart:undefined}
            aria-label={t.palette+' '+(i+1)+': '+p.tiles.map(tile=>t.family[tile.family]).join(' + ')}
            aria-pressed={p.id===view.selectedOfferId}
            onClick={()=>{dispatch({type:'select',offerId:p.id});focusCell(12);}}>
            <span className="ml-index">{(i+1).toString().padStart(2,'0')}</span>
            {p.tiles.map(tile=><span className="ml-sample" key={tile.id}><Tile family={tile.family}/>{t.family[tile.family]}</span>)}
          </button>)}</div>
        <details><summary>{t.hint}</summary><p>{p?.hint??t.hintText}</p></details>
        <details><summary>{p?.commissions??t.rules}</summary><p>{p?.scoring??t.ruleText}</p>{p&&<ul>{view.commissions.map(id=><li key={id}>{p.descriptions[id]}</li>)}</ul>}</details>
        {p&&<details><summary>{p.guide}</summary>{finishedBoard(view.guideBoard,p.guide)}</details>}
      </div><section className="ml-board-section">
        <h2>{t.board}</h2><p className="ml-step" role="status">{view.feedback?t.feedback[view.feedback]:(p&&step<3?(step===0?p.choose:p.place):t.steps[step])}</p>
        <p id="ml-key-help">{t.boardHelp}</p>
        <div className="ml-grid" role="group" aria-label={t.board} aria-describedby="ml-key-help">
          {view.preview.map((tile,i)=><button key={i} type="button"
            ref={el=>{buttons.current[i]=el;}} tabIndex={i===cursor?0:-1}
            onFocus={()=>setCursor(i)} onKeyDown={e=>move(e,i)} data-legal={view.legalCells.includes(i)}
            aria-label={coordinate(i)+': '+(tile?t.family[tile.family]:t.empty)}
            onClick={()=>dispatch({type:'place',cell:i})}><span>{coordinate(i)}</span>{tile&&<Tile family={tile.family}/>}</button>)}
        </div><p className="ml-points">{p?.projected??t.points}: <strong>{p?view.total:view.connectionPoints}</strong></p>
        <div className="ml-actions"><button disabled={!view.placements.length} onClick={()=>dispatch({type:'undo'})}>{t.undo}</button>
        <button className="ml-primary" disabled={!view.canConfirm} onClick={()=>finish('confirm')}>{t.confirm}</button></div>
        <button className="ml-text-button" onClick={()=>finish('skip')}>{p?.end??t.skip}</button>
      </section></div> : <section className="ml-result">
        <h2 ref={result} tabIndex={-1}>{view.phase==='complete'?(p?.result??t.complete):(p?.ended??t.skipped)}</h2>
        {view.phase==='complete'?<>
          {p?<ol aria-label={p.result}>{view.standings.map(s=><li key={s.player}>{s.player==='learner'?p.you:p.guide}: <strong>{s.total}</strong>{s.winner && ' · '+(view.standings.every(r=>r.winner)?p.shared:p.winner)}</li>)}</ol>:<p className="ml-points">{t.points}: <strong>{view.connectionPoints}</strong></p>}
          {finishedBoard(view.board,t.board)}
          {p&&<details><summary>{p.guide}</summary>{finishedBoard(view.guideBoard,p.guide)}</details>}
          {!p && view.guideTurns>0&&<><h3>{t.guide}</h3><p>{t.guideText}</p><ul>{view.guideBoard.map((tile,i)=>tile&&<li key={i}>{coordinate(i)} · {t.family[tile.family]}</li>)}</ul></>}
        </>:<p>{t.skippedText}</p>}
        <button className="ml-primary" onClick={retry}>{p?.retry??t.retry}</button>
      </section>}
    </div>
  </main>;
}
