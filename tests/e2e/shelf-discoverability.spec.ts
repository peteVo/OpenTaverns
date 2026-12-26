import { expect, test } from '@playwright/test';

test('30-game shelf supports search, category chips, random picker, and playtimes at 1440px and 320px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const shelf = page.getByRole('region', { name: 'Game shelf', exact: true });
  await expect(shelf.getByRole('article')).toHaveCount(30);
  await expect(shelf.locator('.club-minutes')).toHaveCount(30);

  await page.screenshot({ path: '.test-data/shelf-30-1440.png', fullPage: true });

  // Category filter: Co-op
  await page.getByRole('button', { name: 'Co-op', exact: true }).click();
  await expect(shelf.getByRole('article')).toHaveCount(5);
  await expect(shelf.locator('article[data-game="lanterns"]')).toBeVisible();
  await expect(shelf.locator('article[data-game="watchtower"]')).toBeVisible();
  await expect(shelf.locator('article[data-game="beacon"]')).toBeVisible();

  // Search within Co-op
  await page.getByRole('searchbox', { name: 'Search games' }).fill('lantern');
  await expect(shelf.getByRole('article')).toHaveCount(1);

  // Empty state & clear filters
  await page.getByRole('searchbox', { name: 'Search games' }).fill('zzznope');
  await expect(page.getByText('No games match your filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(shelf.getByRole('article')).toHaveCount(30);

  // Random game picker selects a game and focuses the name input.
  await page.getByRole('button', { name: 'Random game' }).click();
  await expect(page.getByLabel('Your name')).toBeFocused();

  // Narrow 320px zero-overflow check.
  await page.setViewportSize({ width: 320, height: 760 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: '.test-data/shelf-30-320.png', fullPage: true });
});
