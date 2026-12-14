import { useEffect,useReducer,useRef,useState } from 'react';
import type { Locale } from '@opentaverns/cipher/client';
import { cipherText } from '../cipher-text';
import { cipherPracticeReducer,cipherPracticeView,startCipherPractice } from './cipher-practice-model';
import './cipher-tutorial.css';

const words={
 en:{title:'Cipher reader practice',exit:'Back to Game Shelf',lang:'Board language',brief:'Read the Amber writer’s clues through a complete match. The local bots use a limited set of word associations. Only writers know the hidden key. No live table or saved result.',your:'Your Amber clue',compose:'Let your writer give a clue',advance:'Advance the Indigo turn',last:'Last reveal',ended:'ended guessing',how:'Confirm a word that fits. After one correct guess you can stop, or risk guesses up to one more than the clue’s number.',newGame:'New board',reset:'Start a new match?',keep:'Keep this match',change:'Choose a language for the next board',error:'That move wasn’t accepted. Check the current clue and try again.'},
 de:{title:'Cipher: Hinweise entschlüsseln',exit:'Zurück zum Spieleregal',lang:'Sprache der Worttafel',brief:'Entschlüssle die Hinweise des Bernstein-Teams in einer ganzen Partie. Die lokalen Bots nutzen eine begrenzte Auswahl an Wortverbindungen. Nur die Hinweisgeber kennen den Schlüssel. Kein Live-Tisch und kein gespeichertes Ergebnis.',your:'Dein Bernstein-Hinweis',compose:'Hinweis geben lassen',advance:'Indigo weiterspielen lassen',last:'Zuletzt aufgedeckt',ended:'hat das Raten beendet',how:'Bestätige ein passendes Wort. Nach einem richtigen Tipp kannst du aufhören oder bis zu einem Tipp mehr riskieren, als der Hinweis angibt.',newGame:'Neue Worttafel',reset:'Neue Partie anfangen?',keep:'Diese Partie behalten',change:'Sprache für die nächste Worttafel wählen',error:'Der Zug wurde nicht angenommen. Prüfe den aktuellen Hinweis und versuche es erneut.'},
 vi:{title:'Tập giải gợi ý Cipher',exit:'Về kệ trò chơi',lang:'Ngôn ngữ bảng từ',brief:'Giải gợi ý của đội Hổ phách trong trọn một ván. Máy chỉ dùng một số nhóm từ liên quan. Chỉ người ra gợi ý biết bảng mã bí mật. Không mở bàn thật hay lưu kết quả.',your:'Gợi ý của đội Hổ phách',compose:'Để máy đưa ra gợi ý',advance:'Để đội Chàm chơi tiếp',last:'Từ vừa lật',ended:'đã dừng đoán',how:'Xác nhận một từ phù hợp. Sau một lần đoán đúng, bạn có thể dừng hoặc thử thêm tối đa một lượt so với con số trong gợi ý.',newGame:'Bảng từ mới',reset:'Bắt đầu ván mới?',keep:'Giữ ván này',change:'Chọn ngôn ngữ cho bảng từ tiếp theo',error:'Nước đi không được chấp nhận. Hãy xem lại gợi ý hiện tại rồi thử lại.'},
};
const boardSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]!;

export default function CipherPractice({initialLocale='en'}:{initialLocale?:Locale}){
  const [state,dispatch]=useReducer(cipherPracticeReducer,initialLocale,locale=>startCipherPractice(locale,{board:boardSeed()}));
  const {view,own,left,last,error,attempt}=cipherPracticeView(state), {locale}=view, t=cipherText[locale], x=words[locale];
  const [selection,select]=useState<{index:number;attempt:number;revision:number}|null>(null);
  const [reset,setReset]=useState(false),[nextLocale,setLocale]=useState(locale);
  const status=useRef<HTMLHeadingElement>(null),keep=useRef<HTMLButtonElement>(null),newGame=useRef<HTMLButtonElement>(null),reveal=useRef<HTMLButtonElement>(null);
  const cell=selection?.attempt===attempt&&selection.revision===view.revision?selection.index:null;
  const terminal=view.phase==='GAME_OVER';
  const recentGuess=!!last&&'word' in last?x.last+': '+last.word+' · '+t[last.mark]:last?t[last.team]+' '+x.ended:'';
  const ticket={attempt,revision:view.revision};
  const reason=view.reason==='trap'?t.trapEnd:view.reason?t[view.reason]:'';
  useEffect(()=>{
    if(terminal||view.revision>0||attempt>0)status.current?.focus({preventScroll:true});
  },[terminal,view.revision,attempt]);
  useEffect(()=>{if(reset)keep.current?.focus();},[reset]);

  function restart(){setReset(false);dispatch({type:'restart',locale:nextLocale,board:boardSeed()});}
  return <main className="cipher-lesson cipher-practice" lang={locale}>
    <header><a href="/#collection">← {x.exit}</a><p className="cipher-practice-kicker">CIPHER / WORD BUREAU</p><h1>{x.title}</h1><p>{x.brief}</p></header>
    <dl className="cipher-practice-scores" aria-label={t.left}>
      <div><dt>{t.amber}</dt><dd>{left('amber')}</dd></div><div><dt>{t.indigo}</dt><dd>{left('indigo')}</dd></div>
    </dl>
    <section className="cipher-practice-dispatch" aria-labelledby="cipher-practice-phase">
      <p className="cipher-practice-kicker">{t.turn} {view.turn} · {terminal?t.GAME_OVER:t[view.active]}</p>
      <h2 tabIndex={-1} ref={status} id="cipher-practice-phase">{terminal?t.GAME_OVER:own?x.your:t[view.phase]}</h2>
      {terminal?<p>{view.winner?t[view.winner]+' '+t.wins:t.draw}. {reason}</p>
        :view.clue?<p>{t.clue}: <strong>{view.clue.word}</strong> · {view.clue.count} <small> · {t.used}: {view.clue.used}</small></p>:null}
      {recentGuess&&<p role="status">{recentGuess}</p>}
      {error&&<p role="alert">{x.error}</p>}
      {own&&<p>{x.how}</p>}
      {!terminal&&!own&&<button type="button" className="cipher-practice-advance" onClick={()=>dispatch({...ticket,type:'advance'})}>
        {view.active==='amber'?x.compose:x.advance}</button>}
    </section>
    <div className="cipher-practice-play"><ul className="cipher-lesson-board" aria-label={t.board}>
      {view.cells.map((c,i)=><li key={i}>
        {c.revealed?<span className="cipher-revealed" data-mark={c.mark}>{c.word}<small>{c.mark&&t[c.mark]}</small></span>
          :own?<button type="button" aria-pressed={cell===i} onClick={event=>{select({index:i,...ticket});if(event.detail===0)requestAnimationFrame(()=>reveal.current?.focus());}}>{c.word}</button>
          :<span className="cipher-practice-unknown">{c.word}</span>}
      </li>)}
    </ul>
    {own&&<div className="cipher-lesson-actions cipher-practice-confirm">
      {cell!==null&&<p>{t.selected}: <b>{view.cells[cell]?.word}</b></p>}
      <button ref={reveal} type="button" disabled={cell===null} onClick={()=>{if(cell!==null)dispatch({...ticket,type:'read',cell});}}>{t.guess}</button>
      {view.clue!.used>0&&<button type="button" onClick={()=>dispatch({...ticket,type:'pass'})}>{t.pass}</button>}
    </div>}</div>
    <footer>{reset?<><p>{x.reset}</p><label>{x.change} <select value={nextLocale} onChange={event=>setLocale(event.target.value as Locale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label>
      <div className="cipher-lesson-actions"><button type="button" ref={keep} onClick={()=>{setReset(false);requestAnimationFrame(()=>newGame.current?.focus());}}>{x.keep}</button>
      <button type="button" onClick={restart}>{x.newGame}</button></div>
    </>:<button ref={newGame} type="button" onClick={()=>setReset(true)}>{x.newGame}</button>}</footer>
  </main>;
}
