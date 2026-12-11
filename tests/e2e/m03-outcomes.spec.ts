import { expect, test } from '@playwright/test';

test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses the development-only insolvency scenario.');
test.use({ viewport: { width: 320, height: 760 }, hasTouch: true, reducedMotion: 'reduce' });

test('Saigon Grid preserves the After Hours terminal result across a room reload', async ({ page }, info) => {
  const created = await page.request.post('/api/tables', {
    data: { name: 'Minh', gameId: 'saigon-grid', scenario: 'INSOLVENCY_TEST', seed: 42 }
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto('/t/' + code);
  const board = page.locator('.grid-game');
  await page.getByRole('button', { name: 'After Hours', exact: true }).tap();
  await expect(board).toHaveAttribute('data-theme', 'after-hours');
  await page.getByRole('button', { name: 'Declare Insolvency' }).tap();
  const dialog = page.getByRole('dialog', { name: 'Saigon Grid match result' });
  await expect(dialog).toBeVisible();
  const summary = await dialog.innerText();
  const snapshot = async () => {
    const response = await page.request.get('/api/tables/' + code);
    expect(response.ok()).toBe(true);
    return (await response.json()).game;
  };
  const final = await snapshot();
  expect(final.phase).toBe('GAME_OVER');
  expect(final.winner).toBeTruthy();
  expect(final.holdings.filter((h: { owner: string | null }) => h.owner === final.winner)).toHaveLength(3);
  await page.reload();
  await expect(board).toHaveAttribute('data-theme', 'after-hours');
  await expect(dialog).toBeVisible();
  expect(await dialog.innerText()).toBe(summary);
  const resumed = await snapshot();
  expect(resumed.winner).toBe(final.winner);
  expect(resumed.holdings).toEqual(final.holdings);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const results = page.getByRole('button', { name: 'Results', exact: true });
    await results.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath('after-hours-result-' + width + '.png') });
  }
});

test('Tidecall keeps the terminal scores usable in Daylight and After Hours after reconnect', async ({ page }, info) => {
  const created = await page.request.post('/api/tables', {
    data: { name: 'Nguyễn Thị Minh Châu', gameId: 'tidecall', scenario: 'MATCH_OVER', seed: 42 }
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto('/t/' + code);
  const theme = page.getByRole('button', { name: 'After Hours', exact: true });
  const result = page.locator('.tc-final');
  const winner = page.getByRole('region', { name: 'Trick table' }).getByRole('heading', { level: 2 });
  const round = result.locator('summary').filter({ hasText: /^Round 10 · / });
  const readResult = async () => {
    const response = await page.request.get('/api/tables/' + code);
    expect(response.ok()).toBe(true);
    const { game } = await response.json();
    return { phase: game.phase, winners: game.winners, rounds: game.rounds,
      scores: game.players.map((player: { score: number }) => player.score) };
  };
  const expected = await readResult();
  expect(expected.phase).toBe('MATCH_OVER');
  expect(expected.winners.length).toBeGreaterThan(0);
  expect(expected.rounds).toHaveLength(10);
  await expect(page.getByRole('heading', { name: 'The voyage, complete.' })).toBeVisible();
  await expect(winner).toBeVisible();
  const caption = await winner.innerText();
  for (const [width, height] of [[320, 760], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const afterHours of [false, true]) {
      if ((await theme.getAttribute('aria-pressed')) !== String(afterHours)) {
        if (width === 320) await theme.tap();
        else { await theme.focus(); await page.keyboard.press('Enter'); }
      }
      await expect(theme).toHaveAttribute('aria-pressed', String(afterHours));
      await page.reload();
      await expect(theme).toHaveAttribute('aria-pressed', String(afterHours));
      await expect(winner).toHaveText(caption);
      expect(await readResult()).toEqual(expected);
      const scoreLines = await result.locator('.tc-match-details h3 strong').evaluateAll(scores => scores.map(score => {
        const digits = document.createRange();
        digits.selectNodeContents(score);
        return new Set(Array.from(digits.getClientRects(), rect => rect.top)).size;
      }));
      expect(scoreLines).toEqual(expected.scores.map(() => 1));
      await expect(result.locator('details[open]')).toHaveCount(0);
      if (width === 320) await round.tap();
      else { await round.focus(); await page.keyboard.press('Enter'); }
      await expect(result.locator('details[open]')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: info.outputPath(`tidecall-${afterHours ? 'after-hours' : 'daylight'}-${width}.png`), fullPage: true });
    }
  }
});
