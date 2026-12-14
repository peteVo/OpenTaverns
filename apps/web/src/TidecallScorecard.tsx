import { useEffect,useRef,useState } from 'react';
import { calculateScore,config,tides } from '@opentaverns/tidecall';
import type { TidecallScorecard as Report } from '../../server/src/tidecall-scorecard-store';
import type { RulesLocale } from './Rules';

const copy={
  en:{title:'Tidecall scorecards',show:'Show Tidecall scorecards',hide:'Hide Tidecall scorecards',match:'Completed Tidecall match',choose:'Choose a match',
    loading:'Loading scorecard…',empty:'No Tidecall scorecards are available to you.',error:'This Tidecall scorecard is unavailable.',retry:'Try again',
    round:'Round',record:'Round scorecard',seat:'Seat',you:'You',call:'Forecast',original:'Before Compass',won:'Tricks won',points:'This round',total:'Running score',
    winner:'Winner',winners:'Shared winners',tides:['Calm Water','High Tide','Tailwind','Reefline','Sunbreak','Undertow','Crosscurrent','Shifting Current']},
  de:{title:'Tidecall-Punkteblätter',show:'Tidecall-Punkteblätter anzeigen',hide:'Tidecall-Punkteblätter ausblenden',match:'Abgeschlossene Tidecall-Partie',choose:'Partie wählen',
    loading:'Punkteblatt wird geladen…',empty:'Für dich sind keine Tidecall-Punkteblätter verfügbar.',error:'Dieses Tidecall-Punkteblatt ist nicht verfügbar.',retry:'Erneut versuchen',
    round:'Runde',record:'Rundenwertung',seat:'Platz',you:'Du',call:'Ansage',original:'Vor dem Kompass',won:'Gewonnene Stiche',points:'Diese Runde',total:'Gesamtpunkte',
    winner:'Sieg',winners:'Geteilter Sieg',tides:['Ruhiges Wasser','Flut','Rückenwind','Riffkante','Sonnenfenster','Sog','Querströmung','Wechselnde Strömung']},
  vi:{title:'Bảng điểm Tidecall',show:'Hiện bảng điểm Tidecall',hide:'Ẩn bảng điểm Tidecall',match:'Ván Tidecall đã kết thúc',choose:'Chọn một ván',
    loading:'Đang tải bảng điểm…',empty:'Không có bảng điểm Tidecall dành cho bạn.',error:'Không thể mở bảng điểm Tidecall này.',retry:'Thử lại',
    round:'Vòng',record:'Bảng điểm vòng',seat:'Ghế',you:'Bạn',call:'Dự đoán',original:'Trước khi dùng la bàn',won:'Lượt thắng',points:'Điểm vòng này',total:'Tổng điểm',
    winner:'Người thắng',winners:'Đồng chiến thắng',tides:['Nước lặng','Triều lên','Gió thuận','Rìa rạn','Hửng nắng','Dòng chảy ngầm','Dòng ngang','Dòng đổi hướng']},
};
type Match={matchId:string;completedAt:number};
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function parseList(value:unknown){
  if(!object(value)||!exact(value,['matches'])||!Array.isArray(value.matches)||value.matches.length>64)return null;
  const list:Match[]=[],ids=new Set<string>();
  for(const item of value.matches){
    if(!object(item)||!exact(item,['matchId','completedAt'])||typeof item.matchId!=='string'||
      !/^[a-f0-9]{24}$/.test(item.matchId)||ids.has(item.matchId)||!bounded(item.completedAt,0,8.64e15))return null;
    list.push({matchId:item.matchId,completedAt:item.completedAt});ids.add(item.matchId);
  }
  return list;
}
function parseCard(value:unknown, match:Match):{self:number;report:Report}|null{
  if(!object(value)||!exact(value,['matchId','completedAt','self','report'])||value.matchId!==match.matchId||
    value.completedAt!==match.completedAt||!object(value.report))return null;
  const r=value.report;
  if(!exact(r,['rounds','winners'])||!Array.isArray(r.rounds)||r.rounds.length!==10||!Array.isArray(r.winners)||
      !r.winners.length||!object(r.rounds[0])||!Array.isArray(r.rounds[0].scores))return null;
  const seats=r.rounds[0].scores.length, totals=Array.from({length:seats},()=>0);
  if(seats<3||seats>6||!bounded(value.self,1,seats)||!r.winners.every(n=>bounded(n,1,seats))||new Set(r.winners).size!==r.winners.length)return null;
  for(const [i,round] of r.rounds.entries()){
    if(!object(round)||!exact(round,['tide','scores'])||!tides.some(t=>t.id===round.tide)||!Array.isArray(round.scores)||round.scores.length!==seats)return null;
    const size=config.handSizes[i]!;
    let won=0;
    for(const [j,s] of round.scores.entries()){
      if(!object(s)||!exact(s,['original','call','won','change','total'])||
        !bounded(s.original,0,size)||!bounded(s.call,0,size)||Math.abs(s.original-s.call)>1||
        !bounded(s.won,0,size)||s.change!==calculateScore(s.call,s.won)||s.total!==totals[j]!+Number(s.change))return null;
      won+=s.won;totals[j]=Number(s.total);
    }
    if(won!==size)return null;
  }
  return {self:value.self,report:r as unknown as Report};
}
function useScorecard(url:string,retry:number){
  const [read,setRead]=useState<{url:string;retry:number;data:unknown}>();
  useEffect(()=>{
    if(!url)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>{setRead({url,retry,data:null});controller.abort();},8000);
    fetch(url,{cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',signal:controller.signal})
      .then(async response=>{
        if(!response.ok||!response.body)throw Error();
        const reader=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
        let total=0,raw='';
        try{
          for(;;){
            const entry=await reader.read();
            if(entry.done)break;
            if((total+=entry.value.byteLength)>20*1024){await reader.cancel();throw Error();}
            raw+=decoder.decode(entry.value,{stream:true});
          }
          return JSON.parse(raw+decoder.decode()) as unknown;
        }finally{reader.releaseLock();}
      }).then(data=>{if(!controller.signal.aborted)setRead({url,retry,data});})
      .catch(()=>{if(!controller.signal.aborted)setRead({url,retry,data:null});})
      .finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);controller.abort();};
  },[url,retry]);
  return read?.url===url&&read.retry===retry?read:undefined;
}

export default function TidecallScorecard({partyId,locale}:{partyId:string;locale:RulesLocale}){
  const t=copy[locale], [open,setOpen]=useState(false), [selected,select]=useState(''), [round,setRound]=useState(0), [retry,reload]=useState(0);
  const title=useRef<HTMLHeadingElement>(null),toggle=useRef<HTMLButtonElement>(null);
  const endpoint='/api/parties/'+partyId+'/tidecall-scorecard';
  const list=useScorecard(open?endpoint:'',retry), matches=list?parseList(list.data):null;
  const match=matches?.find(m=>m.matchId===selected);
  const payload=useScorecard(open&&match?endpoint+'/'+match.matchId:'',retry);
  const card=payload&&match?parseCard(payload.data,match):null, board=card?.report.rounds[round];
  useEffect(()=>{if(open)title.current?.focus();},[open]);
  function hide(){setOpen(false);select('');setRound(0);reload(n=>n+1);requestAnimationFrame(()=>toggle.current?.focus());}
  if(!open)return <button className="club-button" ref={toggle} onClick={()=>setOpen(true)}>{t.show}</button>;
  const failure=(!!list&&!matches)||(!!payload&&!card);
  const seat=(i:number)=>t.seat+' '+i+(i===card?.self?' · '+t.you:'');
  return <section className="blackout-recap tidecall-scorecard" aria-labelledby="tidecall-scorecard-title">
    <h3 id="tidecall-scorecard-title" ref={title} tabIndex={-1}>{t.title}</h3>
    <button className="club-button" onClick={hide}>{t.hide}</button>
    {matches?.length ? <label className="blackout-recap-match">{t.match}<select value={selected} onChange={event=>{select(event.target.value);setRound(0);}}>
      <option value="">{t.choose}</option>{matches.map((m,i)=><option value={m.matchId} key={m.matchId}>{i+1} · {new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}).format(m.completedAt)}</option>)}
    </select></label>:null}
    <p role="status">{failure?t.error:!list||match&&!payload?t.loading:matches?.length===0?t.empty:
      card?(card.report.winners.length>1?t.winners:t.winner)+': '+card.report.winners.map(seat).join(', '):''}</p>
    {failure&&<button className="club-button" onClick={()=>reload(n=>n+1)}>{t.retry}</button>}
    {card&&board&&<>
      <label className="blackout-recap-match">{t.round}<select value={round} onChange={event=>setRound(Number(event.target.value))}>
        {card.report.rounds.map((record,i)=><option key={i} value={i}>{t.round} {i+1} · {t.tides[tides.findIndex(k=>k.id===record.tide)]}</option>)}
      </select></label>
      <section aria-label={t.record}><ol>{board.scores.map((s,i)=><li key={i}><strong>{seat(i+1)}</strong><dl>
        <div><dt>{t.call}</dt><dd>{s.call}</dd></div>{s.original!==s.call&&<div><dt>{t.original}</dt><dd>{s.original}</dd></div>}
        <div><dt>{t.won}</dt><dd>{s.won}</dd></div><div><dt>{t.points}</dt><dd>{s.change>0?'+':''}{s.change}</dd></div>
        <div><dt>{t.total}</dt><dd>{s.total}</dd></div>
      </dl></li>)}</ol></section>
    </>}
  </section>;
}
