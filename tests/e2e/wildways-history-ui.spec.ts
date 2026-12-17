import { expect, test, type Page } from '@playwright/test';
import type { Action, View } from '@opentaverns/wildways';
import { nextBotAction } from '@opentaverns/wildways/simulate';

const enabled = process.env.VITE_DISABLE_HISTORY !== '1' && process.env.OPENTAVERNS_DISABLE_HISTORY !== '1' &&
  process.env.VITE_DISABLE_GAME_NIGHT !== '1' && process.env.OPENTAVERNS_DISABLE_GAME_NIGHT !== '1' &&
  process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW !== '0' &&
  process.env.VITE_WILDWAYS_HISTORY_PREVIEW !== '0' && process.env.OPENTAVERNS_WILDWAYS_HISTORY_PREVIEW !== '0';

const call = (page: Page, path: string, body?: object) => page.evaluate(async ({ path, body }) => {
  const response = await fetch(path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
}, { path, body });

async function act(page: Page, code: string, matchId: string, action: Action) {
  await page.evaluate(({ code, matchId, action }) => new Promise<void>((done, fail) => {
    const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws?table=' + code);
    const timer = setTimeout(() => { ws.close(); fail(Error('No action receipt')); }, 5000);
    ws.onopen = () => ws.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), matchId, expectedRevision: action.revision, action }));
    ws.onerror = () => { clearTimeout(timer); fail(Error('Socket unavailable')); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.type === 'ACTION_REJECTED') { clearTimeout(timer); ws.close(); fail(Error(m.error)); }
      if (m.type === 'STATE' && m.state.game?.revision > action.revision) { clearTimeout(timer); ws.close(); done(); }
    };
  }), { code, matchId, action });
}

test('ordinary builds keep the Wildways replay page and data off', async ({ page }) => {
  test.skip(enabled);
  await page.goto('/wildways-history/' + 'a'.repeat(48));
  await expect(page.getByRole('button', { name: 'Choose Wildways' })).toBeVisible();
  expect((await call(page, '/api/previews/wildways-history')).data).toEqual({ enabled: false });
  expect((await call(page, '/api/parties/' + 'a'.repeat(48) + '/wildways-history')).status).toBe(404);
});

test('completed Game Night Wildways can be replayed by the original players, not the spectator', async ({ browser, baseURL }, info) => {
  test.skip(!enabled);
  test.setTimeout(120000);
  const contexts = await Promise.all([
    browser.newContext({ baseURL, viewport: { width: 1440, height: 940 } }),
    browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }),
    browser.newContext({ baseURL }),
  ]);
  try {
    const [host, guest, watcher] = await Promise.all(contexts.map(async c => { const p = await c.newPage(); await p.goto('/'); return p; })) as [Page, Page, Page];
    const made = await call(host, '/api/parties', { name: 'Surveyor', role: 'player' });
    expect(made.status).toBe(201);
    const party = made.data.id, path = '/api/parties/' + party, history = path + '/wildways-history';
    const invitation = (await call(host, path + '/invite', {})).data.invite;
    expect((await call(guest, path + '/join', { invite: invitation, name: 'Nguyễn Huệ', role: 'player' })).status).toBe(200);
    expect((await call(watcher, path + '/join', { invite: invitation, name: 'Watcher', role: 'spectator' })).status).toBe(200);
    await Promise.all([host, guest, watcher].map(p => p.goto('/game-night/' + party)));
    await host.getByRole('button', { name: /^Wildways/ }).click();
    await host.getByRole('button', { name: 'Mark ready', exact: true }).click();
    await guest.getByRole('button', { name: 'Mark ready', exact: true }).tap();
    await host.getByRole('button', { name: 'Open the party table' }).click();
    await host.getByRole('link', { name: 'Go to the game table' }).click();
    await guest.getByRole('link', { name: 'Go to the game table' }).tap();
    await host.getByRole('button', { name: /^Begin Wildways/ }).click();

    const code = new URL(host.url()).pathname.split('/').at(-1)!, roomPath = '/api/tables/' + code;
    await expect.poll(async () => (await call(host, roomPath)).data.game?.phase).toBe('PLACING');
    const first = (await call(host, roomPath)).data, match = first.matchId, home = first.self;
    expect((await call(host, history)).data).toEqual({ matches: [] });
    expect((await call(host, history + '/' + match + '/0')).status).toBe(404);

    for (let moves = 0; moves < 36; moves++) {
      const view = (await call(host, roomPath)).data.game as View;
      if (view.phase === 'GAME_OVER') break;
      expect(view.active).not.toBeNull();
      const move = nextBotAction(view, view.active!);
      expect(move).not.toBeNull();
      await act(view.active === home ? host : guest, code, match, move!);
    }

    const final = (await call(host, roomPath)).data.game as View;
    expect(final.phase).toBe('GAME_OVER');
    await expect.poll(async () => (await call(guest, history)).data.matches?.[0]?.matchId).toBe(match);
    const terminal = await call(guest, history + '/' + match + '/' + final.revision);
    expect(terminal.status).toBe(200);
    expect(terminal.data.frames).toBe(37);
    expect(terminal.data.board.phase).toBe('GAME_OVER');
    expect(JSON.stringify(terminal.data)).not.toMatch(/"(?:seed|rng|bag|actionLog|connected)"|offering-/);
    expect((await call(watcher, history)).data).toEqual({ matches: [] });
    expect((await call(watcher, history + '/' + match + '/0')).status).toBe(404);
    expect((await call(guest, history + '/' + match + '/0?extra=1')).status).toBe(404);
    expect((await call(guest, history + '/' + match + '/99')).status).toBe(404);

    await guest.getByRole('link', { name: 'Back to Game Night' }).tap();
    await expect(watcher.getByRole('link', { name: 'Wildways replays', exact: true })).toHaveCount(0);
    await guest.getByRole('link', { name: 'Wildways replays', exact: true }).tap();
    const calls: string[] = [];
    guest.on('request', req => { if (new URL(req.url()).pathname.startsWith(history)) calls.push(req.method()); });
    await expect(guest.getByRole('heading', { name: 'Wildways replays' })).toBeVisible();
    expect(calls).toEqual([]);
    await guest.getByRole('button', { name: 'Show completed matches' }).tap();
    await guest.getByRole('combobox', { name: 'Completed match' }).selectOption(match);
    await expect(guest.getByRole('status')).toContainText('Opening tile');
    const slider = guest.getByRole('slider', { name: 'Recorded turn' });
    await slider.press('ArrowRight');
    await expect(guest.getByRole('status')).toContainText('placed at');
    await slider.press('End');
    await expect(guest.getByRole('status')).toHaveText('Match complete');
    const region = guest.getByRole('region', { name: 'Recorded landscape' });
    await expect(region.getByText('Nguyễn Huệ', { exact: true }).first()).toBeVisible();
    await expect(region.getByRole('img', { name: 'Placed landscape tiles' })).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(calls.every(m => m === 'GET')).toBe(true);
    await guest.screenshot({ path: info.outputPath('wildways-terminal-320.png'), fullPage: true });

    await host.goto('/wildways-history/' + party);
    await host.getByRole('button', { name: 'Show completed matches' }).press('Enter');
    await host.getByRole('combobox', { name: 'Completed match' }).selectOption(match);
    await expect(host.getByRole('status')).toContainText('Opening tile');
    await host.screenshot({ path: info.outputPath('wildways-opening-1440.png'), fullPage: true });

    const staleUrl = '**' + history + '/' + match + '/1';
    await guest.route(staleUrl, r => r.fulfill({ json: terminal.data }));
    await slider.press('Home');
    await expect(guest.getByRole('status')).toContainText('Opening tile');
    await slider.press('ArrowRight');
    await expect(guest.getByRole('status')).toHaveText('This Wildways replay is unavailable.');
    await expect(region.getByRole('heading', { name: 'Open tile market' })).toHaveCount(0);
    await guest.unroute(staleUrl);
    await guest.getByRole('button', { name: 'Try again' }).tap();
    await expect(guest.getByRole('status')).toContainText('placed at');
    await slider.press('End');
    await expect(guest.getByRole('status')).toHaveText('Match complete');

    const language = guest.locator('.club-language');
    await language.selectOption('de');
    await expect(guest.getByRole('heading', { name: 'Wildways-Wiederholungen' })).toBeVisible();
    await language.selectOption('vi');
    await expect(guest.getByRole('status')).toHaveText('Ván đã kết thúc');
    await language.selectOption('en');
    await guest.getByRole('button', { name: 'Hide replays' }).press('Enter');
    await expect(guest.getByRole('button', { name: 'Show completed matches' })).toBeFocused();
    await expect(guest.getByRole('region', { name: 'Recorded landscape' })).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map(c => c.close()));
  }
});
