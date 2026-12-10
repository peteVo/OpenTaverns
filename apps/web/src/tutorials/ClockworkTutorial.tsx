import { useEffect, useReducer, useRef, useState } from 'react';
import { coordinate, type Coord } from '@opentaverns/clockwork-couriers';
import type { RulesLocale } from '../Rules';
import { clockworkTutorialReducer, clockworkTutorialView, createClockworkTutorial } from './clockwork-model';
import { clockworkText } from './clockwork-tutorial-text';
import './clockwork-tutorial.css';

const point=(p:Coord)=>({x:15+p.x*26,y:15+p.y*26});
const cell=(p:Coord)=>String.fromCharCode(65+p.x)+(1+p.y);
const slots=[0,1,2] as const;
type Slot=(typeof slots)[number];
type Lesson=ReturnType<typeof clockworkTutorialView>;
type Copy=(typeof clockworkText)['en'];

function Diagram({view,text}:{view:Lesson;text:Copy}){
  const courier=point(view.courier.position);
  const target=view.city.depots.find(depot=>depot.x===0&&depot.y===4);
  const blocked=view.roadworks;
  return <figure className="ctl-city">
    <svg viewBox="0 0 186 186" role="img" aria-label={text.city}>
      {view.city.edges.map(edge=>{
        const a=point(coordinate(edge.a)),b=point(coordinate(edge.b));
        return <line key={edge.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={edge.id===blocked?.id?'ctl-roadworks':'ctl-road'}/>;
      })}
      {view.ticks.map(tick=>{
        if(!tick.movement?.moved)return null;
        const a=point(tick.movement.from),b=point(tick.movement.to);
        return <line key={tick.tick} className="ctl-trace" x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>;
      })}
      <g className="ctl-nodes">{Array.from({length:49},(_,index)=>{
        const p=point(coordinate(index));return <circle key={index} cx={p.x} cy={p.y} r="1.7"/>;
      })}</g>
      {view.city.depots.map(depot=>{
        const p=point(depot);return <rect key={depot.id} x={p.x-3} y={p.y-3} width={6} height={6} className={depot.id===target?.id?'ctl-depot ctl-target':'ctl-depot'}/>;
      })}
      {blocked&&(()=>{
        const a=point(coordinate(blocked.a)),b=point(coordinate(blocked.b));const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
        return <path className="ctl-block" d={`M${x-4} ${y-4}l8 8m0-8-8 8`}/>;
      })()}
      <path className="ctl-courier" d={`M${courier.x} ${courier.y-7}l7 7-7 7-7-7Z`}/>
    </svg>
    <figcaption><ul>
      <li><span className="ctl-key ctl-key-courier" aria-hidden="true"/>{text.courier} · {cell(view.courier.position)}</li>
      {target&&<li><span className="ctl-key ctl-key-depot" aria-hidden="true"/>{text.depot} · {cell(target)}</li>}
      {blocked&&<li><span className="ctl-key ctl-key-block" aria-hidden="true"/>{text.closure} · {cell(coordinate(blocked.a))}–{cell(coordinate(blocked.b))}</li>}
    </ul></figcaption>
  </figure>;
}

export default function ClockworkTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}) {
  const [locale,setLocale]=useState(initialLocale);
  const [active,setActive]=useState<Slot>(0);
  const [state,dispatch]=useReducer(clockworkTutorialReducer,0,createClockworkTutorial);
  const result=useRef<HTMLHeadingElement>(null);
  const s=useRef<Array<HTMLButtonElement|null>>([]);
  const t=clockworkText[locale],view=clockworkTutorialView(state);
  useEffect(()=>{
    if(view.phase!=='playing')result.current?.focus();
    else if(view.attempt>0)s.current[0]?.focus();
  },[view.attempt,view.phase]);
  const filled=view.slots.filter(Boolean).length;
  return <main className="clockwork-lesson" lang={locale}>
    <header className="ctl-bar"><a href="/">{t.exit}</a><label>{t.language}<select value={locale} onChange={event=>setLocale(event.target.value as RulesLocale)}>
      <option value="en" lang="en">English</option><option value="de" lang="de">Deutsch</option><option value="vi" lang="vi">Tiếng Việt</option>
    </select></label></header>
    <div className="ctl-body"><h1>{t.title}</h1><p>{t.objective}</p>
      <div className="ctl-work">
        {view.phase!=='skipped'&&<Diagram view={view} text={t}/>}
        {view.phase==='playing'?<section className="ctl-plan">
          <h2>{t.plan}</h2><p role="status">{t.progress[filled]}</p>
          <div className="ctl-slots">{slots.map((index)=><button type="button" key={index} ref={element=>{s.current[index]=element;}}
            onClick={()=>setActive(index)} aria-pressed={active===index}
            aria-label={`${t.slot} ${index+1}: ${view.slots[index]?t.commands[view.slots[index]]:t.unset}`}>
            <span>{t.slot} {index+1}</span><b>{view.slots[index]?t.commands[view.slots[index]]:t.unset}</b></button>)}</div>
          <div className="ctl-commands" role="group" aria-label={`${t.slot} ${active+1}`}>
            {view.commands.map(command=><button type="button" key={command} onClick={()=>{
              dispatch({type:'set-slot',slot:active,command});
              const next=slots.find(i=>i!==active&&view.slots[i]===null);
              if(next!==undefined){setActive(next);s.current[next]?.focus();}
              // The last selection enables Run on the following paint. Keep focus
              // on its command and let Tab order take the learner there normally.
            }}>{t.commands[command]}</button>)}
          </div>
          <div className="ctl-actions"><button type="button" disabled={!view.slots[active]} onClick={()=>{dispatch({type:'set-slot',slot:active,command:null});s.current[active]?.focus();}}>{t.clear}</button>
            <button type="button" className="ctl-primary" disabled={!view.canConfirm} onClick={()=>dispatch({type:'confirm',attempt:view.attempt,revision:view.revision,draftVersion:view.draftVersion})}>{t.run}</button></div>
          <details><summary>{t.hint}</summary><p>{t.hintText}</p></details>
          <button type="button" className="ctl-link" onClick={()=>dispatch({type:'skip'})}>{t.skip}</button>
        </section>:<section className="ctl-plan">
          <h2 ref={result} tabIndex={-1}>{view.phase==='complete'?t.success:view.phase==='needs-retry'?t.failure:t.skipped}</h2>
          <p>{view.phase==='complete'?t.successText:view.phase==='needs-retry'?t.failureText:t.skippedText}</p>
          {view.ticks.length>0&&<><h3>{t.result}</h3><ol className="ctl-results">{view.ticks.map(tick=><li key={tick.tick}>
            <b>{t.tick} {tick.tick}</b>{tick.movement&&<> · {t.commands[tick.movement.command]} · {tick.movement.moved?t.moved:tick.movement.reason==='WAIT'?t.held:t.blocked} {cell(tick.movement.to)}</>}
            {tick.pickup&&<strong> · {t.pickup}</strong>}</li>)}</ol></>}
          <button type="button" className="ctl-primary" onClick={()=>{setActive(0);dispatch({type:'retry'});}}>{t.retry}</button>
        </section>}
      </div>
    </div>
  </main>;
}
