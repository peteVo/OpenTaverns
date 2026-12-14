import {useMemo,useState,useRef} from 'react';
import {type Locale} from '@opentaverns/cipher/client';
import {cipherLesson} from './cipher-model';
import {cipherText} from '../cipher-text';
import './cipher-tutorial.css';

const copy = {
 en:{learn:'Learn Cipher',task:'Send the example clue for two weather words, then switch to reading the public board.',choose:'Choose an unrevealed word that fits the clue.',one:'One of two targets found. Try the second word or end guessing now.',both:'Both targets found. End guessing to hand off the turn.',passed:'Both targets found. The other team now writes a clue.',early:'You ended guessing after one target. The other team now writes a clue.',wrong:'That was not a target for your team. The turn passes to the other team.',trap:'You found the trap. The other team wins this practice game.',retry:'Try again',skip:'Back to the shelf',bad:'That clue is not allowed.',labels:'Choose a clue',keyIntro:'The writer can read this private key. The reader cannot.'},
 de:{learn:'Cipher lernen',task:'Sende den Beispielhinweis für zwei Wetterwörter und wechsle dann zur öffentlichen Worttafel.',choose:'Wähle ein verdecktes Wort, das zum Hinweis passt.',one:'Eins von zwei Zielwörtern gefunden. Rate weiter oder beende das Raten.',both:'Beide Zielwörter gefunden. Beende das Raten, um den Zug abzugeben.',passed:'Beide Zielwörter gefunden. Jetzt schreibt das andere Team einen Hinweis.',early:'Du hast nach einem Zielwort aufgehört. Jetzt schreibt das andere Team einen Hinweis.',wrong:'Das war kein Zielwort deines Teams. Das andere Team ist am Zug.',trap:'Du hast die Falle aufgedeckt. Das andere Team gewinnt diese Übungspartie.',retry:'Erneut versuchen',skip:'Zurück zum Regal',bad:'Dieser Hinweis ist nicht erlaubt.',labels:'Hinweis wählen',keyIntro:'Nur der Hinweisgeber sieht diesen geheimen Schlüssel.'},
 vi:{learn:'Học chơi Cipher',task:'Gửi gợi ý mẫu cho hai từ về thời tiết, sau đó chuyển sang bảng từ công khai.',choose:'Chọn một từ chưa lật phù hợp với gợi ý.',one:'Đã tìm được một trong hai mục tiêu. Hãy đoán tiếp hoặc dừng lại.',both:'Đã tìm được cả hai mục tiêu. Dừng đoán để chuyển lượt.',passed:'Đã tìm được cả hai mục tiêu. Đội kia sẽ đưa ra gợi ý tiếp theo.',early:'Bạn đã dừng sau khi tìm được một mục tiêu. Đội kia sẽ đưa ra gợi ý.',wrong:'Từ này không phải mục tiêu của đội bạn. Lượt chơi chuyển sang đội kia.',trap:'Bạn đã lật phải bẫy. Đội kia thắng ván tập này.',retry:'Thử lại',skip:'Quay lại kệ trò chơi',bad:'Gợi ý này không hợp lệ.',labels:'Chọn gợi ý',keyIntro:'Chỉ người ra gợi ý mới thấy bảng mã này.'},
};
type End = 'passed'|'early'|'wrong'|'trap';
export default function CipherTutorial({initialLocale='en'}:{initialLocale?:Locale}) {
 return <Lesson key={initialLocale} locale={initialLocale}/>;
}
function Lesson({locale}:{locale:Locale}) {
 const model=useMemo(()=>cipherLesson(locale),[locale]);
 const t=cipherText[locale], x=copy[locale];
 const [game,setGame]=useState(model.opening), [word,setWord]=useState(model.clue);
 const [cell,select]=useState<number|null>(null), [result,finish]=useState<End|null>(null), [error,setError]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null),status=useRef<HTMLParagraphElement>(null);
 const view=model.publicView(game), author=game.revision===0, used=view.clue?.used??0;
 const canGuess=!result&&view.phase==='GUESS'&&used<2;
 const canPass=!result&&view.phase==='GUESS'&&used>0;
 function reveal(){
  if(!canGuess||cell===null||view.cells[cell]?.revealed)return;
  const next=model.guess(game,cell),after=model.publicView(next);
  setGame(next);select(null);
  if(after.reason==='trap')finish('trap');
  else if(after.active!==view.active)finish('wrong');
  status.current?.focus();
 }
 function handOff(){
  if(!canPass)return;
  setGame(model.pass(game));select(null);finish(used===2?'passed':'early');status.current?.focus();
 }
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
   <p>{t.clue}: <strong>{view.clue?.word??model.clue}</strong> · 2</p>
   <p role="status" tabIndex={-1} ref={status}>{result?x[result]:used===2?x.both:used===1?x.one:x.choose}</p>
   <ul className="cipher-lesson-board" aria-label={t.board}>{view.cells.map((c,i)=><li key={i}>{canGuess&&!c.revealed?<button type="button" aria-pressed={cell===i} onClick={()=>select(i)}>{c.word}</button>:<span className={c.revealed?'cipher-revealed':undefined}>{c.word}{c.mark&&' · '+t[c.mark]}</span>}</li>)}</ul>
   <div className="cipher-lesson-actions">
    {canGuess&&<button type="button" disabled={cell===null} onClick={reveal}>{t.guess}</button>}
    {canPass&&<button type="button" onClick={handOff}>{t.pass}</button>}
   </div>
   <button type="button" onClick={reset}>{x.retry}</button>
  </>}
 </main>;
}
