import { expect, test } from '@playwright/test';
import type { View } from '@opentaverns/saigon-grid/client';

type Room = { code: string; self: string; game: View; seats: { connected: boolean }[] };
const cases = [
  { width: 1440, lang: 'en', message: 'The bid was not accepted. Check the latest minimum and try again.' },
  { width: 320, lang: 'de', message: 'Das Gebot wurde nicht angenommen. Prüfe das aktuelle Mindestgebot und versuche es erneut.' },
  { width: 320, lang: 'vi', message: 'Giá đặt chưa được chấp nhận. Hãy xem mức tối thiểu mới nhất rồi thử lại.' },
] as const;

for (const { width, lang, message } of cases) {
  test(`Saigon Grid preserves a custom bid through a real auction race (${lang}, ${width}px)`, async ({ browser, baseURL }, info) => {
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'A deterministic starting roll needs the development harness.');
    test.setTimeout(30000);
    const touch = width === 320;
    const player = await browser.newContext({ baseURL, viewport: { width, height: touch ? 760 : 900 }, isMobile: touch, hasTouch: touch });
    const peer = await browser.newContext({ baseURL }), spectator = await browser.newContext({ baseURL });
    try {
      const created = await player.request.post('/api/tables', { data: { gameId: 'saigon-grid', name: 'Minh', seed: 88 } });
      expect(created.ok()).toBe(true);
      const { code } = await created.json() as Room;
      const path = '/api/tables/' + code;
      expect((await peer.request.post(path + '/join', { data: { name: 'Linh' } })).ok()).toBe(true);
      expect((await spectator.request.post(path + '/join', { data: { name: 'Observer', spectator: true } })).ok()).toBe(true);
      const state = async () => await (await player.request.get(path)).json() as Room;
      const page = await player.newPage(), other = await peer.newPage(), observer = await spectator.newPage();
      await page.addInitScript(locale => {
        localStorage.setItem('opentaverns.club.language', locale);
        localStorage.setItem('opentaverns.club.theme', locale === 'en' ? 'daylight' : 'after-hours');
      }, lang);
      let sendFirst: (() => void) | undefined;
      const amounts: number[] = [];
      // Hold the real original bid until the other browser sends a legitimate bid.
      // No wire payload is changed; the original then arrives with an old revision.
      await page.routeWebSocket('**/ws?table=' + code, route => {
        const server = route.connectToServer();
        route.onMessage(wire => {
          if (typeof wire === 'string') {
            const data = JSON.parse(wire);
            if (data.type === 'GAME_ACTION' && data.action.type === 'BID') {
              amounts.push(data.action.amount);
              if (amounts.length === 1) { sendFirst = () => server.send(wire); return; }
            }
          }
          server.send(wire);
        });
      });
      await page.goto('/t/' + code);
      const start = page.getByRole('button', { name: /Begin Saigon Grid|Saigon Grid starten|Bắt đầu Saigon Grid/ });
      await expect(start).toBeVisible();
      await other.goto('/t/' + code);
      await expect(start).toBeEnabled();
      // Start before the spectator connects so there is no competing lobby refresh.
      await start.click();
      await expect(page.getByRole('button', { name: 'Roll the dice' })).toBeVisible();
      await observer.goto('/t/' + code);
      await expect(observer.locator('.grid-board')).toBeVisible();
      await page.getByRole('button', { name: 'Roll the dice' }).click();
      await page.getByRole('button', { name: 'Send to auction' }).click();

      const input = page.getByRole('spinbutton', { name: 'Custom bid' });
      const custom = page.getByRole('button', { name: 'Place custom bid' });
      await input.fill('50');
      if (touch) await custom.tap(); else await custom.press('Enter');
      await expect.poll(() => !!sendFirst).toBe(true);
      await expect(custom).toHaveAttribute('aria-disabled', 'true');
      if (!touch) await page.keyboard.press('Enter');
      expect(amounts).toEqual([50]);

      await other.locator('.grid-bid-row button').first().click();
      await expect(page.locator('.grid-auction-price strong')).toHaveText('10 Cr');
      const afterPeer = await state();
      sendFirst!();
      const alert = page.locator('.grid-auction-controls').getByRole('alert');
      await expect(alert).toHaveText(message);
      await expect(alert).toBeInViewport();
      await expect(input).toHaveValue('50');
      await expect(input).toHaveAttribute('min', '20');
      if (!touch) await expect(custom).toBeFocused();
      expect((await state()).game).toEqual(afterPeer.game);
      await expect(other.getByRole('alert')).toHaveCount(0);
      await expect(observer.getByRole('alert')).toHaveCount(0);
      expect((await custom.boundingBox())!.height).toBeGreaterThanOrEqual(44);

      await page.screenshot({ path: info.outputPath('custom-bid-retry.png'), fullPage: true });
      if (touch) await custom.tap(); else await page.keyboard.press('Enter');
      await expect.poll(async () => (await state()).game.auction?.bid).toBe(50);
      expect((await state()).game.revision).toBe(afterPeer.game.revision + 1);
      expect(amounts).toEqual([50, 50]);
      await other.getByRole('button', { name: 'Withdraw from auction' }).click();
      await expect.poll(async () => (await state()).game.phase).toBe('MAIN_ACTION');
      const settled = await state();
      expect(settled.game.ledger.filter(entry => entry.reason === 'AUCTION_PURCHASE')).toMatchObject([{ payer: settled.self, amount: 50 }]);
    } finally { await Promise.all([player.close(), peer.close(), spectator.close()]); }
  });
}
