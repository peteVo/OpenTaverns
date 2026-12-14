import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test('Blackout After Hours retains the public readout, private response and phone lock', async ({ browser, page }, testInfo) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development-only scenario QA.');
  const created = await page.request.post('/api/tables', {
    data: { name: 'Nguyễn Huệ', gameId: 'blackout', scenario: 'SECRET_ACTION_OPERATOR', seed: 42, pacing: 'RELAXED' },
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);

  const surface = page.locator('.bo-game');
  const publicStatus = page.getByRole('region', { name: 'Public city status' });
  const mode = page.getByRole('button', { name: 'After Hours', exact: true });
  const lock = page.getByRole('button', { name: /Lock response/ });
  const brief = page.getByRole('button', { name: 'Private brief', exact: true });
  const city = page.getByRole('button', { name: /How the city changes/ });
  for (const width of [320, 1440]) {
    const height = width === 320 ? 760 : 1000;
    await page.setViewportSize({ width, height });
    for (const [label, pressed] of [['daylight', 'false'], ['after-hours', 'true']] as const) {
      if (await mode.getAttribute('aria-pressed') !== pressed) await mode.press('Enter');
      await expect(mode).toHaveAttribute('aria-pressed', pressed);
      await expect(surface).toHaveAttribute('data-theme', label);
      await expect(publicStatus).toContainText('Power');
      await expect(publicStatus).toContainText('Working');
      await expect(publicStatus).toContainText('Crisis');
      await expect(lock).toBeInViewport();
      const bounds = await lock.boundingBox();
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
      for (const control of [mode, brief, city]) {
        const target = await control.boundingBox();
        expect(target!.width).toBeGreaterThanOrEqual(44);
        expect(target!.height).toBeGreaterThanOrEqual(44);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const contrast = await publicStatus.evaluate(region => {
        function luminance(color: string) {
          const values = color.match(/\d+/g)!.slice(0, 3).map(value => {
            const channel = Number(value) / 255;
            return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
          });
          return values[0]! * .2126 + values[1]! * .7152 + values[2]! * .0722;
        }
        const bg = luminance(getComputedStyle(region).backgroundColor);
        return ['strong', 'small', '.bo-crisis-readout>span'].map(selector => {
          const fg = luminance(getComputedStyle(region.querySelector(selector)!).color);
          return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
        });
      });
      for (const ratio of contrast) expect(ratio).toBeGreaterThanOrEqual(4.5);
      await page.screenshot({ path: testInfo.outputPath(`${label}-${width}.png`), fullPage: true, animations: 'disabled' });
    }
  }

  await page.setViewportSize({ width: 320, height: 760 });
  await page.reload();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await brief.press('Enter');
  const oneRole = page.getByRole('dialog', { name: 'Your private Blackout role' });
  await expect(oneRole.getByRole('heading', { name: 'You are an Operator.' })).toBeVisible();

  const context = await browser.newContext({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true });
  try {
    const watcher = await context.newPage();
    const joined = await watcher.request.post(`/api/tables/${code}/join`, { data: { name: 'Observer', spectator: true } });
    expect(joined.ok()).toBe(true);
    await watcher.goto(`/t/${code}`);
    await watcher.getByRole('button', { name: 'After Hours', exact: true }).tap();
    const watcherStatus = watcher.getByRole('region', { name: 'Public city status' });
    await expect(watcherStatus).toHaveText(await publicStatus.textContent() ?? '');
    await expect(watcher.getByRole('button', { name: 'Private brief', exact: true })).toHaveCount(0);
    await expect(watcher.getByRole('dialog', { name: 'Your private Blackout role' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(brief).toBeFocused();
    await page.getByRole('button', { name: /^Diagnose/ }).tap();
    await lock.tap();
    // Bots may complete the remaining responses before the intermediate receipt paints.
    await expect(page.getByRole('heading', { name: 'Response locked.' })
      .or(page.getByRole('heading', { name: 'The city answered.' }))).toBeVisible();
    await expect.poll(async () =>
      (await page.request.get(`/api/tables/${code}`).then(result => result.json())).game.self?.lockedResponse,
    ).toBe('DIAGNOSE');
    await expect(watcher.getByText('Diagnose', { exact: true })).toHaveCount(0);
    expect((await watcher.request.get(`/api/tables/${code}`).then(result => result.json())).game.self).toBeNull();
  } finally { await context.close(); }
});
