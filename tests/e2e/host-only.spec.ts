import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const games = [
  { id: 'hearthlands', name: 'Hearthlands', min: 3, max: 6, begin: /Begin Hearthlands/ },
  { id: 'saigon-grid', name: 'Saigon Grid', min: 2, max: 6, begin: /Begin Saigon Grid/ },
  { id: 'blackout', name: 'Blackout', min: 5, max: 10, begin: /Begin Blackout/ },
  { id: 'tidecall', name: 'Tidecall', min: 3, max: 6, begin: /Begin Tidecall/ },
  { id: 'werewolf', name: 'Werewolf', min: 8, max: 18, begin: /Begin Werewolf/ },
  { id: 'mosaic', name: 'Mosaic', min: 2, max: 4, begin: /Begin Mosaic/ },
  { id: 'wildways', name: 'Wildways', min: 2, max: 5, begin: /Begin Wildways/ },
  { id: 'clockwork-couriers', name: 'Clockwork Couriers', min: 2, max: 5, begin: /Begin deliveries/ },
  { id: 'starloom', name: 'Starloom', min: 2, max: 5, begin: /Start observing/ },
  { id: 'night-transit', name: 'Night Transit', min: 2, max: 6, begin: /Begin pursuit/ },
  { id: 'cipher', name: 'Cipher', min: 4, max: 10, begin: /Begin Cipher/ },
  { id: 'guildforge', name: 'Guildforge', min: 2, max: 4, begin: /Begin Guildforge/ },
] as const;

type Room = { code: string; matchId: string; self: string | null; host: string; hostOnly: boolean; isHost: boolean; spectator: boolean; seats: { id: string; bot: boolean; connected: boolean }[]; game: { phase?: string } | null; werewolfSettings?: { nightSeconds: number; [key: string]: unknown } };
const state = (page: Page, code: string): Promise<Room> => page.request.get(`/api/tables/${code}`).then(response => response.json() as Promise<Room>);
const createBot = async (page: Page, code: string) => page.request.post(`/api/tables/${code}/bots`, { data: {} });
const expectNoHorizontalOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

async function deniedSocketAction(page: Page, code: string) {
  return page.evaluate(code => new Promise<{ type: string; error?: string }>((resolve, reject) => {
    const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?table=${code}`);
    let sent = false;
    const timer = window.setTimeout(() => { ws.close(); reject(Error('No host-only action rejection received')); }, 5000);
    ws.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.type === 'STATE' && !sent) { sent = true; ws.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), action: { type: 'CONFIRM_ROLE' } })); }
      if (message.type === 'ACTION_REJECTED') { clearTimeout(timer); ws.close(); resolve(message); }
    };
    ws.onerror = () => { clearTimeout(timer); reject(Error('Host-only socket failed')); };
  }), code);
}

test('host-only creator controls all twelve games without occupying a seat', async ({ page }) => {
  test.setTimeout(180000);
  mkdirSync('.test-data/host-only', { recursive: true });
  for (const [index, game] of games.entries()) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/');
    await page.getByPlaceholder('What should friends call you?').fill(`Keeper ${game.name}`);
    await page.getByLabel('Choose a game').selectOption(game.id);
    await expect(page.getByLabel('Choose a game').locator('option:checked')).toHaveText(`${game.name} · ${game.min}–${game.max} players`);
    if (['hearthlands', 'saigon-grid', 'cipher', 'guildforge'].includes(game.id)) await expect(page.getByLabel('Table pace')).toBeHidden();
    else await expect(page.getByLabel('Table pace')).toBeVisible();
    await page.getByLabel(/Host only/i).check();
    if (index === 0) {
      await page.screenshot({ path: '.test-data/host-only/home-1440.png', fullPage: true });
      await expectNoHorizontalOverflow(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: '.test-data/host-only/home-390.png', fullPage: true });
      await expectNoHorizontalOverflow(page);
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    await page.getByRole('button', { name: /Create a table/ }).click();
    await expect(page.getByText(/Hosting only/i)).toBeVisible();
    const code = new URL(page.url()).pathname.split('/').pop()!;
    let room = await state(page, code);
    expect(room).toMatchObject({ self: null, hostOnly: true, isHost: true, spectator: true, seats: [] });
    expect((await page.request.post(`/api/tables/${code}/start`, { data: {} })).ok()).toBe(false);
    expect((await page.request.post('/api/tables', { data: { name: ' ', gameId: game.id, hostOnly: true } })).ok()).toBe(false);
    expect((await page.request.post('/api/tables', { data: { name: 'Invalid keeper', gameId: game.id, hostOnly: 'yes' } })).ok()).toBe(false);
    expect((await page.request.post(`/api/tables/${code}/join`, { data: { name: `Keeper ${game.name}`, spectator: false } })).ok()).toBe(true);
    expect((await state(page, code)).seats).toHaveLength(0);
    await expect(page.getByRole('button', { name: game.begin })).toBeDisabled();
    await page.screenshot({ path: `.test-data/host-only/${index}-${game.id}-desktop.png`, fullPage: true });
    await expectNoHorizontalOverflow(page);

    // The creator may open the invitation as a player in a different browser,
    // while the creator's own session stays in its dedicated host-only mode.
    const guest = await page.context().browser()!.newContext();
    try {
      const guestPage = await guest.newPage();
      await guestPage.goto(`/t/${code}`);
      await guestPage.getByPlaceholder('What should friends call you?').fill(`Player ${game.name}`);
      await guestPage.getByRole('button', { name: /Join table/ }).click();
      expect((await state(guestPage, code)).self).not.toBeNull();
      expect((await guestPage.request.post(`/api/tables/${code}/start`, { data: {} })).ok()).toBe(false);
      expect((await guestPage.request.post(`/api/tables/${code}/bots`, { data: {} })).ok()).toBe(false);
      if (game.id === 'werewolf' || game.id === 'night-transit') {
        const setupError = await guestPage.request.post(`/api/tables/${code}/setup`, { data: {} }).then(response => response.json() as Promise<{ error: string }>);
        expect(setupError.error).toMatch(/Only the host/i);
      }
      if(game.id==='night-transit'){const settings={shadowSeat:0,assistance:false};expect((await page.request.post(`/api/tables/${code}/setup`,{data:settings})).ok()).toBe(true);expect((await page.request.get(`/api/tables/${code}`).then(r=>r.json())).nightTransitSettings).toEqual(settings);}
      room = await state(page, code);
      expect(room.seats).toHaveLength(1);
      expect(room.self).toBeNull();
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.getByText(/Hosting only/i)).toBeVisible();
      await expect(page.getByRole('button', { name: game.begin })).toBeDisabled();
      await page.screenshot({ path: `.test-data/host-only/${index}-${game.id}-mobile.png`, fullPage: true });
      await expectNoHorizontalOverflow(page);

      // Fill through the actual maximum: capacity counts seats, never the host.
      for (let count = 1; count < game.max; count++) expect((await createBot(page, code)).ok()).toBe(true);
      expect((await createBot(page, code)).ok()).toBe(false);
      room = await state(page, code);
      expect(room.seats).toHaveLength(game.max);
      expect(room.seats.every(seat => seat.bot || seat.connected)).toBe(true);
      expect((await page.request.post(`/api/tables/${code}/start`, { data: {} })).ok()).toBe(true);
      room = await state(page, code);
      expect(room.game).not.toBeNull();
      expect(room.self).toBeNull();
      expect(room.spectator).toBe(true);
      if (['blackout','tidecall','werewolf','clockwork-couriers','night-transit','cipher','guildforge'].includes(game.id)) {
        expect((room.game as { self?: unknown }).self).toBeNull();
      }
      if(game.id==='night-transit'){const view=room.game as {team:unknown;truth:unknown};expect(view.team).toBeNull();expect(view.truth).toBeNull();}
      expect(await deniedSocketAction(page, code)).toMatchObject({ type: 'ACTION_REJECTED', error: expect.stringMatching(/spectator/i) });
      expect((await guestPage.request.post(`/api/tables/${code}/rematch`, { data: {} })).ok()).toBe(false);

      // Host privilege follows the cookie across refresh/new tabs and never transfers
      // to a seated player just because the host's browser disconnects.
      await page.reload();
      room = await state(page, code);
      expect(room.isHost).toBe(true);
      expect(room.seats).toHaveLength(game.max);
      const latest = await page.context().newPage();
      await latest.goto(`/t/${code}`);
      expect((await state(latest, code)).isHost).toBe(true);
      expect((await guestPage.request.post(`/api/tables/${code}/bots`, { data: {} })).ok()).toBe(false);
      await latest.setViewportSize({ width: 390, height: 844 });
      await latest.screenshot({ path: `.test-data/host-only/${index}-${game.id}-game-mobile.png`, fullPage: true });
      await expectNoHorizontalOverflow(latest);
      await latest.close();
    } finally {
      await guest.close();
    }
  }
});

test('host-only ownership survives offline host and ordinary seated hosts keep their privileges', async ({ browser }) => {
  const ownerContext = await browser.newContext();
  const otherContext = await browser.newContext();
  try {
    const owner = await ownerContext.newPage();
    const other = await otherContext.newPage();
    await owner.goto('/');
    const created = await owner.request.post('/api/tables', { data: { name: 'Offline Keeper', gameId: 'wildways', hostOnly: true } });
    expect(created.ok()).toBe(true);
    const room = await created.json() as Room;
    expect(room.seats).toHaveLength(0);
    await owner.goto(`/t/${room.code}`);
    const joined = await other.request.post(`/api/tables/${room.code}/join`, { data: { name: 'First Player' } });
    expect(joined.ok()).toBe(true);
    await other.goto(`/t/${room.code}`);
    await expect.poll(async () => (await state(other, room.code)).seats[0]?.connected).toBe(true);
    expect((await state(owner, room.code)).isHost).toBe(true);
    expect((await state(other, room.code)).isHost).toBe(false);
    await ownerContext.setOffline(true);
    expect((await other.request.post(`/api/tables/${room.code}/bots`, { data: {} })).ok()).toBe(false);
    expect((await other.request.post(`/api/tables/${room.code}/start`, { data: {} })).ok()).toBe(false);
    await ownerContext.setOffline(false);
    await owner.reload();
    expect((await state(owner, room.code)).isHost).toBe(true);
    expect((await state(other, room.code)).isHost).toBe(false);

    const ordinary = await other.request.post('/api/tables', { data: { name: 'Player Host', gameId: 'wildways' } });
    expect(ordinary.ok()).toBe(true);
    const regular = await ordinary.json() as Room;
    expect(regular.self).not.toBeNull();
    expect(regular.isHost).toBe(true);
    expect((await other.request.post(`/api/tables/${regular.code}/bots`, { data: {} })).ok()).toBe(true);
  } finally {
    await ownerContext.close();
    await otherContext.close();
  }
});

test('host-only manager can start and rematch all-bot drafting, delivery and pursuit games', async ({ page }) => {
  test.setTimeout(240000);
  await page.goto('/');
  for (const game of [{ id: 'mosaic', count: 2 }, { id: 'wildways', count: 2 }, { id: 'clockwork-couriers', count: 2 }, { id: 'starloom', count: 2 }, { id: 'night-transit', count: 2 }] as const) {
    const created = await page.request.post('/api/tables', { data: { name: 'Table Keeper', gameId: game.id, hostOnly: true } });
    expect(created.ok()).toBe(true);
    const { code } = await created.json() as Room;
    for (let i = 0; i < game.count; i++) expect((await createBot(page, code)).ok()).toBe(true);
    expect((await page.request.post(`/api/tables/${code}/start`, { data: {} })).ok()).toBe(true);
    await expect.poll(async () => (await state(page, code)).game?.phase, { timeout: game.id==='clockwork-couriers'?150000:30000 }).toBe(game.id==='clockwork-couriers'?'MATCH_OVER':'GAME_OVER');
    const previousMatch = (await state(page, code)).matchId;
    if(['clockwork-couriers','starloom','night-transit'].includes(game.id)){await page.goto(`/t/${code}`);await page.getByRole('button',{name:/Play again/i}).click();await expect.poll(async()=>(await state(page,code)).matchId).not.toBe(previousMatch);}else{expect((await page.request.post(`/api/tables/${code}/rematch`, { data: {} })).ok()).toBe(true);expect((await state(page, code)).matchId).not.toBe(previousMatch);}
  }
});

test('host-only all-bot Hearthlands continues after its first action batch', async ({ page }) => {
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS, 'Requires the development server and its private debug view.');
  test.setTimeout(30000);
  await page.goto('/');
  const created = await page.request.post('/api/tables', { data: { name: 'Table Keeper', gameId: 'hearthlands', hostOnly: true, seed: 42 } });
  expect(created.ok()).toBe(true);
  const { code } = await created.json() as Room;
  for (let i = 0; i < 3; i++) expect((await createBot(page, code)).ok()).toBe(true);
  expect((await page.request.post(`/api/tables/${code}/start`, { data: {} })).ok()).toBe(true);
  const debug = async () => page.request.get(`/api/debug/tables/${code}`).then(response => response.json() as Promise<{ game: { actionHistory: unknown[]; phase: string } }>);
  await expect.poll(async () => (await debug()).game.actionHistory.length, { timeout: 20000 }).toBeGreaterThan(100);
  const firstBatch = (await debug()).game.actionHistory.length;
  await expect.poll(async () => (await debug()).game.actionHistory.length, { timeout: 10000 }).toBeGreaterThan(firstBatch);
});

test('host-only setup and mid-match bot takeover preserve owner and seat boundaries', async ({ browser }) => {
  test.setTimeout(90000);
  const ownerContext = await browser.newContext();
  const visitorContext = await browser.newContext();
  try {
    const owner = await ownerContext.newPage();
    const visitor = await visitorContext.newPage();
    await owner.goto('/');
    await visitor.goto('/');

    const created = await owner.request.post('/api/tables', { data: { name: 'Village Keeper', gameId: 'werewolf', hostOnly: true, pacing: 'FAST' } });
    expect(created.ok()).toBe(true);
    const werewolf = await created.json() as Room;
    const settingsResponse = await owner.request.get(`/api/tables/${werewolf.code}`);
    expect(settingsResponse.ok()).toBe(true);
    const settingsRoom = await settingsResponse.json() as Room;
    expect(settingsRoom.werewolfSettings?.nightSeconds).toBe(15);
    const updatedSettings = { ...settingsRoom.werewolfSettings!, nightSeconds: 20 };
    await owner.goto(`/t/${werewolf.code}`);
    await owner.getByRole('spinbutton', { name: 'Seconds per private night window', exact: true }).fill('20');
    await owner.getByRole('button', { name: 'Save table setup', exact: true }).click();
    await expect.poll(async () => (await state(owner, werewolf.code)).werewolfSettings?.nightSeconds).toBe(20);
    const deniedSetup = await visitor.request.post(`/api/tables/${werewolf.code}/setup`, { data: updatedSettings });
    expect(deniedSetup.ok()).toBe(false);
    expect((await deniedSetup.json() as { error: string }).error).toMatch(/Only the host/i);
    expect((await owner.request.get(`/api/tables/${werewolf.code}`).then(response => response.json()) as Room).werewolfSettings?.nightSeconds).toBe(20);
  } finally {
    await ownerContext.close();
    await visitorContext.close();
  }

  const games = [
    { id: 'saigon-grid', min: 2 },
    { id: 'blackout', min: 5 },
    { id: 'tidecall', min: 3 },
    { id: 'werewolf', min: 8 },
    { id: 'mosaic', min: 2 },
    { id: 'wildways', min: 2 },
    { id: 'clockwork-couriers', min: 2 },
    { id: 'starloom', min: 2 },
    { id: 'night-transit', min: 2 },
  ] as const;

  for (const game of games) {
    const ownerBrowser = await browser.newContext();
    const playerBrowser = await browser.newContext();
    const spectatorBrowser = await browser.newContext();
    try {
      const owner = await ownerBrowser.newPage();
      const player = await playerBrowser.newPage();
      const spectator = await spectatorBrowser.newPage();
      await owner.goto('/');
      await player.goto('/');
      await spectator.goto('/');
      const created = await owner.request.post('/api/tables', { data: { name: `Keeper ${game.id}`, gameId: game.id, hostOnly: true } });
      expect(created.ok()).toBe(true);
      const { code } = await created.json() as Room;
      await owner.goto(`/t/${code}`);
      const joined = await player.request.post(`/api/tables/${code}/join`, { data: { name: `Away ${game.id}` } });
      expect(joined.ok()).toBe(true);
      const playerId = (await joined.json() as Room).self!;
      await player.goto(`/t/${code}`);
      for (let count = 1; count < game.min; count++) expect((await createBot(owner, code)).ok()).toBe(true);
      const watched = await spectator.request.post(`/api/tables/${code}/join`, { data: { name: `Observer ${game.id}`, spectator: true } });
      expect(watched.ok()).toBe(true);
      await expect.poll(async () => (await state(owner, code)).seats.find(seat => seat.id === playerId)?.connected).toBe(true);
      const startResponse = await owner.request.post(`/api/tables/${code}/start`, { data: {} });
      expect(startResponse.ok(), `Could not start ${game.id}: ${(await startResponse.json() as { error?: string }).error}; seats=${JSON.stringify((await state(owner, code)).seats)}`).toBe(true);
      expect((await state(owner, code)).self).toBeNull();
      if (game.id === 'blackout') await expect(owner.getByRole('heading', { name: 'Players are reading their briefs.' })).toBeVisible();

      await player.close();
      await expect.poll(async () => (await state(owner, code)).seats.find(seat => seat.id === playerId)?.connected).toBe(false);
      expect((await state(spectator, code)).self).toBeNull();
      expect((await spectator.request.post(`/api/tables/${code}/bots`, { data: { replaceSeatId: playerId } })).ok()).toBe(false);
      expect((await owner.request.post(`/api/tables/${code}/bots`, { data: { replaceSeatId: playerId } })).ok()).toBe(true);

      const afterTakeover = await state(owner, code);
      expect(afterTakeover.self).toBeNull();
      expect(afterTakeover.seats.find(seat => seat.id === playerId)).toMatchObject({ id: playerId, bot: true, connected: true });

      // The old browser credential can watch after rejoining, but cannot reclaim or act from the bot seat.
      expect((await playerBrowser.request.post(`/api/tables/${code}/join`, { data: { name: `Former ${game.id}` } })).ok()).toBe(true);
      const formerPlayerPage = await playerBrowser.newPage();
      await formerPlayerPage.goto(`/t/${code}`);
      const formerPlayer = await state(formerPlayerPage, code);
      expect(formerPlayer).toMatchObject({ self: null, spectator: true, isHost: false });
      expect(await deniedSocketAction(formerPlayerPage, code)).toMatchObject({ type: 'ACTION_REJECTED', error: expect.stringMatching(/spectator/i) });
      expect((await state(owner, code)).seats.find(seat => seat.id === playerId)?.bot).toBe(true);
    } finally {
      await ownerBrowser.close();
      await playerBrowser.close();
      await spectatorBrowser.close();
    }
  }
});
