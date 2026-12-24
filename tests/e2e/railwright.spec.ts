import { expect, test } from '@playwright/test';

test('Railwright multiplayer hides contracts and renders cleanly at 1440px and 320px', async ({ browser, baseURL }) => {
  const ctxs = await Promise.all([0, 1].map(() => browser.newContext({ baseURL })));
  const [host, guest] = await Promise.all(ctxs.map(c => c.newPage()));
  try {
    await host!.setViewportSize({ width: 1440, height: 1000 });
    await host!.goto('/');
    await host!.getByLabel('Your name').fill('Ada');
    await host!.getByLabel('Choose a game').selectOption('railwright');
    await host!.getByRole('button', { name: 'Create a table' }).click();
    await expect(host!.getByRole('heading', { name: 'Railwright', exact: true })).toBeVisible();
    const code = new URL(host!.url()).pathname.split('/').pop()!;
    await guest!.goto(`/t/${code}`);
    await guest!.getByLabel('Your name').fill('Ben');
    await guest!.getByRole('button', { name: 'Join table' }).click();
    await host!.getByRole('button', { name: 'Begin Railwright' }).click();
    await expect(host!.getByText(/Round 1 \/ 16/)).toBeVisible();

    const hState = await host!.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    const gState = await guest!.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    expect(hState.game.self.contracts).toHaveLength(2);
    expect(gState.game.players.find((p: { id: string }) => p.id === hState.self).contracts).toBeUndefined();

    await host!.screenshot({ path: '.test-data/railwright-1440.png', fullPage: true });
    await guest!.setViewportSize({ width: 320, height: 740 });
    expect(await guest!.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest!.screenshot({ path: '.test-data/railwright-320.png', fullPage: true });

    await host!.getByRole('button', { name: 'Draw 2 carriages' }).click();
    await expect(host!.getByText(/drew 2 carriage cards/)).toBeVisible();
  } finally {
    await Promise.all(ctxs.map(c => c.close()));
  }
});

test('Railwright lesson and solo practice work with zero network or storage', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', req => { if (req.url().includes('/api/')) apiCalls.push(req.url()); });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error(`Storage.${method} blocked`); };
    }
  });
  await page.goto('/learn/railwright?lang=en');
  await page.getByRole('button', { name: 'Draw 2 carriages' }).click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();
  await page.goto('/practice/railwright?lang=de');
  await expect(page.getByRole('heading', { name: 'Railwright: Solo-Übung' })).toBeVisible();
  expect(apiCalls).toEqual([]);
});
