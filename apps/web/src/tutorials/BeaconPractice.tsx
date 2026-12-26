import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/beacon';
import { BeaconBoard } from '../Beacon';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const seats = [
  { id: 'bot-1', name: 'Signal 1' },
  { id: LEARNER, name: 'You' },
  { id: 'bot-2', name: 'Signal 2' },
  { id: 'bot-3', name: 'Signal 3' },
];

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: {
    title: 'Beacon solo practice', lessonTitle: 'Learn Beacon', back: 'Game shelf', lang: 'Language',
    intro: 'Play co-op one-word clues with three local bots. Zero network calls and zero saved data.',
    lessonIntro: 'Send one secret word clue that will not duplicate the bots’ clues.',
    lessonDone: 'Lesson complete! You played a real round using the Beacon engine.',
  },
  de: {
    title: 'Beacon: Solo-Übung', lessonTitle: 'Beacon lernen', back: 'Spieleregal', lang: 'Sprache',
    intro: 'Spiele kooperative Ein-Wort-Hinweise mit drei lokalen Bots ohne Netzwerk und ohne Speicherung.',
    lessonIntro: 'Sende verdeckt einen einzelnen Hinweis ohne Dopplung.',
    lessonDone: 'Lektion abgeschlossen! Du hast die echte Beacon-Engine genutzt.',
  },
  vi: {
    title: 'Beacon: Luyện tập một mình', lessonTitle: 'Học chơi Beacon', back: 'Kệ trò chơi', lang: 'Ngôn ngữ',
    intro: 'Chơi đoán từ phối hợp với ba bot cục bộ, không mạng và không lưu dữ liệu.',
    lessonIntro: 'Gửi bí mật 1 từ gợi ý không trùng với đồng đội.',
    lessonDone: 'Hoàn thành bài học! Bạn đã dùng engine Beacon thật.',
  },
};

function advanceBots(start: Game, difficulty: BotDifficulty): Game {
  let next = start;
  let guard = 0;
  while (next.phase !== 'GAME_OVER' && guard++ < 12) {
    let acted = false;
    for (const p of next.players) {
      if (p.id === LEARNER) continue;
      const move = nextBotAction(project(next, p.id), difficulty);
      if (move && move.type !== 'NEXT_ROUND') {
        next = applyAction(next, p.id, move);
        acted = true;
        break;
      }
    }
    if (!acted) break;
  }
  return next;
}

export function BeaconPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 29, initialLocale));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    try { return advanceBots(applyAction(curr, LEARNER, action), difficulty); }
    catch { return curr; }
  });
  return <main className="club-surface bc" data-theme="daylight" lang={locale}>
    <header className="bc-head">
      <h1>{t.title}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p className="bc-muted">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <BeaconBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(createGame(seats, Date.now() >>> 0, locale))} isHost locale={locale} />
  </main>;
}

export function BeaconTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 29, initialLocale));
  const t = copy[locale];
  const done = game.revision >= 1;
  return <main className="club-surface bc" data-theme="daylight" lang={locale}>
    <header className="bc-head">
      <h1>{t.lessonTitle}</h1>
      <nav>
        <a href="/">{t.back}</a>
        <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
          <option value="en">EN</option><option value="de">DE</option><option value="vi">VI</option>
        </select>
      </nav>
    </header>
    <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    <BeaconBoard game={project(game, LEARNER)} selfId={LEARNER} send={a => setGame(curr => { try { return advanceBots(applyAction(curr, LEARNER, a), 'standard'); } catch { return curr; } })} rematch={() => setGame(createGame(seats, 29, locale))} isHost locale={locale} />
  </main>;
}
