import {useEffect,useId,useRef,useState} from 'react';
import {ClubPreferenceControls,ClubWordmark,useClubPreferences} from './ClubPreferences';
import {texts} from './night-text';
import './night-history.css';

const copies={
 en:{back:'Back to Game Night',title:'Night Transit history',intro:'Review the public clues, sightings, and detective moves from completed pursuits you played in. Private notes and the Shadow’s hidden route stay private.',show:'Show completed pursuits',hide:'Hide pursuit history',choose:'Completed pursuit',pick:'Choose a pursuit',replay:'Public pursuit replay',frame:'Recorded action',of:'of',previous:'Previous action',next:'Next action',loading:'Loading pursuit history…',unavailable:'This pursuit history is unavailable.',retry:'Try again',empty:'No completed pursuits are available to review.',agents:'Detective positions',tape:'Public case log',actor:'Active player',end:'Pursuit complete'},
 de:{back:'Zurück zum Spieleabend',title:'Night-Transit-Verlauf',intro:'Sieh dir öffentliche Hinweise, Sichtungen und Ermittlerzüge aus abgeschlossenen Partien an, an denen du teilgenommen hast. Private Notizen und die geheime Route des Schattens bleiben verborgen.',show:'Abgeschlossene Fälle anzeigen',hide:'Fallverlauf ausblenden',choose:'Abgeschlossene Verfolgung',pick:'Wähle eine Verfolgung',replay:'Öffentlicher Fallverlauf',frame:'Aufgezeichnete Aktion',of:'von',previous:'Vorherige Aktion',next:'Nächste Aktion',loading:'Fallverlauf wird geladen…',unavailable:'Dieser Fallverlauf ist nicht verfügbar.',retry:'Erneut versuchen',empty:'Es sind keine abgeschlossenen Verfolgungen verfügbar.',agents:'Ermittlerpositionen',tape:'Öffentliches Fallprotokoll',actor:'Am Zug',end:'Verfolgung beendet'},
 vi:{back:'Quay lại Đêm hội chơi',title:'Lịch sử Night Transit',intro:'Xem manh mối công khai, các lần lộ diện và nước đi của Thám tử trong những cuộc truy đuổi bạn đã tham gia. Ghi chú riêng và lộ trình bí mật của Bóng Đêm vẫn được giữ kín.',show:'Hiện các cuộc truy đuổi đã kết thúc',hide:'Ẩn lịch sử truy đuổi',choose:'Cuộc truy đuổi đã kết thúc',pick:'Chọn một cuộc truy đuổi',replay:'Diễn biến công khai',frame:'Hành động đã ghi',of:'trên',previous:'Hành động trước',next:'Hành động tiếp theo',loading:'Đang tải lịch sử truy đuổi…',unavailable:'Không thể mở lịch sử cuộc truy đuổi này.',retry:'Thử lại',empty:'Không có cuộc truy đuổi đã kết thúc để xem lại.',agents:'Vị trí của Thám tử',tape:'Nhật ký vụ án công khai',actor:'Đang đến lượt',end:'Truy đuổi đã kết thúc'},
};
const partyPattern=/^[a-f0-9]{48}$/, matchPattern=/^[a-f0-9]{24}$/;
const modes=['Street','Tram','Metro'] as const;
type Mode=(typeof modes)[number];
const phases=['SHADOW','DETECTIVES','GAME_OVER'] as const;
type Side='SHADOW'|'DETECTIVES';
type Phase=(typeof phases)[number];
type Reason='CAPTURE'|'TRAPPED'|'ESCAPE';
type Match={matchId:string;completedAt:number;frames:number};
type Agent={id:string;seat:number;station:number;tickets:Record<Mode,number>};
type Player={seat:number;name:string;role:'SHADOW'|'DETECTIVE'};
type Event={id:number;step:number;seat:number}&(
 {type:'SHADOW';clue:Mode|'Unknown';veil:boolean;double:boolean;sighting:number|null}|
 {type:'DETECTIVE';agent:string;from:number;to:number;transport:Mode|'Wait';capture:boolean});
type Frame=Match&{frame:number;version:1;phase:Phase;step:number;response:number;activeSeat:number|null;maxSteps:20;revealSteps:number[];
 players:Player[];agents:Agent[];events:Event[];winner:Side|null;reason:Reason|null;capturingAgent:string|null;winners:number[]};
const matchKeys=['matchId','completedAt','frames'];
const keys=['frame','version','phase','step','response','activeSeat','maxSteps','revealSteps','players','agents','events','winner','reason','capturingAgent','winners',...matchKeys];
const shape=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
 Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const reveals=[3,8,13,18] as const;
const mode=(v:unknown):v is Mode=>modes.some(m=>m===v);
const station=(v:unknown):v is number=>number(v,1,100);

function matchList(v:unknown):Match[]|null {
 if(!shape(v,['matches'])||!Array.isArray(v.matches)||v.matches.length>16)return null;
 const matches:Match[]=[],ids=new Set<string>();
 for(const m of v.matches){
  if(!shape(m,matchKeys)||typeof m.matchId!=='string'||!matchPattern.test(m.matchId)||ids.has(m.matchId)||
     !number(m.completedAt,0,8.64e15)||!number(m.frames,1,120))return null;
  matches.push({matchId:m.matchId,completedAt:m.completedAt,frames:m.frames});ids.add(m.matchId);
 }
 return matches;
}

function publicFrame(v:unknown,match:Match,at:number):Frame|null {
 const over=at===match.frames;
 if(!shape(v,keys)||v.matchId!==match.matchId||v.completedAt!==match.completedAt||v.frames!==match.frames||v.frame!==at||
    v.version!==1||!phases.some(p=>v.phase===p)||(v.phase==='GAME_OVER')!==over||!number(v.step,0,20)||!number(v.response,0,20)||
    v.maxSteps!==20||!Array.isArray(v.revealSteps)||v.revealSteps.length!==reveals.length||!reveals.every((r,i)=>(v.revealSteps as unknown[])[i]===r)||
    !Array.isArray(v.players)||v.players.length<2||v.players.length>6||!Array.isArray(v.agents)||v.agents.length!==5||
    !Array.isArray(v.events)||v.events.length>120||!Array.isArray(v.winners))return null;
 const n=v.players.length;
 if(over?v.activeSeat!==null:!number(v.activeSeat,0,n-1))return null;
 const players:Player[]=[];
 for(const [i,p] of v.players.entries()){
  if(!shape(p,['seat','name','role'])||p.seat!==i||typeof p.name!=='string'||p.name.length<1||p.name.length>64||
     (p.role!=='SHADOW'&&p.role!=='DETECTIVE'))return null;
  players.push({seat:i,name:p.name,role:p.role});
 }
 const shadow=players.filter(p=>p.role==='SHADOW');
 if(shadow.length!==1||(!over&&players[v.activeSeat as number]?.role!==(v.phase==='SHADOW'?'SHADOW':'DETECTIVE')))return null;
 const agents:Agent[]=[],agentIds=new Set<string>();
 for(const a of v.agents){
  if(!shape(a,['id','seat','station','tickets'])||typeof a.id!=='string'||!/^D[1-5]$/.test(a.id)||agentIds.has(a.id)||
     !number(a.seat,0,n-1)||players[a.seat]?.role!=='DETECTIVE'||!station(a.station)||
     !shape(a.tickets,modes)||!number(a.tickets.Street,0,20)||!number(a.tickets.Tram,0,20)||!number(a.tickets.Metro,0,20))return null;
  agentIds.add(a.id);agents.push({id:a.id,seat:a.seat,station:a.station,tickets:{Street:a.tickets.Street,Tram:a.tickets.Tram,Metro:a.tickets.Metro}});
 }
 const events:Event[]=[];
 for(const [i,e] of v.events.entries()){
  const common=['type','id','step','seat'];
  if(e?.type==='SHADOW'){
   if(!shape(e,[...common,'clue','veil','double','sighting'])||e.id!==i||!number(e.step,1,v.step)||e.seat!==shadow[0]!.seat||
      typeof e.veil!=='boolean'||typeof e.double!=='boolean'||(e.veil?e.clue!=='Unknown':!mode(e.clue))||
      (reveals.some(s=>s===e.step)?!station(e.sighting):e.sighting!==null))return null;
   events.push({type:'SHADOW',id:i,step:e.step,seat:shadow[0]!.seat,clue:e.clue as Mode|'Unknown',veil:e.veil,double:e.double,sighting:e.sighting as number|null});
  }else{
   if(!shape(e,[...common,'agent','from','to','transport','capture'])||e.type!=='DETECTIVE'||e.id!==i||
      !number(e.step,1,v.step)||!number(e.seat,0,n-1)||!agents.some(a=>a.id===e.agent&&a.seat===e.seat)||
      !station(e.from)||!station(e.to)||!(mode(e.transport)||e.transport==='Wait')||typeof e.capture!=='boolean')return null;
   events.push({type:'DETECTIVE',id:i,step:e.step,seat:e.seat,agent:e.agent as string,from:e.from,to:e.to,transport:e.transport,capture:e.capture});
  }
 }
 if(over){
  if(!(v.winner==='SHADOW'?v.reason==='ESCAPE':v.winner==='DETECTIVES'&&(v.reason==='TRAPPED'||v.reason==='CAPTURE')))return null;
  const last=events.at(-1),captured=last?.type==='DETECTIVE'&&last.capture?last.agent:null;
  const winningSeats=players.filter(p=>p.role===(v.winner==='SHADOW'?'SHADOW':'DETECTIVE')).map(p=>p.seat);
  if((v.reason==='CAPTURE')!==(captured!==null)||v.capturingAgent!==captured||
     winningSeats.length!==v.winners.length||!winningSeats.every((s,i)=>(v.winners as unknown[])[i]===s))return null;
 }else if(v.winner!==null||v.reason!==null||v.capturingAgent!==null||v.winners.length||events.some(e=>e.type==='DETECTIVE'&&e.capture))return null;
 return {...match,frame:at,version:1,phase:v.phase as Phase,step:v.step,response:v.response,activeSeat:v.activeSeat as number|null,
  maxSteps:20,revealSteps:[...reveals],players,agents,events,winner:v.winner as Side|null,reason:v.reason as Reason|null,
  capturingAgent:v.capturingAgent as string|null,winners:v.winners as number[]};
}
async function boundedJSON(response:Response):Promise<unknown>{
 if(!response.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??'')||!response.body)throw Error();
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,body='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>32*1024)throw Error();
   body+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(body+decoder.decode()) as unknown;
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}

export default function NightTransitHistory({partyId}:{partyId:string}){
 return <History key={partyId} partyId={partyId}/>;
}
function History({partyId}:{partyId:string}){
 const preferences=useClubPreferences(),{locale,afterHours}=preferences,t=copies[locale],n=texts[locale],id=useId();
 const valid=partyPattern.test(partyId),base='/api/parties/'+partyId+'/night-transit-history';
 const [shown,show]=useState(false),[matches,setMatches]=useState<Match[]|null>(null),[selected,select]=useState<Match|null>(null);
 const [at,step]=useState(0),[frame,setFrame]=useState<Frame|null>(null),[failed,fail]=useState(false);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>{
  const leave=()=>{pending.current?.abort();pending.current=null;show(false);setMatches(null);select(null);step(0);setFrame(null);fail(false);};
  window.addEventListener('pagehide',leave);
  return ()=>{window.removeEventListener('pagehide',leave);pending.current?.abort();pending.current=null;};
 },[]);
 function hide(){
  pending.current?.abort();pending.current=null;show(false);setMatches(null);select(null);step(0);setFrame(null);fail(false);
 }
 async function load(match:Match|null,index=0) {
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  show(true);select(match);step(index);setFrame(null);fail(false);
  if(!match)setMatches(null);
  let timedOut=false;
  const timer=window.setTimeout(()=>{timedOut=true;controller.abort();},8000);
  try{
   if(!valid||(match&&(!matchPattern.test(match.matchId)||!number(index,0,match.frames))))throw Error();
   const response=await fetch(match?base+'/'+match.matchId+'/'+index:base,{credentials:'same-origin',mode:'same-origin',
    cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   const data=await boundedJSON(response);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(match){
    const value=publicFrame(data,match,index);
    if(!value)throw Error();
    setFrame(value);
   }else{
    const value=matchList(data);
    if(!value)throw Error();
    setMatches(value);
   }
  }catch{if(pending.current===controller&&(!controller.signal.aborted||timedOut))fail(true);}
  finally{clearTimeout(timer);}
 }
 function choose(value:string){
  const next=matches?.find(m=>m.matchId===value);
  if(next)void load(next);
  else{pending.current?.abort();pending.current=null;select(null);step(0);setFrame(null);fail(false);}
 }
 const date=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'});
 const sighting=frame?.events.filter(e=>e.type==='SHADOW'&&e.sighting!==null).at(-1);
 return <main className="nt-history" lang={locale} data-theme={afterHours?'after-hours':'daylight'}>
  <header className="nth-header"><ClubWordmark/><nav><ClubPreferenceControls preferences={preferences}/></nav></header>
  <a className="nth-back" href={valid?'/game-night/'+partyId:'/game-night'}>{t.back}</a>
  <article className="nth-cabinet">
   <h1>{t.title}</h1><p>{t.intro}</p>
   {valid?<button type="button" className="nth-toggle" aria-expanded={shown} aria-controls={shown?id:undefined} onClick={()=>shown?hide():void load(null)}>{shown?t.hide:t.show}</button>:
    <p role="status">{t.unavailable}</p>}
   {shown&&<section className="nth-body" id={id} aria-label={t.replay}>
    {!!matches?.length&&<label className="nth-choice">{t.choose}
     <select value={selected?.matchId??''} onChange={event=>choose(event.currentTarget.value)}>
      <option value="">{t.pick}</option>
      {matches.map((m,i)=><option key={m.matchId} value={m.matchId}>{i+1} · {date.format(m.completedAt)}</option>)}
     </select>
    </label>}
    {selected&&<div className="nth-nav">
     <label>{t.frame} {at} {t.of} {selected.frames}<input type="range" min={0} max={selected.frames} value={at}
      aria-label={t.frame} onChange={event=>void load(selected,Number(event.currentTarget.value))}/></label>
     <button type="button" aria-disabled={at===0} onClick={()=>{if(at>0)void load(selected,at-1);}}>{t.previous}</button>
     <button type="button" aria-disabled={at===selected.frames} onClick={()=>{if(at<selected.frames)void load(selected,at+1);}}>{t.next}</button>
    </div>}
    {(failed||!matches||!matches.length||selected)&&<p role="status">{failed?t.unavailable:matches?.length===0?t.empty:frame?
     t.frame+' '+at+' '+t.of+' '+frame.frames+' · '+(frame.phase==='GAME_OVER'?t.end:n.step+' '+frame.step+' / '+frame.maxSteps):t.loading}</p>}
    {failed&&<button type="button" onClick={()=>void load(selected,at)}>{t.retry}</button>}
    {frame&&<>
     <div className="nth-dispatch">
      {frame.winner&&frame.reason?<><strong>{n[frame.reason]}</strong><p>{n[frame.winner==='SHADOW'?'outcomeShadow':'outcomeDetective']}{frame.capturingAgent?' · '+n.captureBy+': '+frame.capturingAgent:''}</p></>:
       <p><strong>{t.actor}:</strong> {frame.activeSeat!==null&&frame.players[frame.activeSeat]?.name} · {frame.phase==='SHADOW'?n.Shadow:n.Detectives}</p>}
      <p>{sighting?.type==='SHADOW'?n.lastKnown+': '+n.station+' '+sighting.sighting+' · '+n.step+' '+sighting.step:n.hidden}</p>
     </div>
     <h2>{t.agents}</h2>
     <ul className="nth-agents" role="list" aria-label={t.agents}>{frame.agents.map(agent=><li key={agent.id}>
      <strong>{agent.id} · {n.station} {agent.station}</strong><span>{frame.players[agent.seat]!.name}</span>
      <dl>{modes.map(transport=><div key={transport}><dt>{n[transport]}</dt><dd>{agent.tickets[transport]}</dd></div>)}</dl>
     </li>)}</ul>
     <h2>{t.tape}</h2>
     {frame.events.length?<ol className="nth-log" reversed>{[...frame.events].reverse().map(e=><li key={e.id}>
      <strong>{n.step} {e.step} · {e.type==='SHADOW'?n.Shadow:e.agent}</strong>
      {e.type==='SHADOW'?<span>{n[e.clue]}{e.double?' · '+n.double:''}{e.veil?' · '+n.veil:''} · {e.sighting===null?n.hidden:n.reveal+': '+n.station+' '+e.sighting}</span>:
        <span>{e.from} → {e.to} · {n[e.transport]}{e.capture?' · '+n.CAPTURE:''}</span>}
     </li>)}</ol>:<p>{n.noClues}</p>}
    </>}
   </section>}
  </article>
 </main>;
}
