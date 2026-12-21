import {useEffect,useRef,useState} from 'react';
import type {RulesLocale} from '../Rules';
import {atlasCompletedTrail,atlasSites,atlasTrailChoices,buildAtlasLodge,buildAtlasTrail,createAtlas} from './hearthlands-model';
import HearthlandsOpening from './HearthlandsOpening';
import {beginSecondPlacement,type Opening} from './hearthlands-opening-model';
import {clearTutorialResume,readTutorialResume,saveTutorialResume} from './tutorial-resume';
import './hearthlands-tutorial.css';

const text={
 en:{back:'Back to the shelf',title:'Raise your first Lodge',label:'Hearthlands · Field lesson',tip:'Choose one marked Site. Confirm it to place a Lodge on the practice map.',confirm:'Place Lodge',site:'Site',retry:'Start over',skip:'Skip lesson',trailTitle:'Connect your new Lodge',trailTip:'Choose a marked Link that touches your Lodge. Confirm it to place your first Trail.',trail:'Link',trailChoices:'Links beside your Lodge',trailConfirm:'Place Trail',done:'Lodge and Trail placed',next:'You’ve completed your first two setup moves. In a full game, the next player sets up.',skipped:'Lesson skipped',map:'Opening atlas',choices:'Marked Sites'},
 de:{back:'Zurück zum Regal',title:'Baue deine erste Hütte',label:'Hearthlands · Feldlektion',tip:'Wähle einen markierten Bauplatz und bestätige ihn, um auf der Übungskarte eine Hütte zu bauen.',confirm:'Hütte bauen',site:'Bauplatz',retry:'Neu beginnen',skip:'Lektion überspringen',trailTitle:'Verbinde deine neue Hütte',trailTip:'Wähle eine markierte Kante an deiner Hütte. Bestätige sie, um deinen ersten Weg zu bauen.',trail:'Kante',trailChoices:'Kanten an deiner Hütte',trailConfirm:'Weg bauen',done:'Hütte und Weg gebaut',next:'Du hast deine ersten beiden Aufbauzüge gemacht. In einer vollen Partie ist nun die nächste Person dran.',skipped:'Lektion übersprungen',map:'Startkarte',choices:'Markierte Bauplätze'},
 vi:{back:'Về kệ trò chơi',title:'Dựng nhà đầu tiên',label:'Hearthlands · Bài thực hành',tip:'Chọn một địa điểm được đánh dấu rồi xác nhận để dựng nhà trên bản đồ thực hành.',confirm:'Dựng nhà',site:'Địa điểm',retry:'Làm lại',skip:'Bỏ qua bài học',trailTitle:'Nối đường với ngôi nhà mới',trailTip:'Chọn một cạnh được đánh dấu nối với nhà của bạn, rồi xác nhận để đặt đường mòn đầu tiên.',trail:'Cạnh',trailChoices:'Các cạnh nối với nhà',trailConfirm:'Đặt đường mòn',done:'Đã dựng nhà và đặt đường mòn',next:'Bạn đã hoàn thành hai bước chuẩn bị đầu tiên. Trong ván đầy đủ, người chơi kế tiếp sẽ đến lượt chuẩn bị.',skipped:'Đã bỏ qua bài học',map:'Bản đồ khởi đầu',choices:'Địa điểm được đánh dấu'},
};
const letters=['A','B','C'];
const reverse={en:'Continue to the second Lodge',de:'Zur zweiten Hütte',vi:'Tiếp tục dựng nhà thứ hai'};
const resumeText={
 en:{save:'Save step locally',resume:'Load saved step',clear:'Clear saved step',saved:'Step saved on this device.',missing:'No saved step found.',loaded:'Saved step restored.',cleared:'Saved step cleared.'},
 de:{save:'Schritt lokal speichern',resume:'Gespeicherten Schritt laden',clear:'Gespeicherten Schritt löschen',saved:'Schritt auf diesem Gerät gespeichert.',missing:'Kein gespeicherter Schritt gefunden.',loaded:'Gespeicherter Schritt geladen.',cleared:'Gespeicherter Schritt gelöscht.'},
 vi:{save:'Lưu bước trên thiết bị',resume:'Tải bước đã lưu',clear:'Xóa bước đã lưu',saved:'Đã lưu bước trên thiết bị này.',missing:'Không tìm thấy bước đã lưu.',loaded:'Đã khôi phục bước đã lưu.',cleared:'Đã xóa bước đã lưu.'},
};
export default function HearthlandsTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}) {
 const t=text[initialLocale];
 const rt=resumeText[initialLocale];
 const [state,setState]=useState(()=>({world:createAtlas(),draft:null as number|null,skipped:false}));
 const [resumeNote,setResumeNote]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 const [opening,setOpening]=useState<Opening|null>(null);
 const {world}=state;
 const built=atlasCompletedTrail(world);
 const stage=state.skipped?'skipped':built!==null?'done':world.setupSite!==null?'trail':'lodge';
 const ended=stage==='skipped'||stage==='done';
 const trails=stage==='trail'?atlasTrailChoices(world):built===null?[]:[built];
 useEffect(()=>{if(stage!=='lodge')heading.current?.focus();},[stage]);
 const xs=world.sites.map(s=>s.x),ys=world.sites.map(s=>s.y);
 const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
 const reset=()=>{setOpening(null);setResumeNote('');setState({world:createAtlas(),draft:null,skipped:false});requestAnimationFrame(()=>heading.current?.focus());};
 const saveStep=()=>{
  if(world.setupSite===null||(stage!=='trail'&&stage!=='done'))return;
  const ok=saveTutorialResume({version:1,gameId:'hearthlands',stage,setupSite:world.setupSite,builtTrail:built});
  setResumeNote(ok?rt.saved:rt.missing);
 };
 const loadStep=()=>{
  const saved=readTutorialResume();
  if(!saved){setResumeNote(rt.missing);return;}
  try{
   let restored=buildAtlasLodge(createAtlas(),saved.setupSite);
   if(saved.stage==='done'&&saved.builtTrail!==null)restored=buildAtlasTrail(restored,saved.builtTrail);
   setOpening(null);
   setState({world:restored,draft:null,skipped:false});
   setResumeNote(rt.loaded);
  }catch{
   setResumeNote(rt.missing);
  }
 };
 const clearStep=()=>{clearTutorialResume();setResumeNote(rt.cleared);};
 const choose=(id:number)=>setState(old=>({...old,draft:old.draft===id?null:id}));
 const confirm=()=>setState(old=>{
  if(old.draft===null||old.skipped||atlasCompletedTrail(old.world)!==null)return old;
  const next=old.world.setupSite===null?buildAtlasLodge(old.world,old.draft):buildAtlasTrail(old.world,old.draft);
  return {...old,world:next,draft:null};
 });
 if(opening)return <HearthlandsOpening initial={opening} locale={initialLocale} restart={reset}/>;
 return <main className="hl-lesson" lang={initialLocale}>
  <header><a href="/">{t.back}</a><p>{t.label}</p><h1 ref={heading} tabIndex={-1}>{stage==='skipped'?t.skipped:stage==='done'?t.done:stage==='trail'?t.trailTitle:t.title}</h1>
   <p>{!state.skipped&&(stage==='done'?t.next:stage==='trail'?t.trailTip:t.tip)}</p></header>
  {!state.skipped&&<svg className="hl-atlas" role="img" aria-label={t.map} viewBox={`${minX-.55} ${minY-.55} ${maxX-minX+1.1} ${maxY-minY+1.1}`}>
   {world.regions.map(r=><polygon key={r.id} className={`hl-${r.terrain.toLowerCase()}`} points={r.sites.map(id=>`${world.sites[id]!.x},${world.sites[id]!.y}`).join(' ')}/>)}
   {trails.map((id,i)=>{
    const link=world.links[id]!,a=world.sites[link.a]!,b=world.sites[link.b]!;
    return <g className={built===id?'hl-trail hl-built-trail':state.draft===id?'hl-trail hl-draft-trail':'hl-trail'} key={id}>
     <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
     {built===null&&<g transform={`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2})`}><circle r=".20"/><text dominantBaseline="central" textAnchor="middle">{letters[i]}</text></g>}
    </g>;
   })}
   {atlasSites.map((id,i)=>{
    if(stage!=='lodge'&&world.setupSite!==id)return null;
    const s=world.sites[id]!;
    return <g className={world.setupSite===id||state.draft===id?'hl-picked':undefined} key={id} transform={`translate(${s.x} ${s.y})`}><circle r=".24"/><text dominantBaseline="central" textAnchor="middle">{i+1}</text></g>;
   })}
  </svg>}
  {!ended&&<><div className="hl-choices" role="group" aria-label={stage==='trail'?t.trailChoices:t.choices}>
   {stage==='trail'?trails.map((id,i)=><button type="button" key={'link:'+id} aria-pressed={state.draft===id} onClick={()=>choose(id)}>{t.trail} {letters[i]}</button>)
    :atlasSites.map((id,i)=><button type="button" key={'site:'+id} aria-pressed={state.draft===id} onClick={()=>choose(id)}>{t.site} {i+1}</button>)}
  </div>
  <button type="button" className="hl-confirm" disabled={state.draft===null} onClick={confirm}>{stage==='trail'?t.trailConfirm:t.confirm}</button></>}
  <footer>{stage==='done'&&<button type="button" onClick={()=>setOpening(beginSecondPlacement(world))}>{reverse[initialLocale]}</button>}{(stage==='trail'||stage==='done')&&<button type="button" onClick={saveStep}>{rt.save}</button>}{stage==='lodge'&&<button type="button" onClick={loadStep}>{rt.resume}</button>}<button type="button" onClick={clearStep}>{rt.clear}</button><button type="button" onClick={reset}>{t.retry}</button>{!ended&&<button type="button" onClick={()=>setState(old=>({...old,skipped:true,draft:null}))}>{t.skip}</button>}</footer>
  {resumeNote&&<p role="status">{resumeNote}</p>}
 </main>;
}
