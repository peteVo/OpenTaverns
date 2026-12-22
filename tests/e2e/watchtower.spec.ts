import { expect, test } from '@playwright/test';

test('Watchtower solo live table plays cleanly and renders at 1440px and 320px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByLabel('Your name').fill('Solo Warden');
  await page.getByLabel('Choose a game').selectOption('watchtower');
  await page.getByRole('button', { name: 'Create a table' }).click();
  await expect(page.getByRole('heading', { name: 'Watchtower', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Begin Watchtower' }).click();
  await expect(page.getByText('Watch 1 / 8')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Your private duty hand' })).toBeVisible();

  await page.screenshot({ path: '.test-data/watchtower-1440.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: '.test-data/watchtower-320.png', fullPage: true });

  await page.getByRole('button', { name: /Reinforce / }).first().click();
  await expect(page.getByText('Watch 2 / 8')).toBeVisible();
});

test('Watchtower lesson and solo practice work with zero network or storage', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', req => { if (req.url().includes('/api/')) apiCalls.push(req.url()); });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      Storage.prototype[method] = () => { throw new Error(`Storage.${method} blocked`); };
    }
  });
  await page.goto('/learn/watchtower?lang=en');
  await expect(page.getByRole('heading', { name: 'Learn Watchtower' })).toBeVisible();
  await page.getByRole('button', { name: /Reinforce / }).first().click();
  await expect(page.getByText(/Lesson complete!/)).toBeVisible();

  await page.goto('/practice/watchtower?lang=de');
  await expect(page.getByRole('heading', { name: 'Watchtower: Solo-Übung' })).toBeVisible();
  await page.getByRole('button', { name: 'Locker' }).click();
  await expect(page.getByRole('button', { name: 'Locker' })).toHaveAttribute('aria-pressed', 'true');
  expect(apiCalls).toEqual([]);
});
