import {useEffect,useRef,useState} from 'react';
import {city,deduceLocations,legalDetectiveMoves,legalShadowMoves,transports,type Move} from '@opentaverns/night-transit/client';
import NightMap from '../NightMap';
import {texts,type Locale,type TextKey} from '../night-text';
import {detective,nightPracticeView,playNightPractice,playShadowPractice,shadow,startNightPractice,type NightPracticeIntent,type NightPracticeSide} from './night-transit-practice-model';
import {PracticeDifficultyBar,type BotDifficulty} from './PracticeDifficultyBar';
import '../night-transit.css';
import './night-transit-practice.css';

const words={
 en:{title:'Night Transit solo practice',exit:'Back to game shelf',language:'Language',intro:'Lead all five Detectives against a local Shadow. No table is created and no results are saved.',finish:'Pursuit complete',restart:'New practice pursuit',select:'Select a route or wait. Confirm to spend a ticket.'},
 de:{title:'Night Transit: Solo-Übung',exit:'Zur Spieleauswahl',language:'Sprache',intro:'Führe alle fünf Ermittler gegen einen lokalen Schatten. Es wird kein Tisch erstellt und kein Ergebnis gespeichert.',finish:'Verfolgung beendet',restart:'Neue Übungsverfolgung',select:'Wähle eine Route oder warte. Bestätige, um eine Fahrkarte zu verwenden.'},
 vi:{title:'Night Transit: Luyện tập một mình',exit:'Về kệ trò chơi',language:'Ngôn ngữ',intro:'Điều khiển cả năm đặc vụ để truy đuổi Bóng Đêm trên thiết bị này. Không tạo bàn hay lưu kết quả.',finish:'Cuộc truy đuổi kết thúc',restart:'Cuộc truy đuổi luyện tập mới',select:'Chọn tuyến đường hoặc chờ. Xác nhận để dùng vé.'},
};
const sideWords={
 en:{position:'Your private station',draft:'Staged route',change:'Switch practice side',note:'Switching sides starts a new pursuit and discards this one.',shadow:'Start as the Shadow',detective:'Start as the Detectives',intro:'Evade five local Detectives who follow only public clues. No table is created and no results are saved.',rules:'Veil hides the transport, not a scheduled sighting. A double move stages two legs before the Detectives respond.'},
 de:{position:'Dein geheimer Standort',draft:'Vorgemerkte Route',change:'Übungsseite wechseln',note:'Beim Seitenwechsel beginnt eine neue Verfolgung. Die aktuelle endet.',shadow:'Als Schatten starten',detective:'Als Ermittler starten',intro:'Entkomme fünf lokalen Ermittlern, die nur öffentliche Hinweise nutzen. Es wird kein Tisch erstellt und kein Ergebnis gespeichert.',rules:'Die Tarnung verbirgt das Verkehrsmittel, nicht eine geplante Sichtung. Beim Doppelzug legst du zwei Etappen fest, bevor die Ermittler reagieren.'},
 vi:{position:'Ga bí mật của bạn',draft:'Tuyến đã chọn',change:'Đổi phe luyện tập',note:'Đổi phe sẽ bắt đầu cuộc truy đuổi mới và bỏ ván hiện tại.',shadow:'Bắt đầu với vai Bóng Đêm',detective:'Bắt đầu với vai Thám tử',intro:'Thoát khỏi năm đặc vụ trên thiết bị này. Họ chỉ theo manh mối công khai. Không tạo bàn hay lưu kết quả.',rules:'Vé Ẩn giấu phương tiện, không giấu điểm lộ diện theo lịch. Với lượt kép, hãy chọn hai chặng trước khi các đặc vụ hành động.'},
};
const fresh=(side:NightPracticeSide=detective)=>startNightPractice(crypto.getRandomValues(new Uint32Array(1))[0]!,side);
export default function NightTransitPractice({initialLocale='en'}:{initialLocale?:Locale}){
 const [locale,setLocale]=useState(initialLocale),[difficulty,setDifficulty]=useState<BotDifficulty>('standard'),[game,setGame]=useState(()=>fresh());
 const [side,setSide]=useState<NightPracticeSide>(detective);
 const [shadowDraft,setShadowDraft]=useState<{revision:number;moves:Move[];two:boolean}|null>(null);
 const [selected,setSelected]=useState<{revision:number;to:number;transport:typeof transports[number]}|null>(null);
 const [overlay,setOverlay]=useState(false),[focus,setFocus]=useState<{station:number;nonce:number}|null>(null);
 const cursor=useRef<HTMLHeadingElement>(null),moveFocus=useRef(false);
 const v=nightPracticeView(game,side),end=v.phase==='GAME_OVER',c=words[locale],t=(key:TextKey)=>texts[locale][key];
 const asShadow=side===shadow, activeShadow=asShadow&&!end;
 const agent=end||asShadow?null:v.agents[v.agentIndex]!,routes=agent?legalDetectiveMoves(agent,v.agents):[];
 const sh=shadowDraft?.revision===v.revision?shadowDraft:null, legs=sh?.moves??[];
 const shadowStart=activeShadow?v.self!.station:null;
 const choosingSecond=sh?.two===true;
 const from=choosingSecond?legs[0]?.to:shadowStart;
 const shadowRoutes=from!=null?legalShadowMoves(from,v.agents):[];
 const canDouble=v.resources.double>0&&v.step+2<=v.maxSteps&&legs[0]&&legalShadowMoves(legs[0].to,v.agents).length>0;
 const stage=(route:typeof shadowRoutes[number])=>setShadowDraft({revision:v.revision,two:choosingSecond,moves:choosingSecond?[legs[0]!,{...route,veil:false}]:[{...route,veil:false}]});
 const veil=(index:number,checked:boolean)=>setShadowDraft({revision:v.revision,two:choosingSecond,moves:legs.map((leg,i)=>i===index?{...leg,veil:checked}:leg)});
 const restart=(nextSide:NightPracticeSide)=>{
  moveFocus.current=true;setSide(nextSide);setSelected(null);setShadowDraft(null);setFocus(null);setOverlay(false);setGame(fresh(nextSide));
 };
 const commitShadow=()=>{
  if(legs.length!==(choosingSecond?2:1))return;
  const next=playShadowPractice(game,v.revision,legs,difficulty);
  if(next!==game){moveFocus.current=true;setShadowDraft(null);setGame(current=>current===game?next:current);}
 };
 const alt=asShadow?detective:shadow,sc=sideWords[locale];
 const draft=selected?.revision===v.revision?selected:null;
 const publicClues=v.events.filter(e=>e.type==='SHADOW');
 const latestSighting=publicClues.filter(clue=>clue.sighting!==null).at(-1);
 const stationName=(id:number)=>t('station')+' '+id+' · '+city.stations[id-1]!.name;
 const select=(route:typeof routes[number])=>setSelected({revision:v.revision,to:route.to,transport:route.transport});
 useEffect(()=>{if(moveFocus.current){cursor.current?.focus();moveFocus.current=false;}},[game]);
 const act=(intent:NightPracticeIntent)=>{
  moveFocus.current=true;setSelected(null);setGame(current=>current===game?playNightPractice(current,intent,difficulty):current);
 };
 return <main className="nt nt-game ntp" lang={locale}>
  <header className="ntp-header"><a href="/#collection">{c.exit}</a><label>{c.language} <select aria-label={c.language} value={locale} onChange={event=>setLocale(event.currentTarget.value as Locale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
  <h1>{c.title}</h1><p>{asShadow?sc.intro:c.intro}</p>
  <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
  <details key={side} className="ntp-side"><summary>{sc.change}</summary><p>{sc.note}</p><button onClick={()=>restart(alt)}>{sc[alt]}</button></details>
  <h2 tabIndex={-1} ref={cursor}>{end?c.finish:t('step')+' '+v.step+' / '+v.maxSteps+' · '+(asShadow?t('Shadow'):t('agent')+' '+agent!.id)}</h2>
  {end?<section aria-label={c.finish}>
   <p>{v.winner==='SHADOW'?t('outcomeShadow'):t('outcomeDetective')} {v.reason&&t(v.reason)}.</p>
   <button onClick={()=>restart(side)}>{c.restart}</button>
  </section>:activeShadow?<p>{sc.position}: {stationName(shadowStart!)} · {t('veilLeft')}: {v.resources.veil} · {t('doubleLeft')}: {v.resources.double}</p>:<p>{v.shadowLocation===null?t('hidden'):t('reveal')+': '+stationName(v.shadowLocation)} · {t('scheduled')}</p>}
  <NightMap agents={v.agents} shadow={shadowStart??v.shadowLocation}
   historical={latestSighting?.sighting!=null?{station:latestSighting.sighting,step:latestSighting.step}:null}
   activeAgent={agent?.id??null} selected={activeShadow?(legs.at(-1)?.to??null):(draft?.to??null)} legal={(activeShadow?shadowRoutes:routes).map(m=>m.to)}
   possible={!end&&overlay?deduceLocations(v):[]} pings={[]}
   route={activeShadow?legs:draft?[{to:draft.to,transport:draft.transport,veil:false}]:[]} routeFrom={shadowStart??agent?.station??null}
   truthRoute={v.truth?[v.truth.start,...v.truth.moves.map(m=>m.to)]:[]} focus={focus} sightingKey={v.step}
   onSelect={id=>{
    const route=(activeShadow?shadowRoutes:routes).find(m=>m.to===id);
    if(route){if(activeShadow)stage(route);else select(route);}
   }} t={t}/>
  {activeShadow&&<section aria-label={t('routes')}>
    <div className="ntp-options"><button onClick={()=>setFocus({station:shadowStart!,nonce:Date.now()})}>{t('centerShadow')}</button>
      <button aria-pressed={overlay} onClick={()=>setOverlay(on=>!on)}>{t('overlay')}</button></div>
    <p>{sc.rules}</p>
    <h3>{t(choosingSecond?'chooseSecond':'chooseMove')}</h3>
    <div className="ntp-options">{shadowRoutes.map(route=><button key={route.to+'-'+route.transport} className="ntp-route"
      aria-pressed={legs[choosingSecond?1:0]?.to===route.to&&legs[choosingSecond?1:0]?.transport===route.transport}
      onClick={()=>stage(route)}>{stationName(route.to)} · {t(route.transport)}</button>)}</div>
    {legs.length>0&&<fieldset className="ntp-draft">
     <legend>{sc.draft}</legend>
     {legs.map((move,i)=><div key={i}>
      <p>{t(i===0?'first':'second')}: {stationName(move.to)} · {t(move.transport)} · {t(v.revealSteps.includes(v.step+i+1)?'willReveal':'willHide')}</p>
      <label className="ntp-veil nt-check"><input type="checkbox" checked={move.veil} disabled={!move.veil&&legs.filter(m=>m.veil).length>=v.resources.veil}
       onChange={event=>veil(i,event.currentTarget.checked)}/>{t('veil')} ({t(i===0?'first':'second')})</label>
     </div>)}
    </fieldset>}
    <div className="ntp-options">
     {canDouble&&<button aria-pressed={choosingSecond} onClick={()=>setShadowDraft({revision:v.revision,two:!choosingSecond,moves:[legs[0]!]})}>{t('double')}</button>}
     <button disabled={legs.length!==(choosingSecond?2:1)} onClick={commitShadow}>{t(choosingSecond?'confirmDouble':'confirm')}</button>
     {legs.length>0&&<button onClick={()=>setShadowDraft(null)}>{t('clear')}</button>}
    </div>
  </section>}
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
