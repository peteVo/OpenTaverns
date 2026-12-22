import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/gilded-bid';
import { GildedBidBoard } from '../GildedBid';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT_A = 'patron-1';
const BOT_B = 'patron-2';

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string }> = {
  en: { title: 'Gilded Bid solo practice', lessonTitle: 'Learn Gilded Bid', back: 'Game shelf', lang: 'Language', intro: 'Bid blindly against two local patrons. Zero network calls and zero saved data.', lessonIntro: 'Lock a sealed bid to resolve Lot 1 against two rival patrons. Tied top bids cancel!', lessonDone: 'Lesson complete! You resolved a sealed unique-bid auction using the real engine.' },
  de: { title: 'Gilded Bid: Solo-Übung', lessonTitle: 'Gilded Bid lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Biete verdeckt gegen zwei lokale Sammler. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Gib ein verdecktes Gebot für Los 1 ab. Gleiche Höchstgebote verfallen!', lessonDone: 'Lektion abgeschlossen! Du hast eine verdeckte Auktion mit der echten Engine gespielt.' },
  vi: { title: 'Gilded Bid: Luyện tập một mình', lessonTitle: 'Học chơi Gilded Bid', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Đấu giá kín với hai nhà sưu tập máy. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Khóa một mức giá kín cho Lô 1. Mức giá cao trùng nhau sẽ tự hủy!', lessonDone: 'Hoàn thành bài học! Bạn đã đấu giá bằng engine Gilded Bid thật.' },
};

const seats = [
  { id: LEARNER, name: 'You' },
  { id: BOT_A, name: 'Patron I' },
  { id: BOT_B, name: 'Patron II' },
];

export function GildedBidPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame(seats, 42));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'BID') return curr;
      let next = applyAction(curr, LEARNER, action);
      for (const botId of [BOT_A, BOT_B]) {
        const move = nextBotAction(project(next, botId), difficulty);
        if (move) next = applyAction(next, botId, move);
      }
      return next;
    });
  };

  return <main className="gb" lang={locale}>
    <header className="gb-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 860, margin: '0 auto 10px' }}>
      <p>{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    </div>
    <GildedBidBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => setGame(createGame(seats, game.seed + 1))} />
  </main>;
}

export function GildedBidTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame(seats, 7));
  const [done, setDone] = useState(false);
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'BID') return curr;
      let next = applyAction(curr, LEARNER, action);
      for (const botId of [BOT_A, BOT_B]) {
        const move = nextBotAction(project(next, botId), 'casual');
        if (move) next = applyAction(next, botId, move);
      }
      setDone(true);
      return next;
    });
  };

  return <main className="gb" lang={locale}>
    <header className="gb-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 860, margin: '0 auto 10px' }}>
      <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    </div>
    <GildedBidBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => { setDone(false); setGame(createGame(seats, 7)); }} />
  </main>;
}
