import {useEffect,useRef,useState} from 'react';
import {ClubPreferenceControls,useClubPreferences} from './ClubPreferences';
import {colorNames,instrumentNames} from './starloom-text';
import './starloom-history.css';

const copies={
 en:{back:'Back to Game Night',title:'Starloom replays',intro:'Review the dice, instrument market and scores visible at each recorded action in a match you played.',show:'Show completed matches',hide:'Hide replays',match:'Completed match',choose:'Choose a match',board:'Recorded board',step:'Recorded action',of:'of',round:'Round',end:'Match complete',previous:'Previous action',next:'Next action',empty:'No completed Starloom matches to review.',error:'This Starloom replay is unavailable.',loading:'Loading replay…',retry:'Try again',dice:'Dice pool',market:'Visible instrument market',scores:'Scores',winner:'Winner',active:'On turn',available:'Available',claimed:'Claimed',discarded:'Discarded',focus:'Focus tokens',events:['Round opened','Die drafted','Instrument installed','Purchase passed']},
 de:{back:'Zurück zum Spieleabend',title:'Starloom-Wiederholungen',intro:'Sieh die Würfel, den Instrumentenmarkt und die Punktestände zu den aufgezeichneten Aktionen einer eigenen Partie.',show:'Abgeschlossene Partien anzeigen',hide:'Wiederholungen ausblenden',match:'Abgeschlossene Partie',choose:'Partie wählen',board:'Aufgezeichnete Auslage',step:'Aufgezeichnete Aktion',of:'von',round:'Runde',end:'Partie beendet',previous:'Vorherige Aktion',next:'Nächste Aktion',empty:'Keine abgeschlossenen Starloom-Partien verfügbar.',error:'Diese Starloom-Wiederholung ist nicht verfügbar.',loading:'Wiederholung wird geladen…',retry:'Erneut versuchen',dice:'Würfelauslage',market:'Sichtbarer Instrumentenmarkt',scores:'Punktestände',winner:'Sieg',active:'Am Zug',available:'Verfügbar',claimed:'Gewählt',discarded:'Abgelegt',focus:'Fokusmarker',events:['Runde eröffnet','Würfel gewählt','Instrument installiert','Kauf ausgelassen']},
 vi:{back:'Quay lại Đêm hội chơi',title:'Xem lại ván Starloom',intro:'Xem xúc xắc, chợ dụng cụ và điểm số tại từng hành động đã ghi trong ván bạn đã chơi.',show:'Xem các ván đã kết thúc',hide:'Ẩn các ván đã ghi',match:'Ván đã kết thúc',choose:'Chọn một ván',board:'Bàn chơi đã ghi',step:'Hành động đã ghi',of:'trên',round:'Vòng',end:'Ván đã kết thúc',previous:'Hành động trước',next:'Hành động tiếp theo',empty:'Không có ván Starloom đã kết thúc để xem lại.',error:'Không thể mở bản ghi Starloom này.',loading:'Đang tải bản ghi…',retry:'Thử lại',dice:'Xúc xắc trên bàn',market:'Chợ dụng cụ đang hiển thị',scores:'Điểm số',winner:'Người thắng',active:'Đang đến lượt',available:'Còn trống',claimed:'Đã chọn',discarded:'Đã bỏ',focus:'Điểm tập trung',events:['Bắt đầu vòng','Đã chọn xúc xắc','Đã lắp dụng cụ','Đã bỏ lượt mua']},
};
const colors=['Azure','Violet','Amber','Teal'] as const;
const phases=['DICE_DRAFT','INSTRUMENT_PURCHASE','ROUND_RESULTS','GAME_OVER'] as const;
const statuses=['AVAILABLE','CLAIMED','DISCARDED'] as const;
const actions=['ROUND_START','DRAFT','BUY','PASS'] as const;
type Match={matchId:string;completedAt:number;frames:number};
type Player={name:string;score:number;focus:number};
type Board={round:number;finished:boolean;active:number|null;winners:number[];players:Player[];event:number;
  dice:{color:typeof colors[number];value:number;status:typeof statuses[number];owner:number|null}[];
  market:(keyof typeof instrumentNames.en)[]};
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function parseList(value:unknown){
  if(!object(value)||!exact(value,['matches'])||!Array.isArray(value.matches)||value.matches.length>64)return null;
  const list:Match[]=[],ids=new Set<string>();
  for(const item of value.matches){
    if(!object(item)||!exact(item,['matchId','completedAt','frames'])||typeof item.matchId!=='string'||
      !/^[a-f0-9]{24}$/.test(item.matchId)||ids.has(item.matchId)||!bounded(item.completedAt,0,8.64e15)||!bounded(item.frames,42,96))return null;
    list.push({matchId:item.matchId,completedAt:item.completedAt,frames:item.frames});ids.add(item.matchId);
  }
  return list;
}
function parseBoard(value:unknown, match:Match, step:number):Board|null {
  if(!object(value)||!exact(value,['matchId','completedAt','frames','frame','board'])||
    value.matchId!==match.matchId||value.completedAt!==match.completedAt||value.frames!==match.frames||value.frame!==step||
    !object(value.board))return null;
  const b=value.board;
  if(!exact(b,['version','phase','round','active','players','dice','market','discoveries','winners','action'])||
    b.version!==1||!phases.some(p=>p===b.phase)||(b.phase==='GAME_OVER')!==(step===match.frames-1)||
    !bounded(b.round,1,6)||!Array.isArray(b.players)||b.players.length<2||b.players.length>5||
    match.frames!==18*b.players.length+6||!Array.isArray(b.dice)||b.dice.length!==2*b.players.length+2||
    !Array.isArray(b.market)||b.market.length>5||!Array.isArray(b.winners)||!object(b.action))return null;
  const n=b.players.length;
  const seat=(v:unknown):v is number=>bounded(v,1,n);
  const event=actions.findIndex(e=>e===(b.action as Record<string,unknown>).type);
  if(event<0||(!seat(b.active)&&b.active!==null)||!b.winners.every(seat)||new Set(b.winners).size!==b.winners.length||
    (b.phase==='GAME_OVER'?!b.winners.length||b.active!==null:!!b.winners.length))return null;
  const players:Player[]=[],dice:Board['dice']=[],market:Board['market']=[];
  for(const [index,p] of b.players.entries()){
    if(!object(p)||p.seat!==index+1||typeof p.name!=='string'||p.name.length<1||p.name.length>64||
       !object(p.score)||!bounded(p.score.total,0,10000)||!bounded(p.focus,0,2))return null;
    players.push({name:p.name,score:p.score.total,focus:p.focus});
  }
  for(const [index,d] of b.dice.entries()){
    if(!object(d)||!exact(d,['slot','color','value','status','owner'])||d.slot!==index+1||!bounded(d.value,1,6))return null;
    const color=colors.find(c=>c===d.color), status=statuses.find(s=>s===d.status);
    if(!color||!status||(status==='CLAIMED'?!seat(d.owner):d.owner!==null))return null;
    dice.push({color,value:d.value,status,owner:d.owner as number|null});
  }
  for(const m of b.market){
    if(typeof m!=='string'||!Object.hasOwn(instrumentNames.en,m))return null;
    market.push(m as keyof typeof instrumentNames.en);
  }
  return {round:b.round,finished:b.phase==='GAME_OVER',active:b.active as number|null,winners:b.winners,players,event,dice,market};
}

function useRead(url:string,retry:number){
  const [state,set]=useState<{url:string;retry:number;data:unknown;error:boolean}>();
  useEffect(()=>{
    if(!url)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>{
      set({url,retry,data:null,error:true});
      controller.abort();
    },8000);
    fetch(url,{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',signal:controller.signal})
      .then(async r=>{
        if(!r.ok||!r.body)throw Error();
        const reader=r.body.getReader(), chunks:Uint8Array[]=[];
        let size=0;
        try{
          for(;;){
            const next=await reader.read();
            if(next.done)break;
            if((size+=next.value.length)>48*1024){await reader.cancel();throw Error();}
            chunks.push(next.value);
          }
        }finally{reader.releaseLock();}
        const raw=new Uint8Array(size);
        let offset=0;
        for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.length;}
        return JSON.parse(new TextDecoder().decode(raw)) as unknown;
      })
      .then(data=>{if(!controller.signal.aborted)set({url,retry,data,error:false});})
      .catch(()=>{if(!controller.signal.aborted)set({url,retry,data:null,error:true});})
      .finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);controller.abort();};
  },[url,retry]);
  return state?.url===url&&state.retry===retry?state:undefined;
}

export default function StarloomHistory({partyId}:{partyId:string}){
  const preferences=useClubPreferences(), locale=preferences.locale,t=copies[locale];
  const base='/api/parties/'+partyId+'/starloom-history';
  const [open,setOpen]=useState(false),[selected,select]=useState(''),[at,seek]=useState(0),[attempt,retry]=useState(0);
  const button=useRef<HTMLButtonElement>(null);
  const listing=useRead(open?base:'',attempt);
  const matches=listing?parseList(listing.data):null;
  const match=matches?.find(m=>m.matchId===selected);
  const route=match?base+'/'+match.matchId+'/'+at:'';
  const detail=useRead(open?route:'',attempt);
  const board=match&&detail?parseBoard(detail.data,match,at):null;
  const error=Boolean((listing&&(listing.error||!matches))||(detail&&(detail.error||!board)));
  return <main className="club-surface stl-history" lang={locale} data-theme={preferences.afterHours?'after-hours':'daylight'}>
    <header><a href={'/game-night/'+partyId}>{t.back}</a><ClubPreferenceControls preferences={preferences}/></header>
    <h1>{t.title}</h1><p>{t.intro}</p>
    <button className="club-button" ref={button} aria-expanded={open} aria-controls="stl-replay" onClick={()=>{
      if(open){select('');seek(0);button.current?.focus();}setOpen(!open);retry(x=>x+1);
    }}>{open?t.hide:t.show}</button>
    <section id="stl-replay" aria-label={t.board} hidden={!open}>
      {matches?.length ? <label>{t.match} <select value={selected} onChange={event=>{select(event.target.value);seek(0);}}>
        <option value="">{t.choose}</option>{matches.map((m,i)=><option key={m.matchId} value={m.matchId}>{i+1} · {new Date(m.completedAt).toLocaleString(locale)}</option>)}
      </select></label>:null}
      {match&&<fieldset><legend>{t.step} {at} {t.of} {match.frames-1}</legend>
        <input aria-label={t.step} type="range" min={0} max={match.frames-1} value={at} onChange={e=>seek(Number(e.target.value))}/>
        <div><button className="club-button" aria-disabled={at===0} onClick={()=>seek(Math.max(0,at-1))}>{t.previous}</button>
          <button className="club-button" aria-disabled={at===match.frames-1} onClick={()=>seek(Math.min(match.frames-1,at+1))}>{t.next}</button></div>
      </fieldset>}
      <p role="status">{!open?'':error?t.error:!listing||match&&!detail?t.loading:matches?.length===0?t.empty:
        board?board.finished?t.end:`${t.round} ${board.round} · ${t.events[board.event]}`:''}</p>
      {error&&<button className="club-button" onClick={()=>retry(x=>x+1)}>{t.retry}</button>}
      {board&&<>
        <h2>{t.scores}</h2><ol className="stl-cards">{board.players.map((p,i)=><li key={i}><b>{p.name}</b>
          <span>{p.score}{board.winners.includes(i+1)?' · '+t.winner:''}{board.active===i+1?' · '+t.active:''}</span><small>{t.focus}: {p.focus}</small>
        </li>)}</ol>
        <h2>{t.dice}</h2><ol className="stl-cards">{board.dice.map((die,i)=><li key={i}><b>{colorNames[locale][die.color]} {die.value}</b>
          <span>{die.status==='AVAILABLE'?t.available:die.status==='DISCARDED'?t.discarded:t.claimed}{die.owner!==null?' · '+board.players[die.owner-1]?.name:''}</span>
        </li>)}</ol>
        <h2>{t.market}</h2><ol className="stl-cards">{board.market.map((item,i)=><li key={i}>{instrumentNames[locale][item]}</li>)}</ol>
      </>}
    </section>
  </main>;
}
