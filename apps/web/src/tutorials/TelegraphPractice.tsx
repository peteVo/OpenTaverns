import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/telegraph';
import { TelegraphBoard } from '../Telegraph';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT = 'operator-1';

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Telegraph solo practice', lessonTitle: 'Learn Telegraph', back: 'Game shelf', lang: 'Language', intro: 'Race a local operator to 4 completed signal patterns. Zero network calls and zero saved data.', lessonIntro: 'Swap two adjacent tiles or rotate any 2×2 relay block to complete your first turn.', lessonDone: 'Lesson complete! You manipulated the shared relay board using the real Telegraph engine.' },
  de: { title: 'Telegraph: Solo-Übung', lessonTitle: 'Telegraph lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Erreiche vor einem lokalen Funker 4 Zielmuster. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Tausche zwei benachbarte Felder oder drehe einen 2×2-Block für deinen ersten Zug.', lessonDone: 'Lektion abgeschlossen! Du hast das Relaisfeld mit der echten Engine bedient.' },
  vi: { title: 'Telegraph: Luyện tập một mình', lessonTitle: 'Học chơi Telegraph', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Thi đua hoàn thành 4 mẫu tín hiệu với điện báo viên máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Đổi chỗ hai ô kề nhau hoặc xoay khối 2×2 để hoàn thành lượt đầu.', lessonDone: 'Hoàn thành bài học! Bạn đã thao tác bảng rơ-le bằng engine Telegraph thật.' },
};

const seats = [
  { id: LEARNER, name: 'You' },
  { id: BOT, name: 'Operator I' },
];

export function TelegraphPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 19));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
      let next = applyAction(curr, LEARNER, action);
      if (next.phase === 'PLAY' && next.active === BOT) {
        const move = nextBotAction(project(next, BOT), difficulty);
        if (move) next = applyAction(next, BOT, move);
      }
      return next;
    });
  };

  return <main className="tg" lang={locale}>
    <header className="tg-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 860, margin: '0 auto 10px' }}>
      <p>{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    </div>
    <TelegraphBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => setGame(createGame(seats, game.seed + 5))} />
  </main>;
}

export function TelegraphTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 7));
  const [done, setDone] = useState(false);
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
      let next = applyAction(curr, LEARNER, action);
      if (next.phase === 'PLAY' && next.active === BOT) {
        const move = nextBotAction(project(next, BOT), 'casual');
        if (move) next = applyAction(next, BOT, move);
      }
      setDone(true);
      return next;
    });
  };

  return <main className="tg" lang={locale}>
    <header className="tg-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 860, margin: '0 auto 10px' }}>
      <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    </div>
    <TelegraphBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => { setDone(false); setGame(createGame(seats, 7)); }} />
  </main>;
}
