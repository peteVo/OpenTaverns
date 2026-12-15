import { useEffect,useRef,useState } from 'react';
import { materials,type Material } from '@opentaverns/hearthlands/client';
import type { RulesLocale } from '../Rules';
import { learner,practiceProduction,secondLodge,secondSites,secondTrail,secondTrails,yieldsAt,type Opening } from './hearthlands-opening-model';

const text={
 en:{back:'Back to the shelf',title:'Place your second Lodge',trailTitle:'Finish your second Trail',done:'Opening complete',label:'Hearthlands · Reverse setup',
    lodgeTip:'The other two players have built in both directions. You are last in reverse setup. Your second Lodge determines your starting materials.',
    trailTip:'Choose a Link touching your second Lodge to complete setup and collect its adjacent materials.',
    doneTip:'Your first turn starts with production. Try a scripted draw to see what your Lodges collect.',draw:'Draw production',produced:'First production complete',result:'Production drawn',received:'Materials from this draw',total:'Your materials after production',lessonEnd:'In a live match the draw is random. Matching regions produce for every player with a neighboring Lodge or Hall, unless the Rover blocks the region.',
    lodge:'Place second Lodge',trail:'Place second Trail',site:'Site',link:'Link',at:'Starting materials here',map:'Reverse setup atlas',
    choices:'Marked reverse setup places',bag:'Your starting materials',none:'No materials',restart:'Start over',retry:'That place is no longer available. Choose again.',
    materials:['Timber','Stone','Provisions','Textiles','Metal']},
 de:{back:'Zurück zum Regal',title:'Baue deine zweite Hütte',trailTitle:'Baue deinen zweiten Weg',done:'Aufbau abgeschlossen',label:'Hearthlands · Rückwärtsaufbau',
    lodgeTip:'Die beiden anderen haben in beiden Richtungen gebaut. Du bist zuletzt dran. Deine zweite Hütte bestimmt deine Startmaterialien.',
    trailTip:'Wähle eine Kante an deiner zweiten Hütte. Der Weg beendet den Aufbau und bringt die Materialien aus den angrenzenden Gebieten.',
    doneTip:'Dein erster Zug beginnt mit der Produktion. Probiere eine vorgegebene Ziehung aus und sieh, was deine Hütten erhalten.',draw:'Produktion ziehen',produced:'Erste Produktion abgeschlossen',result:'Gezogene Produktion',received:'Materialien aus dieser Ziehung',total:'Deine Materialien nach der Produktion',lessonEnd:'In einer echten Partie wird zufällig gezogen. Passende Gebiete produzieren für alle mit einer benachbarten Hütte oder Halle, sofern der Rover das Gebiet nicht blockiert.',
    lodge:'Zweite Hütte bauen',trail:'Zweiten Weg bauen',site:'Bauplatz',link:'Kante',at:'Startmaterialien hier',map:'Karte des Rückwärtsaufbaus',
    choices:'Markierte Bauplätze im Rückwärtsaufbau',bag:'Deine Startmaterialien',none:'Keine Materialien',restart:'Neu beginnen',retry:'Dieser Platz ist nicht mehr frei. Wähle erneut.',
    materials:['Holz','Stein','Vorräte','Textilien','Metall']},
 vi:{back:'Về kệ trò chơi',title:'Dựng ngôi nhà thứ hai',trailTitle:'Đặt đường mòn thứ hai',done:'Đã hoàn thành chuẩn bị',label:'Hearthlands · Chuẩn bị theo lượt ngược',
    lodgeTip:'Hai người kia đã đặt công trình ở cả hai lượt. Bạn đặt cuối ở lượt ngược. Nhà thứ hai quyết định vật liệu khởi đầu của bạn.',
    trailTip:'Chọn một cạnh nối với nhà thứ hai để hoàn tất chuẩn bị và nhận vật liệu từ vùng kề bên.',
    doneTip:'Lượt đầu bắt đầu bằng sản xuất. Hãy rút một số định sẵn để xem các ngôi nhà của bạn nhận được gì.',draw:'Rút số sản xuất',produced:'Đã hoàn thành lượt sản xuất đầu tiên',result:'Số sản xuất đã rút',received:'Vật liệu nhận từ lượt này',total:'Vật liệu của bạn sau sản xuất',lessonEnd:'Trong ván thật, số được rút ngẫu nhiên. Vùng trùng số cung cấp vật liệu cho mọi người có nhà hoặc sảnh bên cạnh, trừ khi vùng đó bị Rover chặn.',
    lodge:'Dựng nhà thứ hai',trail:'Đặt đường mòn thứ hai',site:'Địa điểm',link:'Cạnh',at:'Vật liệu khởi đầu ở đây',map:'Bản đồ lượt ngược',
    choices:'Các vị trí được đánh dấu ở lượt ngược',bag:'Vật liệu khởi đầu của bạn',none:'Không có vật liệu',restart:'Làm lại',retry:'Không thể đặt ở đây. Hãy chọn lại.',
    materials:['Gỗ','Đá','Lương thực','Vải','Kim loại']},
};
const letters=['A','B','C'];
export default function HearthlandsOpening({initial,locale,restart}:{initial:Opening;locale:RulesLocale;restart:()=>void}){
  const t=text[locale], [world,setWorld]=useState(initial), [draft,setDraft]=useState<number|null>(null), [error,setError]=useState(false);
  const [production,setProduction]=useState<ReturnType<typeof practiceProduction>|null>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const stage=production?'production':world.phase==='PRODUCTION_REQUIRED'?'done':world.setupSite===null?'lodge':'trail';
  const siteChoices=secondSites(world), trailChoices=secondTrails(world);
  const xs=world.sites.map(p=>p.x),ys=world.sites.map(p=>p.y);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const materialName=(m:Material)=>t.materials[materials.indexOf(m)]!;
  const yours=world.players.find(p=>p.id===learner)!.inventory;
  useEffect(()=>{title.current?.focus();},[stage]);
  function confirm(){
    if(draft===null||(stage!=='lodge'&&stage!=='trail'))return;
    try{setWorld(stage==='lodge'?secondLodge(world,draft):secondTrail(world,draft));setDraft(null);setError(false);}
    catch{setError(true);}
  }
  return <main className="hl-lesson hl-opening" lang={locale}>
    <header><a href="/#collection">{t.back}</a><p>{t.label}</p>
      <h1 ref={title} tabIndex={-1}>{stage==='production'?t.produced:stage==='done'?t.done:stage==='trail'?t.trailTitle:t.title}</h1>
      <p>{stage==='production'?t.lessonEnd:stage==='done'?t.doneTip:stage==='trail'?t.trailTip:t.lodgeTip}</p>
    </header>
    <svg className="hl-atlas" role="img" aria-label={t.map} viewBox={`${minX-.55} ${minY-.55} ${maxX-minX+1.1} ${maxY-minY+1.1}`}>
      {world.regions.map(r=>{
        const match=!!production&&r.value===production.value&&r.id!==world.rover;
        const vertices=r.sites.map(id=>world.sites[id]!);
        const mid=(axis:'x'|'y')=>vertices.reduce((sum,v)=>sum+v[axis],0)/vertices.length;
        return <g key={r.id}>
          <polygon className={'hl-'+r.terrain.toLowerCase()+(match?' hl-production-region':'')} points={vertices.map(s=>s.x+','+s.y).join(' ')}/>
          {match&&<g className="hl-production-mark" transform={'translate('+mid('x')+' '+mid('y')+')'}><circle r=".24"/><text dominantBaseline="central" textAnchor="middle">{r.value}</text></g>}
        </g>;
      })}
      {[...world.links.filter(l=>l.owner).map(l=>l.id),...trailChoices].map(id=>{
        const link=world.links[id]!, a=world.sites[link.a]!,b=world.sites[link.b]!;
        return <g className={`hl-trail ${link.owner?(link.owner===learner?'hl-built-trail':'hl-guide-trail'):draft===id?'hl-draft-trail':''}`} key={id}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
          {!link.owner&&<g transform={`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2})`}><circle r=".21"/><text dominantBaseline="central" textAnchor="middle">{letters[trailChoices.indexOf(id)]}</text></g>}
        </g>;
      })}
      {[...world.sites.filter(s=>s.owner).map(s=>s.id),...siteChoices].map(id=>{
        const s=world.sites[id]!;
        return <g key={id} className={s.owner===learner?'hl-picked':s.owner?'hl-guide-site':draft===id?'hl-picked':''} transform={`translate(${s.x} ${s.y})`}>
          <circle r=".24"/><text dominantBaseline="central" textAnchor="middle">{s.owner?(s.owner===learner?'◆':'·'):siteChoices.indexOf(id)+1}</text>
        </g>;
      })}
    </svg>
    {(stage==='lodge'||stage==='trail')&&<>
      <div className="hl-choices" role="group" aria-label={t.choices}>{(stage==='lodge'?siteChoices:trailChoices).map((id,i)=>
        <button key={stage+id} type="button" aria-pressed={draft===id} onClick={()=>setDraft(id)}>{stage==='lodge'?t.site+' '+(i+1):t.link+' '+letters[i]}</button>)}</div>
      {stage==='lodge'&&draft!==null&&<p className="hl-opening-yield" role="status">{t.at}: {yieldsAt(world,draft).map(materialName).join(' · ')||t.none}</p>}
      <button className="hl-confirm" type="button" disabled={draft===null} onClick={confirm}>{stage==='lodge'?t.lodge:t.trail}</button>
      {error&&<p role="alert">{t.retry}</p>}
    </>}
    {stage==='done'&&<section aria-label={t.bag} className="hl-opening-supply">
      <h2>{t.bag}</h2><dl>{materials.map(material=><div key={material}><dt>{materialName(material)}</dt><dd>{yours[material]}</dd></div>)}</dl>
    </section>}
    {stage==='done'&&<button type="button" className="hl-confirm" onClick={()=>setProduction(practiceProduction(world))}>{t.draw}</button>}
    {production&&<section aria-label={t.received} className="hl-opening-supply">
      <h2>{t.result}: {production.value}</h2><p>{t.received}</p>
      <dl>{materials.filter(material=>production.gained[material]>0).map(material=><div key={material}><dt>{materialName(material)}</dt><dd>{production.gained[material]}</dd></div>)}</dl>
    </section>}
    {production&&<section aria-label={t.total} className="hl-opening-supply">
      <h2>{t.total}</h2><dl>{materials.map(material=><div key={material}><dt>{materialName(material)}</dt><dd>{production.world.players[0]!.inventory[material]}</dd></div>)}</dl>
    </section>}
    <footer><button type="button" onClick={restart}>{t.restart}</button></footer>
  </main>;
}
