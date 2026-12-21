import { expect, test } from '@playwright/test';

test('Collector multiplayer keeps hands private and renders cleanly at 1440px and 320px', async ({ browser }, info) => {
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guestCtx = await browser.newContext({ viewport: { width: 320, height: 760 } });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  try {
    await host.goto('/');
    await host.getByLabel('Your name').fill('Curator One');
    await host.getByLabel('Choose a game').selectOption('collector');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host).toHaveURL(/\/t\/[A-Z0-9]{6}$/);
    const url = host.url();

    await guest.goto(url);
    await guest.getByLabel('Your name').fill('Curator Two');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await expect(guest.getByText('Curator One')).toBeVisible();

    await host.getByRole('button', { name: 'Begin Collector' }).click();
    await expect(host.getByRole('heading', { name: 'Collector', exact: true })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'Collector', exact: true })).toBeVisible();

    // Check private-hand projection secrecy directly via /api/tables/<code>
    const code = url.split('/').pop()!;
    const hostRoom = await host.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    const guestRoom = await guest.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    expect(hostRoom.game.self.hand).toHaveLength(2);
    expect(guestRoom.game.self.hand).toHaveLength(2);
    const hostHandIds = new Set(hostRoom.game.self.hand.map((c: { id: string }) => c.id));
    for (const c of guestRoom.game.self.hand) expect(hostHandIds.has(c.id)).toBe(false);
    expect(hostRoom.game.players.every((p: Record<string, unknown>) => !('hand' in p))).toBe(true);
    expect('deck' in hostRoom.game).toBe(false);

    // Ensure zero horizontal overflow at both desktop and 320px phone
    expect(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await host.screenshot({ path: info.outputPath('collector-1440.png'), fullPage: true });
    await guest.screenshot({ path: info.outputPath('collector-320.png'), fullPage: true });

    // Active player drafts one card from the public gallery
    const activePage = hostRoom.game.active === hostRoom.self ? host : guest;
    await activePage.getByRole('region', { name: 'Public gallery' }).getByRole('button').first().click();
    await expect(activePage.getByText(/Waiting for/)).toBeVisible();
  } finally {
    await hostCtx.close();
    await guestCtx.close();
  }
});

test('Collector lesson and solo practice work with zero network calls or storage', async ({ page }) => {
  const liveRequests: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/') || req.url().startsWith('ws')) liveRequests.push(req.url());
  });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error('Storage forbidden in learning routes'); };
    }
  });
  await page.goto('/learn/collector?lang=en');
  await expect(page.getByRole('heading', { name: 'Learn Collector' })).toBeVisible();
  await page.getByRole('region', { name: 'Public gallery' }).getByRole('button').first().click();
  await page.getByRole('region', { name: /Your private hand/ }).getByRole('button').first().click();
  await page.getByRole('button', { name: /Exhibit selected/ }).click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();

  await page.goto('/practice/collector?lang=en');
  await expect(page.getByRole('heading', { name: 'Collector solo practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Casual' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Standard' })).toBeVisible();
  await page.getByRole('button', { name: 'Casual' }).click();
  await expect(page.getByRole('button', { name: 'Casual' })).toHaveAttribute('aria-pressed', 'true');
  expect(liveRequests).toEqual([]);
});
