import { expect, test } from '@playwright/test';

test('Deepvault keeps simultaneous choices sealed and renders cleanly at 1440px and 320px', async ({ browser }, info) => {
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guestCtx = await browser.newContext({ viewport: { width: 320, height: 760 } });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  try {
    await host.goto('/');
    await host.getByLabel('Your name').fill('Delver One');
    await host.getByLabel('Choose a game').selectOption('deepvault');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host).toHaveURL(/\/t\/[A-Z0-9]{6}$/);
    const url = host.url();
    const code = url.split('/').pop()!;

    await guest.goto(url);
    await guest.getByLabel('Your name').fill('Delver Two');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await expect(guest.getByText('Delver One')).toBeVisible();

    await host.getByRole('button', { name: 'Begin Deepvault' }).click();
    await expect(host.getByRole('heading', { name: 'Deepvault', exact: true })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'Deepvault', exact: true })).toBeVisible();

    await host.screenshot({ path: info.outputPath('deepvault-1440.png'), fullPage: true });
    await guest.screenshot({ path: info.outputPath('deepvault-320.png'), fullPage: true });

    // Host locks RETREAT privately; guest must only see locked=true, never RETREAT.
    await host.getByRole('button', { name: 'Retreat & bank' }).click();
    await expect(host.getByText(/Choice sealed/)).toBeVisible();

    const guestRoom = await guest.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    const hostEntry = guestRoom.game.players.find((p: { name: string }) => p.name === 'Delver One');
    expect(hostEntry.locked).toBe(true);
    expect('pending' in hostEntry).toBe(false);
    expect(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    // Guest presses deeper; expedition resolves cleanly.
    await guest.getByRole('button', { name: 'Press deeper' }).click();
    await expect(host.getByText(/At camp/)).toBeVisible();
  } finally {
    await hostCtx.close();
    await guestCtx.close();
  }
});

test('Deepvault lesson and solo practice work with zero network calls or storage', async ({ page }) => {
  const liveRequests: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/') || req.url().startsWith('ws')) liveRequests.push(req.url());
  });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error('Storage forbidden in learning routes'); };
    }
  });
  await page.goto('/learn/deepvault?lang=en');
  await expect(page.getByRole('heading', { name: 'Learn Deepvault' })).toBeVisible();
  await page.getByRole('button', { name: 'Press deeper' }).click();
  await page.getByRole('button', { name: 'Retreat & bank' }).click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();

  await page.goto('/practice/deepvault?lang=en');
  await expect(page.getByRole('heading', { name: 'Deepvault solo practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Casual' })).toBeVisible();
  expect(liveRequests).toEqual([]);
});
