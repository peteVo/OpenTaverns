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
export default function WerewolfTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState(initialLocale);
  const [state, dispatch] = useReducer(werewolfTutorialReducer, 0, createWerewolfTutorial);
  const v = werewolfTutorialView(state), t = text[locale];
  const result = useRef<HTMLHeadingElement>(null), first = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (v.phase !== 'playing') result.current?.focus(); else if (v.attempt) first.current?.focus(); }, [v.phase, v.attempt]);
  return <main className="ww-lesson" lang={locale}>
    <header><a href="/#collection">← {t.exit}</a><label>{t.lang} <select value={locale} onChange={e => setLocale(e.target.value as RulesLocale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <article><h1>{t.title}</h1><p>{t.intro}</p>
      <section className="ww-night" aria-labelledby="ww-night-title">
        <svg viewBox="0 0 120 90" aria-hidden="true"><path fill="currentColor" d="M75 5a31 31 0 1 0 25 43A32 32 0 0 1 75 5ZM3 76l14-26 13 26h-8v10H12V76zm19-13 12-25 13 25h-8v13h-9V63zm68 12 13-27 14 27h-9v10h-9V75z"/></svg>
        <div><h2 id="ww-night-title">{t.village}</h2><strong>{v.publicNight ? t.night : t.dawn} {v.day}</strong><p>{t.quiet}</p>
          {v.survivors !== null && <p>{t.awake}: <b>{v.survivors}</b></p>}</div>
      </section>
      {v.phase === 'playing' ? <section aria-labelledby="ww-select"><h2 id="ww-select">{t.select}</h2>
        <div className="ww-seats">{v.targets.map(({ id, name }, i) => <button key={id} ref={i === 0 ? first : undefined} aria-pressed={id === v.selected} onClick={() => dispatch({ type:'stage', target:id })}>{name}</button>)}</div>
        <button className="ww-inspect" disabled={!v.selected} onClick={() => dispatch({ type:'confirm', attempt:v.attempt, version:v.version })}>{t.confirm}</button>
        <details><summary>{t.hint}</summary><p>{t.tip}</p></details>
      </section> : <section><h2 key={v.phase} ref={result} tabIndex={-1}>{v.phase === 'skipped' ? t.skipTitle : t.done}</h2>
        {v.note && <p className="ww-note" role="status">{t.night} {v.note.day} · {v.note.name}: <strong>{t.labels[roles.indexOf(v.note.role)]}</strong></p>}
        {v.phase === 'discovery' && <button className="ww-inspect" onClick={() => dispatch({type:'dawn', attempt:v.attempt, version:v.version})}>{t.next}</button>}
        {v.phase === 'complete' && <p>{t.dawnNote}</p>}
      </section>}
      <footer><p>{t.local}</p><button onClick={() => dispatch({ type:'retry' })}>{t.retry}</button> {v.phase === 'playing' && <button onClick={() => dispatch({ type:'skip' })}>{t.skip}</button>}</footer>
    </article></main>;
}
