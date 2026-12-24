import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/ironbridge';
import { IronbridgeBoard } from '../Ironbridge';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you', BOT = 'sapper-1';
const seats = [{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Sappers Bot' }];
const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Ironbridge solo practice', lessonTitle: 'Learn Ironbridge', back: 'Game shelf', lang: 'Language', intro: 'Lead the Vanguard against local Sappers. Zero network calls and zero saved data.', lessonIntro: 'Deploy one faction card onto any bridge span to start the duel.', lessonDone: 'Lesson complete! You clashed on the bridge using the real Ironbridge engine.' },
  de: { title: 'Ironbridge: Solo-Übung', lessonTitle: 'Ironbridge lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Führe die Vorhut gegen lokale Pioniere. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Spiele eine Karte auf ein Brückenfeld, um das Duell zu eröffnen.', lessonDone: 'Lektion abgeschlossen! Du hast mit der echten Ironbridge-Engine gespielt.' },
  vi: { title: 'Ironbridge: Luyện tập một mình', lessonTitle: 'Học chơi Ironbridge', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Chỉ huy Tiên phong đấu Công binh máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Đánh một lá bài lên một nhịp cầu để mở đầu trận đấu.', lessonDone: 'Hoàn thành bài học! Bạn đã giao tranh bằng engine Ironbridge thật.' },
};

export function IronbridgePractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 15));
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
    let next = applyAction(curr, LEARNER, action);
    if (next.phase === 'PLAY' && next.active === BOT) {
      const m = nextBotAction(project(next, BOT), difficulty);
      if (m) next = applyAction(next, BOT, m);
    }
    return next;
  });
  return <main className="ib" lang={locale}>
    <header className="ib-head"><div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 900, margin: '0 auto 10px' }}><p>{t.intro}</p><PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} /></div>
    <IronbridgeBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => setGame(createGame(seats, game.seed + 3))} />
  </main>;
}

export function IronbridgeTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 7));
  const [done, setDone] = useState(false);
  const t = copy[locale];
  const act = (action: Action) => setGame(curr => {
    if (curr.phase !== 'PLAY' || curr.active !== LEARNER) return curr;
    let next = applyAction(curr, LEARNER, action);
    if (next.phase === 'PLAY' && next.active === BOT) {
      const m = nextBotAction(project(next, BOT), 'casual');
      if (m) next = applyAction(next, BOT, m);
    }
    setDone(true);
    return next;
  });
  return <main className="ib" lang={locale}>
    <header className="ib-head"><div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div><label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <div style={{ maxWidth: 900, margin: '0 auto 10px' }}><p role="status">{done ? t.lessonDone : t.lessonIntro}</p></div>
    <IronbridgeBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale} rematch={() => { setDone(false); setGame(createGame(seats, 7)); }} />
  </main>;
}
