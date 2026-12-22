import { useEffect, useReducer, useRef, useState } from 'react';
import { board, economy, type Action, type TradeSide } from '@opentaverns/saigon-grid/client';
import type { RulesLocale } from '../Rules';
import { gridPracticeReducer, gridPracticeView, learner, opponent, startGridPractice } from './saigon-grid-practice-model';
import { gridPracticeText, ledgerReasons, spaceNames } from './saigon-grid-practice-text';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';
import './saigon-grid-tutorial.css';

const nextSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;

export default function SaigonGridPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [state, dispatch] = useReducer(gridPracticeReducer, 0, () => startGridPractice(nextSeed()));
  const [reset, setReset] = useState(false);
  const decision = useRef<HTMLHeadingElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const { view, actor, self, purchase, trade, incoming, acceptTrade, review, reviewAffordable, management, holdings } = gridPracticeView(state);
  const t = gridPracticeText[locale];
  const title = view.winner ? t.result : actor === opponent ? t.botTurn : view.auction ? t.auction
    : incoming ? t.offer : purchase ? t.purchase : view.debt ? t.debt : management ? t.manage : t.rollPrompt;
  useEffect(() => { if (state.game.revision > 0 || state.attempt > 0) decision.current?.focus(); }, [actor, state.attempt, state.game.revision, title]);
  useEffect(() => { if (reset) keep.current?.focus(); }, [reset]);
  function move(action: Action) { dispatch({ type: 'move', action, revision: view.revision, attempt: state.attempt }); }
  function advance() { dispatch({ type: 'opponent', revision: view.revision, attempt: state.attempt, difficulty }); }
  const position = (i: number) => t.special[spaceNames.indexOf(board[i]!.name)] ?? board[i]!.name;
  const name = (id: string | null) => id === learner ? t.you : id === opponent ? t.bot : t.unowned;
  const side = (s: TradeSide) => [s.credits + ' · ' + t.credits, ...s.assets.map(position)].join(' / ');
  const actionLabels = { DEVELOP: t.develop, SELL_DEVELOPMENT: t.sell, TAKE_LOAN: t.loan, REPAY_LOAN: t.repay };
  const botHoldings = view.holdings.filter(h => h.owner === opponent && !h.development);

  return <main className="sg-lesson sg-practice" lang={locale}>
    <header><a href="/#collection">← {t.exit}</a><label>{t.language} <select value={locale} onChange={e => setLocale(e.target.value as RulesLocale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
    </select></label></header>
    <article>
      <p className="sgl-kicker">{t.practice}</p><h1>Saigon Grid</h1><p>{t.intro}</p>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
      <div className="sgp-standings" aria-label={t.standings} role="group">
        {view.players.map(p => <div key={p.id}><strong>{name(p.id)}</strong><span>{p.credits} · {t.credits}</span>
          <span>{t.position}: {position(p.position)}</span>{p.eliminated && <span>{t.eliminated}</span>}</div>)}
      </div>
      <section className="sgp-decision" aria-labelledby="sgp-decision">
        <p className="sgl-kicker">{t.turn} {view.turn}{view.dice ? ' · ' + t.dice + ': ' + view.dice.join(' + ') : ''}</p>
        <h2 id="sgp-decision" tabIndex={-1} ref={decision}>{title}</h2>
        {state.error && <p role="alert">{t.error}</p>}
        {view.auction && <p>{position(view.auction.asset)} · {t.leading}: {view.auction.leader ? name(view.auction.leader) + ' (' + view.auction.bid + ')' : t.noBid}</p>}
        {view.winner ? <p>{view.winner === learner ? t.won : t.lost}</p>
          : actor === opponent ? <button onClick={advance}>{t.advance}</button>
          : view.auction ? <>
            <p>{t.minimum}: {view.auction.minimum} · {t.maximum}: {self.credits}</p>
            {self.credits >= view.auction.minimum && <form className="sgp-form" key={view.revision} onSubmit={e => {
              e.preventDefault();
              move({ type: 'BID', amount: Number(new FormData(e.currentTarget).get('bid')), revision: view.auction!.revision });
            }}>
              <label>{t.amount}<input name="bid" type="number" min={view.auction.minimum} max={self.credits} defaultValue={view.auction.minimum} required /></label>
              <button>{t.bid}</button>
            </form>}
            <button onClick={() => move({ type: 'WITHDRAW', revision: view.auction!.revision })}>{t.withdraw}</button>
          </> : incoming ? <>
            <p>{t.gives}: {side(incoming.give)}<br/>{t.asks}: {side(incoming.receive)}</p>
            <div className="sgl-actions">
              {acceptTrade && <button onClick={() => move({ type: 'ACCEPT_TRADE', trade: incoming.id, revision: incoming.revision })}>{t.accept}</button>}
              <button onClick={() => move({ type: 'REJECT_TRADE', trade: incoming.id })}>{t.reject}</button>
            </div>
          </> : purchase ? <>
            <p>{position(purchase.id)} · {purchase.price} {t.credits}</p>
            <div className="sgl-actions">
              {self.credits >= purchase.price! && <button onClick={() => move({ type: 'PURCHASE' })}>{t.buy}</button>}
              <button onClick={() => move({ type: 'DECLINE' })}>{t.auction}</button>
            </div>
          </> : management ? (view.debt ? <>
            <p>{view.debt.amount} · {t.credits}</p>
            {holdings.some(h => h.actions.length > 0) && <p>{t.debtHint}</p>}
            <button onClick={() => move({ type: 'DECLARE_INSOLVENT' })}>{t.insolvent}</button>
          </> : <button onClick={() => move({ type: 'END_TURN' })}>{t.end}</button>)
          : <div className="sgl-actions">
            <button onClick={() => move({ type: 'ROLL' })}>{t.roll}</button>
            {review && reviewAffordable && <button onClick={() => move({ type: 'PAY_REVIEW' })}>{t.review} ({economy.reviewExitFee})</button>}
            {review && self.reviewPasses > 0 && <button onClick={() => move({ type: 'USE_REVIEW_PASS' })}>{t.permit}</button>}
          </div>}
      </section>
      {management && view.phase === 'MAIN_ACTION' && !trade && self.credits > 0 && botHoldings.length > 0 &&
        <details><summary>{t.propose}</summary><form className="sgp-form" key={view.revision} onSubmit={e => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget), asset = Number(fields.get('asset'));
          if (botHoldings.some(h => h.space === asset)) move({ type: 'PROPOSE_TRADE', to: opponent,
            give: { credits: Number(fields.get('amount')), assets: [] }, receive: { credits: 0, assets: [asset] } });
        }}><label>{t.property}<select name="asset">{botHoldings.map(h => <option key={h.space} value={h.space}>{position(h.space)}</option>)}</select></label>
          <label>{t.amount}<input name="amount" type="number" min="1" max={self.credits} defaultValue="1" required /></label>
          <button>{t.send}</button></form></details>}
      <details open={view.phase === 'DEBT_RESOLUTION' && actor === learner ? true : undefined}><summary>{t.owned} ({holdings.length})</summary>
        {holdings.length === 0 ? <p>{t.none}</p> : <ul>{holdings.map(h => <li key={h.space}>
          <strong>{position(h.space)}</strong> · {h.loan ? t.underLoan : t.level + ': ' + h.development}
          {h.actions.length > 0 && <div className="sgl-actions">{h.actions.map(type => <button key={type} onClick={() => move({ type, asset: h.space })}>{actionLabels[type]}</button>)}</div>}
        </li>)}</ul>}
      </details>
      <details><summary>{t.board}</summary><ul>{view.holdings.map(h => <li key={h.space}>{position(h.space)} · {name(h.owner)}</li>)}</ul></details>
      <details><summary>{t.activity}</summary>{view.ledger.length === 0 ? <p>{t.none}</p> : <ul>
        {view.ledger.slice(-8).reverse().map(entry => <li key={entry.id}>
          {t.ledger[ledgerReasons.indexOf(entry.reason)] ?? t.ledger[12]}: {entry.amount}
          {entry.payer && ' · ' + name(entry.payer) + ' →'}{entry.recipient && ' ' + name(entry.recipient)}
          {entry.asset !== undefined && ' · ' + position(entry.asset)}
        </li>)}</ul>}</details>
      <footer>
        {reset ? <><p>{t.confirm}</p><div className="sgl-actions">
          <button ref={keep} onClick={() => { setReset(false); requestAnimationFrame(() => resetButton.current?.focus()); }}>{t.cancel}</button>
          <button onClick={() => { setReset(false); dispatch({ type: 'restart', seed: nextSeed() }); }}>{t.reset}</button>
        </div></> : <button ref={resetButton} onClick={() => view.winner ? dispatch({ type: 'restart', seed: nextSeed() }) : setReset(true)}>{t.reset}</button>}
      </footer>
    </article>
  </main>;
}
