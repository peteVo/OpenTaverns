import {useEffect,useRef,useState} from 'react';
import {ClubPreferenceControls,useClubPreferences} from './ClubPreferences';
import {inboxText} from './party-inbox-text';
import './party-inbox.css';

type Kind='turn'|'match'|'invitation'|'deadline';
type Preferences={enabledKinds:Kind[];quiet:null|{start:number;end:number}};
type Box={preferences:Preferences;notices:{id:string;kind:Kind;created:number;read:boolean}[]};
type Command=({type:'preferences'}&Preferences)|{type:'read';id:string}|{type:'clear'};
const clock=(m:number)=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');
const minutes=(s:string)=>{return Number(s.slice(0,2))*60+Number(s.slice(3,5));};
const samePreferences=(a:Preferences,b:Preferences)=>a.enabledKinds.length===b.enabledKinds.length&&
 a.enabledKinds.every(kind=>b.enabledKinds.includes(kind))&&a.quiet?.start===b.quiet?.start&&a.quiet?.end===b.quiet?.end;

export default function PartyInbox({partyId}:{partyId:string}){return <Inbox key={partyId} partyId={partyId}/>;}
function Inbox({partyId}:{partyId:string}){
 const club=useClubPreferences(),t=inboxText[club.locale];
 const [box,setBox]=useState<Box|null>(null),[kinds,setKinds]=useState<Kind[]>([]),[quiet,setQuiet]=useState(false);
 const [start,setStart]=useState('22:00'),[end,setEnd]=useState('07:00');
 const [status,setStatus]=useState<''|'busy'|'saved'|'updated'|'error'|'invalid'|'draftRestored'>('busy');
 const active=useRef<AbortController|null>(null),refresh=useRef<HTMLButtonElement>(null);
 const dirty=useRef(false),restoreFocus=useRef(false);
 const draftPreferences=():Preferences=>({enabledKinds:kinds,quiet:quiet?{start:minutes(start),end:minutes(end)}:null});
 function clearDraft(){dirty.current=false;setKinds([]);setQuiet(false);setStart('22:00');setEnd('07:00');}
 useEffect(()=>{if(status==='error'&&restoreFocus.current){restoreFocus.current=false;refresh.current?.focus();}},[status]);
 async function load(command?:Command){
  if(active.current)return;
  const controller=new AbortController();active.current=controller;setStatus('busy');
  try{
   const res=await fetch('/api/parties/'+encodeURIComponent(partyId)+'/inbox',{mode:'same-origin',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,...command&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}});
   if(!res.ok){
    if(!controller.signal.aborted&&[401,403,404,410].includes(res.status))clearDraft();
    throw Error();
   }
   const data:Box=await res.json();if(controller.signal.aborted)return;
   const refreshDraft=!command&&dirty.current&&!samePreferences(draftPreferences(),data.preferences);
   setBox(data);
   if((!command&&!refreshDraft)||command?.type==='preferences'){
    dirty.current=false;
    setKinds(data.preferences.enabledKinds);setQuiet(!!data.preferences.quiet);
    setStart(clock(data.preferences.quiet?.start??1320));setEnd(clock(data.preferences.quiet?.end??420));
   }
   setStatus(refreshDraft?'draftRestored':command?.type==='preferences'?'saved':'updated');
  }catch{if(!controller.signal.aborted){restoreFocus.current=!!command;setBox(null);setStatus('error');}}
  finally{if(active.current===controller)active.current=null;}
 }
 useEffect(()=>{void load();return ()=>{active.current?.abort();active.current=null;};},[partyId]);
 const busy=status==='busy';
 return <main className={club.afterHours?'party-inbox inbox-night':'party-inbox'} lang={club.locale}><a href={'/game-night/'+encodeURIComponent(partyId)}>{t.back}</a><ClubPreferenceControls preferences={club}/>
 <h1>{t.title}</h1><p>{t.intro}</p><p role="status">{status?t[status]:''}</p>
 <button ref={refresh} aria-disabled={busy||undefined} onClick={()=>void load()}>{t.refresh}</button>
 {box&&<><form onSubmit={e=>{e.preventDefault();if(quiet&&(!start||!end||start===end)){setStatus('invalid');return;}void load({type:'preferences',...draftPreferences()});}}>
 <fieldset disabled={busy}><legend>{t.prefs}</legend>{(['turn','match'] as const).map(k=><label key={k}><input type="checkbox" checked={kinds.includes(k)} onChange={e=>{dirty.current=true;setKinds(e.target.checked?[...kinds,k]:kinds.filter(x=>x!==k));}}/>{t[k]}</label>)}
 <label><input type="checkbox" checked={quiet} onChange={e=>{dirty.current=true;setQuiet(e.target.checked);}}/>{t.quiet}</label>
 {quiet&&<><label>{t.start}<input required type="time" value={start} onChange={e=>{dirty.current=true;setStart(e.target.value);}}/></label><label>{t.end}<input required type="time" value={end} onChange={e=>{dirty.current=true;setEnd(e.target.value);}}/></label></>}
 <button>{t.save}</button></fieldset></form>
 <h2>{t.list}</h2>{box.notices.length===0?<p>{t.empty}</p>:<><ul>{[...box.notices].reverse().map(n=><li key={n.id}><strong>{t[n.kind]}</strong> · {n.read?t.read:t.unread} · <time dateTime={new Date(n.created*1000).toISOString()}>{new Date(n.created*1000).toLocaleString(club.locale)}</time>{!n.read&&<button disabled={busy} onClick={()=>void load({type:'read',id:n.id})}>{t.mark}</button>}</li>)}</ul><button disabled={busy} onClick={()=>void load({type:'clear'})}>{t.clear}</button></>}</>}
 </main>;
}
