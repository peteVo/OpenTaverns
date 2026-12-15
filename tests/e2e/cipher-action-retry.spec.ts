import { expect, test } from '@playwright/test';
import type { View } from '@opentaverns/cipher/client';

const gamePreview = process.env.OPENTAVERNS_NEW_GAMES_PREVIEW === '1' && process.env.VITE_NEW_GAMES_PREVIEW === '1';

const cases = [
  {
    locale: 'en', touch: false, afterHours: false,
    send: 'Transmit clue', sending: 'Sending…',
    badClue: 'Choose one valid clue word that does not match a board word.',
    guess: 'Confirm guess', selected: '✓ Selected',
    retry: 'That move was not accepted. Review your entry and try again.',
  },
  {
    locale: 'de', touch: true, afterHours: true,
    send: 'Hinweis senden', sending: 'Wird gesendet…',
    badClue: 'Wähle ein gültiges Hinweiswort, das keinem Wort auf der Tafel entspricht.',
    guess: 'Tipp bestätigen', selected: '✓ Ausgewählt',
    retry: 'Dieser Zug wurde nicht angenommen. Prüfe deine Eingabe und versuche es erneut.',
  },
  {
    locale: 'vi', touch: true, afterHours: false,
    send: 'Gửi gợi ý', sending: 'Đang gửi…',
    badClue: 'Hãy chọn một từ gợi ý hợp lệ không trùng với từ trên bảng.',
    guess: 'Xác nhận lựa chọn', selected: '✓ Đã chọn',
    retry: 'Nước đi chưa được chấp nhận. Hãy kiểm tra lại và thử lại.',
  },
] as const;

test('Cipher keeps new-game tables disabled in the default build', async ({ page }) => {
  test.skip(gamePreview, 'Default-off safeguard.');
  const res = await page.request.post('/api/tables', { data: { gameId: 'cipher', name: 'Host' } });
  expect(res.status()).toBe(404);
});

for (const c of cases) {
  test(`Cipher keeps clue and guess drafts focusable and retryable (${c.locale}, ${c.touch ? '320px' : '1440px'})`, async ({ browser, baseURL }, info) => {
    test.skip(!gamePreview, 'Requires the isolated Cipher gameplay preview.');
    const opts = {
      baseURL,
      viewport: c.touch ? { width: 320, height: 760 } : { width: 1440, height: 900 },
      isMobile: c.touch,
      hasTouch: c.touch,
      reducedMotion: 'reduce' as const,
    };
    const contexts = await Promise.all([
      browser.newContext(opts), browser.newContext(opts), browser.newContext(opts), browser.newContext(opts),
      browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, reducedMotion: 'reduce' }),
    ]);
    try {
      const owner = contexts[0]!;
      const made = await owner.request.post('/api/tables', { data: { gameId: 'cipher', name: 'Host', cipherLocale: c.locale } });
      expect(made.status()).toBe(201);
      const { code } = await made.json() as { code: string };
      const url = '/api/tables/' + code;
      for (let i = 1; i < contexts.length; i++) {
        expect((await contexts[i]!.request.post(url + '/join', { data: { name: i === 4 ? 'Watcher' : 'Agent ' + i, spectator: i === 4 } })).ok()).toBe(true);
      }

      const pages = await Promise.all(contexts.map(ctx => ctx.newPage()));
      await pages[0]!.goto('/t/' + code);
      await expect.poll(async () => {
        const r = await (await owner.request.get(url)).json();
        return r.seats.some((s: { id: string; connected: boolean }) => s.id === r.self && s.connected);
      }).toBe(true);
      await Promise.all(pages.slice(1).map(p => p.goto('/t/' + code)));
      await pages[0]!.getByRole('button', { name: 'Begin Cipher', exact: true }).click();
      for (const p of pages) await expect(p.locator('.cipher-sheet')).toBeVisible();

      const views = await Promise.all(contexts.slice(0, 4).map(async ctx => (await (await ctx.request.get(url)).json()).game as View));
      const mi = views.findIndex(v => v.self?.master && v.self.team === v.active);
      const gi = views.findIndex(v => v.self && !v.self.master && v.self.team === v.active);
      const master = pages[mi]!, guesser = pages[gi]!, watcher = pages[4]!;

      for (const p of [master, guesser]) {
        await p.locator('.club-language').selectOption(c.locale);
        if (c.afterHours) await p.locator('.club-theme').click();
      }

      const boardWord = views[mi]!.cells[0]!.word;
      const clueInput = master.locator('form input');
      const sendBtn = master.locator('form button');
      await clueInput.fill(boardWord);
      await sendBtn.focus();
      if (c.touch) await sendBtn.tap(); else await master.keyboard.press('Enter');
      await expect(master.locator('form [role="alert"]')).toHaveText(c.badClue);
      await expect(clueInput).toHaveValue(boardWord);
      await expect(sendBtn).toBeFocused();
      await expect(watcher.locator('[role="alert"]')).toHaveCount(0);

      await clueInput.fill('Xylophon');
      if (c.touch) await sendBtn.tap(); else await master.keyboard.press('Enter');
      await expect(guesser.locator('.cipher-actions')).toBeVisible();

      const sentGuesses: unknown[] = [];
      let releaseRejection!: () => void;
      let sawRejection!: () => void;
      const rejectionHeld = new Promise<void>(r => { sawRejection = r; });
      const rejectionGate = new Promise<void>(r => { releaseRejection = r; });
      let staleNext = true;

      await guesser.routeWebSocket('**/ws?table=' + code, route => {
        const server = route.connectToServer();
        route.onMessage(wire => {
          if (typeof wire === 'string') {
            const msg = JSON.parse(wire);
            if (msg.type === 'GAME_ACTION' && msg.action?.type === 'GUESS') {
              sentGuesses.push(msg);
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
      await guesser.reload();

      const targetIndex = views[mi]!.self!.key!.findIndex(mark => mark === views[mi]!.active);
      const targetWord = views[mi]!.cells[targetIndex]!.word;
      const tileBtn = guesser.locator('.cipher-board li').nth(targetIndex).locator('button');
      if (c.touch) await tileBtn.tap(); else { await tileBtn.focus(); await guesser.keyboard.press('Enter'); }
      await expect(tileBtn).toContainText(c.selected);

      const guessBtn = guesser.locator('.cipher-actions button').first();
      await guessBtn.focus();
      if (c.touch) await guessBtn.tap(); else await guesser.keyboard.press('Enter');
      await rejectionHeld;
      await expect(guessBtn).toHaveAttribute('aria-disabled', 'true');
      await expect(guessBtn).toBeDisabled();
      await expect(guessBtn).toContainText(c.sending);
      await expect(guessBtn).toBeFocused();
      if (c.touch) {
        const box = (await guessBtn.boundingBox())!;
        await guesser.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      } else {
        await guesser.keyboard.press('Enter');
      }
      expect(sentGuesses).toHaveLength(1);

      releaseRejection();
      await expect(guesser.locator('.cipher-actions [role="alert"]')).toHaveText(c.retry);
      await expect(guessBtn).toBeFocused();
      await expect(guessBtn).not.toHaveAttribute('aria-disabled');
      await expect(tileBtn).toContainText(c.selected);
      await expect(guessBtn).toContainText(`${c.guess}: ${targetWord}`);
      await expect(watcher.locator('[role="alert"]')).toHaveCount(0);
      expect(await guesser.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(c.touch ? 320 : 1440);
      await guesser.screenshot({ path: info.outputPath(`cipher-retry-${c.locale}-${c.touch ? 320 : 1440}.png`), fullPage: true, animations: 'disabled' });

      if (c.touch) await guessBtn.tap(); else await guesser.keyboard.press('Enter');
      await expect.poll(async () => ((await (await owner.request.get(url)).json()).game as View).cells[targetIndex]!.revealed).toBe(true);
      expect(sentGuesses).toHaveLength(2);
    } finally {
      await Promise.all(contexts.map(ctx => ctx.close()));
    }
  });
}
