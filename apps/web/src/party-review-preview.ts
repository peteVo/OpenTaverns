import { useEffect, useState } from 'react';
import { partyHistoryOn } from './history-flags';

export type PartyReviewKind = 'hearthlands' | 'saigon-grid' | 'werewolf';

export const hearthlandsReviewBuild = partyHistoryOn(import.meta.env.VITE_HEARTHLANDS_REVIEW_PREVIEW);
export const saigonGridReviewBuild = partyHistoryOn(import.meta.env.VITE_SAIGON_GRID_REVIEW_PREVIEW);
export const werewolfReviewBuild = partyHistoryOn(import.meta.env.VITE_WEREWOLF_REVIEW_PREVIEW);

function useReviewProbe(active: boolean, endpoint: string) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!active) { setEnabled(false); return; }
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', mode: 'same-origin', credentials: 'omit', redirect: 'error', signal: controller.signal })
      .then(async response => response.ok && (await response.json())?.enabled === true)
      .then(ok => { if (!controller.signal.aborted) setEnabled(ok); })
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, [active, endpoint]);
  return enabled;
}

export function usePartyReviewAccess() {
  const hearthlands = useReviewProbe(hearthlandsReviewBuild, '/api/previews/hearthlands-review');
  const saigonGrid = useReviewProbe(saigonGridReviewBuild, '/api/previews/saigon-grid-review');
  const werewolf = useReviewProbe(werewolfReviewBuild, '/api/previews/werewolf-review');
  return { hearthlands, 'saigon-grid': saigonGrid, werewolf };
}
