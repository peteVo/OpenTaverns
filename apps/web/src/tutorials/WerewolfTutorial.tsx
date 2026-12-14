import { useEffect, useReducer, useRef, useState } from 'react';
import { roles } from '@opentaverns/werewolf/client';
import type { RulesLocale } from '../Rules';
import { createWerewolfTutorial, werewolfTutorialReducer, werewolfTutorialView } from './werewolf-model';
import './werewolf-tutorial.css';

const text = {
  en: { exit: 'Back to Game Shelf', lang: 'Language', title: 'The Seer’s notebook', intro: 'You are the Seer. Inspect one villager tonight. Only you learn their role.', village: 'Village square', night: 'Night', dawn: 'Dawn', next: 'See the village at dawn', awake: 'Players still in the village', dawnNote: 'Your note stays private at dawn. The village sees who is still in the game, not what you learned.', quiet: 'The village sees no inspection or role.', select: 'Choose a villager', confirm: 'Inspect this villager', hint: 'Hint', tip: 'Choose a name, then confirm. Choose it again to clear it.', done: 'Private discovery', skipTitle: 'Lesson skipped', skip: 'Skip lesson', retry: 'Try again', local: 'Practice only. Nothing is sent to a room or saved.', labels: [...roles] },
  de: { exit: 'Zurück zum Spieleregal', lang: 'Sprache', title: 'Das Notizbuch der Seherin', intro: 'Du bist die Seherin. Untersuche heute Nacht eine Person. Nur du erfährst ihre Rolle.', village: 'Dorfplatz', night: 'Nacht', dawn: 'Morgengrauen', next: 'Das Dorf bei Morgengrauen ansehen', awake: 'Verbliebene Personen im Dorf', dawnNote: 'Deine Notiz bleibt bei Morgengrauen privat. Das Dorf sieht, wer noch im Spiel ist, aber nicht, was du erfahren hast.', quiet: 'Das Dorf sieht weder die Untersuchung noch die Rolle.', select: 'Wähle eine Person', confirm: 'Diese Person untersuchen', hint: 'Hinweis', tip: 'Wähle einen Namen und bestätige. Wähle ihn erneut, um die Auswahl aufzuheben.', done: 'Geheime Erkenntnis', skipTitle: 'Lektion übersprungen', skip: 'Lektion überspringen', retry: 'Erneut versuchen', local: 'Nur zur Übung. Nichts wird an einen Raum gesendet oder gespeichert.', labels: ['Dorfbewohner','Werwolf','Seherin','Hexe','Jäger','Amor','Kleines Mädchen','Dieb','Beschützer','Dorfdepp'] },
  vi: { exit: 'Trở về kệ trò chơi', lang: 'Ngôn ngữ', title: 'Sổ tay của Tiên tri', intro: 'Bạn là Tiên tri. Đêm nay, hãy xem vai của một dân làng. Chỉ bạn biết kết quả.', village: 'Quảng trường làng', night: 'Đêm', dawn: 'Bình minh', next: 'Xem làng lúc bình minh', awake: 'Người còn trong làng', dawnNote: 'Ghi chú của bạn vẫn bí mật khi trời sáng. Cả làng chỉ biết ai còn trong cuộc chơi, không biết bạn đã thấy gì.', quiet: 'Dân làng không thấy lượt soi hay vai được soi.', select: 'Chọn một dân làng', confirm: 'Xem vai người này', hint: 'Gợi ý', tip: 'Chọn một tên rồi xác nhận. Chọn lại tên đó để bỏ chọn.', done: 'Kết quả bí mật', skipTitle: 'Đã bỏ qua bài học', skip: 'Bỏ qua bài học', retry: 'Thử lại', local: 'Chỉ để luyện tập. Không gửi vào phòng hoặc lưu kết quả.', labels: ['Dân làng','Ma sói','Tiên tri','Phù thủy','Thợ săn','Thần Tình yêu','Cô bé','Kẻ trộm','Bảo vệ','Chàng ngốc'] },
};
const ballotText = {
  en:{begin:'Try the village vote', title:'Cast a practice ballot', help:'The guides have split their votes between Bela and Cato. Choose either villager or abstain. Nobody sees the count until the ballot closes.', abstain:'Abstain', seal:'Seal ballot', sealed:'Ballot sealed', wait:'The public count is still hidden. Your notebook stays private.', close:'Close and count the ballots', tally:'Public vote count', tie:'The vote is tied. Nobody is selected.', picked:'The village selected', daylight:'Day'},
  de:{begin:'Die Dorfabstimmung ausprobieren', title:'Eine Übungsstimme abgeben', help:'Die Begleitung stimmt teils für Bela, teils für Cato. Wähle eine der beiden Personen oder enthalte dich. Die Auszählung wird erst nach Ende der Abstimmung sichtbar.', abstain:'Enthalten', seal:'Stimme versiegeln', sealed:'Stimme versiegelt', wait:'Die Auszählung ist noch nicht öffentlich. Dein Notizbuch bleibt privat.', close:'Abstimmung beenden und auszählen', tally:'Öffentliche Auszählung', tie:'Stimmengleichheit. Niemand wurde ausgewählt.', picked:'Das Dorf hat gewählt:', daylight:'Tag'},
  vi:{begin:'Thử bỏ phiếu trong làng', title:'Bỏ phiếu thử', help:'Những người hướng dẫn chia phiếu giữa Bela và Cato. Hãy chọn một trong hai người hoặc bỏ phiếu trắng. Kết quả chỉ hiện sau khi đóng lượt bỏ phiếu.', abstain:'Bỏ phiếu trắng', seal:'Niêm phong phiếu', sealed:'Đã niêm phong phiếu', wait:'Kết quả chưa được công khai. Sổ tay của bạn vẫn được giữ kín.', close:'Đóng lượt và kiểm phiếu', tally:'Kết quả kiểm phiếu công khai', tie:'Số phiếu hòa. Không ai được chọn.', picked:'Dân làng đã chọn', daylight:'Ngày'},
};
export default function WerewolfTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState(initialLocale);
  const [state, dispatch] = useReducer(werewolfTutorialReducer, 0, createWerewolfTutorial);
  const v = werewolfTutorialView(state), t = text[locale], b = ballotText[locale];
  const ballot = v.ballot;
  const result = useRef<HTMLHeadingElement>(null), first = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (v.phase !== 'playing') result.current?.focus(); else if (v.attempt) first.current?.focus(); }, [v.phase, v.attempt]);
  return <main className="ww-lesson" lang={locale}>
    <header><a href="/#collection">← {t.exit}</a><label>{t.lang} <select value={locale} onChange={e => setLocale(e.target.value as RulesLocale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <article><h1>{t.title}</h1><p>{t.intro}</p>
      <section className="ww-night" aria-labelledby="ww-night-title">
        <svg viewBox="0 0 120 90" aria-hidden="true"><path fill="currentColor" d="M75 5a31 31 0 1 0 25 43A32 32 0 0 1 75 5ZM3 76l14-26 13 26h-8v10H12V76zm19-13 12-25 13 25h-8v13h-9V63zm68 12 13-27 14 27h-9v10h-9V75z"/></svg>
        <div><h2 id="ww-night-title">{t.village}</h2><strong>{v.publicNight ? t.night : ballot ? b.daylight : t.dawn} {v.day}</strong>{!ballot&&<p>{t.quiet}</p>}
          {v.survivors !== null && <p>{t.awake}: <b>{v.survivors}</b></p>}</div>
      </section>
      {ballot ? <>
        <section className="ww-ballot-lesson" aria-labelledby="ww-ballot-title">
          <h2 id="ww-ballot-title" key={v.phase} ref={result} tabIndex={-1}>{v.phase==='voting'?b.title:v.phase==='ballot'?b.sealed:b.tally}</h2>
          {v.phase==='voting'&&<><p>{b.help}</p>
            <div className="ww-seats">{ballot.options.map(({id,name})=><button key={id} aria-pressed={ballot.selected===id} onClick={()=>dispatch({type:'stageVote',target:id})}>{name}</button>)}
              <button aria-pressed={ballot.selected===null} onClick={()=>dispatch({type:'stageVote',target:null})}>{b.abstain}</button></div>
            <button className="ww-inspect" disabled={ballot.selected===undefined} onClick={()=>dispatch({type:'sealVote',attempt:v.attempt,version:v.version})}>{b.seal}</button></>}
          {v.phase==='ballot'&&<><p>{b.wait}</p><button className="ww-inspect" onClick={()=>dispatch({type:'tally',attempt:v.attempt,version:v.version})}>{b.close}</button></>}
          {ballot.results&&<><ul>{ballot.results.map(row=><li key={row.name}><span>{row.name}</span><b>{row.votes}</b></li>)}</ul><p>{ballot.winner?`${b.picked} ${ballot.winner}.`:b.tie}</p></>}
        </section>
        {v.note&&<section aria-labelledby="ww-ballot-note"><h2 id="ww-ballot-note">{t.done}</h2><p className="ww-note" role="status">{t.night} {v.note.day} · {v.note.name}: <strong>{t.labels[roles.indexOf(v.note.role)]}</strong></p></section>}
      </> : v.phase === 'playing' ? <section aria-labelledby="ww-select"><h2 id="ww-select">{t.select}</h2>
        <div className="ww-seats">{v.targets.map(({ id, name }, i) => <button key={id} ref={i === 0 ? first : undefined} aria-pressed={id === v.selected} onClick={() => dispatch({ type:'stage', target:id })}>{name}</button>)}</div>
        <button className="ww-inspect" disabled={!v.selected} onClick={() => dispatch({ type:'confirm', attempt:v.attempt, version:v.version })}>{t.confirm}</button>
        <details><summary>{t.hint}</summary><p>{t.tip}</p></details>
      </section> : <section><h2 key={v.phase} ref={result} tabIndex={-1}>{v.phase === 'skipped' ? t.skipTitle : t.done}</h2>
        {v.note && <p className="ww-note" role="status">{t.night} {v.note.day} · {v.note.name}: <strong>{t.labels[roles.indexOf(v.note.role)]}</strong></p>}
        {v.phase === 'discovery' && <button className="ww-inspect" onClick={() => dispatch({type:'dawn', attempt:v.attempt, version:v.version})}>{t.next}</button>}
        {v.phase === 'complete' && <><p>{t.dawnNote}</p><button className="ww-inspect" onClick={()=>dispatch({type:'openVote',attempt:v.attempt,version:v.version})}>{b.begin}</button></>}
      </section>}
      <footer><p>{t.local}</p><button onClick={() => dispatch({ type:'retry' })}>{t.retry}</button> {v.phase === 'playing' && <button onClick={() => dispatch({ type:'skip' })}>{t.skip}</button>}</footer>
    </article></main>;
}
