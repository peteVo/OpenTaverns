import { useState, useEffect } from 'react';

export const newGamesBuild = import.meta.env.VITE_DISABLE_NEW_GAMES !== '1';

// null means permission is still being checked; confirm server capability before exposing routes.
export function useNewGamesAccess() {
  const [enabled, setEnabled] = useState<boolean | null>(newGamesBuild ? null : false);
  useEffect(() => {
    if (!newGamesBuild) return;
    const controller = new AbortController();
    void fetch('/api/capabilities', { credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal })
      .then(async r => {
        if (!r.ok) return false;
        const data = (await r.json()) as { games?: unknown };
        return Array.isArray(data?.games) && data.games.includes('cipher') && data.games.includes('guildforge');
      })
      .then(ok => { if (!controller.signal.aborted) setEnabled(ok); })
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);
  return enabled;
}
