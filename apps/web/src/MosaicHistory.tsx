import { useEffect, useState } from 'react';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { historyText } from './mosaic-history-text';
import './mosaic-history.css';

type Match = {matchId:string; completedAt:number; frames:number};
type Stats = {played:number;won:number;sharedWins:number;firstMatch:number|null};
type Frame = {matchId:string; frame:number; frames:number; round:number; finished:boolean; boards:{name:string; board:(string|null)[]; score:number; winner:boolean}[]; available:(string[]|null)[]};
const families = ['Tide','Fern','Ember','Ochre','Orchid'];
function useRead<T>(url:string, attempt:number) {
  const [result,set] = useState<{url:string;attempt:number;data?:T;failed?:boolean}>();
  useEffect(()=>{
    if (!url) return;
    const controller = new AbortController();
    fetch(url,{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',signal:controller.signal})
      .then(async r=>{ if (!r.ok) throw Error(); return await r.json() as T; })
      .then(data=>{if(!controller.signal.aborted)set({url,attempt,data});})
      .catch(()=>{if(!controller.signal.aborted)set({url,attempt,failed:true});});
    return ()=>controller.abort();
  },[url,attempt]);
  return result?.url===url && result.attempt===attempt ? result : undefined;
}
export default function MosaicHistory({partyId}:{partyId:string}) {
  return <History key={partyId} partyId={partyId}/>;
}
function History({partyId}:{partyId:string}) {
  const preferences=useClubPreferences(), t=historyText[preferences.locale];
  const base='/api/parties/'+encodeURIComponent(partyId)+'/mosaic-history';
  const [attempt,retry]=useState(0), [selected,select]=useState(''), [step,seek]=useState(0);
  const list=useRead<{matches:Match[]}>(base,attempt);
  const matches=list?.data?.matches, match=matches?.find(m=>m.matchId===selected)??matches?.[0];
  const stats=useRead<Stats>(matches?.length ? base+'/stats' : '',attempt)?.data;
  const labels={en:['My retained results','Played','Won','Shared wins','First match completed'],de:['Meine gespeicherten Ergebnisse','Gespielt','Gewonnen','Geteilte Siege','Erste Partie beendet'],vi:['Kết quả đã lưu của tôi','Đã chơi','Đã thắng','Cùng thắng','Đã hoàn thành trận đầu tiên']}[preferences.locale]!;
  const index=Math.max(0,Math.min(step,match?.frames??0));
  const read=useRead<Frame>(match?base+'/'+encodeURIComponent(match.matchId)+'/'+index:'',attempt);
  const frame=read?.data, failed=list?.failed||read?.failed;
  const tile=(f:string|null)=>t.families[families.indexOf(f??'')]??t.blank;
  return <main className="mosaic-history" lang={preferences.locale}>
    <a href={'/game-night/'+encodeURIComponent(partyId)}>{t.back}</a>
    <ClubPreferenceControls preferences={preferences}/><h1>{t.title}</h1>
    {stats?.played ? <section aria-label={labels[0]}><h2>{labels[0]}</h2><dl>
      <dt>{labels[1]}</dt><dd>{stats.played}</dd><dt>{labels[2]}</dt><dd>{stats.won}</dd><dt>{labels[3]}</dt><dd>{stats.sharedWins}</dd>
    </dl>{stats.firstMatch!==null&&<p>{labels[4]}</p>}</section>:null}
    {matches?.length ? <label>{t.match} <select value={match?.matchId} onChange={e=>{select(e.target.value);seek(0);}}>
      {matches.map((m,i)=><option key={m.matchId} value={m.matchId}>{i+1} · {new Date(m.completedAt).toLocaleString(preferences.locale)}</option>)}
    </select></label>:null}
    {match && <fieldset><legend>{t.step} {index} / {match.frames}</legend>
      <input type="range" min={0} max={match.frames} value={index} aria-label={t.step} onChange={e=>seek(Number(e.target.value))}/>
      <div><button aria-disabled={index===0} onClick={()=>seek(Math.max(0,index-1))}>{t.prev}</button>
      <button aria-disabled={index===match.frames} onClick={()=>seek(Math.min(match.frames,index+1))}>{t.next}</button></div>
    </fieldset>}
    <p role="status">{failed?t.error:matches?.length===0?t.empty:!frame?t.loading:frame.finished?t.end:t.round+' '+frame.round}</p>
    {failed && <button onClick={()=>retry(n=>n+1)}>{t.retry}</button>}
    {frame && frame.boards.map((p,i)=><section key={i}><h2>{p.name}</h2><p>{t.points}: {p.score}{p.winner?' · '+t.winner:''}</p>
      <table aria-label={p.name}><tbody>{Array.from({length:5},(_,row)=><tr key={row}>{p.board.slice(row*5,row*5+5).map((f,col)=><td key={col} title={tile(f)}><span aria-hidden="true">{f?['≈','♧','▲','◆','✿'][families.indexOf(f)]:'·'}</span><small>{tile(f)}</small></td>)}</tr>)}</tbody></table>
    </section>)}
    {frame && <section><h2>{t.market}</h2><ol>{frame.available.map((pair,i)=><li key={i}>{pair?.map(tile).join(' + ')??t.blank}</li>)}</ol></section>}
  </main>;
}
