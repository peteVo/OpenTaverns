import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { decideMatchedMove, generateMatchedRoom, matchedRoomSchema, openingFor, pairAllowed, playableRoomSchema, readMatchedMove, roomLifetime, validMatchId, validRoomClock, type MatchedMoveReceipt, type MatchedRoom } from './matchmaking-room';
import { advanceMatchmaking, acknowledgeIntent, matchmakingView, newMatchmaking, queueCommand, reserveMatch, type Command, type Matchmaking } from './matchmaking-model';

const id = z.string().length(32).regex(/^[a-f0-9]+$/);
const time = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const entry = z.strictObject({ account: id, enrollment: id, until: time });
const pool = z.strictObject({ game: z.literal('mosaic'), seats: z.literal(2), mode: z.literal('live'), rules: z.literal('standard') });
const legacy = z.strictObject({
  version: z.literal(1), clock: time.max(Number.MAX_SAFE_INTEGER - 300),
  queue: z.array(entry).max(64),
  offers: z.array(z.strictObject({ id, pair: z.tuple([entry, entry]), until: time, accepted: z.array(id).max(1) })).max(32),
  intents: z.array(z.strictObject({ id, accounts: z.tuple([id, id]), pool })).max(32),
  receipts: z.array(z.strictObject({ id, until: time })).max(512),
});
const schema = legacy.extend({
  version: z.literal(2),
  intents: z.array(z.strictObject({ id, accounts: z.tuple([id,id]), pool, committedAt: time.optional() })).max(32),
  rooms: z.array(matchedRoomSchema).max(64),
});
const playable = schema.extend({version:z.literal(3),rooms:z.array(playableRoomSchema).max(64)});
const versions = z.discriminatedUnion('version', [legacy, schema, playable]);
const previousMaxBytes = 96 * 1024;
const maxBytes = 640 * 1024; // up to 64 × 20 tightly validated short draft records
const active = new Set<string>();
type Permits = Parameters<typeof reserveMatch>[3];
function need(ok: unknown): asserts ok { if (!ok) throw Error('Invalid private matchmaking store or writer lock'); }
function unique(ids: string[]) { return new Set(ids).size === ids.length; }
function canonical(data: unknown) {
  const r = versions.parse(data);
  if (r.version !== 1) {
    need(unique([...r.rooms.map(x => x.intent), ...r.offers.map(x => x.id), ...r.intents.map(x => x.id)]) &&
      r.rooms.every(x => x.accounts[0] !== x.accounts[1] && x.createdAt <= r.clock && r.clock - x.createdAt < roomLifetime) &&
      r.intents.every(i => i.committedAt === undefined || (i.committedAt <= r.clock && r.clock - i.committedAt < 30)));
  }
  if (r.version === 3) {
    need(r.rooms.some(r=>r.moves.length));
    for (const room of r.rooms) {
      need(unique(room.moves.map(m=>JSON.stringify([m.seat,m.actionId]))) &&
        room.moves.every(({action},i)=>action.revision===i&&action.turn===i+1&&action.round===Math.floor(i/2)+1));
    }
  }
  const entries = [...r.queue, ...r.offers.flatMap(o => o.pair)];
  need(r.offers.length + r.intents.length <= 32 &&
    unique([...entries.map(e => e.account), ...r.intents.flatMap(i => i.accounts)]) &&
    unique(entries.map(e => e.enrollment)) && unique(r.receipts.map(e => e.id)) &&
    unique([...r.offers, ...r.intents].map(i => i.id)) &&
    r.queue.every(e => e.until > r.clock && e.until <= r.clock + 300) &&
    r.offers.every(o => o.until > r.clock && o.until <= r.clock + 30 &&
      o.pair.every(e => e.until > o.until - 30 && e.until <= r.clock + 300) &&
      o.accepted.every(a => o.pair.some(e => e.account === a))) &&
    r.receipts.every(e => e.until > r.clock && e.until <= r.clock + 30));
  return JSON.stringify(r) + '\n';
}
function read(path: string, limit: number) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const s = fstatSync(fd);
    need(s.isFile() && s.nlink === 1 && (s.mode & 0o077) === 0 && s.size > 0 && s.size <= limit);
    const b = Buffer.alloc(s.size + 1);
    let n = 0;
    while (n < b.length) { const got = readSync(fd, b, n, b.length - n, null); if (!got) break; n += got; }
    need(n === s.size);
    return b.subarray(0, n);
  } finally { closeSync(fd); }
}
function missing(e: unknown) { return (e as NodeJS.ErrnoException).code === 'ENOENT'; }
function syncDir(dir: string) {
  const fd = openSync(dir, constants.O_DIRECTORY | constants.O_RDONLY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

/** Internal only: the caller holds the root TableStore lock. No routes or external side effects. New room
 * bindings are private to the queue and invisible to the ordinary table loader. */
export class MatchmakingStore {
  readonly directory: string;
  private readonly root: string;
  constructor(root: string, private readonly hooks: { beforeRename?: () => void } = {}) {
    this.root = realpathSync(root);
    this.directory = join(this.root, 'matchmaking');
    this.assertLock();
    try { mkdirSync(this.directory, { mode: 0o700 }); syncDir(this.root); }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
    this.check();
  }
  private assertLock() { need(read(join(this.root, 'server.lock'), 32).equals(Buffer.from(String(process.pid)))); }
  private check() {
    this.assertLock();
    const st = lstatSync(this.directory);
    need(st.isDirectory() && (st.mode & 0o077) === 0);
  }
  private load(): { state: Matchmaking; rooms: MatchedRoom[] } {
    this.check();
    let raw: Buffer;
    try { raw = read(join(this.directory, 'state.json'), maxBytes); }
    catch (e) { if (missing(e)) return { state: newMatchmaking(), rooms: [] }; throw e; }
    const data = JSON.parse(raw.toString('utf8'));
    need(raw.equals(Buffer.from(canonical(data))));
    const r = versions.parse(data);
    const { clock, queue, offers, intents, receipts } = r;
    need(r.version === 3 || raw.length <= previousMaxBytes);
    return { state: { clock, queue, offers, intents, receipts },
      rooms: r.version === 3 ? r.rooms : r.version === 2 ? r.rooms.map(room=>({...room,moves:[]})) : [] };
  }
  private update(fn: (s: Matchmaking, rooms: MatchedRoom[]) => Matchmaking) {
    this.check(); need(!active.has(this.root)); active.add(this.root);
    try {
      const { state: prior, rooms } = this.load();
      // Preserve v2 for opening-only stores; old readers fail closed rather than
      // showing revision zero for a progressed room written in v3.
      const encode = (state:Matchmaking,rooms:MatchedRoom[]) => rooms.some(r=>r.moves.length)
        ? canonical({version:3,...state,rooms})
        : canonical({version:2,...state,rooms:rooms.map(({intent,accounts,createdAt,seed,engine})=>({intent,accounts,createdAt,seed,engine}))});
      const before = encode(prior,rooms);
      const next = fn(prior,rooms);
      const body = encode(next,rooms.filter(r=>next.clock-r.createdAt<roomLifetime));
      if (body === before) return;
      need(Buffer.byteLength(body) <= maxBytes);
      this.check();
      // One fixed stage path, recovered only under the verified single writer.
      const stage = join(this.directory, '.next');
      try { const s = lstatSync(stage); need(s.isFile() && s.nlink === 1); unlinkSync(stage); }
      catch (e) { if (!missing(e)) throw e; }
      const fd = openSync(stage, 'wx', 0o600); let renamed = false;
      try {
        try { writeFileSync(fd, body); fsyncSync(fd); } finally { closeSync(fd); }
        this.hooks.beforeRename?.(); this.check();
        renameSync(stage, join(this.directory, 'state.json')); renamed = true;
        syncDir(this.directory);
      } finally { if (!renamed) unlinkSync(stage); }
    } finally { active.delete(this.root); }
  }
  command(actor: string, q: Command, now: number, permits: Permits) { this.update(s => queueCommand(s, actor, q, now, permits)); }
  reserve(now: number, reservation: string, permits: Permits) { this.update((s,rooms) => rooms.some(r => r.intent === reservation) ? advanceMatchmaking(s,now) : reserveMatch(s,now,reservation,permits)); }
  acknowledge(now: number, intent: string) { this.update(s => acknowledgeIntent(s, now, intent)); }
  /** Trusted worker only: the frozen two-seat opening and outbox settlement are
   * one durable rename. No public table/party code is allocated. */
  materialize(intent: string, now: number, permits: Permits) {
    if (!validMatchId(intent) || !validRoomClock(now)) return;
    this.update((prior,rooms) => {
      const s = advanceMatchmaking(prior,now);
      const i = s.intents.find(x => x.id === intent);
      if (!i || i.committedAt === undefined || rooms.filter(r => now - r.createdAt < roomLifetime).length >= 64 ||
          !pairAllowed(i.accounts,permits)) return s;
      rooms.push(generateMatchedRoom(i,now));
      return acknowledgeIntent(s,now,i.id);
    });
  }
  /** Account must come from the trusted session verifier. Repeat admission
   * rechecks both directions of the block/moderation policy on every call. */
  private currentOpenings(verifiedAccount: string, now: number) {
    if (!validMatchId(verifiedAccount) || !validRoomClock(now)) return [];
    const { state,rooms } = this.load();
    if (now < state.clock) return [];
    return rooms.filter(r => r.accounts.includes(verifiedAccount) && now - r.createdAt < roomLifetime);
  }
  admitOpening(verifiedAccount: string, intent: string, now: number, permits: Permits) {
    if (!validMatchId(intent)) return null;
    const r = this.currentOpenings(verifiedAccount,now).find(x => x.intent === intent);
    return r ? openingFor(r,verifiedAccount,permits) : null;
  }
  moveOpening(verifiedAccount:string,input:unknown,now:number,permits:Permits):MatchedMoveReceipt|null {
    const q = readMatchedMove(input);
    if (!q || !validMatchId(verifiedAccount) || !validRoomClock(now)) return null;
    let receipt:MatchedMoveReceipt|null = null;
    this.update((prior,rooms)=>{
      if (now < prior.clock) return prior;
      const i = rooms.findIndex(r=>r.intent===q.match&&r.accounts.includes(verifiedAccount)&&now-r.createdAt<roomLifetime);
      if (i===-1) return prior;
      const result = decideMatchedMove(rooms[i]!,verifiedAccount,q,permits);
      if (!result) return prior;
      receipt = result.receipt;
      if (!result.room) return prior;
      rooms[i] = result.room;
      return advanceMatchmaking(prior,now);
    });
    return receipt;
  }
  readyOpenings(verifiedAccount: string, now: number, permits: Permits) {
    const rooms = this.currentOpenings(verifiedAccount,now);
    const matches: string[] = [];
    // Persisted order is oldest first (single writer and server clock).
    for (let i = rooms.length - 1; i >= 0 && matches.length < 8; i--) {
      const room = rooms[i]!;
      try {
        if (openingFor(room,verifiedAccount,permits)) matches.push(room.intent);
      } catch {
        // A corrupt saved replay must not become an unusable resume option
        // or hide a different, valid match in the same private list.
      }
    }
    return matches;
  }
  pending() { return this.load().state.intents; }
  view(actor: string, now: number) { return matchmakingView(this.load().state, actor, now); }
}
