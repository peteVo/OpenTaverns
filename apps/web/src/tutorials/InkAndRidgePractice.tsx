import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/ink-and-ridge';
import { InkAndRidgeBoard } from '../InkAndRidge';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT = 'surveyor';

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Ink & Ridge solo practice', lessonTitle: 'Learn Ink & Ridge', back: 'Game shelf', lang: 'Language', intro: 'Sketch alongside a local surveyor bot. Zero network calls and zero saved data.', lessonIntro: 'Click any empty square on your 4×4 sheet to draw the current terrain card.', lessonDone: 'Lesson complete! You surveyed a tile using the real Ink & Ridge engine.' },
  de: { title: 'Ink & Ridge: Solo-Übung', lessonTitle: 'Ink & Ridge lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Zeichne parallel zu einem lokalen Bot. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Wähle ein freies Feld auf deinem 4×4-Blatt, um das Gelände einzuzeichnen.', lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Engine kartiert.' },
  vi: { title: 'Ink & Ridge: Luyện tập một mình', lessonTitle: 'Học chơi Ink & Ridge', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Vẽ song song cùng máy khảo sát. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Chọn một ô trống trên bảng 4×4 để vẽ loại địa hình hiện tại.', lessonDone: 'Hoàn thành bài học! Bạn đã vẽ bằng engine Ink & Ridge thật.' },
};

export function InkAndRidgePractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame([{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Surveyor Bot' }], 42));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'MARK') return curr;
      let next = applyAction(curr, LEARNER, action);
      const botMove = nextBotAction(project(next, BOT), difficulty);
      if (botMove) next = applyAction(next, BOT, botMove);
      return next;
    });
  };

  return <main className="ir" lang={locale}>
    <header className="ir-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 820, margin: '0 auto 10px' }}>
      <p>{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    </div>
    <InkAndRidgeBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => setGame(createGame([{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Surveyor Bot' }], game.seed + 1))} />
  </main>;
}

export function InkAndRidgeTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame([{ id: LEARNER, name: 'You' }], 9));
  const [done, setDone] = useState(false);
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'MARK') return curr;
      const next = applyAction(curr, LEARNER, action);
      setDone(true);
      return next;
    });
  };

  return <main className="ir" lang={locale}>
    <header className="ir-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 820, margin: '0 auto 10px' }}>
      <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    </div>
    <InkAndRidgeBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => { setDone(false); setGame(createGame([{ id: LEARNER, name: 'You' }], 9)); }} />
  </main>;
}
