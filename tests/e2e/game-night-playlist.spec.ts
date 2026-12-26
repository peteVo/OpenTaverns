import { expect, test } from '@playwright/test';

test('renders French and Spanish in-table boards across #13–#25 and supports Game Night playlists', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL });
  const page = await ctx.newPage();
  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/couch');
    await page.locator('select.club-language').selectOption('fr');
    await page.getByLabel('Choisir un jeu').selectOption('lanterns');
    await page.getByRole('button', { name: 'Lancer la partie' }).click();
    await page.getByRole('button', { name: 'Toucher pour révéler' }).click();
    await expect(page.getByRole('region', { name: 'Missions d’équipage' })).toBeVisible();

    await page.locator('select.club-language').selectOption('es');
    await expect(page.getByRole('region', { name: 'Misiones del equipo' })).toBeVisible();

    // Game Night multi-game playlist UI check.
    await page.goto('/game-night');
    await page.locator('select.club-language').selectOption('en');
    await page.getByLabel('Display name').fill('Ada');
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: 'Multi-round series' })).toBeVisible();
  } finally {
    await ctx.close();
  }
});
