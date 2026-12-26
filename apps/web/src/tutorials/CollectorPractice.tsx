import { useRef, useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/collector';
import { CollectorBoard } from '../Collector';
import type { RulesLocale as Locale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT = 'bot';

const copy = {
  en: { title: 'Collector solo practice', lessonTitle: 'Learn Collector', back: 'Back to game shelf', lang: 'Language', intro: 'Play locally against a bot curator. Zero network calls and zero saved data.', lessonIntro: 'Step 1: Take one specimen from the public gallery. Step 2: Select and exhibit cards from your hand.', lessonDone: 'Lesson complete! You drafted and exhibited using the real Collector engine.', restart: 'New match', tryAgain: 'Replay lesson' },
  de: { title: 'Collector: Solo-Übung', lessonTitle: 'Collector lernen', back: 'Zur Spieleauswahl', lang: 'Sprache', intro: 'Spiele lokal gegen einen Bot-Kurator. Ohne Netzwerk und ohne gespeicherte Daten.', lessonIntro: 'Schritt 1: Nimm ein Exponat aus der Galerie. Schritt 2: Wähle Karten auf deiner Hand und stelle sie aus.', lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Collector-Engine gezogen und ausgestellt.', restart: 'Neue Partie', tryAgain: 'Lektion wiederholen' },
  vi: { title: 'Collector: Luyện tập một mình', lessonTitle: 'Học chơi Collector', back: 'Về kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Chơi trên thiết bị với máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Bước 1: Lấy 1 mẫu từ phòng trưng bày. Bước 2: Chọn và trưng bày bài trên tay.', lessonDone: 'Hoàn thành bài học! Bạn đã lấy và trưng bày bằng engine Collector thật.', restart: 'Ván mới', tryAgain: 'Học lại' },
};

function startGame(seed: number, difficulty: BotDifficulty): Game {
  let g = createGame([{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Curator Bot' }], seed);
  if (g.active === BOT) {
    const a = nextBotAction(project(g, BOT), difficulty);
    if (a) g = applyAction(g, BOT, a);
  }
  return g;
}

export function CollectorPractice({ initialLocale = 'en' }: { initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => startGame(42, 'standard'));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.active !== LEARNER || action.revision !== curr.revision) return curr;
      let next = applyAction(curr, LEARNER, action);
      while (next.active === BOT) {
        const move = nextBotAction(project(next, BOT), difficulty);
        if (!move) break;
        next = applyAction(next, BOT, move);
      }
      return next;
    });
  };

  return <main className="cl" lang={locale}>
    <header className="cl-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <p className="cl-hint">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <CollectorBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(startGame((game.seed + 1) >>> 0, difficulty))} isHost locale={locale} />
    {game.phase === 'GAME_OVER' && <div className="cl-actions"><button type="button" className="cl-btn" onClick={() => setGame(startGame((game.seed + 1) >>> 0, difficulty))}>{t.restart}</button></div>}
  </main>;
}

export function CollectorTutorial({ initialLocale = 'en' }: { initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [game, setGame] = useState<Game>(() => startGame(11, 'casual'));
  const [steps, setSteps] = useState({ drafted: false, exhibited: false });
  const headingRef = useRef<HTMLParagraphElement>(null);
  const t = copy[locale];
  const done = steps.drafted && steps.exhibited;

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.active !== LEARNER || action.revision !== curr.revision) return curr;
      let next = applyAction(curr, LEARNER, action);
      if (action.type === 'DRAFT') setSteps(s => ({ ...s, drafted: true }));
      if (action.type === 'EXHIBIT') setSteps(s => ({ ...s, exhibited: true }));
      while (next.active === BOT) {
        const move = nextBotAction(project(next, BOT), 'casual');
        if (!move) break;
        next = applyAction(next, BOT, move);
      }
      return next;
    });
    headingRef.current?.focus();
  };

  return <main className="cl" lang={locale}>
    <header className="cl-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <p ref={headingRef} tabIndex={-1} className="cl-panel" role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    {done && <div className="cl-actions"><button type="button" className="cl-btn" onClick={() => { setSteps({ drafted: false, exhibited: false }); setGame(startGame(11, 'casual')); }}>{t.tryAgain}</button></div>}
    <CollectorBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} locale={locale} />
  </main>;
}

export default CollectorPractice;
