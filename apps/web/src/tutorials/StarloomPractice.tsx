import {useEffect,useRef,useState} from 'react';
import {canBuy,calculateScore,calculateStandings,instruments,previewDraft,project,tracks,type Track} from '@opentaverns/starloom';
import type {RulesLocale} from '../Rules';
import {nextPracticeRound,playPractice,player,startPractice,type PracticeAction} from './starloom-practice-model';
import {PracticeDifficultyBar,type BotDifficulty} from './PracticeDifficultyBar';
import './starloom-practice.css';

const words={
 en:['Starloom solo practice','Offline. Nothing is saved.','Round','You','Practice bot','Insight','Energy','Prestige','Focus','Draft a die','Confirm draft','Buy an instrument or pass','Pass','Next round','Final standings','New match','That move is no longer available.','Winner','Observation','Research','Transmission','Azure','Violet','Amber','Teal','Round results','Language','Back to the shelf'],
 de:['Starloom: Solo-Übung','Offline. Nichts wird gespeichert.','Runde','Du','Übungsbot','Erkenntnis','Energie','Ansehen','Fokus','Würfel wählen','Auswahl bestätigen','Instrument kaufen oder passen','Passen','Nächste Runde','Endstand','Neue Partie','Dieser Zug ist nicht mehr möglich.','Sieger','Beobachtung','Forschung','Übertragung','Azur','Violett','Bernstein','Türkis','Rundenergebnis','Sprache','Zurück zum Regal'],
 vi:['Luyện Starloom một mình','Ngoại tuyến. Không lưu dữ liệu.','Vòng','Bạn','Máy tập','Hiểu biết','Năng lượng','Uy tín','Tập trung','Chọn xúc xắc','Xác nhận lựa chọn','Mua nhạc cụ hoặc bỏ qua','Bỏ qua','Vòng tiếp theo','Kết quả cuối cùng','Trận mới','Nước đi này không còn hợp lệ.','Thắng','Quan sát','Nghiên cứu','Truyền tin','Xanh lam','Tím','Hổ phách','Xanh ngọc','Kết quả vòng','Ngôn ngữ','Quay lại kệ trò chơi']
} as const;
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]!;
export default function StarloomPractice({initialLocale='en'}:{initialLocale?:RulesLocale}){
 const [locale,setLocale]=useState(initialLocale),t=words[locale];
 const [difficulty,setDifficulty]=useState<BotDifficulty>('standard');
 const [game,setGame]=useState(()=>startPractice(random(),'standard'));
 const [die,setDie]=useState(''),[track,setTrack]=useState<Track>('Observation'),[focus,setFocus]=useState<-1|0|1>(0),[error,setError]=useState(false);
 const results=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(game.phase==='GAME_OVER')results.current?.focus();},[game.phase]);
 const own=game.players[0]!,v=project(game),revision=game.revision,round=game.round;
 const selected=v.dice.find(d=>d.id===die&&d.status==='AVAILABLE');
 const legal=([-1,0,1] as const).filter(n=>n===0||!!selected&&own.focus>0&&selected.value+n>=1&&selected.value+n<=6);
 const draft=v.phase==='DICE_DRAFT'&&selected&&legal.includes(focus)?previewDraft(v,player,die,track,focus):null;
 const reset=()=>{setDie('');setFocus(0);setError(false);};
 function run(action:()=>typeof game){try{setGame(action());reset();}catch{setError(true);}}
 const play=(move:PracticeAction)=>run(()=>playPractice(game,move,difficulty));
 return <main className="starloom-practice" lang={locale}>
 <a href="/#collection">{t[27]}</a>
 <label>{t[26]} <select aria-label={t[26]} value={locale} onChange={e=>setLocale(e.target.value as RulesLocale)}><option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option></select></label>
 <h1>{t[0]}</h1><p>{t[1]}</p>
 <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale}/>
 <p role="status">{t[2]} {round}/{v.maxRounds}{error?' · '+t[16]:''}</p>
 <p>{t[5]}: {own.resources.insight} · {t[6]}: {own.resources.energy} · {t[7]}: {own.resources.prestige} · {t[8]}: {own.focus}</p>
 {v.phase==='DICE_DRAFT'&&<section><h2>{t[9]}</h2><div className="starloom-practice-actions">
 {v.dice.filter(d=>d.status==='AVAILABLE').map((d,i)=><button key={d.id} aria-pressed={die===d.id} onClick={()=>{setDie(d.id);setFocus(0);}}>{t[21+['Azure','Violet','Amber','Teal'].indexOf(d.color)]} {d.value} ({i+1})</button>)}</div>
 <label>{t[9]} <select value={track} onChange={e=>setTrack(e.target.value as Track)}>{tracks.map((tr,i)=><option key={tr} value={tr}>{t[18+i]}</option>)}</select></label>
 <label>{t[8]} <select value={focus} onChange={e=>setFocus(Number(e.target.value) as typeof focus)}>{legal.map(n=><option key={n}>{n}</option>)}</select></label>
 {draft&&<p>{t[5]} +{draft.total.insight} · {t[6]} +{draft.total.energy} · {t[7]} +{draft.total.prestige}</p>}
 <button disabled={!draft} onClick={()=>play({type:'DRAFT_DIE',round,revision,die,track,focus})}>{t[10]}</button></section>}
 {v.phase==='INSTRUMENT_PURCHASE'&&<section><h2>{t[11]}</h2><ul>{v.market.map(c=>{const def=instruments[c.type];return <li key={c.id}><button disabled={!canBuy(v,own,c.id)} onClick={()=>play({type:'BUY_INSTRUMENT',round,revision,instrument:c.id})}>{def.name} ({t[5]} {def.cost.insight}, {t[6]} {def.cost.energy})</button></li>;})}</ul><button onClick={()=>play({type:'PASS_PURCHASE',round,revision})}>{t[12]}</button></section>}
 {(v.phase==='ROUND_RESULTS'||v.phase==='GAME_OVER')&&<section><h2 ref={results} tabIndex={-1}>{v.phase==='GAME_OVER'?t[14]:t[25]}</h2><ol>{calculateStandings(v).map(p=><li key={p.id}>{p.id===player?t[3]:t[4]}: {calculateScore(v,p).total}{v.winners.includes(p.id)?' · '+t[17]:''}</li>)}</ol>
 {v.phase==='ROUND_RESULTS'?<button onClick={()=>run(()=>nextPracticeRound(game,revision,difficulty))}>{t[13]}</button>:<button onClick={()=>run(()=>startPractice(random(),difficulty))}>{t[15]}</button>}</section>}
 </main>;
}
