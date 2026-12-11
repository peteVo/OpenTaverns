import { useState, useEffect } from 'react';
export const newGamesBuild = import.meta.env.VITE_NEW_GAMES_PREVIEW === '1';
// null means permission is still being checked; never expose previews optimistically.
export function useNewGamesAccess() {
  const [enabled, setEnabled] = useState<boolean|null>(newGamesBuild ? null : false);
  useEffect(() => {
    if (!newGamesBuild) return;
    const controller = new AbortController();
    void fetch('/api/previews/new-games', { credentials:'omit', cache:'no-store', redirect:'error', signal:controller.signal })
      .then(async r => r.ok && (await r.json())?.enabled === true)
      .then(ok => { if (!controller.signal.aborted) setEnabled(ok); })
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);
  return enabled;
}
