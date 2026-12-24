import { expect, test } from '@playwright/test';

test('Lanterns 3p co-op trick-taking hides rival hands and renders cleanly at 1440px and 320px', async ({ browser, baseURL }) => {
  const ctxs = await Promise.all([0, 1, 2].map(() => browser.newContext({ baseURL })));
  const [host, g1, g2] = await Promise.all(ctxs.map(c => c.newPage()));
  try {
    await host!.setViewportSize({ width: 1440, height: 1000 });
    await host!.goto('/');
    await host!.getByLabel('Your name').fill('Ada');
    await host!.getByLabel('Choose a game').selectOption('lanterns');
    await host!.getByRole('button', { name: 'Create a table' }).click();
    await expect(host!.getByRole('heading', { name: 'Lanterns', exact: true })).toBeVisible();
    const code = new URL(host!.url()).pathname.split('/').pop()!;

    for (const [page, name] of [[g1!, 'Ben'], [g2!, 'Cia']] as const) {
      await page.goto(`/t/${code}`);
      await page.getByLabel('Your name').fill(name);
      await page.getByRole('button', { name: 'Join table' }).click();
    }

    await host!.getByRole('button', { name: 'Begin Lanterns' }).click();
    await expect(host!.getByText(/Trick 1 \//)).toBeVisible();

    const g1State = await g1!.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    expect(g1State.game.players[0].hand).toBeUndefined();
    expect(g1State.game.self.hand.length).toBeGreaterThan(0);

    await host!.screenshot({ path: '.test-data/lanterns-1440.png', fullPage: true });
    await g1!.setViewportSize({ width: 320, height: 740 });
    expect(await g1!.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await g1!.screenshot({ path: '.test-data/lanterns-320.png', fullPage: true });

    await host!.locator('.lt-card[data-legal="true"]').first().click();
    await expect(g1!.getByText(/Ada played/)).toBeVisible();
  } finally {
    await Promise.all(ctxs.map(c => c.close()));
  }
});

test('Lanterns lesson and solo practice work with zero network or storage', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', req => { if (req.url().includes('/api/')) apiCalls.push(req.url()); });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error(`Storage.${method} blocked`); };
    }
  });
  await page.goto('/learn/lanterns?lang=en');
  await page.locator('.lt-card[data-legal="true"]').first().click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();
  await page.goto('/practice/lanterns?lang=de');
  await expect(page.getByRole('heading', { name: 'Lanterns: Solo-Übung' })).toBeVisible();
  expect(apiCalls).toEqual([]);
});
