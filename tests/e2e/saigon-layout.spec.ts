import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test('Saigon Grid puts the live roll before the phone map and can recenter the circuit', async ({ page }, testInfo) => {
  const created = await page.request.post('/api/tables', { data: { name: 'Nguyễn Huệ', gameId: 'saigon-grid' } });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);
  await page.getByRole('button', { name: 'Add a bot', exact: true }).tap();
  await page.getByRole('button', { name: 'Begin Saigon Grid', exact: true }).tap();
  const roll = page.getByRole('button', { name: /Roll the dice/ });
  const map = page.getByRole('group', { name: 'Saigon Grid city circuit', exact: true });

  for (const width of [320, 360, 390, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 780 });
    await expect(roll).toHaveCount(1);
    await expect(roll).toBeInViewport();
    await expect(page.locator('.grid-top-title')).toBeInViewport();
    await expect(map).toBeVisible();
    const mapPrecedesRoll = await roll.evaluate(button =>
      !!(document.querySelector('.grid-board')!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(mapPrecedesRoll).toBe(width === 1440);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath(`roll-${width}.png`), fullPage: true, animations: 'disabled' });
  }

  await page.setViewportSize({ width: 320, height: 760 });
  const center = page.getByRole('button', { name: /Center Nguyễn Huệ at Central Exchange/ });
  await expect(center).toBeVisible();
  const viewport = page.getByRole('group', { name: 'Scrollable city map', exact: true });
  await viewport.evaluate(element => { element.scrollLeft = 0; element.scrollTop = 0; });
  await viewport.press('ArrowDown');
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await viewport.evaluate(element => { element.scrollLeft = 0; element.scrollTop = 0; });
  await center.press('Enter');
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await roll.tap();
  await expect.poll(async () => (await page.request.get(`/api/tables/${code}`).then(response => response.json())).game.revision).toBeGreaterThan(0);
});

test('Saigon Grid keeps Municipal Review decisions above the circuit at 320px', async ({ page }, testInfo) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development-only scenario QA.');
  const created = await page.request.post('/api/tables', { data: { name: 'Minh', gameId: 'saigon-grid', scenario: 'REVIEW_TEST' } });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);
  const action = page.getByRole('region', { name: 'Your turn action', exact: true });
  await expect(action.getByRole('heading', { name: 'Municipal Review', exact: true })).toBeVisible();
  const pay = action.getByRole('button', { name: /Pay 50 Cr/ });
  await expect(pay).toBeInViewport();
  await expect(action.getByRole('button', { name: /Roll the dice/ })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('municipal-review-320.png'), fullPage: true, animations: 'disabled' });
  await pay.tap();
  await expect.poll(async () => (await page.request.get(`/api/tables/${code}`).then(response => response.json())).game.players[0].reviewTurns).toBe(0);
  await expect(page.getByRole('button', { name: /Roll the dice/ })).toHaveCount(1);
});
