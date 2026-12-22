import { expect, test } from '@playwright/test';

test('Gilded Bid multiplayer hides sealed bids and renders cleanly at 1440px and 320px', async ({ browser, baseURL }) => {
  const ctxs = await Promise.all([0, 1, 2].map(() => browser.newContext({ baseURL })));
  const [host, g1, g2] = await Promise.all(ctxs.map(c => c.newPage()));
  try {
    await host!.setViewportSize({ width: 1440, height: 1000 });
    await host!.goto('/');
    await host!.getByLabel('Your name').fill('Ada');
    await host!.getByLabel('Choose a game').selectOption('gilded-bid');
    await host!.getByRole('button', { name: 'Create a table' }).click();
    await expect(host!.getByRole('heading', { name: 'Gilded Bid', exact: true })).toBeVisible();
    const code = new URL(host!.url()).pathname.split('/').pop()!;

    for (const [p, name] of [[g1!, 'Ben'], [g2!, 'Cy']] as const) {
      await p.goto(`/t/${code}`);
      await p.getByLabel('Your name').fill(name);
      await p.getByRole('button', { name: 'Join table' }).click();
    }
    await host!.getByRole('button', { name: 'Begin Gilded Bid' }).click();
    await expect(host!.getByText('Lot 1 / 6')).toBeVisible();
    await host!.screenshot({ path: '.test-data/gilded-bid-1440.png', fullPage: true });

    await host!.getByLabel(/Your sealed bid/).fill('9');
    await host!.getByRole('button', { name: 'Lock sealed bid' }).click();
    await expect(host!.getByText('Bid locked — waiting for rivals.')).toBeVisible();
    await expect(g1!.getByText('Ada').locator('..').locator('..').getByText('✓')).toBeVisible();

    await g1!.setViewportSize({ width: 320, height: 740 });
    expect(await g1!.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await g1!.screenshot({ path: '.test-data/gilded-bid-320.png', fullPage: true });

    await g1!.getByLabel(/Your sealed bid/).fill('9');
    await g1!.getByRole('button', { name: 'Lock sealed bid' }).click();
    await g2!.getByLabel(/Your sealed bid/).fill('4');
    await g2!.getByRole('button', { name: 'Lock sealed bid' }).click();
    await expect(host!.getByText('Lot 2 / 6')).toBeVisible();
    await expect(host!.getByText('Won by Cy for 4g')).toBeVisible();
  } finally {
    await Promise.all(ctxs.map(c => c.close()));
  }
});

test('Gilded Bid lesson and solo practice work with zero network or storage', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', req => { if (req.url().includes('/api/')) apiCalls.push(req.url()); });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error(`Storage.${method} blocked`); };
    }
  });
  await page.goto('/learn/gilded-bid?lang=en');
  await page.getByRole('button', { name: 'Lock sealed bid' }).click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();
  await page.goto('/practice/gilded-bid?lang=de');
  await expect(page.getByRole('heading', { name: 'Gilded Bid: Solo-Übung' })).toBeVisible();
  expect(apiCalls).toEqual([]);
});
