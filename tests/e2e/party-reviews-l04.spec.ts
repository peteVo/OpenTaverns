import { expect, test, type Page } from '@playwright/test';
import { nextBotAction as nextHearthBot } from '@opentaverns/hearthlands/simulate';
import { nextBotAction as nextGridBot } from '@opentaverns/saigon-grid/simulate';

const enabled = process.env.VITE_DISABLE_HISTORY !== '1' && process.env.OPENTAVERNS_DISABLE_HISTORY !== '1' &&
  process.env.VITE_DISABLE_GAME_NIGHT !== '1' && process.env.OPENTAVERNS_DISABLE_GAME_NIGHT !== '1' &&
  process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW !== '0';

const call = (page: Page, path: string, body?: object) => page.evaluate(async ({ path, body }) => {
  const response = await fetch(path, {
    cache: 'no-store',
    ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
}, { path, body });

async function playToFinish(
  players: { page: Page; seat: string }[],
  tableCode: string,
  choose: (game: Record<string, unknown>, actor: string, turnsSeen: number) => object,
  actorFor: (game: Record<string, unknown>) => string,
) {
  const bySeat = new Map(players.map(p => [p.seat, p.page]));
  const roomPath = `/api/tables/${tableCode}`;
  let sameTurnCount = 0;
  let lastTurnKey = '';
  for (let step = 0; step < 3000; step++) {
    const room = (await call(players[0]!.page, roomPath)).data;
    const game = room.game as Record<string, unknown>;
    if (game.phase === 'GAME_OVER' || game.phase === 'MATCH_OVER') return;
    const actor = actorFor(game);
    const page = bySeat.get(actor);
    if (!page) throw Error(`Missing page for actor ${actor}`);
    const actorRoom = page === players[0]!.page ? room : (await call(page, roomPath)).data;
    const actorGame = actorRoom.game as Record<string, unknown>;
    const turnKey = `${actorGame.turn}:${actorGame.active}`;
    if (turnKey !== lastTurnKey) { lastTurnKey = turnKey; sameTurnCount = 0; }
    const action = choose(actorGame, actor, sameTurnCount) as { type: string };
    if (['BUILD_TRAIL', 'BUILD_LODGE', 'UPGRADE_HALL', 'SUPPLY_EXCHANGE', 'BUY_CHRONICLE', 'PLAY_CHRONICLE', 'DEVELOP', 'PROPOSE_TRADE'].includes(action.type)) {
      sameTurnCount++;
    }
    const revision = typeof actorGame.revision === 'number' ? actorGame.revision : undefined;
    const prevSeq = revision ?? Number(actorGame.eventNumber ?? 0);
    await page.evaluate(({ tableCode, matchId, revision, prevSeq, action }) => new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?table=${tableCode}`);
      const timer = setTimeout(() => { ws.close(); reject(Error('Action timed out.')); }, 5000);
      const payload: Record<string, unknown> = { type: 'GAME_ACTION', id: crypto.randomUUID(), matchId, action };
      if (revision !== undefined) payload.expectedRevision = revision;
      ws.onopen = () => ws.send(JSON.stringify(payload));
      ws.onerror = () => { clearTimeout(timer); reject(Error('WebSocket failed.')); };
      ws.onmessage = event => {
        const message = JSON.parse(event.data);
        if (message.type === 'ACTION_REJECTED') { clearTimeout(timer); ws.close(); reject(Error(message.error)); }
        if (message.type === 'STATE' && Number(message.state.game?.revision ?? message.state.game?.eventNumber ?? 0) > prevSeq) {
          clearTimeout(timer); ws.close(); resolve();
        }
      };
    }), { tableCode, matchId: actorRoom.matchId, revision, prevSeq, action });
  }
  throw Error(`Table ${tableCode} did not finish within step limit.`);
}

test('disabled history build or server denies retained post-match recaps', async ({ page }) => {
  test.skip(enabled, 'Checks disabled history rollback.');
  await page.goto('/');
  for (const game of ['hearthlands', 'saigon-grid', 'werewolf']) {
    const probe = await call(page, `/api/previews/${game}-review`);
    expect(probe.data).toEqual({ enabled: false });
    const denied = await call(page, `/api/parties/${'a'.repeat(48)}/${game}-review`);
    expect(denied.status).toBe(404);
  }
});

test('Hearthlands and Saigon Grid Game Night recaps group under Match archive with role isolation and 320px/1440px UI', async ({ browser, baseURL }, info) => {
  test.skip(!enabled, 'Requires Game Night and retained reviews enabled.');
  test.setTimeout(180000);
  const hostCtx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 } });
  const guest1Ctx = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true });
  const guest2Ctx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
  const watcherCtx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
  const outsiderCtx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
  try {
    const [host, guest1, guest2, watcher, outsider] = await Promise.all([
      hostCtx.newPage(), guest1Ctx.newPage(), guest2Ctx.newPage(), watcherCtx.newPage(), outsiderCtx.newPage(),
    ]);
    for (const p of [host, guest1, guest2, watcher, outsider]) await p.goto('/game-night');
    const created = await call(host, '/api/parties', { name: 'Captain', role: 'player' });
    expect(created.status).toBe(201);
    const partyId = created.data.id as string;
    const partyPath = `/api/parties/${partyId}`;
    const invited = await call(host, `${partyPath}/invite`, {});
    const join1 = await call(guest1, `${partyPath}/join`, { name: 'Binh', role: 'player', invite: invited.data.invite });
    const join2 = await call(guest2, `${partyPath}/join`, { name: 'Minh', role: 'player', invite: invited.data.invite });
    const joinW = await call(watcher, `${partyPath}/join`, { name: 'Watcher', role: 'spectator', invite: invited.data.invite });
    expect(join1.status).toBe(200);
    expect(join2.status).toBe(200);
    expect(joinW.status).toBe(200);

    // Match 1: Hearthlands (3 human players + 1 spectator)
    const snap1 = (await call(host, partyPath)).data;
    const epoch1 = snap1.epoch as number;
    expect((await call(host, `${partyPath}/command`, { type: 'vote', epoch: epoch1, version: snap1.self.voteVersion, gameId: 'hearthlands' })).status).toBe(200);
    for (const p of [host, guest1, guest2]) {
      const pv = (await call(p, partyPath)).data;
      expect((await call(p, `${partyPath}/command`, { type: 'ready', epoch: pv.epoch, version: pv.self.readyVersion, ready: true })).status).toBe(200);
    }
    const rev1 = (await call(host, partyPath)).data.revision as number;
    const launched1 = await call(host, `${partyPath}/launch`, { epoch: epoch1, revision: rev1, requestId: 'l04-hl-1' });
    expect(launched1.status).toBe(200);
    const hlCode = launched1.data.roomCode as string;
    await Promise.all([host, guest1, guest2].map(p => p.goto(`/t/${hlCode}`)));
    const beginHl = host.getByRole('button', { name: /Begin Hearthlands/ });
    await expect(beginHl).toBeEnabled();
    await beginHl.click();
    await expect.poll(async () => (await call(host, `/api/tables/${hlCode}`)).data.game?.phase).toBeTruthy();
    const seats1 = await Promise.all([host, guest1, guest2].map(async p => ({
      page: p, seat: (await call(p, `/api/tables/${hlCode}`)).data.self as string,
    })));
    await playToFinish(
      seats1, hlCode,
      (game, _actor, seen) => nextHearthBot(game as never, seen),
      game => game.phase === 'DISCARD_REQUIRED' ? (game.discards as string[])[0]! : game.active as string,
    );

    // Match 2: Saigon Grid in the same party (with Hearthlands + Saigon Grid in history)
    const after1 = await call(host, partyPath);
    const epoch2 = after1.data.epoch as number;
    expect((await call(host, `${partyPath}/command`, { type: 'vote', epoch: epoch2, version: after1.data.self.voteVersion, gameId: 'saigon-grid' })).status).toBe(200);
    for (const p of [host, guest1, guest2]) {
      const pv = (await call(p, partyPath)).data;
      expect((await call(p, `${partyPath}/command`, { type: 'ready', epoch: pv.epoch, version: pv.self.readyVersion, ready: true })).status).toBe(200);
    }
    const rev2 = (await call(host, partyPath)).data.revision as number;
    const launched2 = await call(host, `${partyPath}/launch`, { epoch: epoch2, revision: rev2, requestId: 'l04-sg-2' });
    expect(launched2.status).toBe(200);
    const sgCode = launched2.data.roomCode as string;
    await Promise.all([host, guest1, guest2].map(p => p.goto(`/t/${sgCode}`)));
    const beginSg = host.getByRole('button', { name: /Begin Saigon Grid/ });
    await expect(beginSg).toBeEnabled();
    await beginSg.click();
    await expect.poll(async () => (await call(host, `/api/tables/${sgCode}`)).data.game?.phase).toBeTruthy();
    const seats2 = await Promise.all([host, guest1, guest2].map(async p => ({
      page: p, seat: (await call(p, `/api/tables/${sgCode}`)).data.self as string,
    })));
    await playToFinish(
      seats2, sgCode,
      (game, actor, seen) => nextGridBot(game as never, actor, seen)!,
      game => game.phase === 'AUCTION'
        ? ((game.auction as { active: string[]; leader: string | null }).active.find(id => id !== (game.auction as { leader: string | null }).leader)!)
        : game.active as string,
    );

    // Spectator & outsider must receive 404 on both review APIs and see no review button.
    for (const viewer of [watcher, outsider]) {
      expect((await call(viewer, `${partyPath}/hearthlands-review`)).status).toBe(404);
      expect((await call(viewer, `${partyPath}/saigon-grid-review`)).status).toBe(404);
    }
    await watcher.goto(`/game-night/${partyId}`);
    await expect(watcher.getByRole('region', { name: 'Game Night results' })).toBeVisible();
    await expect(watcher.getByRole('navigation', { name: 'Match archive' })).toHaveCount(0);

    // Desktop Daylight: open Hearthlands & Saigon Grid recaps under Match archive.
    await host.goto(`/game-night/${partyId}`);
    const archiveNav = host.getByRole('navigation', { name: 'Match archive' });
    await expect(archiveNav).toBeVisible();
    await expect(archiveNav.getByText('Post-match recaps', { exact: true })).toBeVisible();
    await archiveNav.getByRole('button', { name: 'Show Hearthlands recaps', exact: true }).click();
    await expect(archiveNav.getByRole('heading', { name: 'Hearthlands recaps', exact: true })).toBeVisible();
    await expect(archiveNav.getByText(/Renown:/)).toHaveCount(3);
    await archiveNav.getByRole('button', { name: 'Show Saigon Grid recaps', exact: true }).click();
    await expect(archiveNav.getByRole('heading', { name: 'Saigon Grid recaps', exact: true })).toBeVisible();
    await expect(archiveNav.getByText(/Credits:/)).toHaveCount(3);
    expect(await host.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    await host.screenshot({ path: info.outputPath('party-reviews-1440-daylight.png'), fullPage: true });

    // Mobile 320px Vietnamese After Hours: open recap & verify zero horizontal overflow.
    await guest1.goto(`/game-night/${partyId}`);
    await guest1.getByLabel('Language', { exact: true }).selectOption('vi');
    await guest1.getByRole('button', { name: 'After Hours', exact: true }).tap();
    const guestArchive = guest1.getByRole('navigation', { name: 'Kho lưu trữ ván đấu' });
    await expect(guestArchive).toBeVisible();
    await guestArchive.getByRole('button', { name: 'Hiện tóm tắt Hearthlands', exact: true }).tap();
    await expect(guestArchive.getByRole('heading', { name: 'Tóm tắt Hearthlands', exact: true })).toBeVisible();
    expect(await guest1.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest1.screenshot({ path: info.outputPath('party-reviews-320-vi-afterhours.png'), fullPage: true });
    await guestArchive.getByRole('button', { name: 'Ẩn tóm tắt Hearthlands', exact: true }).tap();
    await expect(guestArchive.getByRole('button', { name: 'Hiện tóm tắt Hearthlands', exact: true })).toBeFocused();
  } finally {
    await Promise.all([hostCtx, guest1Ctx, guest2Ctx, watcherCtx, outsiderCtx].map(c => c.close()));
  }
});
