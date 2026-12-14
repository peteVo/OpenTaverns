import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ClubSessionStore } from '../../apps/server/src/club-session-store';
import { createMatchmakingHttp } from '../../apps/server/src/matchmaking-http';
import { MatchmakingStore } from '../../apps/server/src/matchmaking-store';
import { TableStore } from '../../apps/server/src/storage';

const prefix = '/api/club/matchmaking';
const cookie = '__Host-opentaverns-club';
const joinQueue = { type: 'join', pool: { game: 'mosaic', seats: 2, mode: 'live', rules: 'standard' } };
type Queue = { phase: 'idle' | 'waiting' | 'reserved'; accepted?: boolean; reservation?: string; enrollment?: string; expiresAt?: number };

function view(page: Page, path: string, command?: object) {
  return page.evaluate(async ({ path, command }) => {
    const response = await fetch(path, command ? {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
    } : { credentials: 'same-origin' });
    return { code: response.status, cache: response.headers.get('cache-control'), body: await response.json() };
  }, { path: prefix + path, command });
}

test('private Mosaic queue accepts real HTTPS browser sessions and cancels or expires without creating a room', async ({ browser }) => {
  test.skip(process.env.OPENTAVERNS_MATCHMAKING_HTTPS_FIXTURE !== '1', 'Needs the isolated HTTPS fixture and openssl.');
  const root = mkdtempSync(join(tmpdir(), 'ot-matching-tls-'));
  const writer = new TableStore(root, 'fixture-admin-key-not-for-production');
  const cert = join(root, 'cert.pem'), key = join(root, 'key.pem');
  let server: ReturnType<typeof createServer> | undefined;
  const contexts = await Promise.all(Array.from({ length: 4 }, () => browser.newContext({ ignoreHTTPSErrors: true })));
  try {
    execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN=127.0.0.1',
      '-addext','subjectAltName=IP:127.0.0.1,DNS:localhost','-keyout',key,'-out',cert], { stdio: 'ignore', timeout: 10000 });
    const accounts = ['a', 'b', 'c'].map(s => s.repeat(32));
    const sessions = new ClubSessionStore(root, Buffer.alloc(32, 49));
    const tokens = accounts.map(account => sessions.issue(account).token);
    let time = 1_000_000;
    const store = new MatchmakingStore(root);
    const fixture: { origin?: string; handler?: ReturnType<typeof createMatchmakingHttp> } = {};
    const requests: { site?: string | string[]; origin?: string }[] = [];
    server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
      if (req.url === prefix + '/queue' && req.method === 'POST') requests.push({ site: req.headers['sec-fetch-site'], origin: req.headers.origin });
      if (await fixture.handler?.(req, res)) return;
      if (req.url === '/fixture') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        res.end('<!doctype html><h1>Private queue fixture</h1>');
        return;
      }
      if (req.url === '/foreign' && fixture.origin) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        res.end(`<!doctype html><form method="post" action="${fixture.origin + prefix}/queue"><button>Submit from other site</button></form>`);
        return;
      }
      res.writeHead(404).end();
    });
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
    const port = (server.address() as AddressInfo).port;
    const origin = fixture.origin = 'https://127.0.0.1:' + port;
    fixture.handler = createMatchmakingHttp({ ingress: { mode: 'direct-https', origin }, store, sessions,
      allowAccount: id => accounts.slice(0, 2).includes(id), pairPolicy: () => true, clock: () => time });

    const [a, b, outsider, guest] = await Promise.all(contexts.map(async (context, index) => {
      if (index < tokens.length) await context.addCookies([{ name: cookie, value: tokens[index]!, url: origin,
        secure: true, httpOnly: true, sameSite: 'Lax' }]);
      const page = await context.newPage();
      await page.goto(origin + '/fixture');
      return page;
    })) as [Page, Page, Page, Page];
    expect(await a.evaluate(() => document.cookie)).toBe('');
    expect((await contexts[0]!.cookies(origin))[0]).toMatchObject({ name: cookie, secure: true, httpOnly: true, path: '/' });

    async function queue(page: Page, command?: object) {
      const result = await view(page, '/queue', command);
      expect(result.code).toBe(200);
      expect(result.cache).toBe('no-store');
      return result.body as Queue;
    }
    const foreign = await contexts[0]!.newPage();
    await foreign.goto('https://localhost:' + port + '/foreign');
    const submission = foreign.waitForResponse(r => r.url() === origin + prefix + '/queue');
    await foreign.getByRole('button', { name: 'Submit from other site' }).click();
    expect((await submission).status()).toBe(404);
    expect(requests[0]).toEqual({ site: 'cross-site', origin: 'https://localhost:' + port });
    expect(await queue(a)).toEqual({ phase: 'idle' });

    const admitted = async () => {
      expect((await queue(a, joinQueue)).phase).toBe('waiting');
      const second = await queue(b, joinQueue);
      expect(second.phase).toBe('reserved');
      const first = await queue(a);
      expect(first.reservation).toBe(second.reservation);
      return first;
    };
    const first = await admitted();
    const accept = (r: Queue) => ({ type: 'accept', reservation: r.reservation });
    expect((await view(outsider, '/queue', accept(first))).code).toBe(404);
    expect((await view(guest, '/queue', joinQueue)).code).toBe(404);
    expect((await queue(a, accept(first))).accepted).toBe(true);
    expect((await queue(a, { type: 'leave', enrollment: first.enrollment })).phase).toBe('idle');
    expect((await queue(b, accept(first))).phase).toBe('idle');
    expect((await view(a, '/rooms')).body).toEqual({ matches: [] });

    const expiring = await admitted();
    time = expiring.expiresAt!;
    expect((await queue(b, accept(expiring))).phase).toBe('idle');
    expect((await view(b, '/rooms')).body).toEqual({ matches: [] });
    const next = await admitted();
    expect((await queue(a, accept(next))).accepted).toBe(true);
    expect((await view(a, '/rooms')).body).toEqual({ matches: [] });
    expect((await queue(b, accept(next))).phase).toBe('idle');
    await queue(b, accept(next));
    const path = '/rooms/' + next.reservation;
    expect((await view(a, '/rooms')).body).toEqual({ matches: [next.reservation] });
    expect((await view(b, '/rooms')).body).toEqual({ matches: [next.reservation] });
    expect((await view(outsider, path)).code).toBe(404);
    expect((await view(a, path)).body).toMatchObject({ opening: { revision: 0 } });
    expect(requests.slice(1).every(r => r.site === 'same-origin' && r.origin === origin)).toBe(true);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
    if (server) { const current = server; await new Promise<void>(resolve => { current.close(() => resolve()); current.closeAllConnections(); }); }
    writer.close();
    rmSync(root, { force: true, recursive: true });
  }
});
