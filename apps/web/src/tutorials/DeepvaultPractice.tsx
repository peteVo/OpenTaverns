import { useRef, useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/deepvault';
import { DeepvaultBoard } from '../Deepvault';
import type { RulesLocale as Locale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOTS = ['bot-1', 'bot-2'];

const copy = {
  en: { title: 'Deepvault solo practice', lessonTitle: 'Learn Deepvault', back: 'Back to game shelf', lang: 'Language', intro: 'Delve locally against two bots. Zero network calls and zero saved data.', lessonIntro: 'Step 1: Press deeper once. Step 2: Retreat to bank your carried treasure.', lessonDone: 'Lesson complete! You pressed and retreated through the real Deepvault engine.', restart: 'New match', tryAgain: 'Replay lesson' },
  de: { title: 'Deepvault: Solo-Übung', lessonTitle: 'Deepvault lernen', back: 'Zur Spieleauswahl', lang: 'Sprache', intro: 'Erkunde lokal gegen zwei Bots. Ohne Netzwerk und ohne gespeicherte Daten.', lessonIntro: 'Schritt 1: Einmal weiter vordringen. Schritt 2: Umkehren, um deine Beute zu sichern.', lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Deepvault-Engine gewagt und gesichert.', restart: 'Neue Partie', tryAgain: 'Lektion wiederholen' },
  vi: { title: 'Deepvault: Luyện tập một mình', lessonTitle: 'Học chơi Deepvault', back: 'Về kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Thám hiểm với 2 máy trên thiết bị. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Bước 1: Tiến sâu một lần. Bước 2: Rút lui để giữ điểm.', lessonDone: 'Hoàn thành bài học! Bạn đã tiến và rút bằng engine Deepvault thật.', restart: 'Ván mới', tryAgain: 'Học lại' },
};

function startGame(seed: number): Game {
  return createGame([{ id: LEARNER, name: 'You' }, { id: BOTS[0]!, name: 'Delver Bot A' }, { id: BOTS[1]!, name: 'Delver Bot B' }], seed);
}

function advanceBots(curr: Game, difficulty: BotDifficulty): Game {
  let next = curr;
  let guard = 0;
  while (next.phase === 'DECIDE' && guard++ < 50) {
    const learnerState = next.players.find(p => p.id === LEARNER)!;
    if (learnerState.inCave && learnerState.pending === null) break;
    const bot = next.players.find(p => BOTS.includes(p.id) && p.inCave && p.pending === null);
    if (!bot) break;
    const move = nextBotAction(project(next, bot.id), difficulty);
    if (!move) break;
    next = applyAction(next, bot.id, move);
  }
  return next;
}

export function DeepvaultPractice({ initialLocale = 'en' }: { initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => startGame(42));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => advanceBots(applyAction(curr, LEARNER, action), difficulty));
  };

  return <main className="dv" lang={locale}>
    <header className="dv-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <p className="dv-hint">{t.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    <DeepvaultBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} rematch={() => setGame(startGame((game.seed + 1) >>> 0))} isHost locale={locale} />
    {game.phase === 'GAME_OVER' && <div className="dv-actions"><button type="button" className="dv-btn" onClick={() => setGame(startGame((game.seed + 1) >>> 0))}>{t.restart}</button></div>}
  </main>;
}

export function DeepvaultTutorial({ initialLocale = 'en' }: { initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [game, setGame] = useState<Game>(() => startGame(17));
  const [steps, setSteps] = useState({ pressed: false, retreated: false });
  const statusRef = useRef<HTMLParagraphElement>(null);
  const t = copy[locale];
  const done = steps.pressed && steps.retreated;

  const act = (action: Action) => {
    if (action.choice === 'PRESS') setSteps(s => ({ ...s, pressed: true }));
    if (action.choice === 'RETREAT') setSteps(s => ({ ...s, retreated: true }));
    setGame(curr => advanceBots(applyAction(curr, LEARNER, action), 'casual'));
    statusRef.current?.focus();
  };

  return <main className="dv" lang={locale}>
    <header className="dv-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <p ref={statusRef} tabIndex={-1} className="dv-panel" role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    {done && <div className="dv-actions"><button type="button" className="dv-btn" onClick={() => { setSteps({ pressed: false, retreated: false }); setGame(startGame(17)); }}>{t.tryAgain}</button></div>}
    <DeepvaultBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} locale={locale} />
  </main>;
}

export default DeepvaultPractice;
