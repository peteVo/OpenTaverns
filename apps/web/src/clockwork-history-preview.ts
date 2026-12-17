import { useEffect, useState } from 'react';
import { partyHistoryOn } from './history-flags';

export const clockworkHistoryBuild = partyHistoryOn(import.meta.env.VITE_CLOCKWORK_HISTORY_PREVIEW);
export const clockworkHistoryLabel = { en: 'Clockwork replays', de: 'Clockwork-Wiederholungen', vi: 'Xem lại ván Clockwork' };

export function useClockworkHistoryAccess() {
  const [enabled, setEnabled] = useState<boolean | null>(clockworkHistoryBuild ? null : false);
  useEffect(() => {
    if (!clockworkHistoryBuild) return;
    const controller = new AbortController();
    fetch('/api/previews/clockwork-history', { mode: 'same-origin', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal })
      .then(async r => r.ok && (await r.json())?.enabled === true)
      .then(value => { if (!controller.signal.aborted) setEnabled(value); })
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);
  return enabled;
}
