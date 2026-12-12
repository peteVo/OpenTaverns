import { useEffect, useReducer, useRef, useState } from 'react';
import type { RulesLocale } from '../Rules';
import { blackoutTutorialReducer, blackoutTutorialView, createBlackoutTutorial } from './blackout-model';
import './blackout-tutorial.css';

const copy = {
  en: {exit:'Collection', lang:'Language', edition:'BLACKOUT / TRAINING DESK 01', title:'Seal a response', goal:'You are an Operator on Work Order A. Choose the response that adds one point of progress when the order resolves.', board:'Public shift board', tally:'Responses sealed', private:'Your private dispatch', stabilize:'Stabilize', diagnose:'Diagnose', confirm:'Seal selected response', hint:'Need a hint?', clue:'Stabilize contributes progress. Diagnose gathers insight instead.', feedback:'Diagnose is a legal response, but it does not add progress. Nothing was sealed.', success:'Response sealed', resolve:'Close the practice response window', total:'Public progress', resolved:'Work order resolved', met:'Target met', missed:'Target not met', after:'The board now shows total progress, not the individual responses. Your receipt stays here.', receipt:'Your sealed response: Stabilize.', explanation:'The shift board shows that you responded, not what you chose. The order has not resolved yet.', skipped:'Lesson skipped', untouched:'You left the order unsigned.', retry:'Start again', skip:'Skip lesson', local:'Practice only. No live table or score.'},
  de: {exit:'Sammlung', lang:'Sprache', edition:'BLACKOUT / ÜBUNGSPLATZ 01', title:'Eine Antwort versiegeln', goal:'Du bist Operator bei Arbeitsauftrag A. Wähle die Antwort, die bei der Auswertung einen Fortschrittspunkt bringt.', board:'Öffentliche Schichttafel', tally:'Versiegelte Antworten', private:'Dein privater Meldezettel', stabilize:'Stabilisieren', diagnose:'Diagnostizieren', confirm:'Ausgewählte Antwort versiegeln', hint:'Brauchst du einen Hinweis?', clue:'Stabilisieren bringt Fortschritt. Diagnostizieren liefert stattdessen Erkenntnisse.', feedback:'Diagnostizieren ist erlaubt, bringt aber keinen Fortschritt. Nichts wurde versiegelt.', success:'Antwort versiegelt', resolve:'Antwortfenster der Übung schließen', total:'Öffentlicher Fortschritt', resolved:'Arbeitsauftrag ausgewertet', met:'Ziel erreicht', missed:'Ziel nicht erreicht', after:'Die Tafel zeigt jetzt den gesamten Fortschritt, nicht die einzelnen Antworten. Dein Beleg bleibt hier.', receipt:'Deine versiegelte Antwort: Stabilisieren.', explanation:'Die Schichttafel zeigt, dass du geantwortet hast, nicht was du gewählt hast. Der Auftrag ist noch nicht ausgewertet.', skipped:'Lektion übersprungen', untouched:'Deine Antwort blieb offen.', retry:'Neu beginnen', skip:'Lektion überspringen', local:'Nur zur Übung. Kein Live-Tisch, keine Wertung.'},
  vi: {exit:'Bộ sưu tập', lang:'Ngôn ngữ', edition:'BLACKOUT / BÀN TẬP HUẤN 01', title:'Niêm phong phản hồi', goal:'Bạn là nhân viên vận hành phụ trách lệnh A. Hãy chọn phản hồi giúp tăng một điểm tiến độ khi lệnh được giải quyết.', board:'Bảng ca trực công khai', tally:'Phản hồi đã niêm phong', private:'Phiếu phản hồi riêng của bạn', stabilize:'Ổn định', diagnose:'Chẩn đoán', confirm:'Niêm phong phản hồi đã chọn', hint:'Cần gợi ý?', clue:'Ổn định giúp tăng tiến độ. Chẩn đoán giúp thu thập thông tin.', feedback:'Chẩn đoán là phản hồi hợp lệ nhưng không tăng tiến độ. Chưa có phản hồi nào được niêm phong.', success:'Đã niêm phong phản hồi', resolve:'Đóng lượt phản hồi trong bài tập', total:'Tiến độ công khai', resolved:'Đã xử lý lệnh công việc', met:'Đạt mục tiêu', missed:'Chưa đạt mục tiêu', after:'Bảng chỉ hiển thị tổng tiến độ, không tiết lộ từng phản hồi. Phiếu riêng của bạn vẫn ở đây.', receipt:'Phản hồi bạn đã niêm phong: Ổn định.', explanation:'Bảng ca trực chỉ cho biết bạn đã phản hồi, không tiết lộ lựa chọn của bạn. Lệnh vẫn chưa được giải quyết.', skipped:'Đã bỏ qua bài học', untouched:'Bạn chưa niêm phong phản hồi.', retry:'Làm lại', skip:'Bỏ qua bài học', local:'Chỉ để luyện tập. Không tạo bàn chơi hay ghi điểm.'},
};
export default function BlackoutTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}) {
  const [locale,setLocale] = useState(initialLocale), t = copy[locale];
  const [state,dispatch] = useReducer(blackoutTutorialReducer,0,createBlackoutTutorial), v = blackoutTutorialView(state);
  const first = useRef<HTMLButtonElement>(null), result = useRef<HTMLHeadingElement>(null), publicResult = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (v.phase === 'complete') publicResult.current?.focus();
    else if (v.phase !== 'playing') result.current?.focus();
    else if (v.attempt) first.current?.focus();
  }, [v.phase,v.attempt]);
  return <main className="bo-lesson" lang={locale}>
    <header><a href="/#collection">← {t.exit}</a><label>{t.lang} <select value={locale} onChange={e=>setLocale(e.target.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <article><p className="bol-edition">{t.edition}</p><h1>{t.title}</h1><p className="bol-goal">{t.goal}</p>
    <div className="bol-desk">
      <section className="bol-board" aria-labelledby="bol-public"><h2 id="bol-public">{t.board}</h2><strong>{v.orderId}</strong><p>{t.tally}: <b>{v.sealed} / {v.assigned}</b></p>
      {v.outcome && <div><h3 ref={publicResult} tabIndex={-1}>{t.resolved}</h3>
        <p>{t.total}: <b>{v.outcome.progress} / {v.outcome.required}</b></p>
        <p>{v.outcome.success ? t.met : t.missed}</p></div>}
      <svg viewBox="0 0 220 50" aria-hidden="true"><path d="M1 25h46l12-16 13 32 12-16h43m30 0h62" stroke="currentColor" fill="none" strokeWidth="2"/>{Array.from({length:v.assigned},(_,i)=><circle key={i} cx={127+i*30} cy="25" r="7" stroke="currentColor" fill={i<v.sealed?'currentColor':'none'}/>)}</svg></section>
      <section className="bol-slip" aria-labelledby="bol-private"><h2 id="bol-private">{t.private}</h2>
      {v.phase==='playing'?<><div className="bol-options">{(['STABILIZE','DIAGNOSE'] as const).map((choice,i)=><button key={choice} ref={i===0?first:undefined} aria-pressed={v.choice===choice} onClick={()=>dispatch({type:'select',choice})}>{i===0?t.stabilize:t.diagnose}</button>)}</div>
      {v.hint&&<p role="alert">{t.feedback}</p>}<button className="bol-seal" disabled={!v.choice} onClick={()=>dispatch({type:'confirm',attempt:v.attempt,revision:v.revision,version:v.version})}>{t.confirm}</button>
      <details><summary>{t.hint}</summary><p>{t.clue}</p></details></>:<><h3 ref={result} tabIndex={-1}>{v.phase==='skipped'?t.skipped:t.success}</h3>
      <p role="status">{v.privateReceipt==='STABILIZE'?t.receipt:t.untouched}</p>
      {v.phase==='sealed'&&<><p>{t.explanation}</p><button className="bol-seal" onClick={()=>dispatch({type:'resolve',attempt:v.attempt,revision:v.revision,version:v.version})}>{t.resolve}</button></>}
      {v.phase==='complete'&&<p>{t.after}</p>}</>}</section>
    </div><footer><p>{t.local}</p><div><button onClick={()=>dispatch({type:'retry'})}>{t.retry}</button>{v.phase==='playing'&&<button onClick={()=>dispatch({type:'skip'})}>{t.skip}</button>}</div></footer></article></main>;
}
