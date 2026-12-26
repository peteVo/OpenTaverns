import { expect, test } from '@playwright/test';

test('Beacon runs co-op secret-word table with bots, lesson, and practice', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await page.getByLabel('Your name').fill('Ada');
  await page.getByLabel('Choose a game').selectOption('beacon');
  await page.getByRole('button', { name: 'Create a table' }).click();
  await expect(page.getByRole('heading', { name: 'Beacon', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add a bot' }).click();
  await page.getByRole('button', { name: 'Add a bot' }).click();
  await page.getByRole('button', { name: 'Begin Beacon' }).click();

  await expect(page.getByText(/Round 1 \/ 8/)).toBeVisible();
  // Host Ada is seat 0 (Guesser in round 1), so bots submit clues and reveal surviving clues to Ada.
  await expect(page.getByRole('heading', { name: 'Surviving clues' })).toBeVisible();
  await page.screenshot({ path: '.test-data/beacon-1440.png', fullPage: true });

  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: '.test-data/beacon-320.png', fullPage: true });

  await page.getByRole('button', { name: 'Pass' }).click();
  await expect(page.getByRole('button', { name: 'Next round' })).toBeVisible();

  await page.goto('/learn/beacon');
  await expect(page.getByRole('heading', { name: 'Learn Beacon' })).toBeVisible();
  await page.getByLabel('One-word clue').fill('spark');
  await page.getByRole('button', { name: 'Lock clue' }).click();
  await expect(page.getByText(/Lesson complete/)).toBeVisible();

  await page.goto('/practice/beacon');
  await expect(page.getByRole('heading', { name: 'Beacon solo practice' })).toBeVisible();
});
