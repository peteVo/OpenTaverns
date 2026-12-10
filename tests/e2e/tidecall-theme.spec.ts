import { expect, test, type Page } from '@playwright/test';

async function contrast(page: Page, foreground: string, background = foreground) {
  return page.evaluate(([ink, paper]) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    const luminance = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const rgb = Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3).map(value => {
        const s = value / 255;
        return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
      });
      return .2126 * rgb[0]! + .7152 * rgb[1]! + .0722 * rgb[2]!;
    };
    const a = luminance(getComputedStyle(document.querySelector(ink!)!).color);
    const b = luminance(getComputedStyle(document.querySelector(paper!)!).backgroundColor);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  }, [foreground, background]);
}

test.use({ viewport: { width: 320, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

test('Tidecall keeps the chart and private forecasts readable in the shared After Hours preference', async ({ page, browser }, testInfo) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses an isolated development table.');
  await page.goto('/');
  const response = await page.request.post('/api/tables', {
    data: { name: 'Nguyễn Thị Minh Châu', gameId: 'tidecall', scenario: 'FORECAST_TEST', pacing: 'RELAXED' },
  });
  expect(response.ok()).toBe(true);
  const { code } = await response.json();
  await page.goto(`/t/${code}`);

  const theme = page.getByRole('button', { name: 'After Hours', exact: true });
  const active = page.locator('main.tc');
  const deck = page.getByRole('region', { name: 'Your private hand', exact: true });
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
  await expect(deck).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('forecast-daylight-320.png'), fullPage: true });
  await theme.tap();
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await expect(active).toHaveClass(/tc-after-hours/);
  const touchTargets = await page.locator('.tc-header a, .tc-header button').evaluateAll(buttons => buttons.map(button => {
    const box = button.getBoundingClientRect();
    return { width: box.width, height: box.height, left: box.left, right: box.right };
  }));
  expect(touchTargets).toHaveLength(4);
  for (const box of touchTargets) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(320);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  for (const pair of [['.tc-label', '.tc'], ['.tc-table-caption', '.tc-table'], ['.tc-hand .tc-card'], ['.tc-theme']]) {
    expect(await contrast(page, pair[0]!, pair[1])).toBeGreaterThanOrEqual(4.5);
  }
  await page.screenshot({ path: testInfo.outputPath('forecast-after-hours-320.png'), fullPage: true });
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath(`forecast-after-hours-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 320, height: 844 });

  await page.getByRole('button', { name: 'Forecast 1', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Forecast 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await contrast(page, '.tc-number-picks [aria-pressed="true"]')).toBeGreaterThanOrEqual(4.5);
  await page.reload();
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Forecast 1', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const watcherContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  try {
    const watcher = await watcherContext.newPage();
    await watcher.goto('/');
    await watcher.evaluate(() => localStorage.setItem('opentaverns.club.theme', 'after-hours'));
    expect((await watcher.request.post(`/api/tables/${code}/join`, { data: { name: 'Watcher', spectator: true } })).ok()).toBe(true);
    await watcher.goto(`/t/${code}`);
    await expect(watcher.locator('main.tc')).toHaveClass(/tc-after-hours/);
    await expect(watcher.getByRole('region', { name: 'Your private hand', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Lock Forecast' }).tap();
    await expect(page.getByRole('status')).toContainText('Forecast locked: 1');
    const spectator = await (await watcher.request.get(`/api/tables/${code}`)).json();
    expect(spectator.game.self).toBeNull();
    expect(spectator.game.players.find((player: { name: string }) => player.name === 'Nguyễn Thị Minh Châu')).toMatchObject({ forecastLocked: true, forecast: null });
    await expect(watcher.locator('.tc-player').filter({ hasText: 'Nguyễn Thị Minh Châu' })).toContainText('Locked');
    expect(await watcher.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    await watcher.screenshot({ path: testInfo.outputPath('spectator-after-hours-1440.png'), fullPage: true });
    const watcherTheme = watcher.getByRole('button', { name: 'After Hours', exact: true });
    await watcherTheme.focus();
    await watcher.keyboard.press('Enter');
    await expect(watcherTheme).toHaveAttribute('aria-pressed', 'false');
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await watcherContext.close();
  }

  await theme.tap();
  await expect(active).not.toHaveClass(/tc-after-hours/);
  await page.reload();
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
});
