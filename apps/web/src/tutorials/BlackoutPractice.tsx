import { useEffect, useReducer, useRef, useState } from 'react';
import { config, factions, incidents, professions, systems, type Action, type Phase, type Response } from '@opentaverns/blackout';
import type { RulesLocale } from '../Rules';
import { blackoutPracticeReducer, blackoutPracticeView, learner, startBlackoutPractice } from './blackout-practice-model';
import { blackoutPracticeText } from './blackout-practice-text';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';
import './blackout-tutorial.css';

const phases: Phase[]=['ROLE_REVEAL','INCIDENT_REVEAL','BRIEFING','ASSIGNMENT','SECRET_ACTION','RESOLUTION','AUDIT_VOTE','ROUND_END','GAME_OVER'];
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0] || 1;

export default function BlackoutPractice({initialLocale='en'}:{initialLocale?:RulesLocale}) {
  const [locale,setLocale]=useState(initialLocale), t=blackoutPracticeText[locale];
  const [difficulty,setDifficulty]=useState<BotDifficulty>('standard');
  const [state,dispatch]=useReducer(blackoutPracticeReducer,0,()=>startBlackoutPractice(randomSeed()));
  const [pick,setPick]=useState<{round:number;attempt:number;response:Response}|null>(null);
  const [reset,setReset]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null), keep=useRef<HTMLButtonElement>(null), restart=useRef<HTMLButtonElement>(null);
  const {view,own,decision,action,ability,teams,hasTeams}=blackoutPracticeView(state);
  const player=view.self!;
  const selected=pick?.round===view.round&&pick.attempt===state.attempt?pick.response:null;
  const phase=view.phase, terminal=phase==='GAME_OVER';
  const notice=t.dispatch[phases.indexOf(phase)]!;
  const role=(faction:typeof player.faction)=>t.role[factions.indexOf(faction)];
  const job=(profession:typeof own.profession)=>t.jobs[professions.indexOf(profession)];
  const report=(incident:NonNullable<typeof view.incident>)=>t.alerts[incidents.findIndex(item=>item.id===incident.id)]??incident.title;
  const name=(id:string)=>id===learner?t.you:t.crew+' '+id.split('-')[1];
  const words={STABILIZE:t.stabilize,DIAGNOSE:t.diagnose,INTERFERE:t.interfere};
  const actionWords:Partial<Record<Action['type'],string>>={CONFIRM_ROLE:t.confirm,ACK_INCIDENT:t.ack,START_ASSIGNMENT:t.assign,
    LOCK_ASSIGNMENT:t.lock,ADVANCE_RESOLUTION:t.resolution,END_ROUND:t.end};
  const currentTeams=view.orders?.map(order=>order.responders);
  const selectedTeams=teams.findIndex(team=>JSON.stringify(team)===JSON.stringify(currentTeams));
  useEffect(()=>{ if(phase!=='ROLE_REVEAL'||state.attempt)heading.current?.focus(); },[phase,state.attempt]);
  useEffect(()=>{ if(reset)keep.current?.focus(); },[reset]);
  function play(action:Action){dispatch({type:'play',action,revision:view.revision,attempt:state.attempt});}
  return <main className="bo-lesson bo-practice" lang={locale}>
    <header><a href="/#collection">← {t.exit}</a><label>{t.language} <select value={locale} onChange={event=>setLocale(event.target.value as RulesLocale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
    </select></label></header>
    <article>
      <p className="bol-edition">BLACKOUT / SOLO</p><h1>{t.title}</h1><p className="bol-goal">{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
      <div className="bol-desk">
        <section className="bol-slip bop-turn" aria-labelledby="bop-decision">
          <p className="bol-edition">{t.round} {view.round} / {view.maxRounds} · {t.lead}: {name(view.lead)}</p>
          <h2 id="bop-decision" tabIndex={-1} ref={heading}>{notice}</h2>
          {state.error && <p role="alert">{t.retry}</p>}
          <div className="bop-role"><h3>{t.private}</h3><p><b>{role(player.faction)}</b> · {job(own.profession)}</p>
            {player.allies.length>0&&<p>{t.allies}: {player.allies.map(name).join(', ')}</p>}
            {player.forecast&&<p>{t.forecast}: {report(player.forecast)}</p>}
            {player.lockedResponse&&<p>{t.sealed}: {words[player.lockedResponse]}</p>}
          </div>
          {terminal ? <>
            <p>{t.factions[factions.indexOf(view.winner!)]} · {view.winner===player.faction?t.victory:t.defeat}</p>
            {view.truth&&<details><summary>{t.truth}</summary><ul>{view.truth.players.map(p=><li key={p.id}>{name(p.id)} · {role(p.faction)} · {job(p.profession)}</li>)}</ul></details>}
          </> : <>
            {ability.length>0&&<details><summary>{t.use}</summary><p>{t.jobHelp[professions.indexOf(own.profession)]}</p>
              <div className="bol-options">{ability.map(move=><button key={move.order??'self'} onClick={()=>play(move)}>{t.use}{move.order!==undefined?' · '+(move.order===0?'A':'B'):''}</button>)}</div>
            </details>}
            {own.abilityUsed&&<p className="bol-edition">{t.abilityDone}</p>}
            {view.incident&&<p>{t.incident}: <b>{report(view.incident)}</b></p>}
            {phase==='ASSIGNMENT'&&teams.length>0&&<button onClick={()=>play({type:'SET_TEAMS',teams:teams[(selectedTeams+1)%teams.length]!})}>{t.plan}</button>}
            {action&&<button className="bol-seal" disabled={action.type==='LOCK_ASSIGNMENT'&&!hasTeams} onClick={()=>play(action)}>{actionWords[action.type]}</button>}
            {decision==='response'&&<>
              <p><b>{t.orders}: {player.assignedOrder}</b></p><p>{t.responseHelp}</p>
              <div className="bol-options">{(['STABILIZE','DIAGNOSE','INTERFERE'] as const).filter(choice=>choice!=='INTERFERE'||player.faction==='DISRUPTOR').map(response=>
                <button key={response} aria-pressed={selected===response} onClick={()=>setPick({round:view.round,attempt:state.attempt,response})}>{words[response]}</button>)}</div>
              <button className="bol-seal" disabled={!selected} onClick={()=>{if(selected)play({type:'LOCK_RESPONSE',response:selected});}}>{t.seal}</button>
            </>}
            {decision==='vote'&&<>
              <p>{t.auditHelp}</p>
              <div className="bol-options">{view.auditChoices.map(order=><button key={order.id} onClick={()=>play({type:'CAST_AUDIT_VOTE',choice:order.id})}>
                {t.vote} {order.id} · {t.systems[systems.indexOf(order.system)]}</button>)}
              <button onClick={()=>play({type:'CAST_AUDIT_VOTE',choice:null})}>{t.pass}</button></div>
            </>}
            {!decision&&<button className="bol-seal" onClick={()=>dispatch({type:'crew',revision:view.revision,attempt:state.attempt,difficulty})}>{t.advance}</button>}
          </>}
        </section>
        <section className="bol-board bop-board" aria-labelledby="bop-board"><h2 id="bop-board">{t.board}</h2>
          <dl className="bop-tracks"><div><dt>{t.crisis}</dt><dd>{view.crisis} / {config.maxCrisis}</dd></div><div><dt>{t.insight}</dt><dd>{view.insight}</dd></div>
            {systems.map((system,i)=><div key={system}><dt>{t.systems[i]}</dt><dd>{view.stability[system]} / {config.maxStability}</dd></div>)}</dl>
          {view.orders&&phase!=='INCIDENT_REVEAL'&&phase!=='BRIEFING'&&<section aria-label={t.orders}>{view.orders.map((order,index)=><div className="bop-order" key={order.id}>
            <h3>{index===0?'A':'B'} · {t.systems[systems.indexOf(order.system)]}</h3>
            <p>{order.responders.length}/{order.teamSize} · {order.responders.map(name).join(', ')}</p>
            {phase==='SECRET_ACTION'&&<p>{t.sealed}: {order.lockedPlayers.length}/{order.teamSize}</p>}
            {order.progress!==null&&<p>{t.progress}: {order.progress}/{order.required} · {order.success?t.held:t.failed}</p>}
          </div>)}</section>}
          <details><summary>{t.roster}</summary><ul>{view.players.map(p=><li key={p.id}>{name(p.id)} · {job(p.profession)}</li>)}</ul></details>
          {view.auditResults.length>0&&<details><summary>{t.audits} ({view.auditResults.length})</summary><ul>{view.auditResults.map(item=><li key={item.order}>{item.order} · {t.interference}: {item.interference}</li>)}</ul></details>}
        </section>
      </div>
      <footer>{reset?<><p>{t.reset}</p><div>
        <button ref={keep} onClick={()=>{setReset(false);requestAnimationFrame(()=>restart.current?.focus());}}>{t.cancel}</button>
        <button onClick={()=>{setReset(false);dispatch({type:'restart',seed:randomSeed()});}}>{t.restart}</button>
      </div></>:<button ref={restart} onClick={()=>terminal?dispatch({type:'restart',seed:randomSeed()}):setReset(true)}>{t.restart}</button>}</footer>
    </article>
  </main>;
}
