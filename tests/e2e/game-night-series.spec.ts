import { expect, test } from '@playwright/test';

test('Game Night host can start, view, and end a multi-round series', async ({ page }) => {
  await page.goto('/game-night');
  await page.getByLabel('Display name').fill('Series Host');
  await page.locator('fieldset').getByRole('button', { name: 'Host a party' }).click();
  await expect(page).toHaveURL(/\/game-night\/[a-f0-9]{48}$/);

  const seriesSection = page.getByRole('region', { name: 'Multi-round series' });
  await expect(seriesSection).toBeVisible();
  await seriesSection.getByLabel('Rounds').selectOption('5');
  await seriesSection.getByRole('button', { name: 'Start series' }).click();
  await expect(seriesSection.getByText('0 / 5 rounds complete')).toBeVisible();
  await expect(seriesSection.getByText('Series Host')).toBeVisible();
  await expect(seriesSection.getByRole('button', { name: 'Export summary JSON' })).toBeVisible();

  await seriesSection.getByRole('button', { name: 'End series' }).click();
  await expect(seriesSection.getByRole('button', { name: 'Start series' })).toBeVisible();
});
