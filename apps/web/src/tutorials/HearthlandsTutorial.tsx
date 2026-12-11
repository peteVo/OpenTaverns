import {useEffect,useRef,useState} from 'react';
import type {RulesLocale} from '../Rules';
import {atlasSites,buildAtlasLodge,createAtlas} from './hearthlands-model';
import './hearthlands-tutorial.css';

const text={
 en:{back:'Back to the shelf',title:'Raise your first Lodge',label:'Hearthlands · Field lesson',tip:'Choose one marked Site. Confirm it to place a Lodge on the practice map.',confirm:'Place Lodge',site:'Site',retry:'Start over',skip:'Skip lesson',done:'Lodge placed',next:'In a full game, your next move is placing a Trail that touches your new Lodge.',skipped:'Lesson skipped',map:'Opening atlas',choices:'Marked Sites'},
 de:{back:'Zurück zum Regal',title:'Baue deine erste Hütte',label:'Hearthlands · Feldlektion',tip:'Wähle einen markierten Bauplatz und bestätige ihn, um auf der Übungskarte eine Hütte zu bauen.',confirm:'Hütte bauen',site:'Bauplatz',retry:'Neu beginnen',skip:'Lektion überspringen',done:'Hütte gebaut',next:'In einer vollen Partie legst du als Nächstes einen Weg an deine neue Hütte.',skipped:'Lektion übersprungen',map:'Startkarte',choices:'Markierte Bauplätze'},
 vi:{back:'Về kệ trò chơi',title:'Dựng nhà đầu tiên',label:'Hearthlands · Bài thực hành',tip:'Chọn một địa điểm được đánh dấu rồi xác nhận để dựng nhà trên bản đồ thực hành.',confirm:'Dựng nhà',site:'Địa điểm',retry:'Làm lại',skip:'Bỏ qua bài học',done:'Đã dựng nhà',next:'Trong ván chơi đầy đủ, bước tiếp theo là đặt một đường mòn nối với ngôi nhà mới.',skipped:'Đã bỏ qua bài học',map:'Bản đồ khởi đầu',choices:'Địa điểm được đánh dấu'},
};
export default function HearthlandsTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}) {
 const t=text[initialLocale];
 const [state,setState]=useState(()=>({world:createAtlas(),draft:null as number|null,skipped:false}));
 const heading=useRef<HTMLHeadingElement>(null);
 const ended=state.skipped||state.world.setupSite!==null;
 const {world}=state;
 useEffect(()=>{if(ended) heading.current?.focus();},[ended]);
 const xs=world.sites.map(s=>s.x),ys=world.sites.map(s=>s.y);
 const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
 const reset=()=>{setState({world:createAtlas(),draft:null,skipped:false});heading.current?.focus();};
 return <main className="hl-lesson" lang={initialLocale}>
  <header><a href="/">{t.back}</a><p>{t.label}</p><h1 ref={heading} tabIndex={-1}>{state.skipped?t.skipped:ended?t.done:t.title}</h1>
   <p>{!state.skipped&&(ended?t.next:t.tip)}</p></header>
  {!state.skipped&&<svg className="hl-atlas" role="img" aria-label={t.map} viewBox={`${minX-.55} ${minY-.55} ${maxX-minX+1.1} ${maxY-minY+1.1}`}>
   {world.regions.map(r=><polygon key={r.id} className={`hl-${r.terrain.toLowerCase()}`} points={r.sites.map(id=>`${world.sites[id]!.x},${world.sites[id]!.y}`).join(' ')}/>)}
   {atlasSites.map((id,i)=>{const s=world.sites[id]!;return <g className={world.setupSite===id||state.draft===id?'hl-picked':undefined} key={id} transform={`translate(${s.x} ${s.y})`}><circle r=".24"/><text dominantBaseline="central" textAnchor="middle">{i+1}</text></g>;})}
  </svg>}
  {!ended&&<><div className="hl-choices" role="group" aria-label={t.choices}>{atlasSites.map((id,i)=><button type="button" key={id} aria-pressed={state.draft===id} onClick={()=>setState(old=>({...old,draft:old.draft===id?null:id}))}>{t.site} {i+1}</button>)}</div>
  <button type="button" className="hl-confirm" disabled={state.draft===null} onClick={()=>setState(old=>old.draft===null||old.skipped||old.world.setupSite!==null?old:{...old,world:buildAtlasLodge(old.world,old.draft),draft:null})}>{t.confirm}</button></>}
  <footer><button type="button" onClick={reset}>{t.retry}</button>{!ended&&<button type="button" onClick={()=>setState(old=>({...old,skipped:true,draft:null}))}>{t.skip}</button>}</footer>
 </main>;
}
