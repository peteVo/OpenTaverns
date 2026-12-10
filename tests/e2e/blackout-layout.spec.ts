import { expect, test } from '@playwright/test';

test('Blackout shows public city status before phone responses without revealing private choices', async ({ browser, page }, testInfo) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development-only scenario QA.');
  const created = await page.request.post('/api/tables', {
    data: { name: 'Nguyễn Huệ', gameId: 'blackout', scenario: 'SECRET_ACTION_OPERATOR', seed: 42, pacing: 'RELAXED' },
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);
  const publicStatus = page.getByRole('region', { name: 'Public city status', exact: true });
  const response = page.getByRole('button', { name: /^Diagnose/ });
  const lock = page.getByRole('button', { name: /Lock response/ });
  const privateBrief = page.getByRole('button', { name: 'Private brief', exact: true });
  const cityRules = page.getByRole('button', { name: /How the city changes/ });

  for (const width of [320, 360, 390, 1440]) {
    const height = width === 320 ? 760 : width === 1440 ? 1000 : 844;
    await page.setViewportSize({ width, height });
    await expect(publicStatus).toBeInViewport();
    await expect(publicStatus).toContainText('Crisis');
    await expect(page.locator('.bo-game-title')).toBeInViewport();
    await expect(response).toBeVisible();
    for (const control of [privateBrief, cityRules]) {
      const target = await control.boundingBox();
      expect(target?.height).toBeGreaterThanOrEqual(44);
      expect(target?.width).toBeGreaterThanOrEqual(44);
    }
    await expect(lock).toBeInViewport();
    const lockBox = await lock.boundingBox();
    expect(lockBox!.y + lockBox!.height).toBeLessThanOrEqual(height);
    const statusComesFirst = await response.evaluate(button =>
      !!(document.querySelector('.bo-city-summary')!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(statusComesFirst).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath(`response-${width}.png`), fullPage: true, animations: 'disabled' });
  }

  await page.setViewportSize({ width: 320, height: 844 });
  await privateBrief.press('Enter');
  const roleDialog = page.getByRole('dialog', { name: 'Your private Blackout role' });
  await expect(roleDialog.getByRole('heading', { name: 'You are an Operator.' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(roleDialog).toBeHidden();
  await expect(privateBrief).toBeFocused();
  await cityRules.press('Enter');
  const rules = page.getByRole('dialog', { name: 'Blackout operations manual rules' });
  await expect(rules).toBeVisible();
  await expect(rules.locator('[data-rules-section="systems"]')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(rules).toBeHidden();
  await expect(cityRules).toBeFocused();

  await response.press('Enter');
  await expect(response).toHaveAttribute('aria-pressed', 'true');
  expect((await page.request.get(`/api/tables/${code}`).then(result => result.json())).game.self.lockedResponse).toBeNull();

  const other = await browser.newContext({ viewport: { width: 320, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const watcher = await other.newPage();
    const joined = await watcher.request.post(`/api/tables/${code}/join`, { data: { name: 'Observer', spectator: true } });
    expect(joined.ok()).toBe(true);
    await watcher.goto(`/t/${code}`);
    const watcherStatus = watcher.getByRole('region', { name: 'Public city status', exact: true });
    await expect(watcherStatus).toHaveText(await publicStatus.textContent() ?? '');
    await expect(watcher.getByText('Public response status', { exact: true })).toBeVisible();
    const responseCount = watcher.getByText(/\d+ \/ \d+ responses locked/);
    await expect(responseCount).toBeVisible();
    const contrast = await responseCount.evaluate(element => {
      const luminance = (color: string) => {
        const channels = color.match(/\d+/g)!.slice(0, 3).map(value => {
          const channel = Number(value) / 255;
          return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
        });
        return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722;
      };
      const ink = luminance(getComputedStyle(element).color);
      const surface = luminance(getComputedStyle(element.closest('.bo-secret')!).backgroundColor);
      return (Math.max(ink, surface) + .05) / (Math.min(ink, surface) + .05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    await expect(watcher.getByRole('button', { name: /^Diagnose|Lock response/ })).toHaveCount(0);
    await expect(watcher.getByRole('button', { name: 'Private brief', exact: true })).toHaveCount(0);
    await watcher.screenshot({ path: testInfo.outputPath('spectator-response-320.png'), fullPage: true, animations: 'disabled' });
    await lock.press('Enter');
    await expect(page.getByRole('heading', { name: 'Response locked.', exact: true })).toBeVisible();
    await expect(watcher.getByText('Diagnose', { exact: true })).toHaveCount(0);
    expect((await watcher.request.get(`/api/tables/${code}`).then(result => result.json())).game.self).toBeNull();
    await watcher.screenshot({ path: testInfo.outputPath('spectator-320.png'), fullPage: true, animations: 'disabled' });
  } finally { await other.close(); }
});
