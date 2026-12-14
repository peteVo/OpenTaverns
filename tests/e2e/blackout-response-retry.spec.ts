import { expect, test } from '@playwright/test';
import type { View } from '../../packages/blackout/src/index';

const declined = 'The response did not lock. Try again.';
const cases = [
  { width: 1440, height: 900, touch: false, dark: false },
  { width: 320, height: 760, touch: true, dark: true },
] as const;
for (const setup of cases) {
  test(`Blackout preserves a private response after a failed submission at ${setup.width}px`, async ({ browser, baseURL }, info) => {
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses a development scenario.');
    const player = await browser.newContext({ baseURL, viewport: { width: setup.width, height: setup.height },
      isMobile: setup.touch, hasTouch: setup.touch, reducedMotion: 'reduce' });
    const spectator = await browser.newContext({ baseURL });
    try {
      const created = await player.request.post('/api/tables', { data: {
        name: 'Nguyễn Huệ', gameId: 'blackout', scenario: 'SECRET_ACTION_OPERATOR', seed: 42, pacing: 'RELAXED',
      } });
      expect(created.ok()).toBe(true);
      const { code } = await created.json();
      const path = '/api/tables/' + code;
      expect((await spectator.request.post(path + '/join', { data: { name: 'Watcher', spectator: true } })).ok()).toBe(true);
      const page = await player.newPage(), watcher = await spectator.newPage();
      const read = async (context: typeof player) => (await (await context.request.get(path)).json()).game as View;
      let attempts = 0;
      await page.routeWebSocket('**/ws?table=' + code, route => {
        const server = route.connectToServer();
        route.onMessage(message => {
          if (typeof message === 'string') {
            const command = JSON.parse(message);
            if (command.type === 'GAME_ACTION' && command.action.type === 'LOCK_RESPONSE' && ++attempts === 1) {
              // An isolated transport substitute for the failure response; no gameplay command is sent for this attempt.
              route.send(JSON.stringify({ type: 'ACTION_REJECTED', error: declined }));
              return;
            }
          }
          server.send(message);
        });
      });
      await page.goto('/t/' + code);
      await watcher.goto('/t/' + code);
      if (setup.dark) await page.getByRole('button', { name: 'After Hours', exact: true }).click();
      const privateChoice = page.getByRole('button', { name: /^Diagnose/ });
      const lock = page.getByRole('button', { name: /Lock response/ });
      const select = setup.touch ? () => privateChoice.tap() : () => privateChoice.press('Enter');
      await select();
      await expect(privateChoice).toHaveAttribute('aria-pressed', 'true');
      const before = await read(player), seen = await read(spectator);
      expect(before.self?.lockedResponse).toBeNull();
      if (setup.touch) await lock.tap(); else await lock.press('Enter');
      const alert = page.getByRole('alert');
      await expect(alert).toHaveText(declined);
      await page.screenshot({ path: info.outputPath('rejection.png'), animations: 'disabled' });
      await expect(page.locator('.bo-secret').getByRole('alert')).toHaveCount(1, { timeout: 1000 });
      await expect(alert).toBeInViewport({ ratio: 1 });
      await expect(lock).toBeInViewport({ ratio: 1 });
      await expect(privateChoice).toHaveAttribute('aria-pressed', 'true');
      if (!setup.touch) await expect(lock).toBeFocused();
      expect((await read(player)).self?.lockedResponse).toBeNull();
      expect((await read(spectator)).orders).toEqual(seen.orders);
      expect((await read(spectator)).self).toBeNull();
      await expect(watcher.getByRole('button', { name: /Diagnose|Lock response/ })).toHaveCount(0);
      await expect(watcher.getByRole('alert')).toHaveCount(0);
      if (setup.touch) await lock.tap(); else await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Response locked.' })
        .or(page.getByRole('heading', { name: 'The city answered.' }))).toBeVisible();
      await expect.poll(async () => (await read(player)).self?.lockedResponse).toBe('DIAGNOSE');
      await expect(alert).toHaveCount(0);
      expect(attempts).toBe(2);
      const after = await read(player), publicAfter = await read(spectator);
      expect(after.self?.lockedResponse).toBe('DIAGNOSE');
      expect(publicAfter.self).toBeNull();
      const self = (await (await player.request.get(path)).json()).self;
      const locks = (view: View) => view.orders?.flatMap(order => order.lockedPlayers).filter(id => id === self).length ?? 0;
      expect(locks(seen)).toBe(0);
      expect(locks(publicAfter)).toBe(1);
      expect(JSON.stringify(publicAfter)).not.toContain('DIAGNOSE');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(setup.width);
    } finally { await player.close(); await spectator.close(); }
  });
}
