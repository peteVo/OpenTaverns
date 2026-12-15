import { expect, test } from '@playwright/test';
import type { View } from '@opentaverns/guildforge/client';

const gamePreview = process.env.OPENTAVERNS_NEW_GAMES_PREVIEW === '1' && process.env.VITE_NEW_GAMES_PREVIEW === '1';

const cases = [
  {
    locale: 'en', touch: false, afterHours: false,
    action: 'Go to market', sent: 'Move sent. Waiting for the table.',
    changed: 'The table changed or the move is unavailable. Review the current options.',
  },
  {
    locale: 'de', touch: true, afterHours: true,
    action: 'Zum Markt', sent: 'Zug gesendet. Warten auf den Tisch.',
    changed: 'Der Spielstand hat sich geändert oder der Zug ist nicht verfügbar. Prüfe die aktuellen Möglichkeiten.',
  },
  {
    locale: 'vi', touch: true, afterHours: false,
    action: 'Đến chợ', sent: 'Đã gửi nước đi. Đang chờ bàn chơi.',
    changed: 'Bàn chơi đã thay đổi hoặc không thể đi nước này. Hãy xem lại các lựa chọn hiện tại.',
  },
] as const;

test('Guildforge keeps new-game tables disabled in the default build', async ({ page }) => {
  test.skip(gamePreview, 'Default-off safeguard.');
  const res = await page.request.post('/api/tables', { data: { gameId: 'guildforge', name: 'Host' } });
  expect(res.status()).toBe(404);
});

for (const c of cases) {
  test(`Guildforge keeps focus through rejection and commits retry once (${c.locale}, ${c.touch ? '320px' : '1440px'})`, async ({ browser, baseURL }, info) => {
    test.skip(!gamePreview, 'Requires the isolated Guildforge gameplay preview.');
    const opts = {
      baseURL,
      viewport: c.touch ? { width: 320, height: 760 } : { width: 1440, height: 900 },
      isMobile: c.touch,
      hasTouch: c.touch,
      reducedMotion: 'reduce' as const,
    };
    const contexts = await Promise.all([
      browser.newContext(opts), browser.newContext(opts),
      browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, reducedMotion: 'reduce' }),
    ]);
    try {
      const owner = contexts[0]!;
      const made = await owner.request.post('/api/tables', { data: { gameId: 'guildforge', name: 'Host' } });
      expect(made.status()).toBe(201);
      const { code } = await made.json() as { code: string };
      const url = '/api/tables/' + code;
      expect((await contexts[1]!.request.post(url + '/join', { data: { name: 'Guest' } })).ok()).toBe(true);
      expect((await contexts[2]!.request.post(url + '/join', { data: { name: 'Watcher', spectator: true } })).ok()).toBe(true);

      const pages = await Promise.all(contexts.map(ctx => ctx.newPage()));
      await pages[0]!.goto('/t/' + code);
      await expect.poll(async () => {
        const r = await (await owner.request.get(url)).json();
        return r.seats.some((s: { id: string; connected: boolean }) => s.id === r.self && s.connected);
      }).toBe(true);
      await Promise.all(pages.slice(1).map(p => p.goto('/t/' + code)));
      await pages[0]!.getByRole('button', { name: 'Begin Guildforge', exact: true }).click();
      for (const p of pages) await expect(p.locator('.gf')).toBeVisible();

      const views = await Promise.all(contexts.slice(0, 2).map(async ctx => await (await ctx.request.get(url)).json() as { self: string; game: View }));
      const activeIdx = views.findIndex(v => v.self === v.game.active);
      const actor = pages[activeIdx]!, watcher = pages[2]!;
      await actor.locator('.club-language').selectOption(c.locale);
      if (c.afterHours) await actor.locator('.club-theme').click();

      const sentMoves: unknown[] = [];
      let releaseRejection!: () => void;
      let sawRejection!: () => void;
      const rejectionHeld = new Promise<void>(r => { sawRejection = r; });
      const rejectionGate = new Promise<void>(r => { releaseRejection = r; });
      let staleNext = true;

      await actor.routeWebSocket('**/ws?table=' + code, route => {
        const server = route.connectToServer();
        route.onMessage(wire => {
          if (typeof wire === 'string') {
            const msg = JSON.parse(wire);
            if (msg.type === 'GAME_ACTION' && msg.action?.type === 'MARKET') {
              sentMoves.push(msg);
              if (staleNext) {
                staleNext = false;
                server.send(JSON.stringify({ ...msg, expectedRevision: msg.expectedRevision + 5 }));
                return;
              }
            }
          }
          server.send(wire);
        });
        server.onMessage(wire => {
          if (typeof wire === 'string' && JSON.parse(wire).type === 'ACTION_REJECTED') {
            sawRejection();
            void rejectionGate.then(() => route.send(wire));
            return;
          }
          route.send(wire);
        });
      });
      await actor.reload();

      const marketBtn = actor.getByRole('button', { name: c.action, exact: true });
      await marketBtn.focus();
      if (c.touch) await marketBtn.tap(); else await actor.keyboard.press('Enter');
      await rejectionHeld;
      await expect(marketBtn).toHaveAttribute('aria-disabled', 'true');
      await expect(marketBtn).toBeDisabled();
      await expect(actor.locator('.gf-message')).toHaveText(c.sent);
      await expect(marketBtn).toBeFocused();
      if (c.touch) {
        const box = (await marketBtn.boundingBox())!;
        await actor.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      } else {
        await actor.keyboard.press('Enter');
      }
      expect(sentMoves).toHaveLength(1);

      releaseRejection();
      await expect(actor.locator('.gf-error')).toHaveText(c.changed);
      await expect(marketBtn).toBeFocused();
      await expect(marketBtn).not.toHaveAttribute('aria-disabled');
      await expect(watcher.locator('[role="alert"]')).toHaveCount(0);
      expect(await actor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(c.touch ? 320 : 1440);
      await actor.screenshot({ path: info.outputPath(`guildforge-retry-${c.locale}-${c.touch ? 320 : 1440}.png`), fullPage: true, animations: 'disabled' });

      if (c.touch) await marketBtn.tap(); else await actor.keyboard.press('Enter');
      await expect.poll(async () => ((await (await owner.request.get(url)).json()).game as View).phase).toBe('MARKET');
      expect(sentMoves).toHaveLength(2);
    } finally {
      await Promise.all(contexts.map(ctx => ctx.close()));
    }
  });
}
