import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/scriptorium';
import { ScriptoriumBoard } from '../Scriptorium';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const seats = [{ id: LEARNER, name: 'You' }, { id: 'bot-1', name: 'Scribe 1' }];

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: {
    title: 'Scriptorium solo practice', lessonTitle: 'Learn Scriptorium', back: 'Game shelf', lang: 'Language',
    intro: 'Build a personal deck against a local scribe. Zero network calls and zero saved data.',
    lessonIntro: 'Play coin cards or buy a market card to complete the lesson.',
    lessonDone: 'Lesson complete! You played a move with the real Scriptorium engine.',
  },
  de: {
    title: 'Scriptorium: Solo-Übung', lessonTitle: 'Scriptorium lernen', back: 'Spieleregal', lang: 'Sprache',
    intro: 'Baue dein Deck gegen einen lokalen Bot ohne Netzwerk und ohne Speicherung.',
    lessonIntro: 'Spiele Münzkarten oder kaufe eine Marktkarte, um die Lektion abzuschließen.',
    lessonDone: 'Lektion abgeschlossen! Du hast die echte Scriptorium-Engine genutzt.',
  },
  vi: {
    title: 'Scriptorium: Luyện tập một mình', lessonTitle: 'Học chơi Scriptorium', back: 'Kệ trò chơi', lang: 'Ngôn ngữ',
    intro: 'Xây bộ bài đấu với máy cục bộ, không mạng và không lưu dữ liệu.',
    lessonIntro: 'Đánh tiền hoặc mua một lá ở chợ để hoàn thành bài học.',
    lessonDone: 'Hoàn thành bài học! Bạn đã dùng engine Scriptorium thật.',
  },
};

function advanceBots(start: Game, difficulty: BotDifficulty): Game {
  let next = start;
  let guard = 0;
  while (next.phase === 'PLAY' && next.active && next.active !== LEARNER && guard++ < 40) {
    const move = nextBotAction(project(next, next.active), difficulty);
    if (!move) break;
    next = applyAction(next, next.active, move);
  }
  return next;
}

export function ScriptoriumPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 27));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    try { return advanceBots(applyAction(curr, LEARNER, action), difficulty); }
    catch { return curr; }
  });
  return <main className="club-surface sc" data-theme="daylight" lang={locale}>
    <header className="sc-head">
      <h1>{t.title}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p className="sc-muted">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <ScriptoriumBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(createGame(seats, Date.now() >>> 0))} isHost locale={locale} />
  </main>;
}

export function ScriptoriumTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 27));
  const t = copy[locale];
  const done = game.revision >= 1;
  return <main className="club-surface sc" data-theme="daylight" lang={locale}>
    <header className="sc-head">
      <h1>{t.lessonTitle}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    <ScriptoriumBoard game={project(game, LEARNER)} selfId={LEARNER} send={a => setGame(curr => { try { return advanceBots(applyAction(curr, LEARNER, a), 'standard'); } catch { return curr; } })} rematch={() => setGame(createGame(seats, 27))} isHost locale={locale} />
  </main>;
}
