import { expect, test } from '@playwright/test';

test('Hearthlands keeps phone turn controls accessible and map picks staged until confirmation', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const created = await page.request.post('/api/tables', { data: { name: 'Atlas Keeper', gameId: 'hearthlands' } });
    expect(created.ok()).toBe(true);
    const { code } = await created.json();
    const view = async () => (await page.request.get(`/api/tables/${code}`).then(response => response.json())).game;
    await page.goto(`/t/${code}`);
    await page.getByRole('button', { name: 'Add a bot', exact: true }).tap();
    await page.getByRole('button', { name: 'Add a bot', exact: true }).tap();
    await page.getByRole('button', { name: 'Begin Hearthlands', exact: true }).tap();

    const map = page.getByRole('region', { name: 'Hearthlands board', exact: true });
    const viewport = map.locator('.board-scroll');
    const center = map.getByRole('button', { name: 'Center map', exact: true });
    for (const width of [320, 360, 390, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 1000 : 780 });
      await expect(page.locator('.game-title')).toHaveText('Hearthlands');
      await expect(page.locator('.game-title')).toBeInViewport();
      await expect(center).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath(`setup-${width}.png`), fullPage: true, animations: 'disabled' });
    }

    await page.setViewportSize({ width: 320, height: 760 });
    await viewport.evaluate(element => { element.scrollLeft = 0; element.scrollTop = 0; });
    await center.tap();
    await expect.poll(() => viewport.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
    const centered = await viewport.evaluate(element => element.scrollLeft);
    await viewport.press('ArrowRight');
    await expect.poll(() => viewport.evaluate(element => element.scrollLeft)).toBeGreaterThan(centered);

    const picker = map.getByRole('combobox', { name: 'Map target', exact: true });
    const confirm = map.getByRole('button', { name: 'Confirm target', exact: true });
    for (const setupIndex of [0, 5]) {
      await expect.poll(async () => (await view()).setupIndex).toBe(setupIndex);
      await map.locator('summary').press('Enter');
      expect((await viewport.boundingBox())!.height).toBeGreaterThanOrEqual(210);
      await expect(confirm).toBeDisabled();
      await expect(picker.locator('option').nth(1)).toHaveText(/Site \d+ · /);
      await picker.selectOption({ index: 1 });
      if (setupIndex === 0) await page.screenshot({ path: testInfo.outputPath('map-picker-320.png'), fullPage: true, animations: 'disabled' });
      expect((await view()).setupSite).toBeNull();
      await confirm.press('Enter');
      await expect.poll(async () => (await view()).setupSite).not.toBeNull();
      await expect(picker.locator('option').nth(1)).toContainText('Link');
      await picker.selectOption({ index: 1 });
      expect((await view()).setupIndex).toBe(setupIndex);
      await confirm.press('Enter');
    }

    const draw = page.getByRole('button', { name: 'Draw production', exact: true });
    await page.evaluate(() => scrollTo(0, 0));
    await expect(draw).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath('production-320.png'), fullPage: true, animations: 'disabled' });
    await draw.tap();
    await expect.poll(async () => (await view()).lastProduction).not.toBeNull();
    if ((await view()).phase === 'ROVER_MOVE_REQUIRED') {
      await map.locator('.region-selectable').first().press('Enter');
      await expect.poll(async () => (await view()).phase).not.toBe('ROVER_MOVE_REQUIRED');
    }
    const jump = page.getByRole('button', { name: 'Play controls', exact: true });
    await page.evaluate(() => scrollTo(0, 0));
    await expect(jump).toBeInViewport();
    await jump.tap();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
  } finally { await context.close(); }
});
