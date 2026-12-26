import { expect, test } from '@playwright/test';

test('Courtyard runs 1p solo polyomino table, lesson, and practice', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await page.getByLabel('Your name').fill('Ada');
  await page.getByLabel('Choose a game').selectOption('courtyard');
  await page.getByRole('button', { name: 'Create a table' }).click();
  await expect(page.getByRole('heading', { name: 'Courtyard', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Begin Courtyard' }).click();

  await expect(page.getByRole('region', { name: 'Your 6×6 courtyard' })).toBeVisible();
  await page.getByRole('region', { name: 'Your 6×6 courtyard' }).locator('button:not([disabled])').first().click();
  await page.screenshot({ path: '.test-data/courtyard-1440.png', fullPage: true });

  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: '.test-data/courtyard-320.png', fullPage: true });

  await page.goto('/learn/courtyard');
  await expect(page.getByRole('heading', { name: 'Learn Courtyard' })).toBeVisible();
  await page.getByRole('region', { name: 'Your 6×6 courtyard' }).locator('button:not([disabled])').first().click();
  await expect(page.getByText(/Lesson complete/)).toBeVisible();

  await page.goto('/practice/courtyard');
  await expect(page.getByRole('heading', { name: 'Courtyard solo practice' })).toBeVisible();
});
