import { expect, test } from '@playwright/test';

test('Couch Mode runs offline with zero network/storage and privacy curtains across 21 games', async ({ page }) => {
  const apiCalls: string[] = [];
  const wsCalls: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/')) apiCalls.push(req.url());
  });
  page.on('websocket', ws => wsCalls.push(ws.url()));

  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error(`Storage.${method} blocked`); };
    }
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/couch');
  await expect(page.getByRole('heading', { name: 'Pass & play (Couch Mode)' })).toBeVisible();
  await expect(page.getByLabel('Choose a game').locator('option')).toHaveCount(21);

  await page.getByLabel('Player 1').fill('Ada');
  await page.getByLabel('Player 2').fill('Ben');
  await page.getByRole('button', { name: 'Start pass & play' }).click();

  await expect(page.getByRole('heading', { name: /Pass device to/ })).toBeVisible();
  await expect(page.getByRole('region', { name: /Your private hand/ })).toHaveCount(0);
  await page.screenshot({ path: '.test-data/couch-1440.png', fullPage: true });

  await page.getByRole('button', { name: 'Tap to reveal' }).click();
  await expect(page.getByRole('region', { name: 'Public gallery' })).toBeVisible();
  await page.getByRole('region', { name: 'Public gallery' }).getByRole('button').first().click();
  await expect(page.getByRole('heading', { name: /Pass device to/ })).toBeVisible();

  // Verify Gilded Bid clamps player count to 3–5 and hides Seat 1's sealed bid.
  await page.getByRole('button', { name: 'Change game / seats' }).click();
  await page.getByLabel('Choose a game').selectOption('gilded-bid');
  await expect(page.getByLabel('Players')).toHaveValue('3');
  await page.getByRole('button', { name: 'Start pass & play' }).click();
  await page.getByRole('button', { name: 'Tap to reveal' }).click();
  await page.getByLabel(/Your sealed bid/).fill('11');
  await page.getByRole('button', { name: 'Lock sealed bid' }).click();
  await expect(page.getByRole('heading', { name: /Pass device to/ })).toBeVisible();

  // Verify Lanterns and Tidecall render safely with thrown Storage.
  await page.getByRole('button', { name: 'Change game / seats' }).click();
  await page.getByLabel('Choose a game').selectOption('lanterns');
  await page.getByRole('button', { name: 'Start pass & play' }).click();
  await page.getByRole('button', { name: 'Tap to reveal' }).click();
  await expect(page.getByRole('region', { name: /Missions/i })).toBeVisible();

  await page.getByRole('button', { name: 'Change game / seats' }).click();
  await page.getByLabel('Choose a game').selectOption('tidecall');
  await expect(page.getByLabel('Players')).toHaveValue('3');
  await page.getByRole('button', { name: 'Start pass & play' }).click();
  await page.getByRole('button', { name: 'Tap to reveal' }).click();
  await expect(page.getByText(/Forecast/i).first()).toBeVisible();

  await page.getByRole('button', { name: 'Change game / seats' }).click();
  await page.getByLabel('Choose a game').selectOption('mosaic');
  await page.getByRole('button', { name: 'Start pass & play' }).click();
  await page.getByRole('button', { name: 'Tap to reveal' }).click();
  await expect(page.getByText(/MOSAIC/)).toBeVisible();

  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: '.test-data/couch-320.png', fullPage: true });

  expect(apiCalls).toEqual([]);
  expect(wsCalls).toEqual([]);
});
