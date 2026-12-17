import { useEffect, useRef, useState } from 'react';
import { board } from '@opentaverns/saigon-grid/client';
import type { HearthlandsReview } from '../../server/src/hearthlands-review-store';
import type { SaigonGridReview } from '../../server/src/saigon-grid-review-store';
import type { WerewolfReview } from '../../server/src/werewolf-review-store';
import type { PartyReviewKind } from './party-review-preview';
import type { RulesLocale } from './Rules';

const copy = {
  en: {
    badge: 'Post-match recap',
    choose: 'Choose a match', loading: 'Loading recap…', error: 'This recap is unavailable.', retry: 'Try again',
    empty: 'No recaps are available for this game.',
    seat: 'Seat', you: 'You', turn: 'Turn', winner: 'Winner', winners: 'Winners',
    renown: 'Renown', publicRenown: 'Public', structures: 'Lodges / Halls / Trails', scouts: 'Scouts', awards: 'Great Route / Vanguard',
    credits: 'Credits', status: 'Status', active: 'Solvent', insolvent: 'Insolvent', holdings: 'Holdings', dev: 'Developments',
    landmarks: 'Landmarks', mortgaged: 'Mortgaged', ledger: 'Recent public ledger', bank: 'Treasury',
    outcome: 'Outcome', days: 'Days', role: 'Final role', alive: 'Survived', dead: 'Eliminated',
    ballots: 'Public ballots', deaths: 'Public eliminations', day: 'Day', none: 'None recorded',
    games: {
      hearthlands: { title: 'Hearthlands recaps', show: 'Show Hearthlands recaps', hide: 'Hide Hearthlands recaps' },
      'saigon-grid': { title: 'Saigon Grid recaps', show: 'Show Saigon Grid recaps', hide: 'Hide Saigon Grid recaps' },
      werewolf: { title: 'Werewolf recaps', show: 'Show Werewolf recaps', hide: 'Hide Werewolf recaps' },
    },
    teams: { VILLAGE: 'The Village', WEREWOLVES: 'The Werewolves', LOVERS: 'The Lovers', NO_WINNER: 'No side won' },
    ballotKinds: { SHERIFF_ELECTION: 'Sheriff election', VILLAGE_VOTE: 'Village vote' },
    deathSources: { WEREWOLVES: 'Werewolves', VILLAGE_VOTE: 'Village vote', WITCH: 'Witch potion', HUNTER: 'Hunter shot', LOVER: 'Heartbreak' },
  },
  de: {
    badge: 'Nachbericht',
    choose: 'Partie wählen', loading: 'Bericht wird geladen…', error: 'Dieser Bericht ist nicht verfügbar.', retry: 'Erneut versuchen',
    empty: 'Für dieses Spiel sind keine Berichte verfügbar.',
    seat: 'Platz', you: 'Du', turn: 'Zug', winner: 'Sieg', winners: 'Siege',
    renown: 'Ansehen', publicRenown: 'Öffentlich', structures: 'Hütten / Hallen / Wege', scouts: 'Späher', awards: 'Große Route / Vorhut',
    credits: 'Guthaben', status: 'Status', active: 'Zahlungsfähig', insolvent: 'Insolvent', holdings: 'Grundstücke', dev: 'Ausbauten',
    landmarks: 'Wahrzeichen', mortgaged: 'Beliehen', ledger: 'Jüngste öffentliche Buchungen', bank: 'Stadtkasse',
    outcome: 'Ergebnis', days: 'Tage', role: 'Endrolle', alive: 'Überlebt', dead: 'Ausgeschieden',
    ballots: 'Öffentliche Abstimmungen', deaths: 'Öffentliche Verluste', day: 'Tag', none: 'Keine Einträge',
    games: {
      hearthlands: { title: 'Hearthlands-Berichte', show: 'Hearthlands-Berichte anzeigen', hide: 'Hearthlands-Berichte ausblenden' },
      'saigon-grid': { title: 'Saigon-Grid-Berichte', show: 'Saigon-Grid-Berichte anzeigen', hide: 'Saigon-Grid-Berichte ausblenden' },
      werewolf: { title: 'Werwolf-Berichte', show: 'Werwolf-Berichte anzeigen', hide: 'Werwolf-Berichte ausblenden' },
    },
    teams: { VILLAGE: 'Das Dorf', WEREWOLVES: 'Die Werwölfe', LOVERS: 'Die Verliebten', NO_WINNER: 'Kein Sieger' },
    ballotKinds: { SHERIFF_ELECTION: 'Hauptmann-Wahl', VILLAGE_VOTE: 'Dorfabstimmung' },
    deathSources: { WEREWOLVES: 'Werwölfe', VILLAGE_VOTE: 'Dorfabstimmung', WITCH: 'Trank', HUNTER: 'Jägerschuss', LOVER: 'Liebeskummer' },
  },
  vi: {
    badge: 'Tóm tắt sau ván',
    choose: 'Chọn một ván', loading: 'Đang tải tóm tắt…', error: 'Không thể mở bản tóm tắt này.', retry: 'Thử lại',
    empty: 'Không có bản tóm tắt cho trò chơi này.',
    seat: 'Ghế', you: 'Bạn', turn: 'Lượt', winner: 'Thắng', winners: 'Thắng',
    renown: 'Danh vọng', publicRenown: 'Công khai', structures: 'Nhà / Sảnh / Đường', scouts: 'Trinh sát', awards: 'Đại lộ / Tiên phong',
    credits: 'Tín dụng', status: 'Tình trạng', active: 'Còn vốn', insolvent: 'Phá sản', holdings: 'Tài sản', dev: 'Công trình',
    landmarks: 'Công trình lớn', mortgaged: 'Thế chấp', ledger: 'Sổ cái công khai gần nhất', bank: 'Ngân khố',
    outcome: 'Kết quả', days: 'Ngày', role: 'Vai cuối', alive: 'Sống sót', dead: 'Bị loại',
    ballots: 'Phiếu bầu công khai', deaths: 'Loại công khai', day: 'Ngày', none: 'Không có',
    games: {
      hearthlands: { title: 'Tóm tắt Hearthlands', show: 'Hiện tóm tắt Hearthlands', hide: 'Ẩn tóm tắt Hearthlands' },
      'saigon-grid': { title: 'Tóm tắt Saigon Grid', show: 'Hiện tóm tắt Saigon Grid', hide: 'Ẩn tóm tắt Saigon Grid' },
      werewolf: { title: 'Tóm tắt Ma Sói', show: 'Hiện tóm tắt Ma Sói', hide: 'Ẩn tóm tắt Ma Sói' },
    },
    teams: { VILLAGE: 'Phe dân làng', WEREWOLVES: 'Phe ma sói', LOVERS: 'Cặp tình nhân', NO_WINNER: 'Không có phe thắng' },
    ballotKinds: { SHERIFF_ELECTION: 'Bầu trưởng làng', VILLAGE_VOTE: 'Bỏ phiếu làng' },
    deathSources: { WEREWOLVES: 'Ma sói', VILLAGE_VOTE: 'Dân làng treo cổ', WITCH: 'Thuốc phù thủy', HUNTER: 'Phát súng thợ săn', LOVER: 'Chết theo người yêu' },
  },
};

type MatchItem = { matchId: string; completedAt: number; kind: 'recap' };
type Detail = { matchId: string; completedAt: number; kind: 'recap'; self: number; report: HearthlandsReview | SaigonGridReview | WerewolfReview };
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const int = (value: unknown, min = 0): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min;

function parseMatches(value: unknown): MatchItem[] | null {
  if (!isObject(value) || !Array.isArray(value.matches) || value.matches.length > 64) return null;
  const out: MatchItem[] = [];
  for (const item of value.matches) {
    if (!isObject(item) || typeof item.matchId !== 'string' || !/^[a-f0-9]{24}$/.test(item.matchId) ||
      !int(item.completedAt) || item.kind !== 'recap') return null;
    out.push({ matchId: item.matchId, completedAt: item.completedAt, kind: 'recap' });
  }
  return out;
}

function parseDetail(value: unknown, expectedMatch: string): Detail | null {
  if (!isObject(value) || value.matchId !== expectedMatch || !int(value.completedAt) ||
    value.kind !== 'recap' || !int(value.self, 1) || !isObject(value.report)) return null;
  return value as unknown as Detail;
}

export default function PartyReviewPanels({ gameId, partyId, locale }: {
  gameId: PartyReviewKind; partyId: string; locale: RulesLocale;
}) {
  const t = copy[locale];
  const labels = t.games[gameId];
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<MatchItem[] | null>(null);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState(false);
  const [nonce, retry] = useState(0);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const endpoint = `/api/parties/${partyId}/${gameId}-review`;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setError(false);
    fetch(endpoint, { cache: 'no-store', mode: 'same-origin', redirect: 'error', signal: controller.signal })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(raw => {
        const list = parseMatches(raw);
        if (!list) throw Error();
        if (controller.signal.aborted) return;
        list.sort((a, b) => b.completedAt - a.completedAt || (a.matchId < b.matchId ? 1 : -1));
        setMatches(list);
        setSelected(current => list.some(m => m.matchId === current) ? current : list[0]?.matchId ?? '');
      })
      .catch(() => { if (!controller.signal.aborted) { setMatches(null); setError(true); } });
    return () => controller.abort();
  }, [open, endpoint, nonce]);

  useEffect(() => {
    if (!open || !selected) { setDetail(null); return; }
    const controller = new AbortController();
    setError(false);
    setDetail(null);
    fetch(`${endpoint}/${selected}`, { cache: 'no-store', mode: 'same-origin', redirect: 'error', signal: controller.signal })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(raw => {
        const parsed = parseDetail(raw, selected);
        if (!parsed) throw Error();
        if (!controller.signal.aborted) setDetail(parsed);
      })
      .catch(() => { if (!controller.signal.aborted) { setDetail(null); setError(true); } });
    return () => controller.abort();
  }, [open, selected, endpoint, nonce]);

  const hide = () => {
    setOpen(false);
    queueMicrotask(() => toggleRef.current?.focus());
  };

  if (!open) {
    return <button type="button" className="club-button" ref={toggleRef} onClick={() => setOpen(true)}>{labels.show}</button>;
  }

  return <section className="night-party-recap" aria-label={labels.title}>
    <div className="night-party-recap-head">
      <div><span className="night-party-tag">{t.badge}</span><h3>{labels.title}</h3></div>
      <button type="button" className="club-button" onClick={hide}>{labels.hide}</button>
    </div>
    {error ? <p role="alert">{t.error} <button type="button" className="club-button" onClick={() => retry(n => n + 1)}>{t.retry}</button></p>
      : !matches ? <p role="status">{t.loading}</p>
        : !matches.length ? <p>{t.empty}</p> : <>
          {matches.length > 1 && <label className="night-party-recap-pick">
            {t.choose}
            <select value={selected} onChange={e => setSelected(e.target.value)}>
              {matches.map((item, idx) => <option key={item.matchId} value={item.matchId}>
                #{idx + 1} · {new Date(item.completedAt).toLocaleString(locale)}
              </option>)}
            </select>
          </label>}
          {!detail ? <p role="status">{t.loading}</p> : <ReportBody gameId={gameId} detail={detail} locale={locale}/>}
        </>}
  </section>;
}

function ReportBody({ gameId, detail, locale }: { gameId: PartyReviewKind; detail: Detail; locale: RulesLocale }) {
  const t = copy[locale];
  const seatLabel = (seat: number | null) => {
    if (seat === null) return t.bank;
    return seat === detail.self ? `${t.seat} ${seat} (${t.you})` : `${t.seat} ${seat}`;
  };
  if (gameId === 'hearthlands') {
    const report = detail.report as HearthlandsReview;
    return <>
      <p>{t.turn}: <strong>{report.turn}</strong> · {t.winner}: <strong>{seatLabel(report.winnerSeat)}</strong> · {t.awards}:{' '}
        <strong>{report.routeOwnerSeat ? seatLabel(report.routeOwnerSeat) : '—'} / {report.vanguardOwnerSeat ? seatLabel(report.vanguardOwnerSeat) : '—'}</strong></p>
      <ul className="night-party-recap-list">
        {report.standings.map(s => <li key={s.seat}>
          <strong><span style={{ color: s.color }}>{s.sigil}</span> {seatLabel(s.seat)}</strong>
          <span>{t.renown}: {s.finalRenown} ({t.publicRenown} {s.publicRenown}) · {t.structures}: {s.lodgesBuilt}/{s.hallsBuilt}/{s.trailsBuilt} · {t.scouts}: {s.playedScouts}</span>
        </li>)}
      </ul>
    </>;
  }
  if (gameId === 'saigon-grid') {
    const report = detail.report as SaigonGridReview;
    return <>
      <p>{t.turn}: <strong>{report.turn}</strong> · {t.winner}: <strong>{seatLabel(report.winnerSeat)}</strong></p>
      <ul className="night-party-recap-list">
        {report.standings.map(s => <li key={s.seat}>
          <strong>{seatLabel(s.seat)}</strong>
          <span>{s.eliminated ? t.insolvent : t.active} · {t.credits}: {s.credits} · {t.holdings}: {s.holdingsCount} ({t.dev} {s.developments}, {t.landmarks} {s.landmarks}, {t.mortgaged} {s.mortgagedCount})</span>
        </li>)}
      </ul>
      {report.ledger.length > 0 && <details>
        <summary>{t.ledger} ({report.ledger.length})</summary>
        <ul className="night-party-recap-list">
          {report.ledger.map((item, i) => <li key={i}>
            <strong>{item.kind}{item.space !== undefined && board[item.space] ? ` · ${board[item.space]!.name}` : ''}</strong>
            <span>{seatLabel(item.fromSeat)} → {seatLabel(item.toSeat)} · {item.amount}</span>
          </li>)}
        </ul>
      </details>}
    </>;
  }
  const report = detail.report as WerewolfReview;
  return <>
    <p>{t.days}: <strong>{report.days}</strong> · {t.outcome}: <strong>{t.teams[report.outcome]}</strong></p>
    <ul className="night-party-recap-list">
      {report.seats.map(s => <li key={s.seat}>
        <strong>{seatLabel(s.seat)}</strong>
        <span>{s.role} · {s.alive ? t.alive : t.dead}{s.won ? ` · ${t.winner}` : ''}</span>
      </li>)}
    </ul>
    {report.ballots.length > 0 && <details>
      <summary>{t.ballots} ({report.ballots.length})</summary>
      <ul className="night-party-recap-list">
        {report.ballots.map((b, i) => <li key={i}>
          <strong>{t.day} {b.day} · {t.ballotKinds[b.kind]}</strong>
          <span>{b.resultSeat ? `${t.winner}: ${seatLabel(b.resultSeat)}` : t.none}</span>
        </li>)}
      </ul>
    </details>}
    {report.deaths.length > 0 && <details>
      <summary>{t.deaths} ({report.deaths.length})</summary>
      <ul className="night-party-recap-list">
        {report.deaths.map((d, i) => <li key={i}>
          <strong>{t.day} {d.day} · {seatLabel(d.seat)}</strong>
          <span>{t.deathSources[d.source]}</span>
        </li>)}
      </ul>
    </details>}
  </>;
}
