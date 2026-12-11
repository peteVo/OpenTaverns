import {useMemo,useState,useRef} from 'react';
import {type Locale} from '@opentaverns/cipher/client';
import {cipherLesson} from './cipher-model';
import {cipherText} from '../cipher-text';
import './cipher-tutorial.css';

const copy = {
 en:{learn:'Learn Cipher',task:'Send the example clue for two weather words, then switch to reading the public board.',choose:'Choose an unrevealed word that fits the clue.',yes:'You revealed a target for your team.',no:'That word was not a target for your team.',retry:'Try again',skip:'Back to the shelf',bad:'That clue is not allowed.',labels:'Choose a clue',keyIntro:'The writer can read this private key. The reader cannot.'},
 de:{learn:'Cipher lernen',task:'Sende den Beispielhinweis für zwei Wetterwörter und wechsle dann zur öffentlichen Worttafel.',choose:'Wähle ein verdecktes Wort, das zum Hinweis passt.',yes:'Du hast ein Zielwort deines Teams aufgedeckt.',no:'Dieses Wort war kein Ziel deines Teams.',retry:'Erneut versuchen',skip:'Zurück zum Regal',bad:'Dieser Hinweis ist nicht erlaubt.',labels:'Hinweis wählen',keyIntro:'Nur der Hinweisgeber sieht diesen geheimen Schlüssel.'},
 vi:{learn:'Học chơi Cipher',task:'Gửi gợi ý mẫu cho hai từ về thời tiết, sau đó chuyển sang bảng từ công khai.',choose:'Chọn một từ chưa lật phù hợp với gợi ý.',yes:'Bạn đã lật được một từ mục tiêu của đội mình.',no:'Từ này không phải mục tiêu của đội bạn.',retry:'Thử lại',skip:'Quay lại kệ trò chơi',bad:'Gợi ý này không hợp lệ.',labels:'Chọn gợi ý',keyIntro:'Chỉ người ra gợi ý mới thấy bảng mã này.'},
};
export default function CipherTutorial({initialLocale='en'}:{initialLocale?:Locale}) {
 return <Lesson key={initialLocale} locale={initialLocale}/>;
}
function Lesson({locale}:{locale:Locale}) {
 const model=useMemo(()=>cipherLesson(locale),[locale]);
 const t=cipherText[locale], x=copy[locale];
 const [game,setGame]=useState(model.opening), [word,setWord]=useState(model.clue);
 const [cell,select]=useState<number|null>(null), [result,finish]=useState<boolean|null>(null), [error,setError]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null);
 const view=model.publicView(game), author=game.revision===0;
 function reset(){setGame(model.opening);setWord(model.clue);select(null);finish(null);setError(false);heading.current?.focus();}
 return <main className="cipher-lesson" lang={locale}>
  <h1 tabIndex={-1} ref={heading}>{x.learn}</h1>
  <a href="/">{x.skip}</a>
  {author ? <>
   <p>{x.task}</p>
   <details><summary>{t.key}</summary><p>{x.keyIntro}</p><ul>{model.publicView(game,model.writer).self?.key?.map((mark,i)=><li key={i}>{view.cells[i]?.word}: {t[mark]}</li>)}</ul></details>
   <form onSubmit={event=>{event.preventDefault();try{setGame(model.dispatch(word));setError(false);heading.current?.focus();}catch{setError(true);}}}>
    <label>{x.labels} <select value={word} onChange={event=>setWord(event.target.value)}><option>{model.clue}</option><option>{view.cells[0]?.word}</option></select></label>
    <button type="submit">{t.send}</button>
   </form>
   {error&&<p role="alert">{x.bad}</p>}
  </> : <>
   <p>{t.clue}: <strong>{view.clue?.word}</strong> · {view.clue?.count}</p>
   <p role="status">{result===null?x.choose:result?x.yes:x.no}</p>
   <ul className="cipher-lesson-board" aria-label={t.board}>{view.cells.map((c,i)=><li key={i}>{result===null?<button type="button" aria-pressed={cell===i} onClick={()=>select(i)}>{c.word}</button>:<span>{c.word}{c.mark&&' · '+t[c.mark]}</span>}</li>)}</ul>
   {result===null&&<button type="button" disabled={cell===null} onClick={()=>{if(cell===null)return;const next=model.guess(game,cell);setGame(next);finish(model.publicView(next).cells[cell]?.mark===game.active);heading.current?.focus();}}>{t.guess}</button>}
   <button type="button" onClick={reset}>{x.retry}</button>
  </>}
 </main>;
}
