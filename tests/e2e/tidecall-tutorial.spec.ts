import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_TIDECALL_TUTORIAL !== '0';
const route = '/learn/tidecall';

test('Tidecall lesson is absent from the default build', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Tidecall' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Tidecall' })).toBeVisible();
});

test.describe('Tidecall tutorial preview', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 760 } });
  test.skip(!preview, 'Requires VITE_TIDECALL_TUTORIAL=1 and OPENTAVERNS_TIDECALL_PREVIEW=1.');

  test('teaches a genuine follow-suit play without exposing any other practice hand', async ({ page, context }) => {
    await page.goto('/');
    const entry = page.getByRole('link', { name: 'Learn Tidecall' });
    await expect(entry).toHaveAttribute('href', route + '?lang=en');
    const access: string[] = [];
    page.on('request', request => { if (/^(fetch|xhr)$/.test(request.resourceType()) || new URL(request.url()).pathname.startsWith('/api/')) access.push(request.resourceType()); });
    page.on('websocket', () => access.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/tidecall') return;
      const calls: string[] = [];
      Reflect.set(window, 'tidecallLessonStorageCalls', calls);
      for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
        const original = Storage.prototype[method] as (...args: string[]) => unknown;
        Object.defineProperty(Storage.prototype, method, { configurable: true, value: function(this: Storage, ...args: string[]) {
          calls.push(method);
          return original.apply(this, args);
        } });
      }
    });
    const cookies = await context.cookies();
    await entry.tap();
    await expect(page.getByRole('heading', { name: 'Follow the lead' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const hand = page.getByRole('region', { name: 'Your practice hand', exact: true });
    const play = page.getByRole('button', { name: 'Play selected card', exact: true });
    const trick = page.getByRole('region', { name: 'Public trick', exact: true });
    await expect(trick.getByRole('img', { name: 'Sun 13', exact: true })).toBeVisible();
    await expect(hand.locator('.tcl-hand').getByRole('button')).toHaveCount(3);
    await expect(play).toBeDisabled();
    await hand.getByRole('button', { name: 'Reef 5', exact: true }).tap();
    await play.tap();
    await expect(page.getByRole('alert')).toHaveText('Follow Sun while you still have a Sun card. No card was played.');
    await expect(hand.locator('.tcl-hand').getByRole('button')).toHaveCount(3);
    await expect(trick.getByRole('img', { name: 'Reef 5', exact: true })).toHaveCount(0);
    await hand.getByRole('button', { name: 'Sun 1', exact: true }).press('Enter');
    await play.tap();
    await expect(page.getByRole('heading', { name: 'Card played' })).toBeFocused();
    await expect(page.getByText('You followed Sun.', { exact: true })).toBeVisible();
    await expect(trick.getByRole('img', { name: 'Sun 1', exact: true })).toBeVisible();
    expect(await context.cookies()).toEqual(cookies);
    expect(access).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, 'tidecallLessonStorageCalls'))).toEqual([]);
    await page.getByRole('link', { name: 'Back to Game Shelf', exact: true }).tap();
    await expect(entry).toBeVisible();
  });
});
