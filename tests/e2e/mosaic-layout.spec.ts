import { test, expect } from '@playwright/test';

test.use({ hasTouch: true, reducedMotion: 'reduce' });

test('Mosaic keeps staged tiles and scoring usable across a phone rotation with reduced motion', async ({ page }) => {
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS, 'Uses an isolated development table.');
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/');
  const created = await page.request.post('/api/tables', {
    data: { gameId: 'mosaic', scenario: 'EMPTY_BOARD', name: 'Maker' },
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);
  const board = page.locator('.mx-board-frame');
  const controls = page.locator('.mx-placing');
  const confirm = controls.getByRole('button', { name: /Confirm two tiles/ });
  await page.getByRole('button', { name: /^Palette 1:/ }).tap();
  const first = board.getByRole('button', { name: /^Row 3, column 3:/ });
  await first.tap();
  await expect(first).toHaveAccessibleName(/preview 1/);
  await expect(first.locator('.mx-tile')).toHaveCSS('animation-name', 'none');
  await expect(confirm).toBeDisabled();
  const portrait = await board.boundingBox();
  expect((await controls.boundingBox())!.y).toBeGreaterThanOrEqual(portrait!.y + portrait!.height - 1);

  for (const width of [640, 740]) {
    await page.setViewportSize({ width, height: 360 });
    const [frame, actions] = await Promise.all([board.boundingBox(), controls.boundingBox()]);
    expect(actions!.x).toBeGreaterThanOrEqual(frame!.x + frame!.width);
    expect(Math.abs(actions!.y - frame!.y)).toBeLessThan(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect((await first.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  }

  const second = board.getByRole('button', { name: /^Row 3, column 4:/ });
  await second.focus();
  await page.keyboard.press('Enter');
  await expect(second).toHaveAccessibleName(/preview 2/);
  await expect(confirm).toBeEnabled();
  await expect(controls).toContainText('2 / 2 staged');
  await confirm.tap();
  await expect(first).toHaveAccessibleName(/committed/);
  await expect(second).toHaveAccessibleName(/committed/);
  await expect(board.locator('.mx-cell-staged')).toHaveCount(0);

  const score = page.locator('.mx-score-list button').first();
  await score.tap();
  await expect(score).toHaveAttribute('aria-pressed', 'true');
  await expect(board).toBeInViewport();
  await expect(score).toHaveCSS('transition-duration', '0s');
});
