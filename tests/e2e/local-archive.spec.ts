import { expect, test, type Page } from '@playwright/test';
import { nextBotAction as nextMosaicBot } from '@opentaverns/mosaic/simulate';
import { nextBotAction as nextGuildforgeBot } from '@opentaverns/guildforge/simulate';

const clientEnabled = process.env.VITE_DISABLE_ARCHIVE !== '1' && process.env.VITE_DISABLE_HISTORY !== '1';
const serverEnabled = process.env.OPENTAVERNS_DISABLE_ARCHIVE !== '1' && process.env.OPENTAVERNS_DISABLE_HISTORY !== '1';
const enabled = clientEnabled && serverEnabled &&
  process.env.VITE_DISABLE_GAME_NIGHT !== '1' && process.env.OPENTAVERNS_DISABLE_GAME_NIGHT !== '1' &&
  process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW !== '0' &&
  process.env.OPENTAVERNS_DISABLE_NEW_GAMES !== '1';

const call = (page: Page, path: string, body?: object) => page.evaluate(async ({ path, body }) => {
  const response = await fetch(path, {
    cache: 'no-store',
    ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
}, { path, body });

async function finishMosaic(players: { page: Page; seat: string }[], code: string) {
  const bySeat = new Map(players.map(p => [p.seat, p.page]));
  for (let i = 0; i < 60; i++) {
    const room = (await call(players[0]!.page, `/api/tables/${code}`)).data;
    if (room.game.phase === 'GAME_OVER') return;
    const page = bySeat.get(room.game.active as string)!;
    const action = nextMosaicBot(room.game, room.game.active);
    await page.evaluate(({ code, matchId, revision, action }) => new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?table=${code}`);
      const timer = setTimeout(() => { ws.close(); reject(Error('Action timed out')); }, 5000);
      ws.onopen = () => ws.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), matchId, expectedRevision: revision, action }));
      ws.onerror = () => { clearTimeout(timer); reject(Error('WebSocket failed')); };
      ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'ACTION_REJECTED') { clearTimeout(timer); ws.close(); reject(Error(msg.error)); }
        if (msg.type === 'STATE' && msg.state.game?.revision > revision) { clearTimeout(timer); ws.close(); resolve(); }
      };
    }), { code, matchId: room.matchId, revision: room.game.revision, action });
  }
  throw Error('Mosaic did not finish in time');
}

async function finishGuildforge(players: { page: Page; seat: string }[], code: string) {
  const bySeat = new Map(players.map(p => [p.seat, p.page]));
  for (let i = 0; i < 300; i++) {
    const room = (await call(players[0]!.page, `/api/tables/${code}`)).data;
    if (room.game.phase === 'GAME_OVER') return;
    const active = room.game.active as string;
    const page = bySeat.get(active)!;
    const view = (await call(page, `/api/tables/${code}`)).data;
    const action = nextGuildforgeBot(view.game);
    await page.evaluate(({ code, matchId, revision, action }) => new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?table=${code}`);
      const timer = setTimeout(() => { ws.close(); reject(Error('Action timed out')); }, 5000);
      ws.onopen = () => ws.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), matchId, expectedRevision: revision, action }));
      ws.onerror = () => { clearTimeout(timer); reject(Error('WebSocket failed')); };
      ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'ACTION_REJECTED') { clearTimeout(timer); ws.close(); reject(Error(msg.error)); }
        if (msg.type === 'STATE' && msg.state.game?.revision > revision) { clearTimeout(timer); ws.close(); resolve(); }
      };
    }), { code, matchId: view.matchId, revision: view.game.revision, action });
  }
  throw Error('Guildforge did not finish in time');
}

test('disabled archive flag or server rollback hides the local archive and rejects endpoints', async ({ page }) => {
  test.skip(clientEnabled && serverEnabled, 'Checks disabled archive rollback.');
  await page.goto('/');
  if (!clientEnabled) {
    await expect(page.getByRole('link', { name: 'Archive', exact: true })).toHaveCount(0);
  }
  const probe = await call(page, '/api/previews/local-archive');
  expect(probe.data).toEqual({ enabled: false });
  expect((await call(page, '/api/archive')).status).toBe(404);
  expect((await call(page, '/api/archive/export')).status).toBe(404);
  expect((await call(page, '/api/archive/clear', {})).status).toBe(404);
  await page.goto('/archive');
  if (!clientEnabled) {
    await expect(page.getByRole('button', { name: 'Create a table', exact: true })).toBeVisible();
  } else {
    await expect(page.getByText('The local archive is unavailable right now.', { exact: true })).toBeVisible();
  }
});

test('unified Archive tracks ordinary and Game Night matches, enforces privacy, isolates Workshop, and clears cleanly', async ({ browser, baseURL }, info) => {
  test.skip(!enabled, 'Requires local archive and Game Night enabled.');
  test.setTimeout(120000);

  const aliceCtx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const bobCtx = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true });
  const specCtx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
  const outsiderCtx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });

  try {
    const [alice, bob, spectator, outsider] = await Promise.all([
      aliceCtx.newPage(), bobCtx.newPage(), specCtx.newPage(), outsiderCtx.newPage(),
    ]);

    // Fresh guest visiting /archive gets no session cookie minted and sees clean empty state.
    await Promise.all([alice.goto('/'), bob.goto('/'), spectator.goto('/'), outsider.goto('/')]);
    const archiveLink = alice.getByRole('link', { name: 'Archive', exact: true });
    await expect(archiveLink).toBeVisible();
    await archiveLink.click();
    await expect(alice.getByRole('heading', { name: 'Club Archive', exact: true })).toBeVisible();
    await expect(alice.getByText('Play a live table or join a Game Night to start a local record here.')).toBeVisible();
    expect(await aliceCtx.cookies()).toEqual([]);

    // 1. Play an ordinary Mosaic table (Alice + Bob + Spectator).
    await alice.goto('/');
    const created = await call(alice, '/api/tables', { gameId: 'mosaic', name: 'Alice', spectator: false, hostOnly: false, pacing: 'STANDARD' });
    expect(created.status).toBe(201);
    const code1 = created.data.code as string;
    const joinBob = await call(bob, `/api/tables/${code1}/join`, { name: 'Bob', spectator: false });
    expect(joinBob.status).toBe(200);
    const joinSpec = await call(spectator, `/api/tables/${code1}/join`, { name: 'Watcher', spectator: true });
    expect(joinSpec.status).toBe(200);
    await alice.goto(`/t/${code1}`);
    await Promise.all([bob.goto(`/t/${code1}`), spectator.goto(`/t/${code1}`)]);
    const beginMosaic = alice.getByRole('button', { name: /Begin Mosaic/i });
    await expect(beginMosaic).toBeEnabled();
    await beginMosaic.click();
    await expect.poll(async () => (await call(alice, `/api/tables/${code1}`)).data.game?.phase).toBe('DRAFTING');
    await finishMosaic([
      { page: alice, seat: created.data.self as string },
      { page: bob, seat: joinBob.data.self as string },
    ], code1);

    // 2. Play a private Game Night match of Guildforge in the same browsers.
    await alice.goto('/game-night');
    const madeParty = await call(alice, '/api/parties', { name: 'Alice', role: 'player' });
    expect(madeParty.status).toBe(201);
    const partyId = madeParty.data.id as string;
    const partyPath = `/api/parties/${partyId}`;
    const invite = (await call(alice, `${partyPath}/invite`, {})).data.invite as string;
    expect((await call(bob, `${partyPath}/join`, { name: 'Bob', role: 'player', invite })).status).toBe(200);
    expect((await call(spectator, `${partyPath}/join`, { name: 'Watcher', role: 'spectator', invite })).status).toBe(200);
    const snap = (await call(alice, partyPath)).data;
    expect((await call(alice, `${partyPath}/command`, { type: 'vote', epoch: snap.epoch, version: snap.self.voteVersion, gameId: 'guildforge' })).status).toBe(200);
    for (const p of [alice, bob]) {
      const pv = (await call(p, partyPath)).data;
      expect((await call(p, `${partyPath}/command`, { type: 'ready', epoch: pv.epoch, version: pv.self.readyVersion, ready: true })).status).toBe(200);
    }
    const rev = (await call(alice, partyPath)).data.revision as number;
    const launched = await call(alice, `${partyPath}/launch`, { epoch: snap.epoch, revision: rev, requestId: 'l05-gf' });
    expect(launched.status).toBe(200);
    const code2 = launched.data.roomCode as string;
    await Promise.all([alice.goto(`/t/${code2}`), bob.goto(`/t/${code2}`)]);
    const beginGuildforge = alice.getByRole('button', { name: /Begin Guildforge/i });
    await expect(beginGuildforge).toBeEnabled();
    await beginGuildforge.click();
    await expect.poll(async () => (await call(alice, `/api/tables/${code2}`)).data.game?.phase).toBe('ACTION');
    const sAlice = (await call(alice, `/api/tables/${code2}`)).data.self as string;
    const sBob = (await call(bob, `/api/tables/${code2}`)).data.self as string;
    await finishGuildforge([{ page: alice, seat: sAlice }, { page: bob, seat: sBob }], code2);

    // 3. Spectator and outsider must see zero competitive matches in /archive.
    for (const viewer of [spectator, outsider]) {
      const viewData = (await call(viewer, '/api/archive')).data;
      expect(viewData.entries).toEqual([]);
      expect(viewData.stats.totals.matches).toBe(0);
    }

    // 4. Alice opens /archive at 1440px Daylight: verifies 2 matches (Mosaic + Guildforge), zero duplication on reload, Workshop isolation, Export, and screenshots.
    await alice.goto('/archive');
    await expect(alice.getByRole('heading', { name: 'Live table record', exact: true })).toBeVisible();
    await expect(alice.locator('.archive-ledger-cell', { hasText: 'Live matches' }).locator('strong')).toHaveText('2');
    await expect(alice.locator('.archive-ledger-cell', { hasText: 'Game Night' }).locator('strong')).toHaveText('1');
    await expect(alice.getByRole('heading', { name: 'Linked Game Nights', exact: true })).toBeVisible();

    await alice.reload();
    await expect(alice.locator('.archive-ledger-cell', { hasText: 'Live matches' }).locator('strong')).toHaveText('2');

    // Mark a Workshop lesson and check competitive total stays 2 while Workshop achievement unlocks.
    const mosaicLessonCheck = alice.locator('.archive-workshop-row').first().getByLabel('Lesson done');
    await mosaicLessonCheck.check();
    await expect(alice.getByText('Guided lessons marked:', { exact: false })).toContainText('1 / 16');
    await expect(alice.locator('.archive-ledger-cell', { hasText: 'Live matches' }).locator('strong')).toHaveText('2');
    await expect(alice.locator('.archive-achievement', { hasText: 'Rulebook Opened' })).toHaveAttribute('data-unlocked', 'true');

    // Filter completed matches by Guildforge.
    await alice.getByRole('combobox', { name: 'Filter by game', exact: true }).selectOption('guildforge');
    await expect(alice.locator('section[aria-labelledby="archive-matches-title"] .archive-list > li')).toHaveCount(1);
    await alice.getByRole('combobox', { name: 'Filter by game', exact: true }).selectOption('all');
    await expect(alice.locator('section[aria-labelledby="archive-matches-title"] .archive-list > li')).toHaveCount(2);

    // Export JSON download check (version 1, excludes raw session cookie).
    const aliceCookie = (await aliceCtx.cookies()).find(c => c.name === 'ot_session')?.value ?? '';
    expect(aliceCookie).toHaveLength(43);
    const [download] = await Promise.all([
      alice.waitForEvent('download'),
      alice.getByRole('button', { name: 'Export JSON', exact: true }).click(),
    ]);
    const exportRes = await call(alice, '/api/archive/export');
    expect(exportRes.status).toBe(200);
    expect(exportRes.data.version).toBe(1);
    expect(exportRes.data.entries).toHaveLength(2);
    expect(JSON.stringify(exportRes.data)).not.toContain(aliceCookie);
    expect(download.suggestedFilename()).toBe('opentaverns-local-archive.json');

    expect(await alice.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    await alice.screenshot({ path: info.outputPath('archive-1440-daylight.png'), fullPage: true });

    // 5. Bob opens /archive at 320px, switches DE & VI After Hours, and verifies zero horizontal overflow.
    await bob.goto('/archive');
    await expect(bob.locator('.archive-ledger-cell', { hasText: 'Live matches' }).locator('strong')).toHaveText('2');
    await bob.getByRole('combobox', { name: 'Language', exact: true }).selectOption('de');
    await expect(bob.getByRole('heading', { name: 'Club-Archiv', exact: true })).toBeVisible();
    await bob.getByRole('combobox', { name: 'Sprache', exact: true }).selectOption('vi');
    await bob.getByRole('button', { name: 'After Hours', exact: true }).tap();
    await expect(bob.getByRole('heading', { name: 'Kho lưu trữ câu lạc bộ', exact: true })).toBeVisible();
    expect(await bob.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await bob.screenshot({ path: info.outputPath('archive-320-vi-afterhours.png'), fullPage: true });

    // 6. Alice tests Cancel then Confirm inline clear: clears only Alice's data, preserving Bob's.
    await alice.getByRole('button', { name: 'Clear archive', exact: true }).click();
    await expect(alice.getByRole('button', { name: 'Keep archive', exact: true })).toBeFocused();
    await alice.getByRole('button', { name: 'Keep archive', exact: true }).click();
    await expect(alice.getByRole('button', { name: 'Clear archive', exact: true })).toBeFocused();
    await expect(alice.locator('.archive-ledger-cell', { hasText: 'Live matches' }).locator('strong')).toHaveText('2');

    await alice.getByRole('button', { name: 'Clear archive', exact: true }).click();
    await alice.getByRole('button', { name: 'Remove everything', exact: true }).click();
    await expect(alice.getByText('No completed live matches are recorded for this browser yet.')).toBeVisible();
    await expect(alice.getByText('Guided lessons marked: 0 / 16')).toBeVisible();

    const bobStillIntact = (await call(bob, '/api/archive')).data;
    expect(bobStillIntact.entries).toHaveLength(2);
  } finally {
    await Promise.all([aliceCtx, bobCtx, specCtx, outsiderCtx].map(c => c.close()));
  }
});
