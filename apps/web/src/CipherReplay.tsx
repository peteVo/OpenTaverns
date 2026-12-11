import { useEffect, useRef, useState } from 'react';
import type { Mark, View } from '@opentaverns/cipher/client';
import { cipherText } from './cipher-text';

type Lang = keyof typeof cipherText;
const copy = {
 en:{open:'Review this match',close:'Close replay',title:'Match replay',intro:'Step through the word board as it was seen by your seat.',frame:'Move',of:'of',previous:'Previous move',next:'Next move',loading:'Loading replay…',missing:'This replay is not available.',retry:'Try again'},
 de:{open:'Partie nachspielen',close:'Wiederholung schließen',title:'Partieverlauf',intro:'Gehe die Worttafel aus der Sicht deines Platzes Zug für Zug durch.',frame:'Zug',of:'von',previous:'Vorheriger Zug',next:'Nächster Zug',loading:'Wiederholung wird geladen…',missing:'Diese Wiederholung ist nicht verfügbar.',retry:'Erneut versuchen'},
 vi:{open:'Xem lại ván này',close:'Đóng bản xem lại',title:'Diễn biến ván chơi',intro:'Xem bảng từ qua từng lượt từ góc nhìn của bạn.',frame:'Bước',of:'trên',previous:'Bước trước',next:'Bước tiếp theo',loading:'Đang tải bản xem lại…',missing:'Không thể mở bản xem lại này.',retry:'Thử lại'},
};
const stamps:Record<Mark,string>={amber:'☀',indigo:'◆',neutral:'○',trap:'×'};
const mark=(v:unknown):v is Mark=>v==='amber'||v==='indigo'||v==='neutral'||v==='trap';
const team=(v:unknown):v is 'amber'|'indigo'=>v==='amber'||v==='indigo';
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const small=(v:unknown,n:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=n;
type Frame={frame:number;frames:number;locale:Lang;phase:View['phase'];active:View['active'];winner:View['winner'];cells:View['cells'];clue:string|null;key:Mark[]|null};
function decode(v:unknown,match:string,at:number,terminal:View):Frame|null {
 if(!obj(v)||v.matchId!==match||v.version!==1||v.frame!==at||v.frames!==terminal.revision||!small(v.frames,360)||at>v.frames||
    v.locale!==terminal.locale||!(v.phase==='CLUE'||v.phase==='GUESS'||v.phase==='GAME_OVER')||(v.phase==='GAME_OVER')!==(at===v.frames)||
    !team(v.active)||!(v.winner===null||team(v.winner))||!Array.isArray(v.cells)||v.cells.length!==20||
    !terminal.self||!obj(v.self)||v.self.master!==terminal.self.master||v.self.team!==terminal.self.team)return null;
 const cells:Frame['cells']=[];
 for(const [i,c] of v.cells.entries()){
  if(!obj(c)||typeof c.word!=='string'||c.word!==terminal.cells[i]?.word||typeof c.revealed!=='boolean'||(c.revealed?!mark(c.mark):c.mark!==null))return null;
  cells.push({word:c.word,revealed:c.revealed,mark:mark(c.mark)?c.mark:null});
 }
 let key:Mark[]|null=null;
 if(terminal.self.master){
  if(!Array.isArray(v.self.key)||v.self.key.length!==20||!v.self.key.every((k,i)=>mark(k)&&k===terminal.self?.key?.[i]))return null;
  key=v.self.key as Mark[];
 }else if(v.self.key!==null)return null;
 if(v.clue!==null&&(!obj(v.clue)||typeof v.clue.word!=='string'||v.clue.word.length>64||!small(v.clue.count,3)))return null;
 return {frame:at,frames:v.frames,locale:terminal.locale,phase:v.phase,active:v.active,winner:v.winner,cells,key,clue:v.clue===null?null:v.clue.word+' · '+v.clue.count};
}

export default function CipherReplay({code,match,lang,terminal}:{code:string;match:string;lang:Lang;terminal:View}) {
 const t=copy[lang], labels=cipherText[lang];
 const [open,setOpen]=useState(false),[at,setAt]=useState(0),[frame,setFrame]=useState<Frame|null>(null),[failed,setFailed]=useState(false);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>{
  const leave=()=>{pending.current?.abort();pending.current=null;setFrame(null);setFailed(false);setAt(0);setOpen(false);};
  window.addEventListener('pagehide',leave);
  return ()=>{window.removeEventListener('pagehide',leave);pending.current?.abort();pending.current=null;};
 },[]);
 function close(){pending.current?.abort();pending.current=null;setFrame(null);setFailed(false);setAt(0);setOpen(false);}
 async function load(n:number){
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;setOpen(true);setAt(n);setFrame(null);setFailed(false);
  let timedOut=false;
  const timer=window.setTimeout(()=>{timedOut=true;controller.abort();},8000);
  try{
   if(!/^[A-Z0-9]{6}$/.test(code)||!/^[a-f0-9]{24}$/.test(match)||!small(n,terminal.revision)||terminal.revision>360)throw Error();
   const r=await fetch('/api/previews/cipher-replay/'+code+'/'+match+'/'+n,{credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error();
   const next=decode(await r.json(),match,n,terminal);
   if(!next)throw Error();
   if(pending.current===controller&&!controller.signal.aborted)setFrame(next);
  }catch{if(pending.current===controller&&(!controller.signal.aborted||timedOut))setFailed(true);}
  finally{clearTimeout(timer);}
 }
 return <div className="cipher-replay">
  <button type="button" aria-expanded={open} onClick={()=>open?close():void load(0)}>{open?t.close:t.open}</button>
  {open&&<section aria-label={t.title}>
   <h3>{t.title}</h3><p>{t.intro}</p>
   <div className="cipher-replay-nav">
    <label>{t.frame} {at} {t.of} {terminal.revision}<input type="range" min={0} max={terminal.revision} value={at} aria-label={t.frame} onChange={e=>void load(Number(e.currentTarget.value))}/></label>
    <button type="button" disabled={at===0} onClick={()=>void load(at-1)}>{t.previous}</button>
    <button type="button" disabled={at===terminal.revision} onClick={()=>void load(at+1)}>{t.next}</button>
   </div>
   <p role="status">{failed?t.missing:!frame?t.loading:
     t.frame+' '+frame.frame+' '+t.of+' '+frame.frames+' · '+labels[frame.phase]+(frame.phase==='GAME_OVER'?(frame.winner?' · '+labels[frame.winner]+' '+labels.wins:' · '+labels.draw):' · '+labels[frame.active])}</p>
   {failed&&<button type="button" onClick={()=>void load(at)}>{t.retry}</button>}
   {frame&&<>
    {frame.clue&&<p>{labels.clue}: <strong lang={frame.locale}>{frame.clue}</strong></p>}
    <ol className="cipher-board" aria-label={labels.board}>{frame.cells.map((c,i)=><li key={i} data-mark={c.mark??undefined}><div><strong lang={frame.locale}>{c.word}</strong><small>{c.mark?stamps[c.mark]+' '+labels[c.mark]:labels.unknown}</small></div></li>)}</ol>
    {frame.key&&<details className="cipher-key"><summary>{labels.key}</summary><ol>{frame.key.map((m,i)=><li key={i}><b lang={frame.locale}>{frame.cells[i]!.word}</b>: {stamps[m]} {labels[m]}</li>)}</ol></details>}
   </>}
  </section>}
 </div>;
}
