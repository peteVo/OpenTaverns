import { expect, test } from '@playwright/test';

for (const theme of ['daylight', 'after-hours'] as const) {
  for (const width of [320, 1440]) {
    test(`a seated guest recovers from a lost room request in ${theme} at ${width}px`, async ({ browser, baseURL }, info) => {
      const touch = width === 320;
      const context = await browser.newContext({ baseURL, viewport: { width, height: 844 }, hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      let release!: () => void;
      const holdRetry = new Promise<void>(resolve => { release = resolve; });
      try {
        await page.addInitScript(palette => localStorage.setItem('opentaverns.club.theme', palette), theme);
        const created = await page.request.post('/api/tables', { data: { name: 'Table Host', gameId: 'hearthlands' } });
        expect(created.ok()).toBe(true);
        const { code, self } = await created.json();
        expect(self).toBeTruthy();

        const roomPath = `/api/tables/${code}`;
        await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
        await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'));
        let roomRequests = 0;
        await page.route(`**${roomPath}`, async route => {
          roomRequests++;
          if (roomRequests === 1) return route.abort('internetdisconnected');
          await holdRetry;
          await route.continue();
        });

        await page.goto(`/t/${code}`);
        const notice = page.locator('.club-connection');
        const status = notice.getByRole('status');
        const retry = notice.getByRole('button', { name: 'Try again', exact: true });
        await expect(status).toHaveText('Reconnecting to the table…');
        await expect(notice).toHaveAttribute('data-theme', theme);
        await expect(page.getByRole('button', { name: /Join table/ })).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if (!touch) {
          await page.keyboard.press('Tab');
          await expect(retry).toBeFocused();
          await expect(retry).toHaveCSS('outline-style', 'solid');
        }
        const ratios = await notice.evaluate(element => {
          function luminance(color: string) {
            const values = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(value => {
              const x = value / 255;
              return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
            });
            return .2126 * values[0]! + .7152 * values[1]! + .0722 * values[2]!;
          }
          function contrast(a: string, b: string) {
            const x = luminance(a), y = luminance(b);
            return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
          }
          const banner = getComputedStyle(element);
          const control = getComputedStyle(element.querySelector('button')!);
          return {
            status: contrast(banner.color, banner.backgroundColor),
            label: contrast(control.color, control.backgroundColor),
            focus: contrast(control.outlineColor, banner.backgroundColor),
          };
        });
        expect(ratios.status).toBeGreaterThanOrEqual(4.5);
        expect(ratios.label).toBeGreaterThanOrEqual(4.5);
        if (!touch) expect(ratios.focus).toBeGreaterThanOrEqual(3);
        await notice.screenshot({path:info.outputPath('reconnect-notice.png'), timeout:3000});

        if (touch) await retry.tap();
        else await page.keyboard.press('Enter');
        await expect.poll(() => roomRequests).toBe(2);
        // Wait for React to reflect the retry, while the actual response is still held.
        await expect(retry).toBeDisabled({timeout:1500});
        await expect(status).toBeVisible();
        if (!touch) await expect(retry).toBeFocused();
        await expect(page.getByRole('button', { name: /Join table/ })).toHaveCount(0);
        if (!touch) await page.keyboard.press('Enter');
        expect(roomRequests).toBe(2);
        release();
        await expect(page.getByRole('heading', { name: 'Hearthlands', exact: true })).toBeVisible();
        await expect(status).toBeHidden();
        await expect.poll(async () => (await page.request.get(roomPath).then(response => response.json())).seats).toEqual([
          expect.objectContaining({ id: self, connected: true }),
        ]);
        expect((await page.request.get(roomPath).then(response => response.json())).self).toBe(self);
      } finally {
        release();
        await context.close();
      }
    });
  }
}

for (const [theme, width] of [['daylight', 1440], ['after-hours', 320]] as const) {
  test(`an active Mosaic table keeps its reconnect control in ${theme} at ${width}px`, async ({browser, baseURL}, info) => {
    const touch = width === 320;
    const owner = await browser.newContext({baseURL, viewport:{width, height:844}, hasTouch:touch, isMobile:touch});
    const friend = await browser.newContext({baseURL});
    const [page, guest] = await Promise.all([owner.newPage(), friend.newPage()]);
    try {
      await page.addInitScript(palette => localStorage.setItem('opentaverns.club.theme', palette), theme);
      const created = await owner.request.post('/api/tables', {data:{name:'Mosaic host', gameId:'mosaic'}});
      expect(created.ok()).toBe(true);
      const {code, self, matchId} = await created.json();
      const path = `/api/tables/${code}`;
      const joined = await friend.request.post(path+'/join', {data:{name:'Mosaic guest'}});
      expect(joined.ok()).toBe(true);
      const read = async () => (await friend.request.get(path)).json();
      await page.addInitScript(() => {
        const sockets = new Set<WebSocket>();
        let holdOpen = false;
        let releaseHeld: (() => void) | undefined;
        window.WebSocket = class extends window.WebSocket {
          constructor(...args: ConstructorParameters<typeof WebSocket>) {
            super(...args);
            sockets.add(this);
            this.addEventListener('close', () => sockets.delete(this), {once:true});
            this.addEventListener('open', event => {
              if (holdOpen) {
                event.stopImmediatePropagation();
                releaseHeld = () => this.dispatchEvent(new Event('open'));
              }
            }, true);
          }
        };
        Object.assign(window, {
          cutTestSockets() {
            holdOpen = true;
            for (const socket of sockets) socket.close(4001, 'Synthetic socket loss');
          },
          hasHeldSocket: () => !!releaseHeld,
          releaseTestSocket() {
            holdOpen = false;
            releaseHeld?.();
            releaseHeld = undefined;
          },
        });
      });
      await page.goto('/t/'+code);
      await expect(page.locator('.club-connection')).toBeHidden();
      await guest.goto('/t/'+code);
      await expect(guest.locator('.club-connection')).toBeHidden();
      await expect.poll(async () => (await read()).seats.every((seat:{connected:boolean}) => seat.connected)).toBe(true);
      const started = await owner.request.post(path+'/start',{data:{}});
      expect(started.ok(),await started.text()).toBe(true);
      const notice = page.locator('.club-connection');
      const retry = notice.getByRole('button', {name:'Try again', exact:true});
      const board = page.locator('.mx-board-frame');
      await expect(board).toBeVisible();
      await expect(notice).toBeHidden();
      const opening = await read();
      const active = opening.game.active === self ? page : guest;
      await active.getByRole('button',{name:/^Palette 1:/}).click();
      await active.getByRole('button',{name:/^Row 3, column 3:/}).click();
      await active.getByRole('button',{name:/^Row 3, column 4:/}).click();
      await active.getByRole('button',{name:/Confirm two tiles/}).click();
      await expect.poll(async () => (await read()).game.revision).toBe(1);
      const initial = await read();
      expect(initial.matchId).toBe(matchId);
      await page.clock.install({time:new Date('2026-01-01T10:00:00Z')});
      await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'));
      await page.evaluate(() => (window as Window & {cutTestSockets?:()=>void}).cutTestSockets?.());
      await expect(notice).toHaveAttribute('data-theme',theme);
      await expect(notice.getByRole('status')).toHaveText('Reconnecting to the table…');
      await expect.poll(async () => (await read()).seats.find((seat:{id:string}) => seat.id===self)?.connected).toBe(false);
      if (touch) await retry.tap();
      else {
        await retry.focus();
        await page.keyboard.press('Enter');
      }
      await expect.poll(() => page.evaluate(() => (window as Window & {hasHeldSocket?:()=>boolean}).hasHeldSocket?.())).toBe(true);
      await expect(retry).toBeDisabled({timeout:1500});
      if (!touch) await expect(retry).toBeFocused();
      await expect(board).toBeVisible();
      await expect(notice.getByRole('status')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await notice.screenshot({path:info.outputPath('active-retry.png'),timeout:3000});
      await page.evaluate(() => (window as Window & {releaseTestSocket?:()=>void}).releaseTestSocket?.());
      await expect(notice).toBeHidden();
      await expect.poll(async () => (await read()).seats.find((seat:{id:string}) => seat.id===self)?.connected).toBe(true);
      const resumed = await read();
      expect(resumed.matchId).toBe(matchId);
      expect(resumed.game.revision).toBe(initial.game.revision);
      expect(resumed.game.players.map((player:{board:unknown}) => player.board))
        .toEqual(initial.game.players.map((player:{board:unknown}) => player.board));
      expect((await (await owner.request.get(path)).json()).self).toBe(self);
    } finally {
      await Promise.all([owner.close(),friend.close()]);
    }
  });
}
