import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/lanterns';
import { LanternsBoard } from '../Lanterns';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const seats = [
  { id: LEARNER, name: 'You' },
  { id: 'bot-1', name: 'Keeper 1' },
  { id: 'bot-2', name: 'Keeper 2' },
];

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: {
    title: 'Lanterns solo practice',
    lessonTitle: 'Learn Lanterns',
    back: 'Game shelf',
    lang: 'Language',
    intro: 'Coordinate 3 public lantern missions with two local keepers. Zero network calls and zero saved data.',
    lessonIntro: 'Play one legal lantern card to lead the first trick and see how follow-suit missions work.',
    lessonDone: 'Lesson complete! You played a trick using the real Lanterns engine.',
  },
  de: {
    title: 'Lanterns: Solo-Übung',
    lessonTitle: 'Lanterns lernen',
    back: 'Spieleregal',
    lang: 'Sprache',
    intro: 'Erfülle 3 offene Missionen mit zwei lokalen Bots. Ohne Netzwerk und ohne Speicherung.',
    lessonIntro: 'Spiele eine erlaubte Karte, um den ersten Stich zu eröffnen.',
    lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Lanterns-Engine gespielt.',
  },
  vi: {
    title: 'Lanterns: Luyện tập một mình',
    lessonTitle: 'Học chơi Lanterns',
    back: 'Kệ trò chơi',
    lang: 'Ngôn ngữ',
    intro: 'Phối hợp hoàn thành 3 nhiệm vụ đèn lồng với hai máy. Không gọi mạng và không lưu dữ liệu.',
    lessonIntro: 'Đánh một lá bài hợp lệ để mở lượt đầu tiên và xem luật theo chất.',
    lessonDone: 'Hoàn thành bài học! Bạn đã đánh lượt bằng engine Lanterns thật.',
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

export function LanternsPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 25));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
    return advanceBots(applyAction(curr, LEARNER, action), difficulty);
  });
  return <main className="lt" lang={locale}>
    <header className="lt-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label>
    </header>
    <div style={{ maxWidth: 980, margin: '0 auto 10px' }}><p>{t.intro}</p><PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} /></div>
    <LanternsBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => setGame(createGame(seats, game.seed + 5))} />
  </main>;
}

export function LanternsTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 11));
  const [done, setDone] = useState(false);
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
    const next = advanceBots(applyAction(curr, LEARNER, action), 'casual');
    setDone(true);
    return next;
  });
  return <main className="lt" lang={locale}>
    <header className="lt-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label>
    </header>
    <div style={{ maxWidth: 980, margin: '0 auto 10px' }}><p role="status">{done ? t.lessonDone : t.lessonIntro}</p></div>
    <LanternsBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => { setDone(false); setGame(createGame(seats, 11)); }} />
  </main>;
}
