import { useEffect, useState } from 'react';
import { partyHistoryOn } from './history-flags';

export const wildwaysHistoryBuild = partyHistoryOn(import.meta.env.VITE_WILDWAYS_HISTORY_PREVIEW);
export const wildwaysHistoryLabel = { en: 'Wildways replays', de: 'Wildways-Wiederholungen', vi: 'Xem lại ván Wildways' };

export function useWildwaysHistoryAccess() {
  const [enabled, setEnabled] = useState<boolean | null>(wildwaysHistoryBuild ? null : false);
  useEffect(() => {
    if (!wildwaysHistoryBuild) return;
    const controller = new AbortController();
    fetch('/api/previews/wildways-history', { mode: 'same-origin', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal })
      .then(async r => r.ok && (await r.json())?.enabled === true)
      .then(value => { if (!controller.signal.aborted) setEnabled(value); })
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);
  return enabled;
}
