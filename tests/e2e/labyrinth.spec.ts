import { expect, test } from '@playwright/test';

test('Labyrinth multiplayer hides secret targets and plays shift->move cleanly at 1440px and 320px', async ({ browser }, info) => {
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guestCtx = await browser.newContext({ viewport: { width: 320, height: 760 } });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  try {
    await host.goto('/');
    await host.getByLabel('Your name').fill('Scout One');
    await host.getByLabel('Choose a game').selectOption('labyrinth');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host).toHaveURL(/\/t\/[A-Z0-9]{6}$/);
    const url = host.url();
    const code = url.split('/').pop()!;

    await guest.goto(url);
    await guest.getByLabel('Your name').fill('Scout Two');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await expect(guest.getByText('Scout One')).toBeVisible();

    await host.getByRole('button', { name: 'Begin Labyrinth' }).click();
    await expect(host.getByRole('heading', { name: 'Labyrinth', exact: true })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'Labyrinth', exact: true })).toBeVisible();

    const hostRoom = await host.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    const guestRoom = await guest.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    expect(hostRoom.game.self.targets).toHaveLength(3);
    expect(guestRoom.game.self.targets).toHaveLength(3);
    expect(hostRoom.game.players.every((p: Record<string, unknown>) => !('targets' in p))).toBe(true);

    expect(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await host.screenshot({ path: info.outputPath('labyrinth-1440.png'), fullPage: true });
    await guest.screenshot({ path: info.outputPath('labyrinth-320.png'), fullPage: true });

    const activePage = hostRoom.game.active === hostRoom.self ? host : guest;
    await activePage.getByRole('button', { name: 'Row 2: Push right' }).click();
    await expect(activePage.getByText(/Move your pawn/)).toBeVisible();
    await activePage.locator('.lb-cell[data-reachable="true"]').first().click();
    await expect(activePage.getByText(/Waiting for/)).toBeVisible();
  } finally {
    await hostCtx.close();
    await guestCtx.close();
  }
});

test('Labyrinth lesson and solo practice work with zero network calls or storage', async ({ page }) => {
  const liveRequests: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/') || req.url().startsWith('ws')) liveRequests.push(req.url());
  });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error('Storage forbidden in learning routes'); };
    }
  });
  await page.goto('/learn/labyrinth?lang=en');
  await expect(page.getByRole('heading', { name: 'Learn Labyrinth' })).toBeVisible();
  await page.getByRole('button', { name: 'Row 2: Push right' }).click();
  await page.locator('.lb-cell[data-reachable="true"]').first().click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();

  await page.goto('/practice/labyrinth?lang=en');
  await expect(page.getByRole('heading', { name: 'Labyrinth solo practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Casual' })).toBeVisible();
  expect(liveRequests).toEqual([]);
});
