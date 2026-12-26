import { isConnected, railColors, routeDefs, type Action, type CityId, type RailColor, type View } from '@opentaverns/railwright/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { railwrightText } from './railwright-text';
import './railwright.css';

const coords: Record<CityId, [number, number]> = {
  alder: [40, 45], bram: [145, 32], cove: [88, 120], dune: [265, 32], elm: [195, 95],
  firth: [145, 162], glen: [320, 82], haven: [285, 148], iron: [410, 92], jade: [460, 155],
};
const strokes: Record<RailColor, string> = { red: '#b43c35', blue: '#2d629c', gold: '#b3801b', green: '#2f724d' };

export function RailwrightBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = railwrightText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const ownRoutes = own ? game.players.find(p => p.id === own.id)?.claimedRoutes ?? [] : [];
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');

  return <section className="rw-board">
    <div className="rw-status">
      <strong>{t.round} {game.round} / {game.maxRounds} · {t.turn}: {activeName} · {t.deck}: {game.deckCount}</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="rw-error" role="alert">{error}</p>}
    {over && <div className="rw-outcome">
      <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
      {isHost && rematch && <button type="button" className="rw-btn-primary" onClick={rematch}>{t.playAgain}</button>}
    </div>}

    <svg className="rw-map-svg" viewBox="0 0 500 190" role="img" aria-label={t.routesLabel}>
      {routeDefs.map(r => {
        const [x1, y1] = coords[r.a], [x2, y2] = coords[r.b];
        const claimed = game.owners[r.id] !== null;
        return <line key={r.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={strokes[r.color]}
          strokeWidth={claimed ? 6 : 3} strokeDasharray={claimed ? undefined : '6 4'} opacity={claimed ? 1 : 0.7} />;
      })}
      {(Object.keys(coords) as CityId[]).map(city => {
        const [x, y] = coords[city];
        return <g key={city}>
          <circle cx={x} cy={y} r={6} fill="var(--rw-card)" stroke="var(--rw-ink)" strokeWidth={2} />
          <text x={x} y={y - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--rw-ink)">{t.cities[city]}</text>
        </g>;
      })}
    </svg>

    {own ? <>
      <section className="rw-panel" aria-label={t.handLabel}>
        <h2>{t.handLabel}</h2>
        <div className="rw-hand">
          {railColors.map(c => <span key={c} className="rw-chip" data-color={c}>{t.colors[c]}: {own.hand[c]}</span>)}
        </div>
        {myTurn ? <button type="button" className="rw-btn-primary" onClick={() => { playCue('card'); send({ type: 'DRAW', revision: game.revision }); }}>{t.drawBtn}</button> : !over ? <p className="rw-muted">{t.waiting}</p> : null}
      </section>
      <section className="rw-panel" aria-label={t.contractsLabel}>
        <h2>{t.contractsLabel}</h2>
        <div className="rw-contracts">
          {own.contracts.map(c => {
            const ok = isConnected(ownRoutes, c.from, c.to);
            return <span key={c.id} className="rw-chip">{t.cities[c.from]} ↔ {t.cities[c.to]} (+{c.bonus}) · {ok ? t.connected : t.pending}</span>;
          })}
        </div>
      </section>
    </> : <p className="rw-muted">{t.spectator}</p>}

    <section className="rw-panel" aria-label={t.routesLabel}>
      <h2>{t.routesLabel}</h2>
      <div className="rw-routes">
        {routeDefs.map(r => {
          const ownerId = game.owners[r.id];
          const ownerName = ownerId ? game.players.find(p => p.id === ownerId)?.name ?? ownerId : null;
          const canClaim = myTurn && !ownerId && !!own && own.hand[r.color] >= r.length;
          return <div key={r.id} className="rw-route" data-color={r.color}>
            <strong>{t.cities[r.a]} – {t.cities[r.b]}</strong>
            <span className="rw-muted">{t.colors[r.color]} × {r.length}</span>
            {ownerName ? <span>{t.claimedBy}: <strong>{ownerName}</strong></span> : (
              <button type="button" className="rw-btn" disabled={!canClaim} onClick={() => { playCue('click'); send({ type: 'CLAIM_ROUTE', routeId: r.id, revision: game.revision }); }}>{t.claim}</button>
            )}
          </div>;
        })}
      </div>
    </section>

    <section className="rw-panel rw-standings" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => <li key={p.id}>
          <span><strong>{p.name}</strong> · {p.claimedCount} {t.routesLabel.toLowerCase()} · {p.cardCount} cards</span>
          <strong>{p.score} {t.pts}</strong>
        </li>)}
      </ul>
    </section>
  </section>;
}

export default function Railwright({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void; rematch: () => void; error: string;
}) {
  const preferences = useClubPreferences();
  const t = railwrightText[preferences.uiLocale];
  return <main className="rw" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="rw-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><path d="M5 17l3-9h8l3 9M3 20h18M7 13h10"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="railwright" locale={preferences.uiLocale} className="rw-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? <RailwrightBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
