import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { applyAction, createGame, project } from '@opentaverns/mosaic';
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
const revision = z.number().int().min(0).max(20);
const actionId = z.string().min(1).max(64).refine(v => !/[^A-Za-z0-9_-]/.test(v));
const tileId = z.string().min(1).max(32).refine(v => !/[^a-zA-Z0-9-]/.test(v));
const cell = z.number().int().min(0).max(4);
const tile = z.strictObject({tile:tileId,row:cell,col:cell});
const draft = z.strictObject({type:z.literal('DRAFT_AND_PLACE'),round:z.number().int().min(1).max(10),
  turn:z.number().int().min(1).max(20),revision,offer:tileId,placements:z.tuple([tile,tile])});
const receipt = z.strictObject({seat:z.union([z.literal(0),z.literal(1)]),actionId,action:draft});
export const playableRoomSchema = matchedRoomSchema.extend({moves:z.array(receipt).max(20)});
const request = z.strictObject({match:id,expectedRevision:revision,actionId,action:draft});
export function readMatchedMove(input:unknown) {
  const q = request.safeParse(input);
  return q.success ? q.data : null;
}
export type MatchedMove = z.infer<typeof request>;
export type MatchedMoveReceipt = {match:string;actionId:string;revision:number};
export type MatchedRoom = z.infer<typeof playableRoomSchema>;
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
  return playableRoomSchema.parse({ intent: i.id, accounts: [...i.accounts], createdAt: now, seed: randomBytes(4).readUInt32BE(), engine: 'mosaic-v1', moves:[] });
}
// Engine seats are table-local aliases, not account IDs, tokens, or global handles.
const seats: [{id:string;name:string},{id:string;name:string}] = [{id:'seat-1',name:'1'}, {id:'seat-2',name:'2'}];
function seatFor(room:MatchedRoom,account:string,permits:PairPolicy){
  if (!validMatchId(account) || !playableRoomSchema.safeParse(room).success) return null;
  const pos = room.accounts.indexOf(account);
  return (pos === 0 || pos === 1) && pairAllowed(room.accounts,permits) ? pos : null;
}
function replay(room:MatchedRoom){
  let game = createGame(seats,room.seed);
  // Stored gameplay is not evidence that either browser is connected.
  for (const player of game.players) player.connected = false;
  for (const move of room.moves) game = applyAction(game,seats[move.seat].id,move.action);
  return game;
}
export function openingFor(room:MatchedRoom,account:string,permits:PairPolicy) {
  const pos = seatFor(room,account,permits);
  if (pos === null) return null;
  return { match:room.intent, game:'mosaic' as const, seat:seats[pos].id, opening:project(replay(room)) };
}
export function decideMatchedMove(room:MatchedRoom,account:string,q:MatchedMove,permits:PairPolicy):
  {receipt:MatchedMoveReceipt;room?:MatchedRoom}|null {
  const pos = seatFor(room,account,permits);
  if (pos === null || q.match !== room.intent) return null;
  const game = replay(room); // replay the validated, bounded canonical action ledger
  const prior = room.moves.findIndex(move=>move.seat===pos&&move.actionId===q.actionId);
  if (prior !== -1) return q.expectedRevision === prior && isDeepStrictEqual(room.moves[prior]!.action,q.action)
    ? {receipt:{match:room.intent,actionId:q.actionId,revision:prior+1}} : null;
  if (q.expectedRevision !== game.revision || q.action.revision !== game.revision || game.phase !== 'DRAFTING' ||
      game.active !== seats[pos].id) return null;
  try {
    const next = applyAction(game,seats[pos].id,q.action);
    return {receipt:{match:room.intent,actionId:q.actionId,revision:next.revision},
      room:{...room,moves:[...room.moves,{seat:pos,actionId:q.actionId,action:q.action}]}};
  } catch { return null; }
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

// Called after body parsing by a future transport. Session and pair policy are
// resolved for every operation, including exact retries; no claimed actor crosses
// the seam. The durable receipt returns the original revision, not state.
export function moveMatchedRoomForSession(store:MatchmakingStore,sessions:Pick<ClubSessionStore,'resolve'>,
  token:string,input:unknown,now:number,permits:PairPolicy):MatchedMoveReceipt|null {
  if (!validRoomClock(now)) return null;
  const q = readMatchedMove(input);
  if (!q) return null;
  const account = resolveSessionAccount(sessions,token);
  try { return account ? store.moveOpening(account,q,now,permits) : null; }
  catch { return null; }
}
