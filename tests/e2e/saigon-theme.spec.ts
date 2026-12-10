import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test('Saigon Grid prints the active circuit in both club palettes and keeps a real roll usable', async ({ page }, testInfo) => {
  const created = await page.request.post('/api/tables', { data: { name: 'Nguyễn Huệ', gameId: 'saigon-grid' } });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);
  await page.getByRole('button', { name: 'Add a bot', exact: true }).tap();
  await page.getByRole('button', { name: 'Begin Saigon Grid', exact: true }).tap();
  const game = page.locator('.grid-game');
  const mode = page.getByRole('button', { name: 'After Hours', exact: true });
  const circuit = page.getByRole('group', { name: 'Saigon Grid city circuit', exact: true });
  const roll = page.getByRole('button', { name: /Roll the dice/ });
  const capture = async (label: string, width: number) => {
    await expect(game).toHaveAttribute('data-theme', label);
    await expect(mode).toHaveAttribute('aria-pressed', label === 'after-hours' ? 'true' : 'false');
    await expect(mode).toBeInViewport();
    await expect(roll).toBeInViewport();
    expect((await mode.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    expect((await mode.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const contrast = await page.evaluate(() => {
      function luminance(color: string) {
        const channels = color.match(/\d+/g)!.slice(0, 3).map(value => {
          const channel = Number(value) / 255;
          return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
        });
        return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722;
      }
      return ['.grid-primary', '.grid-space.kind-street', '.grid-board-center'].map(selector => {
        const node = document.querySelector(selector)!;
        const css = getComputedStyle(node);
        const ink = luminance(css.color);
        const surface = luminance(css.backgroundColor);
        return (Math.max(ink, surface) + .05) / (Math.min(ink, surface) + .05);
      });
    });
    for (const ratio of contrast) expect(ratio).toBeGreaterThanOrEqual(4.5);
    await page.screenshot({ path: testInfo.outputPath(`${label}-${width}.png`), fullPage: true, animations: 'disabled' });
    return circuit.evaluate(el => getComputedStyle(el).backgroundColor);
  };

  const daylight = await capture('daylight', 320);
  await mode.press('Enter');
  const night = await capture('after-hours', 320);
  expect(night).not.toBe(daylight);
  await expect(mode).toBeFocused();
  await page.reload();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture('after-hours', 1440);
  await mode.press('Space');
  await capture('daylight', 1440);
  await page.setViewportSize({ width: 320, height: 760 });
  await mode.tap();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await roll.tap();
  await expect.poll(async () => (await page.request.get(`/api/tables/${code}`).then(response => response.json())).game.revision).toBeGreaterThan(0);
  await expect(game).toHaveAttribute('data-theme', 'after-hours');
});
