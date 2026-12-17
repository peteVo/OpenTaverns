import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Action, Mark, View } from '@opentaverns/cipher/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { cipherText } from './cipher-text';
import { historyOn } from './history-flags';
import './cipher.css';

const Replay = historyOn(import.meta.env.VITE_CIPHER_REPLAY_PREVIEW) ? lazy(()=>import('./CipherReplay')) : null;

type Props = { room:{code:string,cipherReplayAvailable?:boolean,game:View|null,self:string|null,matchId:string,partyId?:string,isHost:boolean}, send:(action:Action)=>void, rematch:()=>void,error:string };
const stamp:Record<Mark,string> = { amber:'☀',indigo:'◆',neutral:'○',trap:'×' };
function localizeCipherError(error:string, t:typeof cipherText[keyof typeof cipherText]){
 if(!error)return '';
 return error.includes('valid one-word clue')?t.badClue:t.retry;
}
export default function Cipher(props:Props) {
 const prefs=useClubPreferences(), t=cipherText[prefs.locale], v=props.room.game;
 const self=v?.self?.id===props.room.self?v?.self:null, active=!!v&&self?.team===v.active;
 const inlineControls=!!v&&active&&(self?.master&&(v.phase==='CLUE'||v.phase==='GUESS'&&v.clue?.used===0)||!self?.master&&v.phase==='GUESS');
 return <main className={'cipher-sheet'+(prefs.afterHours?' after-hours':'')} lang={prefs.locale}>
  <header><div><small>{t.sub}</small><h1>{t.title}</h1></div><div className="cipher-prefs"><ClubPreferenceControls preferences={prefs}/></div></header>
  {props.error && !inlineControls && <p className="cipher-error" role="alert">{localizeCipherError(props.error,t)}</p>}
  {v ? <Table {...props} v={v} t={t} lang={prefs.locale}/> : <p>{t.waiting}</p>}
 </main>;
}
type TableProps=Props & { lang:keyof typeof cipherText, v:View,t:typeof cipherText[keyof typeof cipherText] };
function Table(props:TableProps) {
 const {v,t,room,rematch}=props, s=v.self?.id===room.self?v.self:null;
 const teamName=(team:'amber'|'indigo')=>stamp[team]+' '+t[team];
 return <>
  <section aria-live="polite"><small>{t.turn} {v.turn}</small><h2>{t[v.phase]}{v.phase!=='GAME_OVER' && ' · '+teamName(v.active)}</h2>
  {v.clue && <p>{t.clue}: <strong lang={v.locale}>{v.clue.word}</strong> · {v.clue.count} <br/>{t.used}: {v.clue.used} / {v.clue.count+1}</p>}
  {v.phase==='GAME_OVER' && <p><strong>{v.winner?teamName(v.winner)+' '+t.wins:t.draw}</strong> · {v.reason==='trap'?t.trapEnd:v.reason?t[v.reason]:''}</p>}</section>
  <p>{t.role}: <strong>{s ? teamName(s.team)+' · '+(s.master?t.master:t.guesser):t.spectator}</strong></p>
  <p>{t.left}: {(['amber','indigo'] as const).map(team=>teamName(team)+' '+((v.first===team?7:6)-v.cells.filter(c=>c.mark===team).length)).join(' / ')}</p>
  {s?.master && s.key && <details key={room.matchId+':'+s.id} className="cipher-key"><summary>{t.key}</summary><ol>{v.cells.map((c,i)=>{const mark=s.key?.[i];return mark && <li key={i}><b lang={v.locale}>{c.word}</b>: {stamp[mark]} {t[mark]}</li>;})}</ol></details>}
  <Controls {...props} key={JSON.stringify([room.matchId,s?.id,v.revision])}/>
  <details><summary>{t.roster}</summary><ul>{v.players.map(p=><li key={p.id}>{p.name} · {teamName(p.team)} · {p.master?t.master:t.guesser}</li>)}</ul></details>
  {Replay&&room.cipherReplayAvailable===true&&v.phase==='GAME_OVER'&&s&&!room.partyId&&<Suspense fallback={null}><Replay key={room.matchId+':'+s.id} terminal={v} code={room.code} match={room.matchId} lang={props.lang}/></Suspense>}
  {v.phase==='GAME_OVER'&&room.isHost&&!room.partyId && <button onClick={rematch}>{t.rematch}</button>}
 </>;
}
function Controls({v,t,room,send,error}:TableProps) {
 const [selected,select]=useState<number|null>(null),[word,setWord]=useState(''),[count,setCount]=useState(1);
 const [pending,setPending]=useState<'clue'|'withdraw'|'guess'|'pass'|null>(null);
 const pendingRef=useRef(false), retryMessage=useRef<HTMLParagraphElement>(null);
 const self=v.self?.id===room.self?v.self:null, active=self?.team===v.active;
 const writes=active&&self?.master&&v.phase==='CLUE', guesses=active&&!self?.master&&v.phase==='GUESS';
 const withdraw=active&&self?.master&&v.phase==='GUESS'&&v.clue?.used===0;
 const alert=localizeCipherError(error,t);
 useEffect(()=>{
  if(!error)return;
  pendingRef.current=false;setPending(null);
  retryMessage.current?.scrollIntoView({block:'nearest'});
 },[error]);
 useEffect(()=>{
  if(!pending)return;
  const timer=window.setTimeout(()=>{pendingRef.current=false;setPending(null);},8000);
  return ()=>window.clearTimeout(timer);
 },[pending]);
 const submit=(kind:'clue'|'withdraw'|'guess'|'pass',action:Action)=>{
  if(pendingRef.current)return;
  pendingRef.current=true;setPending(kind);send(action);
 };
 return <>
 {writes && <form onSubmit={e=>{e.preventDefault();if(!pendingRef.current&&word.trim())submit('clue',{type:'CLUE',word:word.trim(),count,revision:v.revision});}}>
 <p>{t.hint}</p><label>{t.clue} <input value={word} autoComplete="off" required maxLength={32} readOnly={pending!==null} onChange={e=>setWord(e.target.value)}/></label>
 <label>{t.count} <select value={count} onChange={e=>{if(!pendingRef.current)setCount(Number(e.target.value));}}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
 <button disabled={!word.trim()} aria-disabled={pending!==null||undefined}>{pending==='clue'?t.sending:t.send}</button>
 {alert&&<p ref={retryMessage} className="cipher-error" role="alert">{alert}</p>}</form>}
 {withdraw && <div className="cipher-actions"><button aria-disabled={pending!==null||undefined} onClick={()=>submit('withdraw',{type:'WITHDRAW',revision:v.revision})}>{pending==='withdraw'?t.sending:t.withdraw}</button>
 {alert&&<p ref={retryMessage} className="cipher-error" role="alert">{alert}</p>}</div>}
 <h3>{t.board}</h3>{guesses && <p>{t.pick}</p>}
 <ol className="cipher-board">{v.cells.map((c,i)=>{
 const label=c.mark?stamp[c.mark]+' '+t[c.mark]:t.unknown;
 const body=<><strong lang={v.locale}>{c.word}</strong><small>{selected===i?'✓ '+t.selected:label}</small></>;
 return <li key={i} data-mark={c.mark??undefined}>{guesses&&!c.revealed?<button aria-pressed={selected===i} aria-disabled={pending!==null||undefined} onClick={()=>{if(!pendingRef.current)select(i);}}>{body}</button>:<div>{body}</div>}</li>;
 })}</ol>
 {guesses && <div className="cipher-actions"><button disabled={selected===null} aria-disabled={pending!==null||undefined} onClick={()=>{if(selected!==null)submit('guess',{type:'GUESS',cell:selected,revision:v.revision});}}>{pending==='guess'?t.sending:t.guess+(selected!==null?': '+v.cells[selected]?.word:'')}</button>
 {(v.clue?.used??0)>0 && <button aria-disabled={pending!==null||undefined} onClick={()=>submit('pass',{type:'PASS',revision:v.revision})}>{pending==='pass'?t.sending:t.pass}</button>}
 {alert&&<p ref={retryMessage} className="cipher-error" role="alert">{alert}</p>}</div>}
 </>;
}
