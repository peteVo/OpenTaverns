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

    const shell = page.locator('.hearthlands-table');
    const theme = page.getByRole('button', { name: 'After Hours', exact: true });
    const assertInk = (selector: string) => page.locator(selector).evaluate(element => {
      const luminance = (color: string) => {
        const [r, g, b] = color.match(/\d+/g)!.slice(0, 3).map(value => {
          const c = Number(value) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
        });
        return .2126 * r! + .7152 * g! + .0722 * b!;
      };
      const ink = luminance(getComputedStyle(element).color);
      let surface: Element | null = element;
      while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') surface = surface.parentElement;
      const bg = luminance(getComputedStyle(surface!).backgroundColor);
      return (Math.max(ink, bg) + .05) / (Math.min(ink, bg) + .05);
    });
    await theme.press('Enter');
    await expect(shell).toHaveAttribute('data-hearthlands-theme', 'after-hours');
    await page.reload();
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 1000 : 780 });
      await expect(theme).toBeInViewport();
      const invite = page.getByRole('button', { name: `TABLE ${code}`, exact: true });
      expect(Math.abs((await invite.boundingBox())!.y - (await theme.boundingBox())!.y)).toBeLessThan(5);
      expect(await page.locator('.game-title strong').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      expect(await assertInk('.hearthlands-theme')).toBeGreaterThanOrEqual(4.5);
      await expect(center).toBeInViewport();
      expect(await assertInk('.board-topline')).toBeGreaterThanOrEqual(4.5);
      expect(await assertInk('.turn-banner .eyebrow')).toBeGreaterThanOrEqual(4.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({path:testInfo.outputPath(`after-hours-setup-${width}.png`), fullPage:true, animations:'disabled'});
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
    const play = page.getByRole('button', { name: 'Play', exact: true });
    await expect(play).toBeFocused();
    for (const width of [320, 1440]) {
      await page.setViewportSize({width,height:width === 1440 ? 1000 : 780});
      expect(await assertInk('.game-sidebar h2')).toBeGreaterThanOrEqual(4.5);
      expect(await assertInk('.material span >> nth=0')).toBeGreaterThanOrEqual(4.5);
      await page.screenshot({path:testInfo.outputPath(`after-hours-midgame-${width}.png`), fullPage:true, animations:'disabled'});
    }
    await theme.press('Enter');
    await expect(shell).toHaveAttribute('data-hearthlands-theme', 'daylight');
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'At your hand' })).toBeVisible();
  } finally { await context.close(); }
});

test('Hearthlands production rejects development scenarios and debug state', async ({ page }) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS === '1', 'Production-only safeguard.');
  const response = await page.request.post('/api/tables', {
    data: { name: 'Atlas Keeper', gameId: 'hearthlands', scenario: 'FINAL_RESULT', seed: 42 }
  });
  expect(response.ok()).toBe(false);
  expect(response.status()).toBe(400);
});
