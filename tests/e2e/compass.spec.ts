import { expect, test } from '@playwright/test';

test('Compass runs 3p exact-bid trick-taking table with bots, lesson, and practice', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await page.getByLabel('Your name').fill('Ada');
  await page.getByLabel('Choose a game').selectOption('compass');
  await page.getByRole('button', { name: 'Create a table' }).click();
  await expect(page.getByRole('heading', { name: 'Compass', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add a bot' }).click();
  await page.getByRole('button', { name: 'Add a bot' }).click();
  await page.getByRole('button', { name: 'Begin Compass' }).click();

  await expect(page.getByText(/Round 1 \/ 5/)).toBeVisible();
  // Host Ada is dealer (seat 0); bots bid first, leaving Ada the dealer-hook bid turn!
  await expect(page.getByRole('region', { name: 'Bid exact tricks' })).toBeVisible();
  await page.screenshot({ path: '.test-data/compass-1440.png', fullPage: true });

  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: '.test-data/compass-320.png', fullPage: true });

  await page.getByRole('region', { name: 'Bid exact tricks' }).locator('button:not([disabled])').first().click();
  await expect(page.getByRole('region', { name: 'Current trick' })).toBeVisible();

  await page.goto('/learn/compass');
  await expect(page.getByRole('heading', { name: 'Learn Compass' })).toBeVisible();
  await page.getByRole('region', { name: 'Bid exact tricks' }).locator('button:not([disabled])').first().click();
  await expect(page.getByText(/Lesson complete/)).toBeVisible();

  await page.goto('/practice/compass');
  await expect(page.getByRole('heading', { name: 'Compass solo practice' })).toBeVisible();
});
