import { describe, expect, it } from 'vitest';
import { acknowledgeIntent, matchmakingView, newMatchmaking, queueCommand, reserveMatch } from './matchmaking-model';

const id = (n: number) => n.toString(16).padStart(32, '0');
const A = id(1), B = id(2), C = id(3), R = id(10);
const open = () => true;
const pool = { game: 'mosaic', seats: 2, mode: 'live', rules: 'standard' } as const;
const join = (actor: string, issuedAt = 1) => ({ type: 'join' as const, enrollment: actor, issuedAt, pool });
const enqueue = (...actors: string[]) => actors.reduce((s, actor) => queueCommand(s, actor, join(actor), 1, open), newMatchmaking());
const accept = { type: 'accept' as const, reservation: R };
describe('private Mosaic matchmaking model', () => {
  it('pairs FIFO without exposing identities or a global queue', () => {
    const state = reserveMatch(enqueue(A, C, B), 2, R, open);
    expect(state.offers[0]?.pair.map(e => e.account)).toEqual([A, C]);
    expect(matchmakingView(state, A, 2)).toEqual({
      phase: 'reserved', enrollment: A, reservation: R, expiresAt: 32, accepted: false,
    });
    expect(matchmakingView(state, id(900), 2)).toEqual({ phase: 'idle' });
    expect(matchmakingView(state, B, 2)).toEqual({ phase: 'waiting', enrollment: B, expiresAt: 301 });
    expect(queueCommand(state, B, accept, 2, open)).toEqual(state);
  });
  it('commits exactly one durable intent if both accept, across serialization', () => {
    const offered = reserveMatch(enqueue(A, B), 2, R, open);
    const first = queueCommand(offered, A, accept, 3, open);
    expect(queueCommand(first, A, accept, 3, open)).toEqual(first);
    const done = queueCommand(JSON.parse(JSON.stringify(first)), B, accept, 4, open);
    expect(done.intents).toEqual([{ id: R, pool, accounts: [A, B], committedAt: 4 }]);
    expect(queueCommand(done, B, accept, 5, open).intents).toEqual(done.intents);
    const ack = acknowledgeIntent(done, 5, R);
    expect(queueCommand(ack, A, join(A), 6, open).queue).toEqual([]);
  });
  it('drops both seats after scoped cancel/disconnect or exact expiry', () => {
    const offered = reserveMatch(enqueue(A, B), 2, R, open);
    const first = queueCommand(offered, A, accept, 3, open);
    const leave = { type: 'leave' as const, enrollment: B };
    expect(queueCommand(first, A, leave, 3, open)).toEqual(first);
    const cancelled = queueCommand(first, B, leave, 3, open);
    expect(queueCommand(cancelled, A, accept, 4, open).intents).toEqual([]);
    expect(matchmakingView(cancelled, A, 4)).toEqual({ phase: 'idle' });
    expect(queueCommand(first, B, accept, 32, open).intents).toEqual([]);
    expect(matchmakingView(enqueue(A), A, 301)).toEqual({ phase: 'idle' });
    expect(() => reserveMatch(first, 1, id(30), open)).toThrow('Invalid matchmaking clock');
  });
  it('requires bilateral compatibility and rechecks blocks before commitment', () => {
    const deny = (a: string, b: string) => !(a === B && b === A);
    const paired = reserveMatch(enqueue(A, B, C), 2, R, deny);
    expect(paired.offers[0]?.pair.map(e => e.account)).toEqual([A, C]);
    const offered = reserveMatch(enqueue(A, B), 2, R, open);
    const first = queueCommand(offered, A, accept, 3, open);
    const blocked = queueCommand(first, B, accept, 4, deny);
    expect(blocked.offers).toEqual([]);
    expect(blocked.intents).toEqual([]);
  });
  it('rejects unsupported settings, expired retries and queue overflow', () => {
    let state = newMatchmaking();
    expect(queueCommand(state, A, join(A), 31, open).queue).toEqual([]);
    const unsupported = { ...join(A), pool: { ...pool, seats: 3 } } as unknown as ReturnType<typeof join>;
    expect(queueCommand(state, A, unsupported, 1, open).queue).toEqual([]);
    for (let i = 0; i < 80; i++) state = queueCommand(state, id(i), join(id(i)), 1, open);
    expect(state.queue).toHaveLength(64);
  });
});
