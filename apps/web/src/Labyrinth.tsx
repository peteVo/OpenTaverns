import { useEffect, useRef, useState } from 'react';
import { movableIndices, tileOpenings, type Action, type Orientation, type Shape, type View } from '@opentaverns/labyrinth/client';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import { labyrinthText, type Locale } from './labyrinth-text';
import { playCue } from './sound';
import './labyrinth.css';

type Props = {
  room: { game: View | null; self: string | null; code: string; spectator: boolean; partyId?: string; isHost: boolean };
  send: (action: Action) => void;
  rematch: () => void;
  error: string;
};

function CorridorSvg({ shape, orientation }: { shape: Shape; orientation: Orientation }) {
  const o = tileOpenings(shape, orientation);
  return <svg viewBox="0 0 60 60" aria-hidden="true">
    <rect width="60" height="60" fill="var(--lb-wall)" />
    <rect x="19" y="19" width="22" height="22" fill="var(--lb-path)" />
    {o.n && <rect x="19" y="0" width="22" height="22" fill="var(--lb-path)" />}
    {o.s && <rect x="19" y="38" width="22" height="22" fill="var(--lb-path)" />}
    {o.e && <rect x="38" y="19" width="22" height="22" fill="var(--lb-path)" />}
    {o.w && <rect x="0" y="19" width="22" height="22" fill="var(--lb-path)" />}
  </svg>;
}

export function LabyrinthBoard({ game, selfId, send, rematch, error, isHost, partyId, locale }: {
  game: View; selfId: string | null; send: (action: Action) => void; rematch?: () => void; error?: string; isHost?: boolean; partyId?: string; locale: Locale;
}) {
  const t = labyrinthText[locale];
  const own = game.self?.id === selfId ? game.self : null;
  const over = game.phase === 'GAME_OVER';
  const mine = !!own && game.active === own.id && !over;
  const legal = mine ? own.legal : [];
  const [rot, setRot] = useState<Orientation>(game.spare.orientation);
  const [posted, setPosted] = useState<number | null>(null);
  const statusRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setRot(game.spare.orientation);
    if (posted !== null && (posted !== game.revision || error)) {
      setPosted(null);
      if (document.activeElement === document.body) statusRef.current?.focus();
    }
  }, [game.revision, game.spare.orientation, error, posted]);

  const busy = posted === game.revision;
  const submit = (action: Action) => {
    if (busy) return;
    setPosted(game.revision);
    playCue('click');
    send(action);
  };

  const activeName = game.players.find(p => p.id === game.active)?.name ?? '';
  const winners = game.players.filter(p => game.winners.includes(p.id)).map(p => p.name);
  const standings = [...game.players].sort((a, b) => b.collected.length - a.collected.length);
  const canShift = (axis: 'row' | 'col', index: 1 | 3, dir: 1 | -1) =>
    legal.find(a => a.type === 'SHIFT' && a.axis === axis && a.index === index && a.dir === dir && a.orientation === rot);
  const moveAt = (row: number, col: number) =>
    legal.find(a => a.type === 'MOVE' && a.row === row && a.col === col);
  const phaseLabel = game.phase === 'SHIFT' ? t.phaseShift : game.phase === 'MOVE' ? t.phaseMove : t.results;

  return <>
    <section className="lb-status">
      <p>{t.round} {game.round} / {game.maxRounds}{!own && ` · ${t.spectator}`}</p>
      <h2 ref={statusRef} tabIndex={-1} aria-live="polite">{over ? t.results : mine ? `${t.turn} · ${phaseLabel}` : `${t.waiting} ${activeName}`}</h2>
    </section>
    {error && <p className="lb-error" role="alert">{t.stale}</p>}
    {busy && <p role="status">{t.sent}</p>}

    {over && <section className="lb-panel" aria-label={t.results}>
      <h3>{winners.length > 1 ? t.shared : t.winner}: {winners.join(', ')}</h3>
      <ol className="lb-seats">{standings.map(p => <li key={p.id}><strong>{p.name}</strong> — {p.collected.length} / 3 {t.collected}</li>)}</ol>
      {isHost && !partyId && rematch && <div className="lb-shift-controls"><button type="button" className="lb-btn" onClick={rematch}>{t.playAgain}</button></div>}
    </section>}

    {own && !over && <section className="lb-panel" aria-label={t.currentTarget}>
      <strong>{t.currentTarget}: </strong>
      {own.currentTarget ? <span>{t.relics[own.currentTarget]} ({own.targets.length - game.players.find(p => p.id === own.id)!.remainingCount + 1}/3)</span> : <span>{t.allCollected}</span>}
    </section>}

    <section className="lb-panel" aria-label={t.spareTile}>
      <div className="lb-shift-bar">
        <div className="lb-spare">
          <CorridorSvg shape={game.spare.shape} orientation={rot} />
          <div>
            <strong>{t.spareTile}</strong>
            {game.spare.relic && <small> · {t.relics[game.spare.relic]}</small>}
          </div>
        </div>
        {mine && game.phase === 'SHIFT' && <button type="button" className="lb-btn lb-btn-secondary" onClick={() => setRot(((rot + 1) % 4) as Orientation)}>
          {t.rotate} ({t.orientation} {rot + 1}/4)
        </button>}
      </div>
      {mine && game.phase === 'SHIFT' && <p className="lb-hint">{t.shiftHint}</p>}
      {mine && game.phase === 'MOVE' && <p className="lb-hint">{t.moveHint}</p>}

      <div className="lb-grid-wrap">
        <div className="lb-board" role="grid" aria-label={t.title}>
          {game.board.map((row, r) => row.map((tile, c) => {
            const move = moveAt(r, c);
            const occupants = game.players.map((p, idx) => ({ p, idx })).filter(({ p }) => p.pos.row === r && p.pos.col === c);
            const isTarget = own?.currentTarget && tile.relic === own.currentTarget;
            return <button key={tile.id} type="button" className="lb-cell" data-reachable={!!move} data-target={!!isTarget}
              disabled={busy || !move} onClick={() => move && submit(move)}
              aria-label={`${t.rowLabel(r)} ${t.colLabel(c)}${tile.relic ? ` · ${t.relics[tile.relic]}` : ''}${isTarget ? ` (${t.currentTarget})` : ''}`}>
              <CorridorSvg shape={tile.shape} orientation={tile.orientation} />
              {tile.relic && <span className="lb-relic-tag">{t.relics[tile.relic]}</span>}
              {occupants.length > 0 && <span className="lb-pawns">
                {occupants.map(({ p, idx }) => <span key={p.id} className={`lb-pawn lb-pawn-${idx}`} title={p.name}>{idx + 1}</span>)}
              </span>}
            </button>;
          }))}
        </div>
      </div>

      {mine && game.phase === 'SHIFT' && <div className="lb-shift-controls">
        {movableIndices.flatMap(index => [
          { axis: 'row' as const, index, dir: 1 as const, label: `${t.rowLabel(index)}: ${t.pushRight}` },
          { axis: 'row' as const, index, dir: -1 as const, label: `${t.rowLabel(index)}: ${t.pushLeft}` },
          { axis: 'col' as const, index, dir: 1 as const, label: `${t.colLabel(index)}: ${t.pushDown}` },
          { axis: 'col' as const, index, dir: -1 as const, label: `${t.colLabel(index)}: ${t.pushUp}` },
        ]).map(btn => {
          const action = canShift(btn.axis, btn.index, btn.dir);
          return <button key={`${btn.axis}-${btn.index}-${btn.dir}`} type="button" className="lb-btn" disabled={busy || !action} onClick={() => action && submit(action)}>{btn.label}</button>;
        })}
      </div>}
    </section>

    <section className="lb-panel" aria-label={t.players}>
      <h3>{t.players}</h3>
      <ul className="lb-seats">
        {game.players.map((p, idx) => <li key={p.id} aria-current={p.id === game.active ? 'true' : undefined}>
          <span className={`lb-pawn lb-pawn-${idx}`} aria-hidden="true">{idx + 1}</span>
          <strong>{p.name}</strong>{!p.connected && ` · ${t.away}`}
          <span>{p.collected.length} / 3 {t.collected} ({p.remainingCount} {t.remaining})</span>
        </li>)}
      </ul>
    </section>
  </>;
}

export default function Labyrinth({ room, send, rematch, error }: Props) {
  const preferences = useClubPreferences();
  const { uiLocale: locale, afterHours } = preferences;
  return <main className="lb" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    <header className="lb-head">
      <h1>{labyrinthText[locale].title}</h1>
      <ClubPreferenceControls preferences={preferences} />
    </header>
    {room.game && <LabyrinthBoard game={room.game} selfId={room.self} send={send} rematch={rematch} error={error} isHost={room.isHost} partyId={room.partyId} locale={locale} />}
  </main>;
}
