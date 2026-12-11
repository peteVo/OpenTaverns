import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { TableStore } from './storage';
import { MatchmakingStore } from './matchmaking-store';

const pool = { game: 'mosaic', seats: 2, mode: 'live', rules: 'standard' } as const;
const a = 'a'.repeat(32), b = 'b'.repeat(32), ea = '1'.repeat(32), eb = '2'.repeat(32), res = '3'.repeat(32);
const yes = () => true;
let root: string, lock: TableStore<{ code: string }>;
const open = () => new MatchmakingStore(root);
const restart = () => { lock.close(); lock = new TableStore(root); return open(); };
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'ot-matcher-')); lock = new TableStore(root); });
afterEach(() => { lock.close(); rmSync(root, { recursive: true, force: true }); });
function offer() {
  open().command(a, { type: 'join', enrollment: ea, issuedAt: 1, pool }, 1, yes);
  open().command(b, { type: 'join', enrollment: eb, issuedAt: 1, pool }, 1, yes);
  restart().reserve(2, res, yes);
}
test('restart between acceptances and after commit; repeated delivery/ack creates no second intent or room', () => {
  offer();
  open().command(a, { type: 'accept', reservation: res }, 3, yes);
  restart().command(b, { type: 'accept', reservation: res }, 4, yes);
  restart().command(b, { type: 'accept', reservation: res }, 4, yes);
  expect(open().pending()).toEqual([{ id: res, accounts: [a,b], pool, committedAt: 4 }]);
  expect(open().view(a, 4)).toEqual({ phase: 'committed' });
  open().acknowledge(5, res); restart().acknowledge(6, res);
  expect(open().pending()).toEqual([]); expect(lock.load()).toEqual([]);
});
test('leave after acceptance cancels both seats; old enrollment and reservation cannot revive on restart', () => {
  offer();
  open().command(b, { type: 'accept', reservation: res }, 3, yes);
  restart().command(a, { type: 'leave', enrollment: ea }, 4, yes);
  restart().command(a, { type: 'accept', reservation: res }, 5, yes);
  open().command(a, { type: 'join', enrollment: ea, issuedAt: 1, pool }, 6, yes);
  expect(open().view(a, 6)).toEqual({ phase: 'idle' });
  expect(open().view(b, 6)).toEqual({ phase: 'idle' });
  expect(open().pending()).toEqual([]);
});
test('failed rename leaves previous bytes; recursive commit and missing writer lock are refused', () => {
  offer();
  const file = join(open().directory, 'state.json'), before = readFileSync(file);
  const fail = new MatchmakingStore(root, { beforeRename() { open().acknowledge(3, res); } });
  expect(() => fail.command(a, { type: 'accept', reservation: res }, 3, yes)).toThrow();
  expect(readFileSync(file)).toEqual(before);
  const s = open(); lock.close(); expect(() => s.acknowledge(5, res)).toThrow();
});
test('damage is not silently discarded or normalized', () => {
  offer();
  const file = join(open().directory, 'state.json'), raw = readFileSync(file, 'utf8');
  const obj = JSON.parse(raw); obj.offers[0].pair[1].account = a;
  for (const bad of [raw+' ', JSON.stringify(obj)+'\n', raw.replace('"version":2', '"version":4'), 'x'.repeat(100000)]) {
    writeFileSync(file, bad);
    expect(() => open().pending()).toThrow();
    expect(() => open().acknowledge(4, res)).toThrow();
    expect(readFileSync(file, 'utf8')).toBe(bad);
  }
  rmSync(file); symlinkSync(join(root, 'server.lock'), file); expect(() => open().pending()).toThrow();
});
