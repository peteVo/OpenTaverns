import { useState } from 'react';
import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/watchtower';
import { WatchtowerBoard } from '../Watchtower';
import type { RulesLocale } from '../Rules';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const LEARNER = 'you';
const BOT = 'warden';

const copy: Record<RulesLocale, { title: string; lessonTitle: string; back: string; lang: string; intro: string; lessonIntro: string; lessonDone: string; restart: string }> = {
  en: { title: 'Watchtower solo practice', lessonTitle: 'Learn Watchtower', back: 'Game shelf', lang: 'Language', intro: 'Hold the bastion for 8 watches with a local ally bot. Zero network calls and zero saved data.', lessonIntro: 'Play one duty card onto any section to reinforce it before the night threat strikes.', lessonDone: 'Lesson complete! You fortified the bastion using the real Watchtower engine.', restart: 'New watch' },
  de: { title: 'Watchtower: Solo-Übung', lessonTitle: 'Watchtower lernen', back: 'Spieleregal', lang: 'Sprache', intro: 'Haltet die Festung 8 Wachen lang mit einem lokalen Bot. Ohne Netzwerk und ohne Speicherung.', lessonIntro: 'Spiele eine Pflichtkarte auf einen Abschnitt, bevor die Bedrohung zuschlägt.', lessonDone: 'Lektion abgeschlossen! Du hast die Festung mit der echten Engine verstärkt.', restart: 'Neue Wache' },
  vi: { title: 'Watchtower: Luyện tập một mình', lessonTitle: 'Học chơi Watchtower', back: 'Kệ trò chơi', lang: 'Ngôn ngữ', intro: 'Giữ pháo đài qua 8 canh đêm cùng máy đồng đội. Không gọi mạng và không lưu dữ liệu.', lessonIntro: 'Đánh một thẻ nhiệm vụ vào bất kỳ khu vực nào để gia cố trước đợt tấn công.', lessonDone: 'Hoàn thành bài học! Bạn đã gia cố bằng engine Watchtower thật.', restart: 'Canh mới' },
};

export function WatchtowerPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [game, setGame] = useState<Game>(() => createGame([{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Warden Bot' }], 42));
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.active !== LEARNER || action.revision !== curr.revision) return curr;
      let next = applyAction(curr, LEARNER, action);
      while (next.phase === 'DEFEND' && next.active === BOT) {
        const move = nextBotAction(project(next, BOT), difficulty);
        if (!move) break;
        next = applyAction(next, BOT, move);
      }
      return next;
    });
  };

  return <main className="wt" lang={locale}>
    <header className="wt-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.title}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 980, margin: '0 auto 10px' }}>
      <p>{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
    </div>
    <WatchtowerBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => setGame(createGame([{ id: LEARNER, name: 'You' }, { id: BOT, name: 'Warden Bot' }], game.seed + 1))} />
  </main>;
}

export function WatchtowerTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [game, setGame] = useState<Game>(() => createGame([{ id: LEARNER, name: 'You' }], 7));
  const [done, setDone] = useState(false);
  const t = copy[locale];

  const act = (action: Action) => {
    setGame(curr => {
      if (curr.phase !== 'DEFEND' || action.revision !== curr.revision) return curr;
      const next = applyAction(curr, LEARNER, action);
      if (action.type === 'PLAY_CARD') setDone(true);
      return next;
    });
  };

  return <main className="wt" lang={locale}>
    <header className="wt-head">
      <div><a href="/#collection">{t.back}</a><h1>{t.lessonTitle}</h1></div>
      <label>{t.lang} <select aria-label={t.lang} value={locale} onChange={e => setLocale(e.currentTarget.value as RulesLocale)}>
        <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
      </select></label>
    </header>
    <div style={{ maxWidth: 980, margin: '0 auto 10px' }}>
      <p role="status">{done ? t.lessonDone : t.lessonIntro}</p>
    </div>
    <WatchtowerBoard game={project(game, LEARNER)} selfId={LEARNER} send={act} isHost={true} locale={locale}
      rematch={() => { setDone(false); setGame(createGame([{ id: LEARNER, name: 'You' }], 7)); }} />
  </main>;
}
