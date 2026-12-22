import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/crownlands';
import { CrownlandsBoard } from '../Crownlands';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT_A = 'ruler-1';
const BOT_B = 'ruler-2';

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Crownlands solo practice', lessonTitle: 'Learn Crownlands', back: 'Game shelf', lang: 'Language', intro: 'Contest six provinces against two local rulers. Zero network calls and zero saved data.', lessonIntro: 'Play one command card into any province to complete your first turn.', lessonDone: 'Lesson complete! You issued a command card using the real Crownlands engine.' },
  de: { title: 'Crownlands: Solo-Übung', lessonTitle: 'Crownlands lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Kämpfe gegen zwei lokale Herrschende um sechs Provinzen. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Spiele eine Befehlskarte in einer beliebigen Provinz aus.', lessonDone: 'Lektion abgeschlossen! Du hast einen Befehl mit der echten Engine ausgeführt.' },
  vi: { title: 'Crownlands: Luyện tập một mình', lessonTitle: 'Học chơi Crownlands', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Tranh giành sáu tỉnh với hai lãnh chúa máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Chọn một thẻ lệnh và một tỉnh để hoàn thành lượt đầu tiên.', lessonDone: 'Hoàn thành bài học! Bạn đã ban lệnh bằng engine Crownlands thật.' },
};

const seats = [
  { id: LEARNER, name: 'You' },
  { id: BOT_A, name: 'Ruler I' },
  { id: BOT_B, name: 'Ruler II' },
];

function advanceBots(start: Game, difficulty: BotDifficulty): Game {
  let next = start;
  let guard = 0;
  while (next.phase === 'PLAY' && next.active !== LEARNER && guard++ < 12) {
    const move = nextBotAction(project(next, next.active), difficulty);
    if (!move) break;
    next = applyAction(next, next.active, move);
  }
  return next;
}

export function CrownlandsPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 0));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
      return advanceBots(applyAction(curr, LEARNER, action), difficulty);
    });
  };

  return <main className="cl" lang={locale}>
    <header className="cl-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 920, margin: '0 auto 10px' }}>
      <p>{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    </div>
    <CrownlandsBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => setGame(createGame(seats, game.seed + 3))} />
  </main>;
}

export function CrownlandsTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 0));
  const [done, setDone] = useState(false);
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
      const next = advanceBots(applyAction(curr, LEARNER, action), 'casual');
      setDone(true);
      return next;
    });
  };

  return <main className="cl" lang={locale}>
    <header className="cl-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 920, margin: '0 auto 10px' }}>
      <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    </div>
    <CrownlandsBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => { setDone(false); setGame(createGame(seats, 0)); }} />
  </main>;
}
