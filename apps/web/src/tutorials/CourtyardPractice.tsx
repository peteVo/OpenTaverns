import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/courtyard';
import { CourtyardBoard } from '../Courtyard';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const seats = [{ id: LEARNER, name: 'You' }, { id: 'bot-1', name: 'Gardener 1' }];

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: {
    title: 'Courtyard solo practice', lessonTitle: 'Learn Courtyard', back: 'Game shelf', lang: 'Language',
    intro: 'Pack your 6×6 courtyard against a local gardener. Zero network calls and zero saved data.',
    lessonIntro: 'Tap a valid square in your 6×6 courtyard to place the first tile.',
    lessonDone: 'Lesson complete! You placed a polyomino tile using the real Courtyard engine.',
  },
  de: {
    title: 'Courtyard: Solo-Übung', lessonTitle: 'Courtyard lernen', back: 'Spieleregal', lang: 'Sprache',
    intro: 'Fülle deinen 6×6-Innenhof gegen einen lokalen Bot ohne Netzwerk und ohne Speicherung.',
    lessonIntro: 'Tippe ein gültiges Feld an, um dein erstes Plättchen zu legen.',
    lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Courtyard-Engine gespielt.',
  },
  vi: {
    title: 'Courtyard: Luyện tập một mình', lessonTitle: 'Học chơi Courtyard', back: 'Kệ trò chơi', lang: 'Ngôn ngữ',
    intro: 'Xếp gạch vào sân 6×6 đấu với máy cục bộ, không mạng và không lưu dữ liệu.',
    lessonIntro: 'Chạm vào một ô hợp lệ trên sân 6×6 để đặt viên gạch đầu tiên.',
    lessonDone: 'Hoàn thành bài học! Bạn đã dùng engine Courtyard thật.',
  },
};

function advanceBots(start: Game, difficulty: BotDifficulty): Game {
  let next = start;
  let guard = 0;
  while (next.phase === 'PLAY' && next.active && next.active !== LEARNER && guard++ < 10) {
    const move = nextBotAction(project(next, next.active), difficulty);
    if (!move) break;
    next = applyAction(next, next.active, move);
  }
  return next;
}

export function CourtyardPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 28));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    try { return advanceBots(applyAction(curr, LEARNER, action), difficulty); }
    catch { return curr; }
  });
  return <main className="club-surface cy" data-theme="daylight" lang={locale}>
    <header className="cy-head">
      <h1>{t.title}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p className="cy-muted">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <CourtyardBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(createGame(seats, Date.now() >>> 0))} isHost locale={locale} />
  </main>;
}

export function CourtyardTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 28));
  const t = copy[locale];
  const done = game.revision >= 1;
  return <main className="club-surface cy" data-theme="daylight" lang={locale}>
    <header className="cy-head">
      <h1>{t.lessonTitle}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    <CourtyardBoard game={project(game, LEARNER)} selfId={LEARNER} send={a => setGame(curr => { try { return advanceBots(applyAction(curr, LEARNER, a), 'standard'); } catch { return curr; } })} rematch={() => setGame(createGame(seats, 28))} isHost locale={locale} />
  </main>;
}
