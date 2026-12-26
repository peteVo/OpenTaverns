import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/chalice';
import { ChaliceBoard } from '../Chalice';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const seats = [
  { id: LEARNER, name: 'You' },
  { id: 'bot-1', name: 'Reveler 1' },
  { id: 'bot-2', name: 'Reveler 2' },
];

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: {
    title: 'Chalice solo practice', lessonTitle: 'Learn Chalice', back: 'Game shelf', lang: 'Language',
    intro: 'Bluff against two local revelers with zero network calls and zero saved data.',
    lessonIntro: 'Place one hidden Rose or Skull coaster to open the round.',
    lessonDone: 'Lesson complete! You played a move using the real Chalice engine.',
  },
  de: {
    title: 'Chalice: Solo-Übung', lessonTitle: 'Chalice lernen', back: 'Spieleregal', lang: 'Sprache',
    intro: 'Bluffe gegen zwei lokale Bots ohne Netzwerk und ohne Speicherung.',
    lessonIntro: 'Lege einen verdeckten Untersetzer, um die Runde zu eröffnen.',
    lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Chalice-Engine gespielt.',
  },
  vi: {
    title: 'Chalice: Luyện tập một mình', lessonTitle: 'Học chơi Chalice', back: 'Kệ trò chơi', lang: 'Ngôn ngữ',
    intro: 'Đánh lừa hai máy cục bộ, không gọi mạng và không lưu dữ liệu.',
    lessonIntro: 'Đặt úp một đế Hoa hồng hoặc Đầu lâu để mở vòng.',
    lessonDone: 'Hoàn thành bài học! Bạn đã dùng engine Chalice thật.',
  },
};

function advanceBots(start: Game, difficulty: BotDifficulty): Game {
  let next = start;
  let guard = 0;
  while (next.phase !== 'GAME_OVER' && next.active && next.active !== LEARNER && guard++ < 25) {
    const move = nextBotAction(project(next, next.active), difficulty);
    if (!move) break;
    next = applyAction(next, next.active, move);
  }
  return next;
}

export function ChalicePractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 26));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    try { return advanceBots(applyAction(curr, LEARNER, action), difficulty); }
    catch { return curr; }
  });
  return <main className="club-surface ch" data-theme="daylight" lang={locale}>
    <header className="ch-head">
      <h1>{t.title}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p className="ch-muted">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <ChaliceBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(createGame(seats, Date.now() >>> 0))} isHost locale={locale} />
  </main>;
}

export function ChaliceTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 26));
  const t = copy[locale];
  const done = game.revision >= 1;
  return <main className="club-surface ch" data-theme="daylight" lang={locale}>
    <header className="ch-head">
      <h1>{t.lessonTitle}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    <ChaliceBoard game={project(game, LEARNER)} selfId={LEARNER} send={a => setGame(curr => { try { return advanceBots(applyAction(curr, LEARNER, a), 'standard'); } catch { return curr; } })} rematch={() => setGame(createGame(seats, 26))} isHost locale={locale} />
  </main>;
}
