import { useEffect, useRef, useState } from 'react';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import './wildways-history.css';

type Locale = 'en' | 'de' | 'vi';

const copies: Record<Locale, {
  back: string; title: string; intro: string; show: string; hide: string;
  match: string; choose: string; board: string; step: string; of: string;
  round: string; turn: string; end: string; previous: string; next: string;
  empty: string; error: string; loading: string; retry: string;
  scores: string; market: string; milestones: string; map: string;
  winner: string; active: string; markers: string; pts: string;
  opening: string; placedAt: string; unclaimed: string; emptySlot: string;
  habitats: Record<'Forest' | 'Meadow' | 'Highland', string>;
  routes: Record<'Trail' | 'Stream', string>;
  milestoneNames: Record<'Great Grove' | 'Open Range' | 'High Pass' | 'Trailblazer' | 'Watershed' | 'Two Horizons', string>;
  surveyed: Record<'habitat' | 'route', string>;
}> = {
  en: {
    back: 'Back to Game Night', title: 'Wildways replays',
    intro: 'Step through the placed landscape tiles, public tile market, milestone claims and scores from a match you played.',
    show: 'Show completed matches', hide: 'Hide replays',
    match: 'Completed match', choose: 'Choose a match', board: 'Recorded landscape',
    step: 'Recorded turn', of: 'of', round: 'Round', turn: 'Turn', end: 'Match complete',
    previous: 'Previous turn', next: 'Next turn',
    empty: 'No completed Wildways matches to review.', error: 'This Wildways replay is unavailable.',
    loading: 'Loading replay…', retry: 'Try again',
    scores: 'Scores', market: 'Open tile market', milestones: 'Public milestones', map: 'Placed landscape tiles',
    winner: 'Winner', active: 'On turn', markers: 'Markers left', pts: 'pts',
    opening: 'Opening tile', placedAt: 'placed at', unclaimed: 'Unclaimed', emptySlot: 'Empty slot',
    habitats: { Forest: 'Forest', Meadow: 'Meadow', Highland: 'Highland' },
    routes: { Trail: 'Trail', Stream: 'Stream' },
    milestoneNames: {
      'Great Grove': 'Great Grove', 'Open Range': 'Open Range', 'High Pass': 'High Pass',
      Trailblazer: 'Trailblazer', Watershed: 'Watershed', 'Two Horizons': 'Two Horizons',
    },
    surveyed: { habitat: 'Habitat survey', route: 'Route survey' },
  },
  de: {
    back: 'Zurück zum Spieleabend', title: 'Wildways-Wiederholungen',
    intro: 'Gehe die gelegten Landschaftsplättchen, den offenen Markt, Meilensteine und Punktestände einer eigenen Partie Schritt für Schritt durch.',
    show: 'Abgeschlossene Partien anzeigen', hide: 'Wiederholungen ausblenden',
    match: 'Abgeschlossene Partie', choose: 'Partie wählen', board: 'Aufgezeichnete Landschaft',
    step: 'Aufgezeichneter Zug', of: 'von', round: 'Runde', turn: 'Zug', end: 'Partie beendet',
    previous: 'Vorheriger Zug', next: 'Nächster Zug',
    empty: 'Keine abgeschlossenen Wildways-Partien verfügbar.', error: 'Diese Wildways-Wiederholung ist nicht verfügbar.',
    loading: 'Wiederholung wird geladen…', retry: 'Erneut versuchen',
    scores: 'Punktestände', market: 'Offener Plättchenmarkt', milestones: 'Öffentliche Meilensteine', map: 'Gelegte Landschaftsplättchen',
    winner: 'Sieg', active: 'Am Zug', markers: 'Marker übrig', pts: 'Pkt.',
    opening: 'Startplättchen', placedAt: 'legte auf', unclaimed: 'Unbeansprucht', emptySlot: 'Leerer Platz',
    habitats: { Forest: 'Wald', Meadow: 'Wiese', Highland: 'Hochland' },
    routes: { Trail: 'Pfad', Stream: 'Bach' },
    milestoneNames: {
      'Great Grove': 'Großer Hain', 'Open Range': 'Weite Flur', 'High Pass': 'Hoher Pass',
      Trailblazer: 'Pfadfinder', Watershed: 'Wasserscheide', 'Two Horizons': 'Zwei Horizonte',
    },
    surveyed: { habitat: 'Lebensraum', route: 'Route' },
  },
  vi: {
    back: 'Quay lại Đêm hội chơi', title: 'Xem lại ván Wildways',
    intro: 'Xem lại các ô cảnh quan đã đặt, chợ ô công khai, cột mốc và điểm số qua từng lượt trong ván bạn đã chơi.',
    show: 'Xem các ván đã kết thúc', hide: 'Ẩn các ván đã ghi',
    match: 'Ván đã kết thúc', choose: 'Chọn một ván', board: 'Cảnh quan đã ghi',
    step: 'Lượt đã ghi', of: 'trên', round: 'Vòng', turn: 'Lượt', end: 'Ván đã kết thúc',
    previous: 'Lượt trước', next: 'Lượt tiếp theo',
    empty: 'Không có ván Wildways đã kết thúc để xem lại.', error: 'Không thể mở bản ghi Wildways này.',
    loading: 'Đang tải bản ghi…', retry: 'Thử lại',
    scores: 'Điểm số', market: 'Chợ ô công khai', milestones: 'Cột mốc công khai', map: 'Các ô cảnh quan đã đặt',
    winner: 'Người thắng', active: 'Đang đến lượt', markers: 'Dấu còn lại', pts: 'điểm',
    opening: 'Ô khởi đầu', placedAt: 'đặt tại', unclaimed: 'Chưa nhận', emptySlot: 'Ô trống',
    habitats: { Forest: 'Rừng', Meadow: 'Đồng cỏ', Highland: 'Cao nguyên' },
    routes: { Trail: 'Đường mòn', Stream: 'Suối' },
    milestoneNames: {
      'Great Grove': 'Rừng Cổ Thụ', 'Open Range': 'Đồng Cỏ Rộng', 'High Pass': 'Đèo Cao',
      Trailblazer: 'Người Mở Đường', Watershed: 'Lưu Vực', 'Two Horizons': 'Hai Chân Trời',
    },
    surveyed: { habitat: 'Khảo sát sinh cảnh', route: 'Khảo sát tuyến' },
  },
};

const habitats = ['Forest', 'Meadow', 'Highland'] as const;
const routes = ['Trail', 'Stream'] as const;
const milestoneIds = ['Great Grove', 'Open Range', 'High Pass', 'Trailblazer', 'Watershed', 'Two Horizons'] as const;
const turnsByPlayers: Record<number, number> = { 2: 18, 3: 15, 4: 13, 5: 12 };

type Habitat = typeof habitats[number];
type Route = typeof routes[number];
type MilestoneId = typeof milestoneIds[number];
type Match = { matchId: string; completedAt: number; frames: number };
type Player = { seat: number; name: string; markersLeft: number; total: number; habitat: number; trail: number; stream: number; milestones: number };
type Tile = { habitat: Habitat; route: Route | null; landmark: string | null; x: number; y: number; marker: { owner: number; mode: 'habitat' | 'route' } | null };
type MarketOffer = { slot: number; habitat: Habitat; route: Route | null; landmark: string | null } | null;
type Milestone = { id: MilestoneId; claimedBy: number | null };
type ActionInfo = { type: 'OPENING' } | { type: 'PLACE'; seat: number; x: number; y: number; marker: 'habitat' | 'route' | null };
type Board = {
  round: number; turn: number; finished: boolean; active: number | null;
  winners: number[]; players: Player[]; tiles: Tile[]; market: MarketOffer[];
  milestones: Milestone[]; action: ActionInfo;
};

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const bounded = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const exact = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));

function parseList(value: unknown): Match[] | null {
  if (!isObject(value) || !exact(value, ['matches']) || !Array.isArray(value.matches) || value.matches.length > 64) return null;
  const list: Match[] = [], ids = new Set<string>();
  for (const item of value.matches) {
    if (!isObject(item) || !exact(item, ['matchId', 'completedAt', 'frames']) ||
      typeof item.matchId !== 'string' || !/^[a-f0-9]{24}$/.test(item.matchId) || ids.has(item.matchId) ||
      !bounded(item.completedAt, 0, 8.64e15) || !bounded(item.frames, 37, 61)) return null;
    list.push({ matchId: item.matchId, completedAt: item.completedAt, frames: item.frames });
    ids.add(item.matchId);
  }
  return list;
}

function parseBoard(value: unknown, match: Match, step: number): Board | null {
  if (!isObject(value) || !exact(value, ['matchId', 'completedAt', 'frames', 'frame', 'board']) ||
    value.matchId !== match.matchId || value.completedAt !== match.completedAt ||
    value.frames !== match.frames || value.frame !== step || !isObject(value.board)) return null;
  const b = value.board;
  if (!exact(b, ['version', 'phase', 'round', 'turn', 'active', 'players', 'board', 'market', 'milestones', 'winners', 'action']) ||
    b.version !== 1 || (b.phase !== 'PLACING' && b.phase !== 'GAME_OVER') ||
    (b.phase === 'GAME_OVER') !== (step === match.frames - 1) ||
    !Array.isArray(b.players) || b.players.length < 2 || b.players.length > 5) return null;
  const n = b.players.length;
  const expectedMoves = turnsByPlayers[n];
  const expectedTurn = b.phase === 'GAME_OVER' ? step : step + 1;
  if (!expectedMoves || match.frames !== expectedMoves * n + 1 ||
    !bounded(b.round, 1, expectedMoves) || b.turn !== expectedTurn ||
    !Array.isArray(b.board) || b.board.length !== step + 1 ||
    !Array.isArray(b.market) || b.market.length !== 3 ||
    !Array.isArray(b.milestones) || b.milestones.length !== 2 ||
    !Array.isArray(b.winners) || !isObject(b.action)) return null;
  const seat = (v: unknown): v is number => bounded(v, 1, n);
  if ((!seat(b.active) && b.active !== null) || !b.winners.every(seat) || new Set(b.winners).size !== b.winners.length ||
    (b.phase === 'GAME_OVER' ? !b.winners.length || b.active !== null : !!b.winners.length)) return null;

  const players: Player[] = [];
  for (const [index, p] of b.players.entries()) {
    if (!isObject(p) || !exact(p, ['seat', 'name', 'markersLeft', 'score']) || p.seat !== index + 1 ||
      typeof p.name !== 'string' || p.name.length < 1 || p.name.length > 64 || !bounded(p.markersLeft, 0, 8) ||
      !isObject(p.score) || !exact(p.score, ['habitat', 'trail', 'stream', 'milestones', 'network', 'total', 'milestoneCount', 'uniqueNetworks']) ||
      !bounded(p.score.habitat, 0, 1000) || !bounded(p.score.trail, 0, 1000) || !bounded(p.score.stream, 0, 1000) ||
      !bounded(p.score.milestones, 0, 1000) || !bounded(p.score.total, 0, 10000)) return null;
    players.push({ seat: p.seat, name: p.name, markersLeft: p.markersLeft, total: p.score.total, habitat: p.score.habitat, trail: p.score.trail, stream: p.score.stream, milestones: p.score.milestones });
  }

  const tiles: Tile[] = [];
  for (const t of b.board) {
    if (!isObject(t) || !exact(t, ['habitat', 'route', 'ports', 'landmark', 'x', 'y', 'orientation', 'marker']) ||
      !habitats.some(h => h === t.habitat) ||
      (t.route !== null && !routes.some(r => r === t.route)) ||
      (t.landmark !== null && (typeof t.landmark !== 'string' || t.landmark.length > 64)) ||
      !bounded(t.x, -64, 64) || !bounded(t.y, -64, 64) || !bounded(t.orientation, 0, 3)) return null;
    let marker: Tile['marker'] = null;
    if (t.marker !== null) {
      if (!isObject(t.marker) || !exact(t.marker, ['owner', 'mode']) || !seat(t.marker.owner) ||
        (t.marker.mode !== 'habitat' && t.marker.mode !== 'route')) return null;
      marker = { owner: t.marker.owner, mode: t.marker.mode };
    }
    tiles.push({ habitat: t.habitat as Habitat, route: t.route as Route | null, landmark: t.landmark as string | null, x: t.x, y: t.y, marker });
  }

  const market: MarketOffer[] = [];
  for (const [index, offer] of b.market.entries()) {
    if (offer === null) { market.push(null); continue; }
    if (!isObject(offer) || !exact(offer, ['slot', 'habitat', 'route', 'landmark']) || offer.slot !== index + 1 ||
      !habitats.some(h => h === offer.habitat) ||
      (offer.route !== null && !routes.some(r => r === offer.route)) ||
      (offer.landmark !== null && (typeof offer.landmark !== 'string' || offer.landmark.length > 64))) return null;
    market.push({ slot: offer.slot, habitat: offer.habitat as Habitat, route: offer.route as Route | null, landmark: offer.landmark as string | null });
  }

  const milestones: Milestone[] = [];
  for (const m of b.milestones) {
    if (!isObject(m) || !exact(m, ['id', 'claimedBy', 'claimedTurn']) ||
      !milestoneIds.some(id => id === m.id) || (m.claimedBy !== null && !seat(m.claimedBy))) return null;
    milestones.push({ id: m.id as MilestoneId, claimedBy: m.claimedBy as number | null });
  }

  const act = b.action;
  let action: ActionInfo;
  if (act.type === 'OPENING' && step === 0 && exact(act, ['type'])) {
    action = { type: 'OPENING' };
  } else if (act.type === 'PLACE' && step > 0 && exact(act, ['type', 'seat', 'x', 'y', 'marker', 'claims']) &&
    seat(act.seat) && bounded(act.x, -64, 64) && bounded(act.y, -64, 64) &&
    (act.marker === null || act.marker === 'habitat' || act.marker === 'route') && Array.isArray(act.claims)) {
    action = { type: 'PLACE', seat: act.seat, x: act.x, y: act.y, marker: act.marker };
  } else return null;

  return { round: b.round, turn: b.turn, finished: b.phase === 'GAME_OVER', active: b.active as number | null, winners: b.winners, players, tiles, market, milestones, action };
}

function useRead(url: string, retry: number) {
  const [state, set] = useState<{ url: string; retry: number; data: unknown; error: boolean }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => { set({ url, retry, data: null, error: true }); controller.abort(); }, 8000);
    fetch(url, { mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: controller.signal })
      .then(async r => {
        if (!r.ok || !r.body) throw Error();
        const reader = r.body.getReader(), chunks: Uint8Array[] = [];
        let size = 0;
        try {
          for (;;) {
            const next = await reader.read();
            if (next.done) break;
            if ((size += next.value.length) > 96 * 1024) { await reader.cancel(); throw Error(); }
            chunks.push(next.value);
          }
        } finally { reader.releaseLock(); }
        const raw = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { raw.set(chunk, offset); offset += chunk.length; }
        return JSON.parse(new TextDecoder().decode(raw)) as unknown;
      })
      .then(data => { if (!controller.signal.aborted) set({ url, retry, data, error: false }); })
      .catch(() => { if (!controller.signal.aborted) set({ url, retry, data: null, error: true }); })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [url, retry]);
  return state?.url === url && state.retry === retry ? state : undefined;
}

const habitatTag: Record<Habitat, string> = { Forest: 'F', Meadow: 'M', Highland: 'H' };

export default function WildwaysHistory({ partyId }: { partyId: string }) {
  const preferences = useClubPreferences(), locale = preferences.locale, t = copies[locale];
  const base = '/api/parties/' + partyId + '/wildways-history';
  const [open, setOpen] = useState(false), [selected, select] = useState(''), [at, seek] = useState(0), [attempt, retry] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const listing = useRead(open ? base : '', attempt);
  const matches = listing ? parseList(listing.data) : null;
  const match = matches?.find(m => m.matchId === selected);
  const route = match ? base + '/' + match.matchId + '/' + at : '';
  const detail = useRead(open ? route : '', attempt);
  const board = match && detail ? parseBoard(detail.data, match, at) : null;
  const error = Boolean((listing && (listing.error || !matches)) || (detail && (detail.error || !board)));

  const statusText = !open ? ''
    : error ? t.error
    : !listing || (match && !detail) ? t.loading
    : matches?.length === 0 ? t.empty
    : board ? (
      board.finished ? t.end
      : board.action.type === 'OPENING' ? `${t.round} ${board.round} · ${t.opening}`
      : `${t.round} ${board.round} · ${t.turn} ${board.turn} · ${board.players[board.action.seat - 1]?.name ?? ''} ${t.placedAt} (${board.action.x}, ${board.action.y})`
    ) : '';

  const minX = board ? Math.min(...board.tiles.map(tile => tile.x)) : 0;
  const maxX = board ? Math.max(...board.tiles.map(tile => tile.x)) : 0;
  const minY = board ? Math.min(...board.tiles.map(tile => tile.y)) : 0;
  const maxY = board ? Math.max(...board.tiles.map(tile => tile.y)) : 0;
  const cell = 38;
  const spanX = Math.max(maxX - minX + 1.4, 7);
  const spanY = Math.max(maxY - minY + 1.4, 5);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return (
    <main className="club-surface wy-history" lang={locale} data-theme={preferences.afterHours ? 'after-hours' : 'daylight'}>
      <header><a href={'/game-night/' + partyId}>{t.back}</a><ClubPreferenceControls preferences={preferences} /></header>
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
      <button className="club-button" ref={button} aria-expanded={open} aria-controls="wy-replay" onClick={() => {
        if (open) { select(''); seek(0); button.current?.focus(); }
        setOpen(!open);
        retry(x => x + 1);
      }}>{open ? t.hide : t.show}</button>
      <section id="wy-replay" aria-label={t.board} hidden={!open}>
        {matches?.length ? (
          <label>{t.match}{' '}
            <select value={selected} onChange={event => { select(event.target.value); seek(0); }}>
              <option value="">{t.choose}</option>
              {matches.map((m, i) => <option key={m.matchId} value={m.matchId}>{i + 1} · {new Date(m.completedAt).toLocaleString(locale)}</option>)}
            </select>
          </label>
        ) : null}
        {match && (
          <fieldset>
            <legend>{t.step} {at} {t.of} {match.frames - 1}</legend>
            <input aria-label={t.step} type="range" min={0} max={match.frames - 1} value={at} onChange={e => seek(Number(e.target.value))} />
            <div>
              <button className="club-button" aria-disabled={at === 0} onClick={() => seek(Math.max(0, at - 1))}>{t.previous}</button>
              <button className="club-button" aria-disabled={at === match.frames - 1} onClick={() => seek(Math.min(match.frames - 1, at + 1))}>{t.next}</button>
            </div>
          </fieldset>
        )}
        <p role="status">{statusText}</p>
        {error && <button className="club-button" onClick={() => retry(x => x + 1)}>{t.retry}</button>}
        {board && (
          <>
            <h2>{t.scores}</h2>
            <ol className="wy-h-cards">
              {board.players.map((p, i) => (
                <li key={i}>
                  <b>{p.name}</b>
                  <span>{p.total} {t.pts}{board.winners.includes(i + 1) ? ' · ' + t.winner : ''}{board.active === i + 1 ? ' · ' + t.active : ''}</span>
                  <small>{p.habitat} / {p.trail} / {p.stream} / {p.milestones} · {t.markers}: {p.markersLeft}</small>
                </li>
              ))}
            </ol>
            <h2>{t.milestones}</h2>
            <ol className="wy-h-cards">
              {board.milestones.map((m, i) => (
                <li key={i}>
                  <b>{t.milestoneNames[m.id]}</b>
                  <span>{m.claimedBy ? board.players[m.claimedBy - 1]?.name : t.unclaimed}</span>
                </li>
              ))}
            </ol>
            <h2>{t.market}</h2>
            <ol className="wy-h-cards">
              {board.market.map((offer, i) => (
                <li key={i}>
                  {offer ? <><b>{t.habitats[offer.habitat]}</b><span>{offer.route ? t.routes[offer.route] : '—'}{offer.landmark ? ' · ' + offer.landmark : ''}</span></> : <span>{t.emptySlot}</span>}
                </li>
              ))}
            </ol>
            <h2>{t.map} ({board.tiles.length})</h2>
            <div className="wy-h-map-wrap">
              <svg
                className="wy-h-map"
                role="img"
                aria-label={t.map}
                viewBox={`${(midX - spanX / 2) * cell} ${(midY - spanY / 2) * cell} ${spanX * cell} ${spanY * cell}`}
              >
                {board.tiles.map((tile, i) => (
                  <g key={i} transform={`translate(${tile.x * cell}, ${tile.y * cell})`}>
                    <title>{`${t.habitats[tile.habitat]}${tile.route ? ' / ' + t.routes[tile.route] : ''} (${tile.x}, ${tile.y})${tile.marker ? ' · ' + (board.players[tile.marker.owner - 1]?.name ?? '') + ' · ' + t.surveyed[tile.marker.mode] : ''}`}</title>
                    <rect className="wy-h-tile-bg" x={-cell / 2 + 2} y={-cell / 2 + 2} width={cell - 4} height={cell - 4} rx={4} />
                    <text x={0} y={-3} textAnchor="middle" fontSize="10" fill="currentColor" fontWeight="600">{habitatTag[tile.habitat]}{tile.route ? tile.route[0] : ''}</text>
                    <text x={0} y={10} textAnchor="middle" fontSize="8" fill="currentColor">{tile.marker ? `P${tile.marker.owner}${tile.marker.mode === 'habitat' ? 'H' : 'R'}` : `${tile.x},${tile.y}`}</text>
                  </g>
                ))}
              </svg>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
