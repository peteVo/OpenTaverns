import { randomBytes } from 'node:crypto';
import { createGame, project } from '@opentaverns/mosaic';
import { z } from 'zod';
import type { ClubSessionStore } from './club-session-store';
import type { MatchmakingStore } from './matchmaking-store';
import type { MatchIntent } from './matchmaking-model';

// Internal single-writer handoff, never a guest-room code or bearer credential.
// A future live transport must keep the binding on every read/action, not
// release it to the ordinary join-by-code or spectator paths.
const id = z.string().length(32).regex(/^[a-f0-9]{32}$/);
export const validMatchId = (value: unknown) => id.safeParse(value).success;
export const validRoomClock = (now: number) => Number.isSafeInteger(now) && now >= 0 && now <= Number.MAX_SAFE_INTEGER - 300;
export const matchedRoomSchema = z.strictObject({
  intent: id, accounts: z.tuple([id, id]), createdAt: z.number().int().nonnegative().safe(),
  seed: z.number().int().min(0).max(0xffffffff), engine: z.literal('mosaic-v1'),
});
export type MatchedRoom = z.infer<typeof matchedRoomSchema>;
export const roomLifetime = 24 * 60 * 60; // seconds; preview handoff/return window
export type PairPolicy = (from: string, to: string) => boolean;
export function pairAllowed(accounts: [string,string], permits: PairPolicy) {
  try {
    if (!Array.isArray(accounts) || accounts.length !== 2) return false;
    const [a,b] = accounts;
    return a !== b && validMatchId(a) && validMatchId(b) && permits(a,b) === true && permits(b,a) === true;
  }
  catch { return false; }
}
export function generateMatchedRoom(i: MatchIntent, now: number): MatchedRoom {
  return matchedRoomSchema.parse({ intent: i.id, accounts: [...i.accounts], createdAt: now, seed: randomBytes(4).readUInt32BE(), engine: 'mosaic-v1' });
}
// Engine seats are table-local aliases, not account IDs, tokens, or global handles.
const seats = [{id:'seat-1',name:'1'}, {id:'seat-2',name:'2'}];
export function openingFor(room: MatchedRoom, account: string, permits: PairPolicy) {
  if (!validMatchId(account) || !matchedRoomSchema.safeParse(room).success) return null;
  const pos = room.accounts.indexOf(account);
  if (pos < 0 || !pairAllowed(room.accounts,permits)) return null;
  const game = createGame(seats,room.seed);
  // A stored opening is not evidence that either browser is connected.
  for (const player of game.players) player.connected = false;
  return { match:room.intent, game:'mosaic' as const, seat:seats[pos]!.id, opening:project(game) };
}

// Trusted transport seam. Never accept a client-supplied account/seat or retain
// its raw session. Every reopen resolves the still-current server-side session.
function resolveSessionAccount(sessions: Pick<ClubSessionStore,'resolve'>, token: string) {
  if (typeof token !== 'string' || token.length !== 64 || !/^[a-f0-9]{64}$/.test(token)) return null;
  try {
    const account = sessions.resolve(token);
    return account && validMatchId(account) ? account : null;
  } catch { return null; }
}

export function openMatchedRoomForSession(store: MatchmakingStore, sessions: Pick<ClubSessionStore,'resolve'>,
  token: string, match: string, now: number, permits: PairPolicy) {
  if (!validMatchId(match) || !validRoomClock(now)) return null;
  const account = resolveSessionAccount(sessions,token);
  try { return account ? store.admitOpening(account,match,now,permits) : null; }
  catch { return null; }
}

// The worker can settle the intent before either browser has observed it.
// Return only the newest own handles, not eligibility reasons, metadata or state.
export function listMatchedRoomsForSession(store: MatchmakingStore, sessions: Pick<ClubSessionStore,'resolve'>,
  token: string, now: number, permits: PairPolicy) {
  if (!validRoomClock(now)) return [];
  const account = resolveSessionAccount(sessions,token);
  try { return account ? store.readyOpenings(account,now,permits) : []; }
  catch { return []; }
}
