import { expect, test } from '@playwright/test';

test('Ink & Ridge multiplayer hides rival pending marks and renders cleanly at 1440px and 320px', async ({ browser, baseURL }) => {
  const hostCtx = await browser.newContext({ baseURL });
  const guestCtx = await browser.newContext({ baseURL });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  try {
    await host.setViewportSize({ width: 1440, height: 1000 });
    await host.goto('/');
    await host.getByLabel('Your name').fill('Ada');
    await host.getByLabel('Choose a game').selectOption('ink-and-ridge');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Ink & Ridge', exact: true })).toBeVisible();
    const code = new URL(host.url()).pathname.split('/').pop()!;

    await guest.goto(`/t/${code}`);
    await guest.getByLabel('Your name').fill('Ben');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await host.getByRole('button', { name: 'Begin Ink & Ridge' }).click();

    await expect(host.getByText('Round 1 / 8')).toBeVisible();
    await host.screenshot({ path: '.test-data/ink-and-ridge-1440.png', fullPage: true });
    await host.getByRole('button', { name: '1,1 Empty' }).click();
    await expect(host.getByText('Locked — waiting for others')).toBeVisible();
    await expect(guest.getByText('Ada').locator('..').getByText('✓')).toBeVisible();
    await expect(guest.getByText('Round 1 / 8')).toBeVisible();

    await guest.setViewportSize({ width: 320, height: 740 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({ path: '.test-data/ink-and-ridge-320.png', fullPage: true });
    await guest.getByRole('button', { name: '2,2 Empty' }).click();
    await expect(host.getByText('Round 2 / 8')).toBeVisible();
  } finally {
    await hostCtx.close();
    await guestCtx.close();
  }
});

test('Ink & Ridge lesson and solo practice work with zero network or storage', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', req => { if (req.url().includes('/api/')) apiCalls.push(req.url()); });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error(`Storage.${method} blocked`); };
    }
  });
  await page.goto('/learn/ink-and-ridge?lang=en');
  await page.getByRole('button', { name: '1,1 Empty' }).click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();
  await page.goto('/practice/ink-and-ridge?lang=vi');
  await expect(page.getByRole('heading', { name: 'Ink & Ridge: Luyện tập một mình' })).toBeVisible();
  expect(apiCalls).toEqual([]);
});
