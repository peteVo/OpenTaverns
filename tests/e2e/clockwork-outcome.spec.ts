import { expect, test } from '@playwright/test';
import type { View } from '../../packages/clockwork-couriers/src/index';

test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses the real engine in a development-only completed fixture.');
test.use({ viewport: { width: 320, height: 760 }, colorScheme: 'light', hasTouch: true });

test('Clockwork terminal progression fits all four couriers after reload in both palettes', async ({ page }, info) => {
  const name = 'WWWWWWWWWWWWWWWWWWWWWWWW';
  const create = await page.request.post('/api/tables', {
    data: { gameId: 'clockwork-couriers', scenario: 'FINAL_SCORING', seed: 42, name }
  });
  expect(create.ok()).toBe(true);
  const { code } = await create.json();
  const response = await page.request.get('/api/tables/' + code);
  expect(response.ok()).toBe(true);
  const { game } = await response.json() as { game: View };
  expect(game.phase).toBe('MATCH_OVER');
  expect(game.players).toHaveLength(4);
  expect(game.players[0]!.name).toBe(name);
  expect(game.history).toHaveLength(24);
  const expected = game.history.filter(tick => tick.tick === 3)
    .map(tick => game.players.map(player => String(tick.scores[player.id])));
  expect(expected).toHaveLength(8);
  expect(expected.flat().some(score => score !== '0')).toBe(true);
  await page.goto('/t/' + code);
  const result = page.getByRole('region', { name: 'The last delivery is in.' });
  const control = result.locator('summary').filter({ hasText: /^Score by round$/ });
  const grid = result.getByRole('table', { name: 'Score by round' });
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    for (const dark of [false, true]) {
      const current = page.getByRole('button', { name: dark ? 'Dark' : 'Light', exact: true });
      if (await current.isVisible()) {
        if (width === 320) await current.tap();
        else { await current.focus(); await page.keyboard.press('Enter'); }
      }
      await page.reload();
      await expect(page.getByRole('button', { name: dark ? 'Light' : 'Dark', exact: true })).toBeVisible();
      await expect(result.locator('.cc-winner')).toContainText(game.winners.map(id => game.players.find(player => player.id === id)!.name).join(', '));
      if (width === 320) await control.tap();
      else { await control.focus(); await page.keyboard.press('Enter'); }
      await expect(grid).toBeVisible();
      const bounds = await grid.evaluate(table => {
        const panel = table.parentElement!;
        return { width: panel.clientWidth, scroll: panel.scrollWidth };
      });
      expect(bounds.scroll).toBeLessThanOrEqual(bounds.width + 1);
      expect(await grid.locator('tbody tr').evaluateAll(rows => rows.map(row =>
        Array.from(row.querySelectorAll('td'), cell => cell.textContent)))).toEqual(expected);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await grid.screenshot({ path: info.outputPath('clockwork-progress-' + width + '-' + dark + '.png') });
    }
  }
});
