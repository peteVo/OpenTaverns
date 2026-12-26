import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/compass';
import { CompassBoard } from '../Compass';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const seats = [
  { id: 'bot-1', name: 'Navigator 1' },
  { id: LEARNER, name: 'You' },
  { id: 'bot-2', name: 'Navigator 2' },
];

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: {
    title: 'Compass solo practice', lessonTitle: 'Learn Compass', back: 'Game shelf', lang: 'Language',
    intro: 'Play 5 escalating rounds of exact-bid trick-taking against local bots. Zero network calls and zero saved data.',
    lessonIntro: 'Place your exact trick bid for Round 1.',
    lessonDone: 'Lesson complete! You placed a bid using the real Compass engine.',
  },
  de: {
    title: 'Compass: Solo-Übung', lessonTitle: 'Compass lernen', back: 'Spieleregal', lang: 'Sprache',
    intro: 'Spiele 5 Runden Stichspiel mit exakten Ansagen gegen lokale Bots ohne Netzwerk.',
    lessonIntro: 'Gib deine exakte Stich-Ansage für Runde 1 ab.',
    lessonDone: 'Lektion abgeschlossen! Du hast die echte Compass-Engine genutzt.',
  },
  vi: {
    title: 'Compass: Luyện tập một mình', lessonTitle: 'Học chơi Compass', back: 'Kệ trò chơi', lang: 'Ngôn ngữ',
    intro: 'Chơi 5 vòng đoán số lượt thắng đấu với bot cục bộ, không mạng và không lưu dữ liệu.',
    lessonIntro: 'Hãy hô số lượt thắng bạn dự đoán cho vòng 1.',
    lessonDone: 'Hoàn thành bài học! Bạn đã dùng engine Compass thật.',
  },
};

function advanceBots(start: Game, difficulty: BotDifficulty): Game {
  let next = start;
  let guard = 0;
  while (next.phase !== 'GAME_OVER' && next.active !== LEARNER && guard++ < 24) {
    const move = nextBotAction(project(next, next.active), difficulty);
    if (!move) break;
    next = applyAction(next, next.active, move);
  }
  return next;
}

export function CompassPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 30));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    try { return advanceBots(applyAction(curr, LEARNER, action), difficulty); }
    catch { return curr; }
  });
  return <main className="club-surface cp" data-theme="daylight" lang={locale}>
    <header className="cp-head">
      <h1>{t.title}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p className="cp-muted">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <CompassBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(createGame(seats, Date.now() >>> 0))} isHost locale={locale} />
  </main>;
}

export function CompassTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 30));
  const t = copy[locale];
  const done = game.revision >= 1;
  return <main className="club-surface cp" data-theme="daylight" lang={locale}>
    <header className="cp-head">
      <h1>{t.lessonTitle}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    <CompassBoard game={project(game, LEARNER)} selfId={LEARNER} send={a => setGame(curr => { try { return advanceBots(applyAction(curr, LEARNER, a), 'standard'); } catch { return curr; } })} rematch={() => setGame(createGame(seats, 30))} isHost locale={locale} />
  </main>;
}
