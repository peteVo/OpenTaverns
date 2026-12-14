import { useEffect,useRef,useState } from 'react';
import { config, factions, incidents, systems } from '@opentaverns/blackout';
import type { BlackoutRecapFrame } from '../../server/src/blackout-recap-store';
import type { RulesLocale } from './Rules';
import { blackoutPracticeText } from './tutorials/blackout-practice-text';

const labels={
  en:{title:'Blackout recaps',show:'Show Blackout recaps',hide:'Hide Blackout recaps',match:'Completed Blackout match',choose:'Choose a match',
    loading:'Loading recap…',empty:'No Blackout recaps are available to you.',error:'This Blackout recap is unavailable.',retry:'Try again',
    previous:'Previous report',next:'Next report',step:'Recorded report',stages:['Order results','Audit results','Shift ended'],winner:'Winner'},
  de:{title:'Blackout-Berichte',show:'Blackout-Berichte anzeigen',hide:'Blackout-Berichte ausblenden',match:'Abgeschlossene Blackout-Partie',choose:'Partie wählen',
    loading:'Bericht wird geladen…',empty:'Für dich sind keine Blackout-Berichte verfügbar.',error:'Dieser Blackout-Bericht ist nicht verfügbar.',retry:'Erneut versuchen',
    previous:'Vorheriger Bericht',next:'Nächster Bericht',step:'Aufgezeichneter Bericht',stages:['Auftragsergebnisse','Prüfergebnisse','Schicht beendet'],winner:'Sieg'},
  vi:{title:'Báo cáo Blackout',show:'Hiện báo cáo Blackout',hide:'Ẩn báo cáo Blackout',match:'Ván Blackout đã kết thúc',choose:'Chọn một ván',
    loading:'Đang tải báo cáo…',empty:'Không có báo cáo Blackout dành cho bạn.',error:'Không thể mở báo cáo Blackout này.',retry:'Thử lại',
    previous:'Báo cáo trước',next:'Báo cáo tiếp theo',step:'Báo cáo đã ghi',stages:['Kết quả lệnh','Kết quả kiểm tra','Ca trực đã xong'],winner:'Phe thắng'},
};
const stages=['resolved','audited','finished'] as const;
type Match = { matchId:string; completedAt:number; count:number };
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function parseList(value:unknown){
  if(!object(value)||!exact(value,['matches'])||!Array.isArray(value.matches)||value.matches.length>64)return null;
  const list:Match[]=[],ids=new Set<string>();
  for(const item of value.matches){
    if(!object(item)||!exact(item,['matchId','completedAt','count'])||typeof item.matchId!=='string'||
      !/^[a-f0-9]{24}$/.test(item.matchId)||ids.has(item.matchId)||!bounded(item.completedAt,0,8.64e15)||
      !bounded(item.count,1,2*config.rounds+1))return null;
    list.push({matchId:item.matchId,completedAt:item.completedAt,count:item.count});
    ids.add(item.matchId);
  }
  return list;
}
function parseFrame(data:unknown, match:Match, step:number):BlackoutRecapFrame|null{
  if(!object(data)||!exact(data,['matchId','completedAt','count','frame','board'])||data.matchId!==match.matchId||
    data.completedAt!==match.completedAt||data.count!==match.count||data.frame!==step||!object(data.board))return null;
  const b=data.board;
  if(!exact(b,['round','stage','incident','orders','stability','crisis','insight','audits','winner'])||
    !bounded(b.round,1,config.rounds)||!stages.some(s=>s===b.stage)||(b.stage==='finished')!==(step===match.count-1)||
    (b.stage==='finished'?!factions.some(f=>f===b.winner):b.winner!==null)||!incidents.some(i=>i.id===b.incident)||
    !bounded(b.crisis,0,config.maxCrisis)||!bounded(b.insight,0,80)||!object(b.stability)||
    !exact(b.stability,[...systems])||!systems.every(s=>bounded((b.stability as Record<string,unknown>)[s],0,config.maxStability))||
    !Array.isArray(b.orders)||b.orders.length!==2||!b.orders.every(o=>object(o)&&exact(o,['system','required','progress','success'])&&
      systems.some(s=>s===o.system)&&bounded(o.required,0,5)&&bounded(o.progress,-10,20)&&o.success===(o.progress>=o.required))||
    !Array.isArray(b.audits)||b.audits.length>config.rounds||!b.audits.every(a=>object(a)&&exact(a,['order','interference'])&&
      typeof a.order==='string'&&/^R[1-8][AB]$/.test(a.order)&&bounded(a.interference,0,5)))return null;
  return b as unknown as BlackoutRecapFrame;
}

function useRecap(url:string,retry:number){
  const [read,setRead]=useState<{url:string;retry:number;data:unknown;error:boolean}>();
  useEffect(()=>{
    if(!url)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>{setRead({url,retry,data:null,error:true});controller.abort();},8000);
    fetch(url,{cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',signal:controller.signal})
      .then(async response=>{
        if(!response.ok||!response.body)throw Error();
        const reader=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
        let total=0,raw='';
        try{
          for(;;){
            const entry=await reader.read();
            if(entry.done)break;
            if((total+=entry.value.byteLength)>24*1024){await reader.cancel();throw Error();}
            raw+=decoder.decode(entry.value,{stream:true});
          }
          return JSON.parse(raw+decoder.decode()) as unknown;
        }finally{reader.releaseLock();}
      }).then(data=>{if(!controller.signal.aborted)setRead({url,retry,data,error:false});})
      .catch(()=>{if(!controller.signal.aborted)setRead({url,retry,data:null,error:true});})
      .finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);controller.abort();};
  },[url,retry]);
  return read?.url===url&&read.retry===retry?read:undefined;
}

export default function BlackoutRecap({partyId,locale}:{partyId:string;locale:RulesLocale}){
  const t=labels[locale], words=blackoutPracticeText[locale];
  const [open,setOpen]=useState(false),[selected,select]=useState(''),[step,setStep]=useState(0),[retry,reload]=useState(0);
  const title=useRef<HTMLHeadingElement>(null),toggle=useRef<HTMLButtonElement>(null);
  const endpoint='/api/parties/'+partyId+'/blackout-recap';
  const list=useRecap(open?endpoint:'',retry), matches=list?parseList(list.data):null;
  const match=matches?.find(m=>m.matchId===selected);
  const view=useRecap(open&&match?endpoint+'/'+match.matchId+'/'+step:'',retry);
  const board=view&&match?parseFrame(view.data,match,step):null;
  useEffect(()=>{if(open)title.current?.focus();},[open]);
  function hide(){setOpen(false);select('');setStep(0);reload(n=>n+1);requestAnimationFrame(()=>toggle.current?.focus());}
  if(!open)return <button className="club-button" ref={toggle} onClick={()=>setOpen(true)}>{t.show}</button>;
  const failure=(!!list&&!matches)|| (!!view&&!board);
  return <section className="blackout-recap" aria-labelledby="blackout-recap-title">
    <h3 id="blackout-recap-title" ref={title} tabIndex={-1}>{t.title}</h3>
    <button className="club-button" onClick={hide}>{t.hide}</button>
    {matches?.length ? <label className="blackout-recap-match">{t.match}<select value={selected} onChange={event=>{select(event.target.value);setStep(0);}}>
      <option value="">{t.choose}</option>{matches.map((m,i)=><option value={m.matchId} key={m.matchId}>{i+1} · {new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}).format(m.completedAt)}</option>)}
    </select></label>:null}
    <p role="status">{failure?t.error:!list||match&&!view?t.loading:matches?.length===0?t.empty:
      board?words.round+' '+board.round+' · '+t.stages[stages.indexOf(board.stage)]:''}</p>
    {failure&&<button className="club-button" onClick={()=>reload(n=>n+1)}>{t.retry}</button>}
    {match&&<div className="blackout-recap-controls">
      <label>{t.step} {step+1}/{match.count}<input type="range" min="0" max={match.count-1} value={step} onChange={event=>setStep(Number(event.target.value))}/></label>
      <button className="club-button" disabled={step===0} onClick={()=>setStep(n=>n-1)}>{t.previous}</button>
      <button className="club-button" disabled={step+1===match.count} onClick={()=>setStep(n=>n+1)}>{t.next}</button>
    </div>}
    {board&&<div className="blackout-recap-board">
      <p>{words.incident}: {words.alerts[incidents.findIndex(i=>i.id===board.incident)]}</p>
      <p>{words.crisis}: {board.crisis}/{config.maxCrisis} · {words.insight}: {board.insight}</p>
      <ul>{systems.map((s,i)=><li key={s}>{words.systems[i]}: {board.stability[s]}/{config.maxStability}</li>)}</ul>
      <ul>{board.orders.map((o,i)=><li key={i}>{i===0?'A':'B'} · {words.systems[systems.indexOf(o.system)]} · {words.progress}: {o.progress}/{o.required} · {o.success?words.held:words.failed}</li>)}</ul>
      {board.audits.length>0&&<p>{words.audits}: {board.audits.map(a=>a.order+' · '+words.interference+': '+a.interference).join('; ')}</p>}
      {board.winner&&<p><b>{t.winner}: {words.factions[factions.indexOf(board.winner)]}</b></p>}
    </div>}
  </section>;
}
