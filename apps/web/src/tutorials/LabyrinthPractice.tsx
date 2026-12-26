import { useRef, useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/labyrinth';
import { LabyrinthBoard } from '../Labyrinth';
import type { RulesLocale as Locale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT = 'bot';

const copy = {
  en: { title: 'Labyrinth solo practice', lessonTitle: 'Learn Labyrinth', back: 'Back to game shelf', lang: 'Language', intro: 'Play locally against a bot explorer. Zero network calls and zero saved data.', lessonIntro: 'Step 1: Shift any corridor row or column. Step 2: Move your pawn to a connected tile.', lessonDone: 'Lesson complete! You shifted a corridor and moved through the real Labyrinth engine.', restart: 'New match', tryAgain: 'Replay lesson' },
  de: { title: 'Labyrinth: Solo-Übung', lessonTitle: 'Labyrinth lernen', back: 'Zur Spieleauswahl', lang: 'Sprache', intro: 'Spiele lokal gegen einen Bot. Ohne Netzwerk und ohne gespeicherte Daten.', lessonIntro: 'Schritt 1: Verschiebe eine Reihe oder Spalte. Schritt 2: Ziehe deine Figur auf ein verbundenes Feld.', lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Labyrinth-Engine geschoben und gezogen.', restart: 'Neue Partie', tryAgain: 'Lektion wiederholen' },
  vi: { title: 'Labyrinth: Luyện tập một mình', lessonTitle: 'Học chơi Labyrinth', back: 'Về kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Chơi trên thiết bị với máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Bước 1: Đẩy một hàng hoặc cột hành lang. Bước 2: Di chuyển quân tới ô thông nhau.', lessonDone: 'Hoàn thành bài học! Bạn đã xoay, đẩy và đi bằng engine Labyrinth thật.', restart: 'Ván mới', tryAgain: 'Học lại' },
};

function startGame(seed: number, difficulty: BotDifficulty): Game {
  let g = createGame([{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Pathfinder Bot' }], seed);
  while (g.active === BOT) {
    const a = nextBotAction(project(g, BOT), difficulty);
    if (!a) break;
    g = applyAction(g, BOT, a);
  }
  return g;
}

export function LabyrinthPractice({ initialLocale = 'en' }: { initialLocale?: Locale }) {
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

  return <main className="lb" lang={locale}>
    <header className="lb-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <p className="lb-hint">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <LabyrinthBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(startGame((game.seed + 1) >>> 0, difficulty))} isHost locale={locale} />
    {game.phase === 'GAME_OVER' && <div className="lb-shift-controls"><button type="button" className="lb-btn" onClick={() => setGame(startGame((game.seed + 1) >>> 0, difficulty))}>{t.restart}</button></div>}
  </main>;
}

export function LabyrinthTutorial({ initialLocale = 'en' }: { initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [game, setGame] = useState<Game>(() => startGame(13, 'casual'));
  const [steps, setSteps] = useState({ shifted: false, moved: false });
  const statusRef = useRef<HTMLParagraphElement>(null);
  const t = copy[locale];
  const done = steps.shifted && steps.moved;

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.active !== LEARNER || action.revision !== curr.revision) return curr;
      let next = applyAction(curr, LEARNER, action);
      if (action.type === 'SHIFT') setSteps(s => ({ ...s, shifted: true }));
      if (action.type === 'MOVE') setSteps(s => ({ ...s, moved: true }));
      while (next.active === BOT) {
        const move = nextBotAction(project(next, BOT), 'casual');
        if (!move) break;
        next = applyAction(next, BOT, move);
      }
      return next;
    });
    statusRef.current?.focus();
  };

  return <main className="lb" lang={locale}>
    <header className="lb-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <p ref={statusRef} tabIndex={-1} className="lb-panel" role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    {done && <div className="lb-shift-controls"><button type="button" className="lb-btn" onClick={() => { setSteps({ shifted: false, moved: false }); setGame(startGame(13, 'casual')); }}>{t.tryAgain}</button></div>}
    <LabyrinthBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} locale={locale} />
  </main>;
}

export default LabyrinthPractice;
