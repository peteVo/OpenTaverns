import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/millbrook';
import { MillbrookBoard } from '../Millbrook';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you', BOT = 'miller-1';
const seats = [{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Miller I' }];
const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Millbrook solo practice', lessonTitle: 'Learn Millbrook', back: 'Game shelf', lang: 'Language', intro: 'Run your village against a local miller. Zero network calls and zero saved data.', lessonIntro: 'Place a worker on any open village slot to complete your first turn.', lessonDone: 'Lesson complete! You placed a worker using the real Millbrook engine.' },
  de: { title: 'Millbrook: Solo-Übung', lessonTitle: 'Millbrook lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Wirtschafte gegen einen lokalen Bot. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Setze einen Arbeiter auf ein freies Dorffeld für deinen ersten Zug.', lessonDone: 'Lektion abgeschlossen! Du hast einen Arbeiter mit der echten Engine gesetzt.' },
  vi: { title: 'Millbrook: Luyện tập một mình', lessonTitle: 'Học chơi Millbrook', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Phát triển làng cùng máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Đặt một nhân công vào ô làng trống để hoàn thành lượt đầu.', lessonDone: 'Hoàn thành bài học! Bạn đã đặt nhân công bằng engine Millbrook thật.' },
};

export function MillbrookPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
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
  return <main className="mb" lang={locale}>
    <header className="mb-head"><div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 920, margin: '0 auto 10px' }}><p>{t.intro}</p><PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} /></div>
    <MillbrookBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => setGame(createGame(seats, game.seed + 3))} />
  </main>;
}

export function MillbrookTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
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
  return <main className="mb" lang={locale}>
    <header className="mb-head"><div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 920, margin: '0 auto 10px' }}><p role="status">{done ? t.lessonDone : t.lessonIntro}</p></div>
    <MillbrookBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => { setDone(false); setGame(createGame(seats, 7)); }} />
  </main>;
}
