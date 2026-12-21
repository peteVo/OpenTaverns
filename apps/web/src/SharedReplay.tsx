import { useEffect, useState } from 'react';
import { gameCatalog, type GameId } from '@opentaverns/game-catalog';
import { ClubPreferenceControls, ClubWordmark, useClubPreferences } from './ClubPreferences';
import './catalogue.css';

type PublicStanding = { playerName: string; outcome: 'win' | 'shared-win' | 'team-win' | 'loss' | 'no-winner'; winningTeam?: string };
type PublicShare = { version: 1; shareId: string; gameId: GameId; completedAt: number; playerCount: number; standings: PublicStanding[] };

const copy = {
  en: { title: 'Shared match recap', loading: 'Loading shared recap…', unavailable: 'This shared recap is unavailable. All human participants must grant consent before a link opens.', back: 'Back to game shelf', players: 'players', completed: 'Completed', outcomes: { win: 'Won', 'shared-win': 'Shared win', 'team-win': 'Team win', loss: 'Loss', 'no-winner': 'No winner' } },
  de: { title: 'Geteilter Rückblick', loading: 'Rückblick wird geladen…', unavailable: 'Dieser Link ist nicht verfügbar. Alle Mitspielenden müssen zustimmen, bevor er geöffnet wird.', back: 'Zur Spieleauswahl', players: 'Personen', completed: 'Beendet', outcomes: { win: 'Sieg', 'shared-win': 'Geteilter Sieg', 'team-win': 'Teamsieg', loss: 'Niederlage', 'no-winner': 'Kein Sieger' } },
  vi: { title: 'Tóm tắt ván đấu đã chia sẻ', loading: 'Đang tải bản tóm tắt…', unavailable: 'Liên kết này không khả dụng. Tất cả người chơi cần đồng ý trước khi chia sẻ công khai.', back: 'Về kệ trò chơi', players: 'người chơi', completed: 'Hoàn tất', outcomes: { win: 'Thắng', 'shared-win': 'Đồng hạng nhất', 'team-win': 'Thắng theo đội', loss: 'Thua', 'no-winner': 'Không có người thắng' } },
};

export default function SharedReplay({ shareId }: { shareId: string }) {
  const preferences = useClubPreferences();
  const { locale, afterHours } = preferences;
  const t = copy[locale];
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'missing'; data?: PublicShare }>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/replay-share/public/${shareId}`, { cache: 'no-store', credentials: 'omit', signal: controller.signal })
      .then(async res => {
        if (!res.ok) return setState({ status: 'missing' });
        const data = await res.json() as PublicShare;
        setState({ status: 'ready', data });
      })
      .catch(() => { if (!controller.signal.aborted) setState({ status: 'missing' }); });
    return () => controller.abort();
  }, [shareId]);

  return <main className="club-surface club-home" data-theme={afterHours ? 'after-hours' : 'daylight'} lang={locale}>
    <header className="club-masthead"><div className="club-header-inner">
      <ClubWordmark />
      <nav><ClubPreferenceControls preferences={preferences} /></nav>
    </div></header>
    <div className="club-layout" style={{ display: 'block', maxWidth: 720 }}>
      <h1>{t.title}</h1>
      {state.status === 'loading' && <p role="status">{t.loading}</p>}
      {state.status === 'missing' && <p role="alert">{t.unavailable}</p>}
      {state.status === 'ready' && state.data && <section className="club-entry">
        <h2>{gameCatalog[state.data.gameId].name}</h2>
        <p>{state.data.playerCount} {t.players} · {t.completed}: {new Date(state.data.completedAt).toLocaleDateString(locale)}</p>
        <ul>
          {state.data.standings.map((row, idx) => <li key={`${row.playerName}-${idx}`}>
            <strong>{row.playerName}</strong> — {t.outcomes[row.outcome]}{row.winningTeam ? ` (${row.winningTeam})` : ''}
          </li>)}
        </ul>
      </section>}
      <p><a className="club-button" href="/">{t.back}</a></p>
    </div>
  </main>;
}
