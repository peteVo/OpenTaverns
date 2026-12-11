import {useEffect,useRef,useState} from 'react';
import {city,deduceLocations,legalDetectiveMoves,transports} from '@opentaverns/night-transit/client';
import NightMap from '../NightMap';
import {texts,type Locale,type TextKey} from '../night-text';
import {nightPracticeView,playNightPractice,startNightPractice,type NightPracticeIntent} from './night-transit-practice-model';
import '../night-transit.css';
import './night-transit-practice.css';

const words={
 en:{title:'Night Transit solo practice',exit:'Back to game shelf',language:'Language',intro:'Lead all five Detectives against a local Shadow. No table is created and no results are saved.',finish:'Pursuit complete',restart:'New practice pursuit',select:'Select a route or wait. Confirm to spend a ticket.'},
 de:{title:'Night Transit: Solo-Übung',exit:'Zur Spieleauswahl',language:'Sprache',intro:'Führe alle fünf Ermittler gegen einen lokalen Schatten. Es wird kein Tisch erstellt und kein Ergebnis gespeichert.',finish:'Verfolgung beendet',restart:'Neue Übungsverfolgung',select:'Wähle eine Route oder warte. Bestätige, um eine Fahrkarte zu verwenden.'},
 vi:{title:'Night Transit: Luyện tập một mình',exit:'Về kệ trò chơi',language:'Ngôn ngữ',intro:'Điều khiển cả năm đặc vụ để truy đuổi Bóng Đêm trên thiết bị này. Không tạo bàn hay lưu kết quả.',finish:'Cuộc truy đuổi kết thúc',restart:'Cuộc truy đuổi luyện tập mới',select:'Chọn tuyến đường hoặc chờ. Xác nhận để dùng vé.'},
};
const fresh=()=>startNightPractice(crypto.getRandomValues(new Uint32Array(1))[0]!);
export default function NightTransitPractice({initialLocale='en'}:{initialLocale?:Locale}){
 const [locale,setLocale]=useState(initialLocale),[game,setGame]=useState(fresh);
 const [selected,setSelected]=useState<{revision:number;to:number;transport:typeof transports[number]}|null>(null);
 const [overlay,setOverlay]=useState(false),[focus,setFocus]=useState<{station:number;nonce:number}|null>(null);
 const cursor=useRef<HTMLHeadingElement>(null),moveFocus=useRef(false);
 const v=nightPracticeView(game),end=v.phase==='GAME_OVER',c=words[locale],t=(key:TextKey)=>texts[locale][key];
 const agent=end?null:v.agents[v.agentIndex]!,routes=agent?legalDetectiveMoves(agent,v.agents):[];
 const draft=selected?.revision===v.revision?selected:null;
 const publicClues=v.events.filter(e=>e.type==='SHADOW');
 const latestSighting=publicClues.filter(clue=>clue.sighting!==null).at(-1);
 const stationName=(id:number)=>t('station')+' '+id+' · '+city.stations[id-1]!.name;
 const select=(route:typeof routes[number])=>setSelected({revision:v.revision,to:route.to,transport:route.transport});
 useEffect(()=>{if(moveFocus.current){cursor.current?.focus();moveFocus.current=false;}},[game]);
 const act=(intent:NightPracticeIntent)=>{
  moveFocus.current=true;setSelected(null);setGame(current=>current===game?playNightPractice(current,intent):current);
 };
 return <main className="nt nt-game ntp" lang={locale}>
  <header className="ntp-header"><a href="/#collection">{c.exit}</a><label>{c.language} <select aria-label={c.language} value={locale} onChange={event=>setLocale(event.currentTarget.value as Locale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
  <h1>{c.title}</h1><p>{c.intro}</p>
  <h2 tabIndex={-1} ref={cursor}>{end?c.finish:t('step')+' '+v.step+' / '+v.maxSteps+' · '+t('agent')+' '+agent!.id}</h2>
  {end?<section aria-label={c.finish}>
   <p>{v.winner==='SHADOW'?t('outcomeShadow'):t('outcomeDetective')} {v.reason&&t(v.reason)}.</p>
   <button onClick={()=>{moveFocus.current=true;setSelected(null);setFocus(null);setGame(fresh());}}>{c.restart}</button>
  </section>:<p>{v.shadowLocation===null?t('hidden'):t('reveal')+': '+stationName(v.shadowLocation)} · {t('scheduled')}</p>}
  <NightMap agents={v.agents} shadow={v.shadowLocation}
   historical={latestSighting?.sighting!=null?{station:latestSighting.sighting,step:latestSighting.step}:null}
   activeAgent={agent?.id??null} selected={draft?.to??null} legal={routes.map(m=>m.to)}
   possible={!end&&overlay?deduceLocations(v):[]} pings={[]}
   route={draft?[{to:draft.to,transport:draft.transport,veil:false}]:[]} routeFrom={agent?.station??null}
   truthRoute={v.truth?[v.truth.start,...v.truth.moves.map(m=>m.to)]:[]} focus={focus} sightingKey={v.step}
   onSelect={id=>{const route=routes.find(m=>m.to===id);if(route)select(route);}} t={t}/>
  {agent&&<section aria-label={t('routes')}>
    <div className="ntp-options"><button onClick={()=>setFocus({station:agent.station,nonce:Date.now()})}>{t('centerAgent')}</button>
      <button aria-pressed={overlay} onClick={()=>setOverlay(on=>!on)}>{t('overlay')}</button></div>
    <p>{t('agent')} {agent.id}: {stationName(agent.station)}</p>
    <p>{transports.map(k=>t(k)+' '+agent.tickets[k]).join(' · ')}</p>
    <h3>{t('routes')}</h3><p>{routes.length?c.select:t('noLegal')}</p>
    <div className="ntp-options">{routes.map(route=><button key={route.to+'-'+route.transport} className="ntp-route"
      aria-pressed={draft?.to===route.to&&draft.transport===route.transport} onClick={()=>select(route)}>{stationName(route.to)} · {t(route.transport)}</button>)}</div>
    <div className="ntp-options"><button disabled={!draft} onClick={()=>{if(draft)act({...draft,type:'move',agent:agent.id});}}>{t('confirm')}</button>
      <button onClick={()=>act({type:'wait',agent:agent.id,revision:v.revision})}>{t('wait')}</button></div>
  </section>}
  {v.truth&&<details><summary>{t('truthMode')}</summary><p>{t('startStation')}: {stationName(v.truth.start)}</p>
    <ol>{v.truth.moves.map(m=><li key={m.event}>{stationName(m.to)} · {t(m.transport)}</li>)}</ol>
  </details>}
  <details><summary>{t('clues')}</summary><ol>{publicClues.map(e=><li key={e.id}>{t('step')} {e.step} · {t(e.clue)}{e.sighting!==null?' · '+stationName(e.sighting):''}</li>)}</ol></details>
 </main>;
}
