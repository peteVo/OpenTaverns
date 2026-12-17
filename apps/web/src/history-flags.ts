import { gameNightEnabled } from './game-night-preview';

export const historyDisabled = import.meta.env.VITE_DISABLE_HISTORY === '1';
export const historyOn = (flag: string | undefined) => !historyDisabled && flag !== '0';
export const partyHistoryOn = (flag: string | undefined) => gameNightEnabled && historyOn(flag);
