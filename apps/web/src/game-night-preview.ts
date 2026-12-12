import { useEffect, useState } from 'react';

export const gameNightEnabled = import.meta.env.VITE_GAME_NIGHT_PREVIEW === '1';
const tailnetBuild = import.meta.env.VITE_GAME_NIGHT_TAILNET === '1';

export function useGameNightAccess() {
  const [available, setAvailable] = useState<{ canLaunch: boolean } | false | null>(null);
  useEffect(() => {
    const isLocal = location.hostname === '127.0.0.1';
    const isTailnet = tailnetBuild && location.protocol === 'https:' && location.port === '' &&
      /^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(location.hostname);
    if (!gameNightEnabled || (!isLocal && !isTailnet)) {
      setAvailable(false);
      return;
    }
    const controller = new AbortController();
    void fetch('/api/parties', { cache: 'no-store', signal: controller.signal })
      .then(response => {
        const transportMatches = isLocal || response.headers.get('x-opentaverns-party-tailnet') === '1';
        if (!controller.signal.aborted) setAvailable(response.status === 204 && transportMatches &&
          { canLaunch: response.headers.get('x-opentaverns-party-launch') === '1' });
      })
      .catch(() => { if (!controller.signal.aborted) setAvailable(false); });
    return () => controller.abort();
  }, []);
  return available;
}

export const gameNightLabel = { en: 'Game Night', de: 'Spieleabend', vi: 'Đêm trò chơi' };
export const gameNightReturn = { en: 'Back to Game Night', de: 'Zurück zum Spieleabend', vi: 'Về đêm trò chơi' };
