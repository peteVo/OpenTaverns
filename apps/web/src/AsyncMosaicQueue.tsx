import {useEffect,useState} from 'react';
import {ClubPreferenceControls,useClubPreferences} from './ClubPreferences';
import {queueText} from './async-mosaic-queue-text';
import './async-mosaic-queue.css';

type Match={partyId:string;deadlineAt:number;ownTurn:boolean;round:number;phase:string};
function isMatch(value:unknown):value is Match{
 if(!value||typeof value!=='object')return false;
 const m=value as Partial<Match>;
 return typeof m.partyId==='string'&&/^[a-f0-9]{48}$/.test(m.partyId)
  &&typeof m.deadlineAt==='number'&&Number.isSafeInteger(m.deadlineAt)&&m.deadlineAt>0&&m.deadlineAt<=8.64e15
  &&typeof m.ownTurn==='boolean'&&typeof m.round==='number'&&Number.isInteger(m.round)&&m.round>=1&&m.round<=10
  &&typeof m.phase==='string'&&m.phase.length<=40;
}
type Result={attempt:number;matches:Match[]}|{attempt:number;failed:true};
export default function AsyncMosaicQueue(){
 const club=useClubPreferences(),t=queueText[club.locale];
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<Result>();
 useEffect(()=>{
  const controller=new AbortController();
  void fetch('/api/async-mosaic/queue',{mode:'same-origin',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal})
   .then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data?.matches)||data.matches.length>20||!data.matches.every(isMatch))throw Error();return data.matches as Match[];})
   .then(matches=>{if(!controller.signal.aborted)setResult({attempt,matches});})
   .catch(()=>{if(!controller.signal.aborted)setResult({attempt,failed:true});});
  return ()=>controller.abort();
 },[attempt]);
 const current=result?.attempt===attempt?result:undefined;
 const time=new Intl.DateTimeFormat(club.locale,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
 return <main className={club.afterHours?'mosaic-queue mosaic-queue-night':'mosaic-queue'} lang={club.locale}>
  <a href="/game-night">{t.back}</a><ClubPreferenceControls preferences={club}/>
  <h1>{t.title}</h1><p>{t.intro}</p>
  <p role="status">{!current?t.loading:'failed' in current?t.failure:current.matches.length?t.updated:t.empty}</p>
  <button type="button" disabled={!current} onClick={()=>setAttempt(a=>a+1)}>{t.refresh}</button>
  {current&&'matches' in current&&current.matches.length>0&&<ol>{current.matches.map((m,i)=><li key={m.partyId}>
   <a href={'/async-mosaic/'+m.partyId}>{t.open} {i+1}</a><p>{m.ownTurn?t.ready:t.waiting} · <span className="mosaic-queue-round">{t.round} {m.round}</span></p>
   <time dateTime={new Date(m.deadlineAt).toISOString()}>{time.format(m.deadlineAt)}</time>
  </li>)}</ol>}
 </main>;
}
