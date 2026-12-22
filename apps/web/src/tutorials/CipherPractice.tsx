import { useEffect,useReducer,useRef,useState } from 'react';
import { authoredClues, type Locale, type View } from '@opentaverns/cipher';
import { cipherText } from '../cipher-text';
import { cipherPracticeReducer,cipherPracticeView,startCipherPractice,type PracticeRole } from './cipher-practice-model';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';
import './cipher-tutorial.css';

const words={
 en:{title:'Cipher reader practice',exit:'Back to Game Shelf',lang:'Board language',brief:'Read the Amber writer’s clues through a complete match. The local bots use a limited set of word associations. Only writers know the hidden key. No live table or saved result.',your:'Your Amber clue',compose:'Let your writer give a clue',advance:'Advance the Indigo turn',last:'Last reveal',ended:'ended guessing',how:'Confirm a word that fits. After one correct guess you can stop, or risk guesses up to one more than the clue’s number.',newGame:'New board',reset:'Start a new match?',keep:'Keep this match',change:'Choose a language for the next board',error:'That move wasn’t accepted. Check the current clue and try again.'},
 de:{title:'Cipher: Hinweise entschlüsseln',exit:'Zurück zum Spieleregal',lang:'Sprache der Worttafel',brief:'Entschlüssle die Hinweise des Bernstein-Teams in einer ganzen Partie. Die lokalen Bots nutzen eine begrenzte Auswahl an Wortverbindungen. Nur die Hinweisgeber kennen den Schlüssel. Kein Live-Tisch und kein gespeichertes Ergebnis.',your:'Dein Bernstein-Hinweis',compose:'Hinweis geben lassen',advance:'Indigo weiterspielen lassen',last:'Zuletzt aufgedeckt',ended:'hat das Raten beendet',how:'Bestätige ein passendes Wort. Nach einem richtigen Tipp kannst du aufhören oder bis zu einem Tipp mehr riskieren, als der Hinweis angibt.',newGame:'Neue Worttafel',reset:'Neue Partie anfangen?',keep:'Diese Partie behalten',change:'Sprache für die nächste Worttafel wählen',error:'Der Zug wurde nicht angenommen. Prüfe den aktuellen Hinweis und versuche es erneut.'},
 vi:{title:'Tập giải gợi ý Cipher',exit:'Về kệ trò chơi',lang:'Ngôn ngữ bảng từ',brief:'Giải gợi ý của đội Hổ phách trong trọn một ván. Máy chỉ dùng một số nhóm từ liên quan. Chỉ người ra gợi ý biết bảng mã bí mật. Không mở bàn thật hay lưu kết quả.',your:'Gợi ý của đội Hổ phách',compose:'Để máy đưa ra gợi ý',advance:'Để đội Chàm chơi tiếp',last:'Từ vừa lật',ended:'đã dừng đoán',how:'Xác nhận một từ phù hợp. Sau một lần đoán đúng, bạn có thể dừng hoặc thử thêm tối đa một lượt so với con số trong gợi ý.',newGame:'Bảng từ mới',reset:'Bắt đầu ván mới?',keep:'Giữ ván này',change:'Chọn ngôn ngữ cho bảng từ tiếp theo',error:'Nước đi không được chấp nhận. Hãy xem lại gợi ý hiện tại rồi thử lại.'},
};
const writerCopy={
  en:{title:'Cipher clue writer practice',brief:'Write Amber’s clues through a complete match. You see the private key; your field reader does not. Choose from word associations the local bot knows. No live table or saved result.',your:'Write the Amber clue',advance:'Let your field reader guess',key:'Your private key',pick:'Choose a clue',send:'Send clue',reader:'Practice as field reader',writer:'Practice as clue writer',links:'Words the bot associates with this clue',fallback:'No related words remain. The bot starts with the first unrevealed word.'},
  de:{title:'Cipher: Hinweise geben',brief:'Gib dem Bernstein-Team eine ganze Partie lang Hinweise. Nur du siehst den geheimen Schlüssel, nicht dein Rateteam. Wähle aus Wortverbindungen, die der lokale Bot kennt. Kein Live-Tisch und kein gespeichertes Ergebnis.',your:'Gib dem Bernstein-Team einen Hinweis',advance:'Rateteam raten lassen',key:'Dein geheimer Schlüssel',pick:'Hinweis auswählen',send:'Hinweis geben',reader:'Raten üben',writer:'Hinweise geben üben',links:'Diese Wörter verbindet der Bot mit dem Hinweis',fallback:'Keine verwandten Wörter übrig. Der Bot beginnt mit dem ersten nicht aufgedeckten Wort.'},
  vi:{title:'Tập ra gợi ý Cipher',brief:'Ra gợi ý cho đội Hổ phách trong trọn một ván. Bạn thấy bảng mã bí mật, còn người đoán thì không. Hãy chọn trong các nhóm từ mà máy biết. Không mở bàn thật hay lưu kết quả.',your:'Ra gợi ý cho đội Hổ phách',advance:'Để máy đoán',key:'Bảng mã bí mật của bạn',pick:'Chọn gợi ý',send:'Gửi gợi ý',reader:'Tập giải gợi ý',writer:'Tập ra gợi ý',links:'Những từ máy liên hệ với gợi ý này',fallback:'Không còn từ liên quan. Máy sẽ bắt đầu với từ chưa lật đầu tiên.'},
} as const;

function WriterControls({view,onClue}:{view:View;onClue:(word:string,count:number)=>void}){
  const [word,setWord]=useState(''),[count,setCount]=useState(1);
  const x=writerCopy[view.locale],t=cipherText[view.locale],choices=authoredClues(view);
  const selected=choices.find(choice=>choice.word===word);
  return <form className="cipher-writer-controls" onSubmit={event=>{event.preventDefault();if(selected)onClue(selected.word,count);}}>
    <div><label htmlFor="cipher-writer-clue">{x.pick}</label><select id="cipher-writer-clue" value={word} onChange={event=>setWord(event.target.value)}>
      <option value="">—</option>{choices.map(choice=><option key={choice.word} value={choice.word}>{choice.word}</option>)}
    </select></div>
    <div><label htmlFor="cipher-writer-count">{t.count}</label><select id="cipher-writer-count" value={count} onChange={event=>setCount(Number(event.target.value))}>
      {[1,2,3].map(n=><option key={n}>{n}</option>)}
    </select></div>
    {selected&&<p role="status">{selected.related.length?x.links+': '+selected.related.join(' · '):x.fallback}</p>}
    <button type="submit" disabled={!selected}>{x.send}</button>
  </form>;
}

const boardSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]!;

export default function CipherPractice({initialLocale='en'}:{initialLocale?:Locale}){
  const [state,dispatch]=useReducer(cipherPracticeReducer,initialLocale,locale=>startCipherPractice(locale,{board:boardSeed()}));
  const [difficulty,setDifficulty]=useState<BotDifficulty>('standard');
  const {view,own,left,last,error,attempt,role}=cipherPracticeView(state), {locale}=view, t=cipherText[locale], x=words[locale];
  const [selection,select]=useState<{index:number;attempt:number;revision:number}|null>(null);
  const [reset,setReset]=useState(false),[nextLocale,setLocale]=useState(locale),[nextRole,setRole]=useState<PracticeRole>('reader');
  const writing=role==='writer',w=writerCopy[locale];
  const status=useRef<HTMLHeadingElement>(null),keep=useRef<HTMLButtonElement>(null),reveal=useRef<HTMLButtonElement>(null),restartFrom=useRef<HTMLButtonElement>(null);
  const cell=selection?.attempt===attempt&&selection.revision===view.revision?selection.index:null;
  const terminal=view.phase==='GAME_OVER';
  const recentGuess=!!last&&'word' in last?x.last+': '+last.word+' · '+t[last.mark]:last?t[last.team]+' '+x.ended:'';
  const ticket={attempt,revision:view.revision};
  const reason=view.reason==='trap'?t.trapEnd:view.reason?t[view.reason]:'';
  useEffect(()=>{
    if(terminal||view.revision>0||attempt>0)status.current?.focus({preventScroll:!(attempt>0&&view.revision===0)});
  },[terminal,view.revision,attempt]);
  useEffect(()=>{if(reset)keep.current?.focus();},[reset]);

  function restart(){setReset(false);dispatch({type:'restart',locale:nextLocale,board:boardSeed(),role:nextRole});}
  function openRestart(role:PracticeRole,trigger:HTMLButtonElement){restartFrom.current=trigger;setRole(role);setReset(true);}
  return <main className="cipher-lesson cipher-practice" lang={locale}>
    <header><a href="/#collection">← {x.exit}</a><p className="cipher-practice-kicker">CIPHER / WORD BUREAU</p><h1>{writing?w.title:x.title}</h1><p>{writing?w.brief:x.brief}</p><PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} /><button type="button" onClick={event=>openRestart(writing?'reader':'writer',event.currentTarget)}>{writing?w.reader:w.writer}</button></header>
    <dl className="cipher-practice-scores" aria-label={t.left}>
      <div><dt>{t.amber}</dt><dd>{left('amber')}</dd></div><div><dt>{t.indigo}</dt><dd>{left('indigo')}</dd></div>
    </dl>
    <section className="cipher-practice-dispatch" aria-labelledby="cipher-practice-phase">
      <p className="cipher-practice-kicker">{t.turn} {view.turn} · {terminal?t.GAME_OVER:t[view.active]}</p>
      <h2 tabIndex={-1} ref={status} id="cipher-practice-phase">{terminal?t.GAME_OVER:own?(writing?w.your:x.your):t[view.phase]}</h2>
      {terminal?<p>{view.winner?t[view.winner]+' '+t.wins:t.draw}. {reason}</p>
        :view.clue?<p>{t.clue}: <strong>{view.clue.word}</strong> · {view.clue.count} <small> · {t.used}: {view.clue.used}</small></p>:null}
      {recentGuess&&<p role="status">{recentGuess}</p>}
      {error&&<p role="alert">{x.error}</p>}
      {own&&!writing&&<p>{x.how}</p>}
      {!terminal&&!own&&<button type="button" className="cipher-practice-advance" onClick={()=>dispatch({...ticket,type:'advance',difficulty})}>
        {view.active==='amber'?(writing?w.advance:x.compose):x.advance}</button>}
    </section>
    {own&&writing&&<WriterControls key={attempt+':'+view.revision} view={view} onClue={(word,count)=>dispatch({...ticket,type:'write',word,count})}/>}
    <div className="cipher-practice-play">{writing&&<p className="cipher-practice-kicker">{w.key}</p>}<ul className="cipher-lesson-board" aria-label={writing?w.key:t.board}>
      {view.cells.map((c,i)=><li key={i}>
        {c.revealed?<span className="cipher-revealed" data-mark={c.mark}>{c.word}<small>{c.mark&&t[c.mark]}</small></span>
          :writing&&view.self?.key?<span className="cipher-revealed cipher-private-key" data-mark={view.self.key[i]}>{c.word}<small>{t[view.self.key[i]!]}</small></span>
          :own?<button type="button" aria-pressed={cell===i} onClick={event=>{select({index:i,...ticket});if(event.detail===0)requestAnimationFrame(()=>reveal.current?.focus());}}>{c.word}</button>
          :<span className="cipher-practice-unknown">{c.word}</span>}
      </li>)}
    </ul>
    {own&&!writing&&<div className="cipher-lesson-actions cipher-practice-confirm">
      {cell!==null&&<p>{t.selected}: <b>{view.cells[cell]?.word}</b></p>}
      <button ref={reveal} type="button" disabled={cell===null} onClick={()=>{if(cell!==null)dispatch({...ticket,type:'read',cell});}}>{t.guess}</button>
      {view.clue!.used>0&&<button type="button" onClick={()=>dispatch({...ticket,type:'pass'})}>{t.pass}</button>}
    </div>}</div>
    <footer>{reset?<><p>{x.reset}</p><label>{t.role} <select value={nextRole} onChange={event=>setRole(event.target.value as PracticeRole)}><option value="reader">{t.guesser}</option><option value="writer">{t.master}</option></select></label> <label>{x.change} <select value={nextLocale} onChange={event=>setLocale(event.target.value as Locale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label>
      <div className="cipher-lesson-actions"><button type="button" ref={keep} onClick={()=>{setReset(false);requestAnimationFrame(()=>restartFrom.current?.focus());}}>{x.keep}</button>
      <button type="button" onClick={restart}>{x.newGame}</button></div>
    </>:<button type="button" onClick={event=>openRestart(role,event.currentTarget)}>{x.newGame}</button>}</footer>
  </main>;
}
