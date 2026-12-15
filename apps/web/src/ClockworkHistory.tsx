import { useEffect, useRef, useState } from 'react';
import { ClubPreferenceControls, useClubPreferences } from './ClubPreferences';
import './clockwork-history.css';

type Locale = 'en' | 'de' | 'vi';

const copies: Record<Locale, {
  back: string; title: string; intro: string; show: string; hide: string;
  match: string; choose: string; board: string; step: string; of: string;
  round: string; tick: string; end: string; previous: string; next: string;
  empty: string; error: string; loading: string; retry: string;
  scores: string; programs: string; contracts: string; movements: string; city: string;
  winner: string; passes: string; deliveries: string; deliveredTotal: string;
  pts: string; available: string; carriedBy: string; cargo: string; roadworks: string; none: string;
  planningOpen: string; revealedPhase: string; roundComplete: string; moved: string; blocked: string;
  commands: Record<'NORTH' | 'EAST' | 'SOUTH' | 'WEST' | 'WAIT', string>;
}> = {
  en: {
    back: 'Back to Game Night', title: 'Clockwork replays',
    intro: 'Step through revealed route programs, tick resolutions, deliveries and scores from a match you played.',
    show: 'Show completed matches', hide: 'Hide replays',
    match: 'Completed match', choose: 'Choose a match', board: 'Recorded city',
    step: 'Recorded step', of: 'of', round: 'Round', tick: 'Tick', end: 'Match complete',
    previous: 'Previous step', next: 'Next step',
    empty: 'No completed Clockwork Couriers matches to review.', error: 'This Clockwork Couriers replay is unavailable.',
    loading: 'Loading replay…', retry: 'Try again',
    scores: 'Courier scores', programs: 'Revealed programs', contracts: 'Active contracts', movements: 'Tick resolution', city: 'City grid',
    winner: 'Winner', passes: 'Passes left', deliveries: 'deliveries', deliveredTotal: 'Delivered so far',
    pts: 'pts', available: 'Available', carriedBy: 'Carried by', cargo: 'Cargo', roadworks: 'Roadworks closed edge', none: 'None yet',
    planningOpen: 'Planning open', revealedPhase: 'Programs revealed', roundComplete: 'Round complete', moved: 'Moved', blocked: 'Held',
    commands: { NORTH: 'N', EAST: 'E', SOUTH: 'S', WEST: 'W', WAIT: 'Wait' },
  },
  de: {
    back: 'Zurück zum Spieleabend', title: 'Clockwork-Wiederholungen',
    intro: 'Gehe aufgedeckte Routenprogramme, Ticks, Lieferungen und Punktestände einer eigenen Partie Schritt für Schritt durch.',
    show: 'Abgeschlossene Partien anzeigen', hide: 'Wiederholungen ausblenden',
    match: 'Abgeschlossene Partie', choose: 'Partie wählen', board: 'Aufgezeichnete Stadt',
    step: 'Aufgezeichneter Schritt', of: 'von', round: 'Runde', tick: 'Tick', end: 'Partie beendet',
    previous: 'Vorheriger Schritt', next: 'Nächster Schritt',
    empty: 'Keine abgeschlossenen Clockwork-Partien verfügbar.', error: 'Diese Clockwork-Wiederholung ist nicht verfügbar.',
    loading: 'Wiederholung wird geladen…', retry: 'Erneut versuchen',
    scores: 'Kurierpunkte', programs: 'Aufgedeckte Programme', contracts: 'Offene Aufträge', movements: 'Tick-Auswertung', city: 'Stadtraster',
    winner: 'Sieg', passes: 'Pässe übrig', deliveries: 'Lieferungen', deliveredTotal: 'Bisher geliefert',
    pts: 'Pkt.', available: 'Verfügbar', carriedBy: 'Transportiert von', cargo: 'Fracht', roadworks: 'Baustelle gesperrt', none: 'Noch keine',
    planningOpen: 'Planung offen', revealedPhase: 'Programme aufgedeckt', roundComplete: 'Runde beendet', moved: 'Bewegt', blocked: 'Gestoppt',
    commands: { NORTH: 'N', EAST: 'O', SOUTH: 'S', WEST: 'W', WAIT: 'Rast' },
  },
  vi: {
    back: 'Quay lại Đêm hội chơi', title: 'Xem lại ván Clockwork',
    intro: 'Xem lại các lộ trình đã mở, từng nhịp di chuyển, đơn hàng và điểm số từ ván bạn đã chơi.',
    show: 'Xem các ván đã kết thúc', hide: 'Ẩn các ván đã ghi',
    match: 'Ván đã kết thúc', choose: 'Chọn một ván', board: 'Thành phố đã ghi',
    step: 'Bước đã ghi', of: 'trên', round: 'Vòng', tick: 'Nhịp', end: 'Ván đã kết thúc',
    previous: 'Bước trước', next: 'Bước tiếp theo',
    empty: 'Không có ván Clockwork Couriers đã kết thúc để xem lại.', error: 'Không thể mở bản ghi Clockwork Couriers này.',
    loading: 'Đang tải bản ghi…', retry: 'Thử lại',
    scores: 'Điểm số người đưa thư', programs: 'Lộ trình đã mở', contracts: 'Hợp đồng hiện có', movements: 'Kết quả nhịp', city: 'Bản đồ thành phố',
    winner: 'Người thắng', passes: 'Thẻ ưu tiên còn lại', deliveries: 'lần giao', deliveredTotal: 'Đã giao',
    pts: 'điểm', available: 'Có sẵn', carriedBy: 'Đang mang bởi', cargo: 'Hàng', roadworks: 'Đoạn đường đang sửa', none: 'Chưa có',
    planningOpen: 'Mở lập trình', revealedPhase: 'Đã mở lộ trình', roundComplete: 'Hết vòng', moved: 'Đã đi', blocked: 'Đứng lại',
    commands: { NORTH: 'B', EAST: 'Đ', SOUTH: 'N', WEST: 'T', WAIT: 'Nghỉ' },
  },
};

const phases = ['PLANNING', 'PROGRAM_REVEAL', 'TICK_RESOLUTION', 'ROUND_RESULTS', 'MATCH_OVER'] as const;
const commandList = ['NORTH', 'EAST', 'SOUTH', 'WEST', 'WAIT'] as const;
type Command = typeof commandList[number];
type Phase = typeof phases[number];
type Match = { matchId: string; completedAt: number; frames: number };
type Coord = { x: number; y: number };
type Player = { seat: number; name: string; robot: string; position: Coord; cargo: string | null; score: number; deliveries: number; passes: number };
type Depot = { id: string; name: string; x: number; y: number };
type Contract = { id: string; pickup: string; destination: string; distance: number; value: number; status: 'AVAILABLE' | 'CARRIED'; carrier: number | null };
type RevealedProgram = { seat: number; commands: [Command, Command, Command]; priority: 0 | 1 | 2 | null };
type Movement = { seat: number; from: Coord; to: Coord; command: Command; moved: boolean; reason: string | null };
type Board = {
  phase: Phase; round: number; tick: number; roadworks: { id: string; a: number; b: number } | null;
  depots: Depot[]; players: Player[]; contracts: Contract[]; deliveredCount: number;
  revealed: RevealedProgram[] | null; movements: Movement[] | null; winners: number[];
};

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const bounded = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const exact = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
const isCoord = (v: unknown): v is Coord => isObject(v) && exact(v, ['x', 'y']) && bounded(v.x, 0, 6) && bounded(v.y, 0, 6);

function parseList(value: unknown): Match[] | null {
  if (!isObject(value) || !exact(value, ['matches']) || !Array.isArray(value.matches) || value.matches.length > 64) return null;
  const list: Match[] = [], ids = new Set<string>();
  for (const item of value.matches) {
    if (!isObject(item) || !exact(item, ['matchId', 'completedAt', 'frames']) ||
      typeof item.matchId !== 'string' || !/^[a-f0-9]{24}$/.test(item.matchId) || ids.has(item.matchId) ||
      !bounded(item.completedAt, 0, 8.64e15) || item.frames !== 33) return null;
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
  if (!exact(b, ['version', 'phase', 'round', 'tick', 'roadworks', 'depots', 'players', 'contracts', 'deliveredCount', 'revealed', 'lastTick', 'winners']) ||
    b.version !== 1 || !phases.some(p => p === b.phase)) return null;

  if (step === 0) {
    if (b.phase !== 'PLANNING' || b.round !== 1 || b.tick !== 0 || b.revealed !== null || b.lastTick !== null) return null;
  } else {
    const k = step - 1, expectedRound = Math.floor(k / 4) + 1, sub = k % 4;
    const expectedPhase: Phase = sub === 0 ? 'PROGRAM_REVEAL' : sub < 3 ? 'TICK_RESOLUTION' : expectedRound === 8 ? 'MATCH_OVER' : 'ROUND_RESULTS';
    const expectedTick = sub;
    if (b.phase !== expectedPhase || b.round !== expectedRound || b.tick !== expectedTick || b.revealed === null) return null;
    if ((sub === 0) !== (b.lastTick === null)) return null;
  }

  if (!Array.isArray(b.players) || b.players.length < 2 || b.players.length > 5 ||
    !Array.isArray(b.depots) || b.depots.length > 16 || !Array.isArray(b.contracts) || b.contracts.length > 9 ||
    !bounded(b.deliveredCount, 0, 200) || !Array.isArray(b.winners)) return null;
  const n = b.players.length;
  const seat = (v: unknown): v is number => bounded(v, 1, n);
  if (!b.winners.every(seat) || new Set(b.winners).size !== b.winners.length ||
    (b.phase === 'MATCH_OVER' ? !b.winners.length : !!b.winners.length)) return null;

  let roadworks: Board['roadworks'] = null;
  if (b.roadworks !== null) {
    if (!isObject(b.roadworks) || !exact(b.roadworks, ['id', 'a', 'b']) ||
      typeof b.roadworks.id !== 'string' || !bounded(b.roadworks.a, 0, 48) || !bounded(b.roadworks.b, 0, 48)) return null;
    roadworks = { id: b.roadworks.id, a: b.roadworks.a, b: b.roadworks.b };
  }

  const depots: Depot[] = [];
  for (const d of b.depots) {
    if (!isObject(d) || !exact(d, ['id', 'name', 'x', 'y']) || typeof d.id !== 'string' || typeof d.name !== 'string' || !bounded(d.x, 0, 6) || !bounded(d.y, 0, 6)) return null;
    depots.push({ id: d.id, name: d.name, x: d.x, y: d.y });
  }

  const players: Player[] = [];
  for (const [index, p] of b.players.entries()) {
    if (!isObject(p) || !exact(p, ['seat', 'name', 'robot', 'position', 'cargo', 'score', 'deliveries', 'scoredDistance', 'passes']) ||
      p.seat !== index + 1 || typeof p.name !== 'string' || p.name.length < 1 || p.name.length > 64 ||
      typeof p.robot !== 'string' || !isCoord(p.position) ||
      (p.cargo !== null && typeof p.cargo !== 'string') ||
      !bounded(p.score, 0, 1000) || !bounded(p.deliveries, 0, 100) || !bounded(p.scoredDistance, 0, 1000) || !bounded(p.passes, 0, 2)) return null;
    players.push({ seat: p.seat, name: p.name, robot: p.robot, position: p.position, cargo: p.cargo as string | null, score: p.score, deliveries: p.deliveries, passes: p.passes });
  }

  const contracts: Contract[] = [];
  for (const c of b.contracts) {
    if (!isObject(c) || !exact(c, ['id', 'pickup', 'destination', 'distance', 'value', 'status', 'carrier']) ||
      typeof c.id !== 'string' || typeof c.pickup !== 'string' || typeof c.destination !== 'string' ||
      !bounded(c.distance, 2, 8) || !bounded(c.value, 3, 8) ||
      (c.status !== 'AVAILABLE' && c.status !== 'CARRIED') ||
      (c.status === 'CARRIED' ? !seat(c.carrier) : c.carrier !== null)) return null;
    contracts.push({ id: c.id, pickup: c.pickup, destination: c.destination, distance: c.distance, value: c.value, status: c.status, carrier: c.carrier as number | null });
  }

  let revealed: RevealedProgram[] | null = null;
  if (b.revealed !== null) {
    if (!Array.isArray(b.revealed) || b.revealed.length !== n) return null;
    revealed = [];
    for (const [index, pr] of b.revealed.entries()) {
      if (!isObject(pr) || !exact(pr, ['seat', 'commands', 'priority']) || pr.seat !== index + 1 ||
        !Array.isArray(pr.commands) || pr.commands.length !== 3 || !pr.commands.every(cmd => commandList.some(valid => valid === cmd)) ||
        (pr.priority !== null && pr.priority !== 0 && pr.priority !== 1 && pr.priority !== 2)) return null;
      revealed.push({ seat: pr.seat, commands: pr.commands as [Command, Command, Command], priority: pr.priority as 0 | 1 | 2 | null });
    }
  }

  let movements: Movement[] | null = null;
  if (b.lastTick !== null) {
    if (!isObject(b.lastTick) || !exact(b.lastTick, ['id', 'round', 'tick', 'movements', 'parcels']) ||
      typeof b.lastTick.id !== 'string' || !bounded(b.lastTick.round, 1, 8) || !bounded(b.lastTick.tick, 1, 3) ||
      !Array.isArray(b.lastTick.movements) || b.lastTick.movements.length !== n || !Array.isArray(b.lastTick.parcels)) return null;
    movements = [];
    for (const [index, m] of b.lastTick.movements.entries()) {
      if (!isObject(m) || !exact(m, ['seat', 'from', 'to', 'command', 'moved', 'reason', 'priority']) ||
        m.seat !== index + 1 || !isCoord(m.from) || !isCoord(m.to) ||
        !commandList.some(valid => valid === m.command) || typeof m.moved !== 'boolean') return null;
      movements.push({ seat: m.seat, from: m.from, to: m.to, command: m.command as Command, moved: m.moved, reason: typeof m.reason === 'string' ? m.reason : null });
    }
  }

  return {
    phase: b.phase as Phase, round: b.round as number, tick: b.tick as number, roadworks,
    depots, players, contracts, deliveredCount: b.deliveredCount as number, revealed, movements, winners: b.winners,
  };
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

export default function ClockworkHistory({ partyId }: { partyId: string }) {
  const preferences = useClubPreferences(), locale = preferences.locale, t = copies[locale];
  const base = '/api/parties/' + partyId + '/clockwork-history';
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
      board.phase === 'MATCH_OVER' ? t.end
      : board.phase === 'PLANNING' ? `${t.round} ${board.round} · ${t.planningOpen}`
      : board.phase === 'PROGRAM_REVEAL' ? `${t.round} ${board.round} · ${t.revealedPhase}`
      : board.phase === 'ROUND_RESULTS' ? `${t.round} ${board.round} · ${t.roundComplete}`
      : `${t.round} ${board.round} · ${t.tick} ${board.tick}`
    ) : '';

  const rwAx = board?.roadworks ? board.roadworks.a % 7 : 0, rwAy = board?.roadworks ? Math.floor(board.roadworks.a / 7) : 0;
  const rwBx = board?.roadworks ? board.roadworks.b % 7 : 0, rwBy = board?.roadworks ? Math.floor(board.roadworks.b / 7) : 0;

  return (
    <main className="club-surface cc-history" lang={locale} data-theme={preferences.afterHours ? 'after-hours' : 'daylight'}>
      <header><a href={'/game-night/' + partyId}>{t.back}</a><ClubPreferenceControls preferences={preferences} /></header>
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
      <button className="club-button" ref={button} aria-expanded={open} aria-controls="cc-replay" onClick={() => {
        if (open) { select(''); seek(0); button.current?.focus(); }
        setOpen(!open);
        retry(x => x + 1);
      }}>{open ? t.hide : t.show}</button>
      <section id="cc-replay" aria-label={t.board} hidden={!open}>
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
            <ol className="cc-h-cards">
              {board.players.map((p, i) => (
                <li key={i}>
                  <b>{p.name} ({p.robot})</b>
                  <span>{p.score} {t.pts} · {p.deliveries} {t.deliveries}{board.winners.includes(i + 1) ? ' · ' + t.winner : ''}</span>
                  <small>{t.passes}: {p.passes}{p.cargo ? ` · ${t.cargo}: ${p.cargo}` : ''}</small>
                </li>
              ))}
            </ol>
            {board.revealed && (
              <>
                <h2>{t.programs}</h2>
                <ol className="cc-h-cards">
                  {board.revealed.map((pr, i) => (
                    <li key={i}>
                      <b>{board.players[pr.seat - 1]?.name}</b>
                      <span>{pr.commands.map((cmd, tickIdx) => `${t.commands[cmd]}${pr.priority === tickIdx ? '*' : ''}`).join(' → ')}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {board.movements && (
              <>
                <h2>{t.movements}</h2>
                <ol className="cc-h-cards">
                  {board.movements.map((mv, i) => (
                    <li key={i}>
                      <b>{board.players[mv.seat - 1]?.name}</b>
                      <span>{t.commands[mv.command]} · {mv.moved ? t.moved : `${t.blocked}${mv.reason ? ` (${mv.reason})` : ''}`}</span>
                      <small>({mv.from.x},{mv.from.y}) → ({mv.to.x},{mv.to.y})</small>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <h2>{t.contracts} ({t.deliveredTotal}: {board.deliveredCount})</h2>
            <ol className="cc-h-cards">
              {board.contracts.length ? board.contracts.map((c, i) => (
                <li key={i}>
                  <b>{c.id} · {c.value} {t.pts}</b>
                  <span>{c.pickup} → {c.destination}</span>
                  <small>{c.carrier ? `${t.carriedBy} ${board.players[c.carrier - 1]?.name}` : t.available}</small>
                </li>
              )) : <li><span>{t.none}</span></li>}
            </ol>
            <h2>{t.city}</h2>
            <div className="cc-h-map-wrap">
              <svg className="cc-h-map" role="img" aria-label={t.city} viewBox="-0.6 -0.6 7.2 7.2">
                {Array.from({ length: 49 }, (_, idx) => {
                  const x = idx % 7, y = Math.floor(idx / 7);
                  return <rect key={idx} className="cc-h-cell" x={x - 0.45} y={y - 0.45} width={0.9} height={0.9} rx={0.12} strokeWidth={0.04} />;
                })}
                {board.roadworks && (
                  <line x1={(rwAx + rwBx) / 2 - (rwAy === rwBy ? 0 : 0.28)} y1={(rwAy + rwBy) / 2 - (rwAx === rwBx ? 0 : 0.28)}
                    x2={(rwAx + rwBx) / 2 + (rwAy === rwBy ? 0 : 0.28)} y2={(rwAy + rwBy) / 2 + (rwAx === rwBx ? 0 : 0.28)}
                    stroke="#b34a2f" strokeWidth={0.12} strokeLinecap="round">
                    <title>{t.roadworks}</title>
                  </line>
                )}
                {board.depots.map((d, i) => (
                  <g key={i} transform={`translate(${d.x}, ${d.y})`}>
                    <title>{d.id} {d.name}</title>
                    <circle r={0.28} fill="none" stroke="currentColor" strokeWidth={0.05} />
                    <text y={0.12} textAnchor="middle" fontSize="0.34" fill="currentColor" fontWeight="600">{d.id}</text>
                  </g>
                ))}
                {board.players.map((p, i) => (
                  <g key={i} transform={`translate(${p.position.x}, ${p.position.y})`}>
                    <title>{p.name} ({p.robot})</title>
                    <rect className="cc-h-bot-box" x={-0.36} y={-0.36} width={0.72} height={0.72} rx={0.14} />
                    <text className="cc-h-bot-label" y={0.13} textAnchor="middle" fontSize="0.35" fontWeight="700">{p.robot}</text>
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
