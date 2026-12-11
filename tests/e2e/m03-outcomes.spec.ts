import { expect, test } from '@playwright/test';

test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses the development-only insolvency scenario.');
test.use({ viewport: { width: 320, height: 760 }, hasTouch: true, reducedMotion: 'reduce' });

test('Saigon Grid preserves the After Hours terminal result across a room reload', async ({ page }, info) => {
  const created = await page.request.post('/api/tables', {
    data: { name: 'Minh', gameId: 'saigon-grid', scenario: 'INSOLVENCY_TEST', seed: 42 }
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto('/t/' + code);
  const board = page.locator('.grid-game');
  await page.getByRole('button', { name: 'After Hours', exact: true }).tap();
  await expect(board).toHaveAttribute('data-theme', 'after-hours');
  await page.getByRole('button', { name: 'Declare Insolvency' }).tap();
  const dialog = page.getByRole('dialog', { name: 'Saigon Grid match result' });
  await expect(dialog).toBeVisible();
  const summary = await dialog.innerText();
  const snapshot = async () => {
    const response = await page.request.get('/api/tables/' + code);
    expect(response.ok()).toBe(true);
    return (await response.json()).game;
  };
  const final = await snapshot();
  expect(final.phase).toBe('GAME_OVER');
  expect(final.winner).toBeTruthy();
  expect(final.holdings.filter((h: { owner: string | null }) => h.owner === final.winner)).toHaveLength(3);
  await page.reload();
  await expect(board).toHaveAttribute('data-theme', 'after-hours');
  await expect(dialog).toBeVisible();
  expect(await dialog.innerText()).toBe(summary);
  const resumed = await snapshot();
  expect(resumed.winner).toBe(final.winner);
  expect(resumed.holdings).toEqual(final.holdings);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const results = page.getByRole('button', { name: 'Results', exact: true });
    await results.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath('after-hours-result-' + width + '.png') });
  }
});
