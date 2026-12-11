import {useEffect,useRef,useState} from 'react';
import {getLegalPlacementCells,stageTile,type Board,type DraftAction,type Palette,type Placement} from '@opentaverns/mosaic';
import {ClubPreferenceControls,useClubPreferences} from './ClubPreferences';
import {asyncText} from './async-mosaic-text';
import './async-mosaic.css';

type Hours=1|24|72;
type Party={epoch:number;phase:string;hostId:string;self:{id:string};members:{id:string;role:string;ready:boolean}[]};
type Consent={agreedHours:Hours|null;ownHours:Hours|null;approvals:number;players:number;epoch:number};
type Match={matchId:string;revision:number;deadlineAt:number|null;turnHours:Hours;selfSeat:number;activeSeat:number|null;phase:string;round:number;turn:number;market:(Palette|null)[];players:{seat:number;name:string;board:Board;score:{total:number}}[];winningSeats:number[]};
class RequestError extends Error{constructor(readonly status:number){super('Request failed');}}
async function read<T>(url:string, signal:AbortSignal, body?:object):Promise<T>{
 const res=await fetch(url,{signal,mode:'same-origin',credentials:'same-origin',cache:'no-store',redirect:'error',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 if(!res.ok)throw new RequestError(res.status);
 return res.status===204?undefined as T:await res.json() as T;
}
export default function AsyncMosaic({partyId}:{partyId:string}){return <Table key={partyId} partyId={partyId}/>;}
function Table({partyId}:{partyId:string}){
 const prefs=useClubPreferences();
 const [title,back,loading,error,refresh,hours,agree,withdraw,start,requirement,changedConsent,yourTurn,waiting,deadline,finished,round,points,winner,help,blank,reset,confirm,conflict,duration,choose,expired]=asyncText[prefs.locale];
 const partyUrl='/api/parties/'+encodeURIComponent(partyId), base=partyUrl+'/async-mosaic';
 const [party,setParty]=useState<Party>(), [match,setMatch]=useState<Match>(),[initial,setInitial]=useState(true),[busy,setBusy]=useState(false),[reload,reloadMatch]=useState(0);
 const [message,setMessage]=useState<'error'|'consent'|'conflict'|null>(null),[turnHours,setHours]=useState<Hours>(24);
 const [consent,setConsent]=useState<Consent>();
 const [draft,setDraft]=useState<{revision:number;offer:string;placements:Placement[]}|null>(null);
 const writer=useRef<AbortController|null>(null);
 const reader=useRef<AbortController|null>(null);
 useEffect(()=>()=>writer.current?.abort(),[]);
 useEffect(()=>{
  if(busy)return;
  const controller=new AbortController(); reader.current=controller;
  void (async()=>{
   try {
    try{const m=await read<Match>(base,controller.signal); if(!controller.signal.aborted)setMatch(m);}
    catch(e){
     if(!(e instanceof RequestError)||e.status!==404)throw e;
     const p=await read<Party>(partyUrl,controller.signal);
     const c=await read<Consent>(base+'/consent',controller.signal).catch(e=>{
      if(e instanceof RequestError&&e.status===404)return undefined;
      throw e;
     });
     if(!controller.signal.aborted){setMatch(undefined);setParty(p);setConsent(c?.epoch===p.epoch?c:undefined);}
    }
   }catch{if(!controller.signal.aborted){setMatch(undefined);setParty(undefined);setMessage('error');}}
   finally{if(!controller.signal.aborted)setInitial(false);}
  })();
  return ()=>controller.abort();
 },[base,partyUrl,reload,busy]);
 async function submit(path:string,body:object,consent=false){
  if(writer.current)return;
  reader.current?.abort();
  const controller=new AbortController();writer.current=controller;setBusy(true);setMessage(null);
  try{
   const next=await read<Match>(base+path,controller.signal,body);
   if(controller.signal.aborted)return;
   if(consent)setMessage('consent');else{setMatch(next);setDraft(null);}
  }catch(e){if(!controller.signal.aborted){
   setMessage(e instanceof RequestError&&e.status===409?'conflict':'error');setDraft(null);
  }}
  finally{if(!controller.signal.aborted){writer.current=null;setBusy(false);}}
 }
 const me=party?.members.find(p=>p.id===party.self.id);
 const own=match?.players.find(p=>p.seat===match.selfSeat);
 const current=draft?.revision===match?.revision?draft:null;
 const offer=match?.market.find(x=>x?.id===current?.offer);
 const due=match?.deadlineAt!=null&&Date.now()>=match.deadlineAt;
 const canMove=!!match&&!!own&&match.phase==='DRAFTING'&&match.selfSeat===match.activeSeat&&!busy&&!due;
 const board=current&&offer&&own?current.placements.reduce((b,p,i)=>stageTile(b,offer.tiles[i]!,p.row,p.col),own.board):own?.board;
 const legal=board&&canMove&&offer&&(current?.placements.length??0)<2?getLegalPlacementCells(board):[];
 function place(i:number){
  if(!legal.includes(i)||!current||!offer||!canMove)return;
  const tile=offer.tiles[current.placements.length];if(tile)setDraft({...current,placements:[...current.placements,{tile:tile.id,row:Math.floor(i/5),col:i%5}]});
 }
 function move(){
  if(!match||!current||!canMove||current.placements.length!==2)return;
  const action:DraftAction={type:'DRAFT_AND_PLACE',round:match.round,turn:match.turn,revision:match.revision,offer:current.offer,placements:[current.placements[0]!,current.placements[1]!]};
  void submit('/move',{matchId:match.matchId,expectedRevision:match.revision,actionId:crypto.randomUUID(),action});
 }
 const cell=(value:Board[number],i:number)=> (Math.floor(i/5)+1)+', '+(i%5+1)+': '+(value?.family??blank);
 return <main className="async-mosaic" lang={prefs.locale}>
  <a href={'/game-night/'+encodeURIComponent(partyId)}>{back}</a>
  <ClubPreferenceControls preferences={prefs}/><h1>{title}</h1>
  <a href="/async-mosaic-queue">{{en:'My async turns',de:'Meine asynchronen Züge',vi:'Các lượt của tôi'}[prefs.locale]}</a>
  <p role="status">{message==='error'?error:message==='conflict'?conflict:message==='consent'?changedConsent:initial?loading:''}</p>
  <button type="button" disabled={busy} onClick={()=>{setMessage(null);reloadMatch(x=>x+1);}}>{refresh}</button>
  {!match&&party&&<section><p>{requirement}</p>
   {consent&&party.phase==='open'&&me?.role==='player'&&me.ready&&<>
    <p>{agree}: {consent.approvals} / {consent.players}{consent.ownHours!==null?' · '+consent.ownHours+' h':''}</p>
    <label>{hours} <select value={turnHours} onChange={e=>setHours(Number(e.target.value) as Hours)}>{[1,24,72].map(h=><option key={h}>{h}</option>)}</select></label>
    <div><button disabled={busy} onClick={()=>void submit('/consent',{enabled:true,epoch:party.epoch,turnHours},true)}>{agree}</button>
     <button disabled={busy||consent.ownHours===null} onClick={()=>void submit('/consent',{enabled:false,epoch:party.epoch},true)}>{withdraw}</button>
     {party.hostId===party.self.id&&party.members.filter(p=>p.role==='player').length>=2&&party.members.every(p=>p.role!=='player'||p.ready)&&
      <button disabled={busy||consent.agreedHours!==turnHours} onClick={()=>void submit('',{turnHours})}>{start}</button>}</div>
   </>}
  </section>}
  {match&&<>
   <h2>{match.phase==='GAME_OVER'?finished:match.activeSeat===match.selfSeat?yourTurn:waiting+' '+(match.players.find(p=>p.seat===match.activeSeat)?.name??'')}</h2>
   <p>{round} {match.round} · {duration}: {match.turnHours} h</p>
   {match.deadlineAt!==null&&<p>{deadline}: <time dateTime={new Date(match.deadlineAt).toISOString()}>{new Date(match.deadlineAt).toLocaleString(prefs.locale,{dateStyle:'medium',timeStyle:'long'})}</time>{due?' · '+expired:''}</p>}
   {canMove&&<fieldset><legend>{choose}</legend><p>{help}</p>
    {match.market.map((p,i)=>p&&<button key={p.id} aria-pressed={current?.offer===p.id} onClick={()=>setDraft({revision:match.revision,offer:p.id,placements:[]})}>{i+1}: {p.tiles.map(t=>t.family).join(' + ')}</button>)}
   </fieldset>}
   {match.players.map(p=><section key={p.seat}><h3>{p.name}</h3>
    <p>{points}: {p.score.total}{match.winningSeats.includes(p.seat)?' · '+winner:''}</p>
    {p.seat===match.selfSeat&&board&&canMove?<div className="async-grid" role="group" aria-label={p.name}>
     {board.map((value,i)=><button key={i} aria-label={cell(value,i)} aria-disabled={!legal.includes(i)} onClick={()=>place(i)}>{value?.family??'·'}</button>)}
    </div>:<table aria-label={p.name}><tbody>{Array.from({length:5},(_,r)=><tr key={r}>{p.board.slice(r*5,r*5+5).map((value,c)=><td key={c}>{value?.family??blank}</td>)}</tr>)}</tbody></table>}
   </section>)}
   {canMove&&<div><button disabled={!current} onClick={()=>setDraft(null)}>{reset}</button><button disabled={current?.placements.length!==2} onClick={move}>{confirm}</button></div>}
  </>}
 </main>;
}
