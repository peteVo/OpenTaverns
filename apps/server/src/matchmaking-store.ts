import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { acknowledgeIntent, matchmakingView, newMatchmaking, queueCommand, reserveMatch, type Command, type Matchmaking } from './matchmaking-model';

const id = z.string().length(32).regex(/^[a-f0-9]+$/);
const time = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const entry = z.strictObject({ account: id, enrollment: id, until: time });
const pool = z.strictObject({ game: z.literal('mosaic'), seats: z.literal(2), mode: z.literal('live'), rules: z.literal('standard') });
const schema = z.strictObject({
  version: z.literal(1), clock: time.max(Number.MAX_SAFE_INTEGER - 300),
  queue: z.array(entry).max(64),
  offers: z.array(z.strictObject({ id, pair: z.tuple([entry, entry]), until: time, accepted: z.array(id).max(1) })).max(32),
  intents: z.array(z.strictObject({ id, accounts: z.tuple([id, id]), pool })).max(32),
  receipts: z.array(z.strictObject({ id, until: time })).max(512),
});
const maxBytes = 96 * 1024;
const active = new Set<string>();
type Permits = Parameters<typeof reserveMatch>[3];
function need(ok: unknown): asserts ok { if (!ok) throw Error('Invalid private matchmaking store or writer lock'); }
function unique(ids: string[]) { return new Set(ids).size === ids.length; }
function canonical(data: unknown) {
  const r = schema.parse(data);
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
    need(s.isFile() && s.nlink === 1 && s.size > 0 && s.size <= limit);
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

/** Internal only: the caller holds the root TableStore lock. No routes, room
 * creation or external side effects. An adapter may acknowledge an intent
 * only after its own idempotent materialization has durably succeeded. */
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
  private load(): Matchmaking {
    this.check();
    let raw: Buffer;
    try { raw = read(join(this.directory, 'state.json'), maxBytes); }
    catch (e) { if (missing(e)) return newMatchmaking(); throw e; }
    const data = JSON.parse(raw.toString('utf8'));
    need(raw.equals(Buffer.from(canonical(data))));
    const { clock, queue, offers, intents, receipts } = schema.parse(data); return { clock, queue, offers, intents, receipts };
  }
  private update(fn: (s: Matchmaking) => Matchmaking) {
    this.check(); need(!active.has(this.root)); active.add(this.root);
    try {
      const prior = this.load(), next = fn(prior);
      const body = canonical({ version: 1, ...next });
      if (body === canonical({ version: 1, ...prior })) return;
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
  reserve(now: number, reservation: string, permits: Permits) { this.update(s => reserveMatch(s, now, reservation, permits)); }
  acknowledge(now: number, intent: string) { this.update(s => acknowledgeIntent(s, now, intent)); }
  pending() { return this.load().intents; }
  view(actor: string, now: number) { return matchmakingView(this.load(), actor, now); }
}
