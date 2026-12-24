import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/marketbell';
import { MarketbellBoard } from '../Marketbell';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you', BOT_A = 'trader-1', BOT_B = 'trader-2';
const seats = [{ id: LEARNER, name: 'You' }, { id: BOT_A, name: 'Trader I' }, { id: BOT_B, name: 'Trader II' }];
const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Marketbell solo practice', lessonTitle: 'Learn Marketbell', back: 'Game shelf', lang: 'Language', intro: 'Trade against two local brokers. Zero network calls and zero saved data.', lessonIntro: 'Lock one sealed order to execute Round 1 with two rival brokers.', lessonDone: 'Lesson complete! You executed a sealed market round using the real Marketbell engine.' },
  de: { title: 'Marketbell: Solo-Übung', lessonTitle: 'Marketbell lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Handle gegen zwei lokale Händler. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Gib einen verdeckten Auftrag für Runde 1 ab.', lessonDone: 'Lektion abgeschlossen! Du hast eine Handelsrunde mit der echten Engine gespielt.' },
  vi: { title: 'Marketbell: Luyện tập một mình', lessonTitle: 'Học chơi Marketbell', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Giao dịch với hai thương nhân máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Khóa một lệnh kín để khớp vòng 1 cùng hai đối thủ.', lessonDone: 'Hoàn thành bài học! Bạn đã giao dịch bằng engine Marketbell thật.' },
};

export function MarketbellPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 21));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'ORDER') return curr;
    let next = applyAction(curr, LEARNER, action);
    for (const botId of [BOT_A, BOT_B]) {
      const m = nextBotAction(project(next, botId), difficulty);
      if (m) next = applyAction(next, botId, m);
    }
    return next;
  });
  return <main className="mk" lang={locale}>
    <header className="mk-head"><div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 900, margin: '0 auto 10px' }}><p>{t.intro}</p><PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} /></div>
    <MarketbellBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => setGame(createGame(seats, game.seed + 3))} />
  </main>;
}

export function MarketbellTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 7));
  const [done, setDone] = useState(false);
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'ORDER') return curr;
    let next = applyAction(curr, LEARNER, action);
    for (const botId of [BOT_A, BOT_B]) {
      const m = nextBotAction(project(next, botId), 'casual');
      if (m) next = applyAction(next, botId, m);
    }
    setDone(true);
    return next;
  });
  return <main className="mk" lang={locale}>
    <header className="mk-head"><div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 900, margin: '0 auto 10px' }}><p role="status">{done ? t.lessonDone : t.lessonIntro}</p></div>
    <MarketbellBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => { setDone(false); setGame(createGame(seats, 7)); }} />
  </main>;
}
