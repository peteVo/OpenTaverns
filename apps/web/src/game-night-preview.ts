import { useEffect, useState } from 'react';

export const gameNightEnabled = import.meta.env.VITE_DISABLE_GAME_NIGHT !== '1';
const tailnetBuild = import.meta.env.VITE_GAME_NIGHT_TAILNET === '1';

export function useGameNightAccess() {
  const [available, setAvailable] = useState<{ canLaunch: boolean } | false | null>(null);
  useEffect(() => {
    const isTailnetHost = /^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(location.hostname);
    if (!gameNightEnabled || (isTailnetHost && (!tailnetBuild || location.protocol !== 'https:' || location.port !== ''))) {
      setAvailable(false);
      return;
    }
    const controller = new AbortController();
    void fetch('/api/parties', { cache: 'no-store', signal: controller.signal })
      .then(response => {
        const transportMatches = !isTailnetHost || response.headers.get('x-opentaverns-party-tailnet') === '1';
        void response.text().catch(() => {});
        if (!controller.signal.aborted) setAvailable(response.status === 204 && transportMatches &&
          { canLaunch: response.headers.get('x-opentaverns-party-launch') === '1' });
      })
      .catch(() => { if (!controller.signal.aborted) setAvailable(false); });
    return () => controller.abort();
  }, []);
  return available;
}

export const gameNightLabel = { en: 'Game Night', de: 'Spieleabend', vi: 'Đêm trò chơi', fr: 'Soirée jeux', es: 'Noche de juegos' };
export const gameNightReturn = { en: 'Back to Game Night', de: 'Zurück zum Spieleabend', vi: 'Về đêm trò chơi', fr: 'Retour à la soirée', es: 'Volver a la noche' };
