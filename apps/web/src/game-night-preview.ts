import { useEffect, useState } from 'react';

export const gameNightEnabled = import.meta.env.VITE_GAME_NIGHT_PREVIEW === '1';

export function useGameNightAccess() {
  const [available, setAvailable] = useState<{ canLaunch: boolean } | false | null>(null);
  useEffect(() => {
    if (!gameNightEnabled || location.hostname !== '127.0.0.1') {
      setAvailable(false);
      return;
    }
    const controller = new AbortController();
    void fetch('/api/parties', { cache: 'no-store', signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setAvailable(response.status === 204 && { canLaunch: response.headers.get('x-opentaverns-party-launch') === '1' });
      })
      .catch(() => { if (!controller.signal.aborted) setAvailable(false); });
    return () => controller.abort();
  }, []);
  return available;
}

export const gameNightLabel = { en: 'Game Night', de: 'Spieleabend', vi: 'Đêm trò chơi' };
export const gameNightReturn = { en: 'Back to Game Night', de: 'Zurück zum Spieleabend', vi: 'Về đêm trò chơi' };
