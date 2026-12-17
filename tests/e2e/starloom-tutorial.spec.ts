import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_STARLOOM_TUTORIAL !== '0';
const route = '/learn/starloom';

test('Starloom lesson is absent from the default build', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Starloom' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Starloom' })).toBeVisible();
});

test.describe('Starloom tutorial preview', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 760 } });
  test.skip(!preview, 'Requires VITE_STARLOOM_TUTORIAL=1 and OPENTAVERNS_STARLOOM_PREVIEW=1.');

  test('shows the real Focus threshold and completes the isolated draft', async ({ page, context }) => {
    await page.goto('/');
    const entry = page.getByRole('link', { name: 'Learn Starloom' });
    await expect(entry).toHaveAttribute('href', route + '?lang=en');
    const access: string[] = [];
    page.on('request', request => { if (/^(fetch|xhr)$/.test(request.resourceType()) || new URL(request.url()).pathname.startsWith('/api/')) access.push(request.resourceType()); });
    page.on('websocket', () => access.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/starloom') return;
      const calls: string[] = [];
      Reflect.set(window, 'starloomTestStorageCalls', calls);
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
    await expect(page.getByRole('heading', { name: 'Read the dice' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.getByRole('button', { name: 'Azure 4, die 1', exact: true }).press('Enter');
    await page.getByRole('button', { name: 'Observation', exact: true }).tap();
    const confirm = page.getByRole('button', { name: 'Confirm draft', exact: true });
    await page.getByRole('button', { name: '−1', exact: true }).tap();
    await expect(page.getByRole('status')).toContainText('+1');
    await confirm.tap();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Draft complete' })).toHaveCount(0);
    await page.getByRole('button', { name: 'No Focus', exact: true }).tap();
    await expect(page.getByRole('status')).toContainText('+2');
    await confirm.tap();
    await expect(page.getByRole('heading', { name: 'Draft complete' })).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('You gained 2 Insight.');
    expect(await context.cookies()).toEqual(cookies);
    expect(access).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, 'starloomTestStorageCalls'))).toEqual([]);
    await page.getByRole('link', { name: 'Back to Game Shelf', exact: true }).tap();
    await expect(entry).toBeVisible();
  });
});
