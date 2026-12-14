import { useEffect, useReducer, useRef, useState } from 'react';
import type { RulesLocale } from '../Rules';
import { createSaigonTutorial, saigonReducer, saigonView } from './saigon-grid-model';
import './saigon-grid-tutorial.css';

const words = {
  en: { exit: 'Back to Game Shelf', lang: 'Language', label: 'Practice deed', title: 'Buy your first street', start: 'Roll to move. The city collects upkeep before you can buy a street.', landed: 'Compare the asking price with your remaining credits. Buy the street to put the deed in your name.', owned: 'The deed is yours. End your turn so the guide can roll.', guide: 'In this lesson, the guide lands on your street after rolling. The guide pays you a usage fee, separate from city upkeep.', end: 'End your turn', guideRoll: 'Roll for the guide', guideDice: 'Guide’s dice', fee: 'Usage fee received', done: 'You collected a usage fee', skipTitle: 'Lesson skipped', roll: 'Roll the dice', buy: 'Buy this street', retry: 'Try again', skip: 'Skip lesson', wallet: 'Your credits', upkeep: 'City upkeep', price: 'Asking price', paid: 'Purchase paid', exchange: 'Central Exchange', dice: 'Dice', private: 'Practice only. No live table or score.', ledger: 'Transaction slip' },
  de: { exit: 'Zurück zum Spieleregal', lang: 'Sprache', label: 'Übungsurkunde', title: 'Kaufe deine erste Straße', start: 'Würfle, um zu ziehen. Vor dem Straßenkauf zieht die Stadt die Unterhaltskosten ab.', landed: 'Vergleiche den Preis mit deinem Guthaben. Kaufe die Straße, um die Urkunde zu erhalten.', owned: 'Die Urkunde gehört dir. Beende deinen Zug, damit die Begleitung würfeln kann.', guide: 'In dieser Lektion landet die Begleitung nach dem Wurf auf deiner Straße. Sie zahlt dir eine Nutzungsgebühr, getrennt vom Stadtunterhalt.', end: 'Zug beenden', guideRoll: 'Für die Begleitung würfeln', guideDice: 'Würfel der Begleitung', fee: 'Erhaltene Nutzungsgebühr', done: 'Du hast eine Nutzungsgebühr erhalten', skipTitle: 'Lektion übersprungen', roll: 'Würfeln', buy: 'Diese Straße kaufen', retry: 'Noch einmal', skip: 'Lektion überspringen', wallet: 'Dein Guthaben', upkeep: 'Stadtunterhalt', price: 'Kaufpreis', paid: 'Kauf bezahlt', exchange: 'Zentrale Börse', dice: 'Würfel', private: 'Nur zur Übung. Kein Live-Tisch, keine Wertung.', ledger: 'Zahlungsbeleg' },
  vi: { exit: 'Về kệ trò chơi', lang: 'Ngôn ngữ', label: 'Giấy sở hữu mẫu', title: 'Mua con phố đầu tiên', start: 'Gieo xúc xắc để di chuyển. Thành phố thu phí duy trì trước khi bạn có thể mua phố.', landed: 'So sánh giá bán với số dư của bạn. Mua con phố để đứng tên trên giấy sở hữu.', owned: 'Con phố đã thuộc về bạn. Kết thúc lượt để người hướng dẫn gieo xúc xắc.', guide: 'Trong bài này, sau khi gieo xúc xắc, người hướng dẫn đến đúng con phố của bạn và trả phí sử dụng. Phí này khác với phí duy trì thành phố.', end: 'Kết thúc lượt', guideRoll: 'Gieo cho người hướng dẫn', guideDice: 'Xúc xắc của người hướng dẫn', fee: 'Phí sử dụng nhận được', done: 'Bạn đã nhận phí sử dụng', skipTitle: 'Đã bỏ qua bài học', roll: 'Gieo xúc xắc', buy: 'Mua con phố này', retry: 'Thử lại', skip: 'Bỏ qua bài học', wallet: 'Số dư của bạn', upkeep: 'Phí duy trì', price: 'Giá bán', paid: 'Đã thanh toán', exchange: 'Sàn giao dịch trung tâm', dice: 'Xúc xắc', private: 'Chỉ luyện tập. Không mở bàn thật hay ghi điểm.', ledger: 'Phiếu giao dịch' },
};

const auctionWords = {
  en: {
    open:'Start an auction instead', bid:'Place a bid', guideBid:'Let the guide bid', raise:'Raise your bid',
    withdraw:'Withdraw', guideWithdraw:'Let the guide withdraw', minimum:'Next minimum bid', highest:'Leading bid',
    you:'You', guide:'Guide', noBid:'None', won:'You won the auction', lost:'The guide won the auction',
    paid:'Paid by the winner',
    start:'Bid the minimum to enter the auction instead of paying the asking price.',
    wait:'You lead for now. Only the winner pays, and only when the auction closes.',
    choice:'The guide outbid you. Raise to the new minimum or withdraw to keep your credits.',
    close:'You lead again. In this practice round, the guide withdraws and the auction settles.',
    wonCopy:'You paid your winning bid, not the asking price. The deed is now yours.',
    lostCopy:'The guide gets the deed. Withdrawing cost you nothing.',
  },
  de: {
    open:'Stattdessen versteigern', bid:'Gebot abgeben', guideBid:'Begleitung bieten lassen', raise:'Gebot erhöhen',
    withdraw:'Aussteigen', guideWithdraw:'Begleitung aussteigen lassen', minimum:'Nächstes Mindestgebot', highest:'Höchstgebot',
    you:'Du', guide:'Begleitung', noBid:'Keins', won:'Du hast die Auktion gewonnen', lost:'Die Begleitung hat die Auktion gewonnen',
    paid:'Vom Gewinner bezahlt',
    start:'Biete den Mindestbetrag, um an der Auktion teilzunehmen, statt den Kaufpreis zu zahlen.',
    wait:'Du führst vorerst. Nur wer gewinnt, zahlt bei Auktionsende.',
    choice:'Die Begleitung hat dich überboten. Biete den neuen Mindestbetrag oder steige aus und behalte dein Guthaben.',
    close:'Du führst wieder. In dieser Übungsrunde steigt die Begleitung aus und die Auktion endet.',
    wonCopy:'Du hast dein Höchstgebot bezahlt, nicht den ursprünglichen Kaufpreis. Die Urkunde gehört jetzt dir.',
    lostCopy:'Die Begleitung erhält die Urkunde. Dein Ausstieg hat dich nichts gekostet.',
  },
  vi: {
    open:'Mở đấu giá thay vì mua', bid:'Đặt giá', guideBid:'Để người hướng dẫn trả giá', raise:'Nâng giá',
    withdraw:'Rút lui', guideWithdraw:'Để người hướng dẫn rút lui', minimum:'Giá tối thiểu tiếp theo', highest:'Giá dẫn đầu',
    you:'Bạn', guide:'Người hướng dẫn', noBid:'Chưa có', won:'Bạn đã thắng đấu giá', lost:'Người hướng dẫn đã thắng đấu giá',
    paid:'Người thắng thanh toán',
    start:'Hãy đặt mức giá tối thiểu để tham gia đấu giá thay vì trả giá bán.',
    wait:'Bạn đang dẫn đầu. Chỉ khi đấu giá kết thúc, người thắng mới phải trả tiền.',
    choice:'Người hướng dẫn đã trả giá cao hơn. Hãy nâng lên mức tối thiểu mới hoặc rút lui để giữ nguyên số dư.',
    close:'Bạn lại dẫn đầu. Trong lượt tập này, người hướng dẫn rút lui và phiên đấu giá kết thúc.',
    wonCopy:'Bạn thanh toán theo giá trúng đấu giá, không phải giá bán ban đầu. Phố giờ thuộc về bạn.',
    lostCopy:'Người hướng dẫn nhận phố. Bạn không mất tiền khi rút lui.',
  },
};

export default function SaigonGridTutorial({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState(initialLocale);
  const [state, dispatch] = useReducer(saigonReducer, 0, createSaigonTutorial);
  const v = saigonView(state), t = words[locale], a = auctionWords[locale];
  const result = useRef<HTMLHeadingElement>(null), action = useRef<HTMLButtonElement>(null);
  const step = v.step;
  const playing = step !== 'complete' && step !== 'auctionComplete' && step !== 'skipped';
  const prompt = { roll: t.start, purchase: t.landed, end: t.owned, guide: t.guide, bid:a.start, guideBid:a.wait, raise:a.choice, guideWithdraw:a.close };
  const control = { roll: t.roll, purchase: t.buy, end: t.end, guide: t.guideRoll, bid:a.bid, guideBid:a.guideBid, raise:a.raise, guideWithdraw:a.guideWithdraw };
  useEffect(() => {
    if (!playing) result.current?.focus();
    else if (v.attempt || v.step !== 'roll') action.current?.focus();
  }, [playing, v.step, v.attempt]);
  return <main className="sg-lesson" lang={locale}>
    <header><a href="/#collection">← {t.exit}</a><label>{t.lang} <select value={locale} onChange={e => setLocale(e.target.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
    <article>
      <p className="sgl-kicker">Saigon Grid · {t.label}</p>
      <h1>{t.title}</h1>
      <div className="sgl-map" aria-hidden="true"><svg viewBox="0 0 400 56" preserveAspectRatio="none"><path d="M-5 40H113L145 13H260L294 40H405M75 0v56m102-56v56m157-56v56" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="75" cy="40" r="6"/><rect x="254" y="7" width="12" height="12"/></svg></div>
      <section aria-label={t.ledger}><p className="sgl-kicker">{t.ledger}</p><h2>{v.street ?? t.exchange}</h2>
      <dl><div><dt>{t.wallet}</dt><dd>{v.balance}</dd></div>{v.dice && <><div><dt>{t.dice}</dt><dd>{v.dice.join(' + ')}</dd></div><div><dt>{t.upkeep}</dt><dd>−{v.upkeep}</dd></div><div><dt>{v.paid ? t.paid : t.price}</dt><dd>{v.paid ? '−' + v.paid : v.price}</dd></div></>}{v.guideDice && <><div><dt>{t.guideDice}</dt><dd>{v.guideDice.join(' + ')}</dd></div><div><dt>{t.fee}</dt><dd>+{v.fee}</dd></div></>}
      {v.auction&&<><div><dt>{a.highest}{v.auction.leader && ' · '+(v.auction.leader==='you'?a.you:a.guide)}</dt><dd>{v.auction.leader?v.auction.bid:a.noBid}</dd></div>
        {step!=='guideWithdraw'&&<div><dt>{a.minimum}</dt><dd>{v.auction.minimum}</dd></div>}</>}
      {v.auctionResult&&<div><dt>{a.paid}</dt><dd>{v.auctionResult.amount}</dd></div>}</dl></section>
      {playing ? <><p>{prompt[step]}</p><div className="sgl-actions"><button ref={action} onClick={() => dispatch({ type: step, revision: v.revision, attempt: v.attempt })}>{control[step]}</button>
        {step==='purchase'&&<button onClick={()=>dispatch({type:'auction',revision:v.revision,attempt:v.attempt})}>{a.open}</button>}
        {step==='raise'&&<button onClick={()=>dispatch({type:'withdraw',revision:v.revision,attempt:v.attempt})}>{a.withdraw}</button>}
        <button onClick={() => dispatch({ type: 'skip' })}>{t.skip}</button></div></> : <><h2 tabIndex={-1} ref={result}>{v.step === 'complete' ? t.done : v.auctionResult ? v.auctionResult.won ? a.won : a.lost : t.skipTitle}</h2>{v.auctionResult&&<p>{v.auctionResult.won?a.wonCopy:a.lostCopy}</p>}<button onClick={() => dispatch({ type: 'retry' })}>{t.retry}</button></>}
      <footer>{t.private}</footer>
    </article>
  </main>;
}
