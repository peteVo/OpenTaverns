import { expect, test } from '@playwright/test';
import type { View } from '../../packages/mosaic/src/index';

test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses the real Mosaic engine’s development-only tied result.');
test.use({ viewport: { width: 320, height: 760 }, colorScheme: 'light', hasTouch: true });

test('Mosaic announces shared victory and preserves all exact scores in both studios', async ({ page, browser, baseURL }, info) => {
  const name = 'WWWWWWWWWWWWWWWWWWWWWWWW';
  const create = await page.request.post('/api/tables', { data: { gameId: 'mosaic', scenario: 'TIED_GAME', name } });
  expect(create.ok()).toBe(true);
  const { code } = await create.json();
  const api = '/api/tables/' + code;
  const response = await page.request.get(api);
  expect(response.ok()).toBe(true);
  const { game } = await response.json() as { game: View };
  expect(game.phase).toBe('GAME_OVER');
  expect(game.winners.length).toBeGreaterThan(1);
  const seatName = (id: string) => game.players.find(player => player.id === id)!.name;
  const title = game.winners.map(seatName).join(' & ') + ' share victory.';
  const scores = game.standings.map(({ total }) => total + ' points');
  const scoresIn = (region: ReturnType<typeof page.getByRole>) => region.locator('ol li > span');
  await page.goto('/t/' + code);
  const result = page.getByRole('region', { name: title, exact: true });
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    for (const dark of [false, true]) {
      const toggle = page.getByRole('button', { name: dark ? 'Use dark studio' : 'Use light studio', exact: true });
      if (await toggle.isVisible()) {
        if (width === 320) await toggle.tap();
        else { await toggle.focus(); await page.keyboard.press('Enter'); }
      }
      await page.reload();
      await expect(page.getByRole('button', { name: dark ? 'Use light studio' : 'Use dark studio', exact: true })).toBeVisible();
      await expect(scoresIn(result)).toHaveText(scores);
      await expect(result.locator('ol li > b')).toHaveText(game.standings.map(({ player }) => seatName(player)));
      expect(await scoresIn(result).evaluateAll(cells => cells.every(cell => {
        const text = document.createRange();
        text.selectNodeContents(cell);
        return new Set(Array.from(text.getClientRects(), line => line.top)).size === 1;
      }))).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await result.screenshot({ path: info.outputPath('mosaic-tied-' + width + '-' + dark + '.png') });
    }
  }
  const viewer = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 } });
  try {
    const guest = await viewer.newPage();
    expect((await guest.request.post(api + '/join', { data: { name: 'Observer', spectator: true } })).ok()).toBe(true);
    await guest.goto('/t/' + code);
    const publicResult = guest.getByRole('region', { name: title, exact: true });
    await expect(scoresIn(publicResult)).toHaveText(scores);
    await expect(publicResult.getByRole('button', { name: /Play Again/ })).toHaveCount(0);
  } finally { await viewer.close(); }
});
