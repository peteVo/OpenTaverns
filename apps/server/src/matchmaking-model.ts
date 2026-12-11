// Server-only persisted state. Persist each result atomically (CAS), including
// the outbox. No adapter, room creation or public exposure is provided here.
type Id = string;
export type Pool = { game: 'mosaic'; seats: 2; mode: 'live'; rules: 'standard' };
type Entry = { account: Id; enrollment: Id; until: number };
type Offer = { id: Id; pair: [Entry, Entry]; until: number; accepted: Id[] };
export type MatchIntent = { id: Id; accounts: [Id, Id]; pool: Pool; committedAt?: number };
export type Matchmaking = {
  clock: number;
  queue: Entry[];
  offers: Offer[];
  intents: MatchIntent[];
  receipts: { id: Id; until: number }[];
};
export type Command =
  | { type: 'join'; enrollment: Id; issuedAt: number; pool: Pool }
  | { type: 'leave'; enrollment: Id }
  | { type: 'accept'; reservation: Id };

// Gate must conservatively deny when unavailable. It is called for both
// directions, at pairing and immediately before emitting a match intent.
type Permits = (from: Id, to: Id) => boolean;
const id = (v: string) => typeof v === 'string' && v.length === 32 && /^[0-9a-f]{32}$/.test(v);
const pool: Pool = { game: 'mosaic', seats: 2, mode: 'live', rules: 'standard' };
const QUEUE_TTL = 300;
const RESERVATION_TTL = 30;
const RETRY_TTL = 30;
const MAX_WAITING = 64;
const MAX_PENDING = 32;
const MAX_RECEIPTS = 512;

export const newMatchmaking = (): Matchmaking => ({ clock: 0, queue: [], offers: [], intents: [], receipts: [] });
export function advanceMatchmaking(state: Matchmaking, now: number): Matchmaking {
  if (!Number.isSafeInteger(now) || now < state.clock || now > Number.MAX_SAFE_INTEGER - QUEUE_TTL) {
    throw new Error('Invalid matchmaking clock');
  }
  return {
    clock: now,
    queue: state.queue.filter(e => now < e.until),
    offers: state.offers.filter(o => now < o.until),
    // Old private outbox records have no timestamp; only explicit cancellation may clear them.
    intents: state.intents.filter(i => i.committedAt === undefined || now - i.committedAt < RESERVATION_TTL),
    receipts: state.receipts.filter(r => now < r.until),
  };
}
const same = (a: Id, b: Id, permits: Permits) => permits(a, b) === true && permits(b, a) === true;

// The no-op response must not distinguish missing, blocked or unrelated accounts.
// issuedAt is a trusted immutable server admission timestamp, not client time;
// enrollment is a server-generated unique idempotency key for that opt-in.
export function queueCommand(input: Matchmaking, actor: Id, command: Command, now: number, permits: Permits): Matchmaking {
  const state = advanceMatchmaking(input, now);
  if (!id(actor)) return state;
  switch (command.type) {
  case 'join': {
    const { enrollment, issuedAt, pool: requested } = command;
    if (!id(enrollment) || !Number.isSafeInteger(issuedAt) || issuedAt < 0 || issuedAt > now ||
        now - issuedAt >= RETRY_TTL || requested?.game !== pool.game ||
        requested.seats !== pool.seats || requested.mode !== pool.mode || requested.rules !== pool.rules ||
        state.receipts.some(r => r.id === enrollment) ||
        state.queue.some(e => e.account === actor || e.enrollment === enrollment) ||
        state.offers.some(o => o.pair.some(e => e.account === actor || e.enrollment === enrollment)) ||
        state.intents.some(i => i.accounts.includes(actor)) ||
        state.queue.length >= MAX_WAITING || state.receipts.length >= MAX_RECEIPTS) return state;
    return {
      ...state,
      queue: [...state.queue, { account: actor, enrollment, until: now + QUEUE_TTL }],
      receipts: [...state.receipts, { id: enrollment, until: issuedAt + RETRY_TTL }],
    };
  }
  case 'leave':
    // Also used for disconnect after the transport's reconnect grace period.
    // Cancel both seats rather than silently re-enrolling the other person.
    return {
      ...state,
      queue: state.queue.filter(e => e.account !== actor || e.enrollment !== command.enrollment),
      offers: state.offers.filter(o => !o.pair.some(e => e.account === actor && e.enrollment === command.enrollment)),
    };
  case 'accept': {
    const offer = state.offers.find(o => o.id === command.reservation && o.pair.some(e => e.account === actor));
    if (!offer || offer.accepted.includes(actor)) return state;
    const accounts: [Id, Id] = [offer.pair[0].account, offer.pair[1].account];
    if (!same(...accounts, permits)) return { ...state, offers: state.offers.filter(o => o !== offer) };
    return offer.accepted.length === 0
      ? { ...state, offers: state.offers.map(o => o === offer ? { ...o, accepted: [actor] } : o) }
      : { ...state, offers: state.offers.filter(o => o !== offer), intents: [...state.intents, { id: offer.id, accounts, pool: { ...pool }, committedAt: now }] };
  }
  }
}

// One FIFO-compatible pair per reconciliation; a blocked head never stalls
// unrelated pairs. Reservation ids are server-generated and must never be reused.
export function reserveMatch(input: Matchmaking, now: number, reservation: Id, permits: Permits): Matchmaking {
  const state = advanceMatchmaking(input, now);
  if (state.offers.length + state.intents.length >= MAX_PENDING || !id(reservation) ||
      state.offers.some(o => o.id === reservation) || state.intents.some(i => i.id === reservation)) return state;
  for (const first of state.queue) {
    const second = state.queue.slice(state.queue.indexOf(first) + 1).find(e => same(first.account, e.account, permits));
    if (!second) continue;
    return {
      ...state,
      queue: state.queue.filter(e => e !== first && e !== second),
      offers: [...state.offers, { id: reservation, pair: [first, second], until: now + RESERVATION_TTL, accepted: [] }],
    };
  }
  return state;
}

// An adapter must create idempotently by intent id, ack only after durable
// creation and enforce its own presence, blocking and moderation policies.
export function acknowledgeIntent(input: Matchmaking, now: number, intent: Id): Matchmaking {
  const state = advanceMatchmaking(input, now);
  return { ...state, intents: state.intents.filter(i => i.id !== intent) };
}

export function matchmakingView(input: Matchmaking, actor: Id, now: number) {
  const state = advanceMatchmaking(input, now);
  const own = state.queue.find(e => e.account === actor);
  if (own) return { phase: 'waiting' as const, enrollment: own.enrollment, expiresAt: own.until };
  const offer = state.offers.find(o => o.pair.some(e => e.account === actor));
  if (offer) return {
    phase: 'reserved' as const,
    enrollment: offer.pair.find(e => e.account === actor)!.enrollment,
    reservation: offer.id, expiresAt: offer.until, accepted: offer.accepted.includes(actor),
  };
  return { phase: state.intents.some(i => i.accounts.includes(actor)) ? 'committed' as const : 'idle' as const };
}
