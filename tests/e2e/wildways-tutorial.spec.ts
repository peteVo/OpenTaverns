import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_WILDWAYS_TUTORIAL !== '0';
const route = '/learn/wildways';

test('Wildways lesson is absent from the default build', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Wildways' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Wildways' })).toBeVisible();
});

test.describe('Wildways tutorial preview', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 760 } });
  test.skip(!preview, 'Requires VITE_WILDWAYS_TUTORIAL=1 and OPENTAVERNS_WILDWAYS_PREVIEW=1.');

  test('stages and confirms a real tile placement without touching live tables', async ({ page, context }) => {
    await page.goto('/');
    const entry = page.getByRole('link', { name: 'Learn Wildways' });
    await expect(entry).toHaveAttribute('href', route + '?lang=en');
    const access: string[] = [];
    page.on('request', request => { if (/^(fetch|xhr)$/.test(request.resourceType()) || new URL(request.url()).pathname.startsWith('/api/')) access.push(request.resourceType()); });
    page.on('websocket', () => access.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/wildways') return;
      const calls: string[] = [];
      Reflect.set(window, 'wildwaysLessonStorageCalls', calls);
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
    await expect(page.getByRole('heading', { name: 'Place your first Wildways tile' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const confirm = page.getByRole('button', { name: 'Confirm placement', exact: true });
    await expect(confirm).toBeDisabled();
    await page.getByRole('button', { name: 'Tile 1: Meadow', exact: true }).tap();
    await page.getByRole('button', { name: 'Rotate right', exact: true }).tap();
    await page.getByRole('button', { name: 'Rotate left', exact: true }).tap();
    await page.getByRole('button', { name: 'North: empty', exact: true }).press('Enter');
    await expect(confirm).toBeEnabled();
    await expect(page.getByRole('heading', { name: 'Your landscape grew' })).toHaveCount(0);
    await confirm.tap();
    await expect(page.getByRole('heading', { name: 'Your landscape grew' })).toBeFocused();
    await page.getByRole('button', { name: 'Try again', exact: true }).tap();
    await expect(confirm).toBeDisabled();
    await page.getByRole('button', { name: 'Skip lesson', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Your landscape grew' })).toHaveCount(0);
    expect(await context.cookies()).toEqual(cookies);
    expect(access).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, 'wildwaysLessonStorageCalls'))).toEqual([]);
    await page.getByRole('link', { name: 'Back to the shelf', exact: true }).tap();
    await expect(entry).toBeVisible();
  });
});
