import { expect, test, type Page } from '@playwright/test';

async function openScenario(page: Page, scenario: 'PLANNING' | 'COLLISION' | 'DELIVERY') {
  const response = await page.request.post('/api/tables', {
    data: { gameId: 'clockwork-couriers', name: 'Courier', scenario, seed: 42, pacing: 'RELAXED' },
  });
  expect(response.ok()).toBe(true);
  const { code } = await response.json() as { code: string };
  await page.goto(`/t/${code}`);
  await expect(page.getByRole('group', { name: 'Clockwork city' })).toBeVisible();
}

test.describe('Clockwork Couriers at phone width', () => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development-only gameplay fixtures.');
  test.use({ viewport: { width: 320, height: 844 }, hasTouch: true, isMobile: true });

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`keeps board feedback with motion preference ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      const reduced = reducedMotion === 'reduce';

      await openScenario(page, 'COLLISION');
      const robot = page.locator('.cc-your-robot');
      await expect(robot).toHaveCSS('transition-duration', reduced ? '0s' : '0.72s');
      await expect(robot.locator('.cc-bump')).toHaveCSS('animation-name', reduced ? 'none' : 'cc-bump');
      await expect(page.locator('.cc-tick-feedback')).toContainText('Destination contest');
      await page.locator('.cc-tick-feedback').getByRole('link', { name: /Round ledger/ }).tap();
      await expect(page.locator('#cc-ledger')).toHaveJSProperty('open', true);
      await expect(page.locator('#cc-ledger > summary')).toBeFocused();

      await openScenario(page, 'DELIVERY');
      const scoredParcel = page.locator('.cc-parcel-event').filter({ hasText: /^\+\d+$/ }).first();
      await expect(scoredParcel).toHaveCSS('animation-name', reduced ? 'none' : 'cc-parcel');
      await expect(scoredParcel).toBeVisible();
      await page.locator('#cc-ledger > summary').tap();
      await page.locator('details.cc-ledger-round > summary').first().tap();
      await expect(page.locator('.cc-parcel-log').filter({ hasText: /delivered .*\+\d+/ }).first()).toBeVisible();
    });
  }

  test('allows touch programming and a real lock with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openScenario(page, 'PLANNING');
    const slots = page.locator('.cc-slot');
    for (const [index, command] of ['East', 'South', 'Wait'].entries()) {
      await slots.nth(index).tap();
      await page.locator('.cc-directions').getByRole('button', { name: `Step ${index + 1}: ${command}`, exact: true }).tap();
    }
    await expect(page.locator('.cc-route, .cc-route-invalid')).toHaveCount(3);
    await page.getByRole('button', { name: 'Lock three commands', exact: true }).tap();
    await expect(page.locator('.cc-lock-note')).toBeVisible();
    await expect(page.locator('.cc-your-robot')).toHaveCSS('transition-duration', '0s');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
