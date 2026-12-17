import { expect, test, type Page } from '@playwright/test';
import type { Action, View } from '@opentaverns/clockwork-couriers';
import { nextBotAction } from '@opentaverns/clockwork-couriers/simulate';

const enabled = process.env.VITE_DISABLE_HISTORY !== '1' && process.env.OPENTAVERNS_DISABLE_HISTORY !== '1' &&
  process.env.VITE_DISABLE_GAME_NIGHT !== '1' && process.env.OPENTAVERNS_DISABLE_GAME_NIGHT !== '1' &&
  process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW !== '0' &&
  process.env.VITE_CLOCKWORK_HISTORY_PREVIEW !== '0' && process.env.OPENTAVERNS_CLOCKWORK_HISTORY_PREVIEW !== '0';

const call = (page: Page, path: string, body?: object) => page.evaluate(async ({ path, body }) => {
  const response = await fetch(path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
}, { path, body });

async function act(page: Page, code: string, matchId: string, revision: number, action: Action) {
  await page.evaluate(({ code, matchId, revision, action }) => new Promise<void>((done, fail) => {
    const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws?table=' + code);
    const timer = setTimeout(() => { ws.close(); fail(Error('No action receipt')); }, 5000);
    ws.onopen = () => ws.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), matchId, expectedRevision: revision, action }));
    ws.onerror = () => { clearTimeout(timer); fail(Error('Socket unavailable')); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.type === 'ACTION_REJECTED') { clearTimeout(timer); ws.close(); fail(Error(m.error)); }
      if (m.type === 'STATE' && m.state.game?.revision > revision) { clearTimeout(timer); ws.close(); done(); }
    };
  }), { code, matchId, revision, action });
}

test('ordinary builds keep the Clockwork Couriers replay page and data off', async ({ page }) => {
  test.skip(enabled);
  await page.goto('/clockwork-history/' + 'a'.repeat(48));
  await expect(page.getByRole('button', { name: 'Choose Clockwork Couriers' })).toBeVisible();
  expect((await call(page, '/api/previews/clockwork-history')).data).toEqual({ enabled: false });
  expect((await call(page, '/api/parties/' + 'a'.repeat(48) + '/clockwork-history')).status).toBe(404);
});

test('completed Game Night Clockwork Couriers can be replayed by the original players, not the spectator', async ({ browser, baseURL }, info) => {
  test.skip(!enabled);
  test.setTimeout(150000);
  const contexts = await Promise.all([
    browser.newContext({ baseURL, viewport: { width: 1440, height: 940 } }),
    browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }),
    browser.newContext({ baseURL }),
  ]);
  try {
    const [host, guest, watcher] = await Promise.all(contexts.map(async c => { const p = await c.newPage(); await p.goto('/'); return p; })) as [Page, Page, Page];
    const made = await call(host, '/api/parties', { name: 'Dispatcher', role: 'player' });
    expect(made.status).toBe(201);
    const party = made.data.id, path = '/api/parties/' + party, history = path + '/clockwork-history';
    const invitation = (await call(host, path + '/invite', {})).data.invite;
    expect((await call(guest, path + '/join', { invite: invitation, name: 'Nguyễn Huệ', role: 'player' })).status).toBe(200);
    expect((await call(watcher, path + '/join', { invite: invitation, name: 'Watcher', role: 'spectator' })).status).toBe(200);
    await Promise.all([host, guest, watcher].map(p => p.goto('/game-night/' + party)));
    await host.getByRole('button', { name: /^Clockwork Couriers/ }).click();
    await host.getByRole('button', { name: 'Mark ready', exact: true }).click();
    await guest.getByRole('button', { name: 'Mark ready', exact: true }).tap();
    await host.getByRole('button', { name: 'Open the party table' }).click();
    await host.getByRole('link', { name: 'Go to the game table' }).click();
    await guest.getByRole('link', { name: 'Go to the game table' }).tap();
    await host.getByRole('button', { name: /^Begin deliveries/ }).click();

    const code = new URL(host.url()).pathname.split('/').at(-1)!, roomPath = '/api/tables/' + code;
    await expect.poll(async () => (await call(host, roomPath)).data.game?.phase).toBe('PLANNING');
    const firstHost = (await call(host, roomPath)).data;
    const firstGuest = (await call(guest, roomPath)).data;
    const match = firstHost.matchId, home = firstHost.self, away = firstGuest.self;
    expect((await call(host, history)).data).toEqual({ matches: [] });
    expect((await call(host, history + '/' + match + '/0')).status).toBe(404);

    for (let rounds = 0; rounds < 8; rounds++) {
      const current = (await call(host, roomPath)).data.game as View;
      if (current.phase === 'MATCH_OVER') break;
      expect(current.phase).toBe('PLANNING');
      for (const actor of [{ page: host, id: home }, { page: guest, id: away }]) {
        const view = (await call(actor.page, roomPath)).data.game as View;
        const move = nextBotAction(view, actor.id!);
        expect(move).not.toBeNull();
        await act(actor.page, code, match, view.revision, move!);
      }
      await expect.poll(async () => {
        const g = (await call(host, roomPath)).data.game as View;
        return g.phase === 'MATCH_OVER' || (g.phase === 'PLANNING' && g.round > current.round) ? g.phase : null;
      }, { timeout: 25000, intervals: [500] }).not.toBeNull();
    }

    const final = (await call(host, roomPath)).data.game as View;
    expect(final.phase).toBe('MATCH_OVER');
    await expect.poll(async () => (await call(guest, history)).data.matches?.[0]?.matchId).toBe(match);
    const terminal = await call(guest, history + '/' + match + '/32');
    expect(terminal.status).toBe(200);
    expect(terminal.data.frames).toBe(33);
    expect(terminal.data.board.phase).toBe('MATCH_OVER');
    expect(terminal.data.board.lastTick?.id).toBe('8.3');
    expect(JSON.stringify(terminal.data)).not.toMatch(/"(?:seed|rng|serial|actionLog|connected)"/);
    expect((await call(watcher, history)).data).toEqual({ matches: [] });
    expect((await call(watcher, history + '/' + match + '/0')).status).toBe(404);
    expect((await call(guest, history + '/' + match + '/0?extra=1')).status).toBe(404);
    expect((await call(guest, history + '/' + match + '/33')).status).toBe(404);
    expect((await call(guest, history + '/' + match + '/99')).status).toBe(404);

    await guest.getByRole('link', { name: 'Back to Game Night' }).tap();
    await expect(watcher.getByRole('link', { name: 'Clockwork replays', exact: true })).toHaveCount(0);
    await guest.getByRole('link', { name: 'Clockwork replays', exact: true }).tap();
    const calls: string[] = [];
    guest.on('request', req => { if (new URL(req.url()).pathname.startsWith(history)) calls.push(req.method()); });
    await expect(guest.getByRole('heading', { name: 'Clockwork replays' })).toBeVisible();
    expect(calls).toEqual([]);
    await guest.getByRole('button', { name: 'Show completed matches' }).tap();
    await guest.getByRole('combobox', { name: 'Completed match' }).selectOption(match);
    await expect(guest.getByRole('status')).toContainText('Planning open');
    const slider = guest.getByRole('slider', { name: 'Recorded step' });
    await slider.press('ArrowRight');
    await expect(guest.getByRole('status')).toContainText('Programs revealed');
    await slider.press('ArrowRight');
    await expect(guest.getByRole('status')).toContainText('Tick 1');
    await slider.press('End');
    await expect(guest.getByRole('status')).toHaveText('Match complete');
    const region = guest.getByRole('region', { name: 'Recorded city' });
    await expect(region.getByText('Nguyễn Huệ (R2)', { exact: true }).first()).toBeVisible();
    await expect(region.getByRole('img', { name: 'City grid' })).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(calls.every(m => m === 'GET')).toBe(true);
    await guest.screenshot({ path: info.outputPath('clockwork-terminal-320.png'), fullPage: true });

    await host.goto('/clockwork-history/' + party);
    await host.getByRole('button', { name: 'Show completed matches' }).press('Enter');
    await host.getByRole('combobox', { name: 'Completed match' }).selectOption(match);
    await expect(host.getByRole('status')).toContainText('Planning open');
    await host.screenshot({ path: info.outputPath('clockwork-opening-1440.png'), fullPage: true });

    const staleUrl = '**' + history + '/' + match + '/1';
    await guest.route(staleUrl, r => r.fulfill({ json: terminal.data }));
    await slider.press('Home');
    await expect(guest.getByRole('status')).toContainText('Planning open');
    await slider.press('ArrowRight');
    await expect(guest.getByRole('status')).toHaveText('This Clockwork Couriers replay is unavailable.');
    await expect(region.getByRole('heading', { name: 'Courier scores' })).toHaveCount(0);
    await guest.unroute(staleUrl);
    await guest.getByRole('button', { name: 'Try again' }).tap();
    await expect(guest.getByRole('status')).toContainText('Programs revealed');
    await slider.press('End');
    await expect(guest.getByRole('status')).toHaveText('Match complete');

    const language = guest.locator('.club-language');
    await language.selectOption('de');
    await expect(guest.getByRole('heading', { name: 'Clockwork-Wiederholungen' })).toBeVisible();
    await language.selectOption('vi');
    await expect(guest.getByRole('status')).toHaveText('Ván đã kết thúc');
    await language.selectOption('en');
    await guest.getByRole('button', { name: 'Hide replays' }).press('Enter');
    await expect(guest.getByRole('button', { name: 'Show completed matches' })).toBeFocused();
    await expect(guest.getByRole('region', { name: 'Recorded city' })).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map(c => c.close()));
  }
});
