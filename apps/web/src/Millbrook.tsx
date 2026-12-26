import { useState } from 'react';
import { canAfford, slotIds, type Action, type Resources, type SlotId, type View } from '@opentaverns/millbrook/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { RulesButton } from './Rules';
import type { SupportedLocale } from './i18n/registry';
import { playCue } from './sound';
import { millbrookText } from './millbrook-text';
import './millbrook.css';

function previewResources(base: Resources, slot: SlotId): Resources {
  const r = { ...base };
  if (slot === 'forest') r.wood += 2;
  else if (slot === 'quarry') r.stone += 2;
  else if (slot === 'granary') r.grain += 2;
  else if (slot === 'market') { r.coin += 2; r.grain += 1; }
  else if (slot === 'guildhall') { r.wood++; r.stone++; r.coin++; }
  else if (slot === 'sawmill') { r.wood++; r.coin++; }
  else if (slot === 'farm') { r.grain++; r.coin++; }
  return r;
}

export function MillbrookBoard({ game, selfId, send, rematch, error, isHost, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; locale: SupportedLocale;
}) {
  const t = millbrookText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const myTurn = !!own && !over && game.active === own.id;
  const openSlots = slotIds.filter(s => game.occupied[s] === null);
  const [slot, setSlot] = useState<SlotId>('forest');
  const [buildId, setBuildId] = useState<string | null>(null);
  const activeSlot = openSlots.includes(slot) ? slot : (openSlots[0] ?? 'forest');
  const projected = own ? previewResources(own.resources, activeSlot) : null;
  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winnerNames = game.winners.map(id => game.players.find(p => p.id === id)?.name ?? id).join(', ');
  const fmtCost = (c: Partial<Resources>) => [
    c.wood ? `${c.wood}${t.wood}` : '', c.stone ? `${c.stone}${t.stone}` : '',
    c.grain ? `${c.grain}${t.grain}` : '', c.coin ? `${c.coin}${t.coin}` : '',
  ].filter(Boolean).join(' ');

  return <section className="mb-board">
    <div className="mb-status">
      <strong>{t.season}: {t.seasons[game.season]} ({game.seasonNumber}/{game.maxSeasons}) · {t.turn}: {activeName}</strong>
      <span>{game.lastSummary}</span>
    </div>
    {error && <p className="mb-error" role="alert">{error}</p>}
    {over && <div className="mb-outcome">
      <h2>{game.winners.length > 1 ? t.shared : t.winner}: {winnerNames}</h2>
      {isHost && rematch && <button type="button" className="mb-btn-primary" onClick={rematch}>{t.playAgain}</button>}
    </div>}

    <section className="mb-panel" aria-label={t.slotsLabel}>
      <h2>{t.slotsLabel}</h2>
      <div className="mb-slots">
        {slotIds.map(id => {
          const occ = game.occupied[id];
          const occName = occ ? game.players.find(p => p.id === occ)?.name ?? occ : null;
          return <button key={id} type="button" className="mb-slot" disabled={!myTurn || !!occ}
            data-selected={myTurn && !occ && activeSlot === id} aria-pressed={myTurn && !occ && activeSlot === id}
            onClick={() => { setSlot(id); setBuildId(null); }}>
            <strong>{t.slots[id].name}</strong>
            <span>{occName ? `${t.occupied}: ${occName}` : t.slots[id].yield}</span>
          </button>;
        })}
      </div>
    </section>

    <section className="mb-panel" aria-label={t.contractsLabel}>
      <h2>{t.contractsLabel}</h2>
      <div className="mb-contracts">
        <button type="button" className="mb-contract" data-selected={buildId === null} onClick={() => setBuildId(null)}>
          <strong>{t.noBuild}</strong><span>—</span>
        </button>
        {game.market.map(b => {
          const ok = !!projected && canAfford(projected, b);
          return <button key={b.id} type="button" className="mb-contract" disabled={!myTurn || !ok}
            data-selected={buildId === b.id && ok} onClick={() => setBuildId(b.id)}>
            <strong>{b.name} (+{b.pts})</strong>
            <span>{fmtCost(b.cost)}</span>
          </button>;
        })}
      </div>
      {own && myTurn ? (
        <button type="button" className="mb-btn-primary" onClick={() => {
          playCue('click');
          const safeBuild = buildId && projected && game.market.some(b => b.id === buildId && canAfford(projected, b)) ? buildId : null;
          send({ type: 'PLACE_WORKER', slot: activeSlot, buildId: safeBuild, revision: game.revision });
          setBuildId(null);
        }}>{t.placeBtn}: {t.slots[activeSlot].name}</button>
      ) : !over ? <p className="mb-muted">{own ? t.waiting : t.spectator}</p> : null}
    </section>

    <section className="mb-panel mb-standings" aria-label={t.standings}>
      <h2>{t.standings}</h2>
      <ul>
        {game.players.map(p => <li key={p.id}>
          <span><strong>{p.name}</strong> · {p.workersLeft} {t.workers} · {p.resources.wood}{t.wood} {p.resources.stone}{t.stone} {p.resources.grain}{t.grain} {p.resources.coin}{t.coin}</span>
          <strong>{p.score} {t.pts}</strong>
        </li>)}
      </ul>
    </section>
  </section>;
}

export default function Millbrook({ room, send, rematch, error }: {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; isHost: boolean };
  send: (action: Action) => void; rematch: () => void; error: string;
}) {
  const preferences = useClubPreferences();
  const t = millbrookText[preferences.uiLocale];
  return <main className="mb" data-theme={preferences.afterHours ? 'after-hours' : 'daylight'} lang={preferences.uiLocale}>
    <header className="mb-head">
      <div><a href="/">OpenTaverns</a><h1><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>{t.title}</h1></div>
      <nav><RulesButton gameId="millbrook" locale={preferences.uiLocale} className="mb-btn"/><ClubPreferenceControls preferences={preferences} /></nav>
    </header>
    {room.game ? <MillbrookBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} locale={preferences.uiLocale} /> : <p role="status">{t.waiting}</p>}
  </main>;
}
