import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/railwright';
import { RailwrightBoard } from '../Railwright';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you', BOT = 'eng-1';
const seats = [{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Engineer I' }];
const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Railwright solo practice', lessonTitle: 'Learn Railwright', back: 'Game shelf', lang: 'Language', intro: 'Build routes against a local engineer. Zero network calls and zero saved data.', lessonIntro: 'Draw 2 carriage cards or claim an open route to complete your first turn.', lessonDone: 'Lesson complete! You expanded the railway using the real Railwright engine.' },
  de: { title: 'Railwright: Solo-Übung', lessonTitle: 'Railwright lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Baue Bahnstrecken gegen einen lokalen Bot. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Ziehe 2 Waggonkarten oder baue eine freie Strecke für deinen ersten Zug.', lessonDone: 'Lektion abgeschlossen! Du hast das Bahnnetz mit der echten Engine erweitert.' },
  vi: { title: 'Railwright: Luyện tập một mình', lessonTitle: 'Học chơi Railwright', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Xây tuyến đường sắt với máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Rút 2 thẻ toa hoặc chiếm một tuyến đường trống để hoàn thành lượt đầu.', lessonDone: 'Hoàn thành bài học! Bạn đã mở tuyến bằng engine Railwright thật.' },
};

export function RailwrightPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 11));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
    let next = applyAction(curr, LEARNER, action);
    if (next.phase === 'PLAY' && next.active === BOT) {
      const m = nextBotAction(project(next, BOT), difficulty);
      if (m) next = applyAction(next, BOT, m);
    }
    return next;
  });
  return <main className="rw" lang={locale}>
    <header className="rw-head"><div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 920, margin: '0 auto 10px' }}><p>{t.intro}</p><PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} /></div>
    <RailwrightBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => setGame(createGame(seats, game.seed + 3))} />
  </main>;
}

export function RailwrightTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 7));
  const [done, setDone] = useState(false);
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
    let next = applyAction(curr, LEARNER, action);
    if (next.phase === 'PLAY' && next.active === BOT) {
      const m = nextBotAction(project(next, BOT), 'casual');
      if (m) next = applyAction(next, BOT, m);
    }
    setDone(true);
    return next;
  });
  return <main className="rw" lang={locale}>
    <header className="rw-head"><div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 920, margin: '0 auto 10px' }}><p role="status">{done ? t.lessonDone : t.lessonIntro}</p></div>
    <RailwrightBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => { setDone(false); setGame(createGame(seats, 7)); }} />
  </main>;
}
