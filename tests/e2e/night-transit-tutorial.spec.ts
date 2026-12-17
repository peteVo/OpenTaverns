import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_NIGHT_TRANSIT_TUTORIAL !== '0';
const route = '/learn/night-transit';

test('Night Transit lesson is absent from the default build', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Night Transit' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Night Transit' })).toBeVisible();
});

test.describe('Night Transit tutorial preview', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 760 } });
  test.skip(!preview, 'Requires VITE_NIGHT_TRANSIT_TUTORIAL=1 and OPENTAVERNS_NIGHT_TRANSIT_PREVIEW=1.');

  test('teaches a genuine staged route and a separate public clue without a live room', async ({ page, context }) => {
    await page.goto('/');
    const entry = page.getByRole('link', { name: 'Learn Night Transit' });
    await expect(entry).toHaveAttribute('href', route + '?lang=en');
    const access: string[] = [];
    page.on('request', request => { if (/^(fetch|xhr)$/.test(request.resourceType()) || new URL(request.url()).pathname.startsWith('/api/')) access.push(request.resourceType()); });
    page.on('websocket', () => access.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/night-transit') return;
      const calls: string[] = [];
      Reflect.set(window, 'nightLessonStorageCalls', calls);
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
    await expect(page.getByRole('heading', { name: 'Make your first Night Transit move' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const confirm = page.getByRole('button', { name: 'Confirm route', exact: true });
    const street = page.getByRole('button', { name: 'Street to station 44', exact: true });
    await expect(confirm).toBeDisabled();
    await street.press('Enter');
    await expect(confirm).toBeEnabled();
    await expect(page.getByRole('heading', { name: 'Your move is complete' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear route', exact: true }).tap();
    await expect(confirm).toBeDisabled();
    await street.tap();
    await confirm.tap();
    await expect(page.getByRole('heading', { name: 'Your move is complete' })).toBeFocused();
    const privatePosition = page.getByRole('region', { name: 'Your private position', exact: true });
    const publicClue = page.getByRole('region', { name: 'Detectives’ public clue', exact: true });
    await expect(privatePosition).toContainText('44');
    await expect(publicClue).toContainText('Street');
    await expect(publicClue).not.toContainText('44');
    await page.getByRole('button', { name: 'Try again', exact: true }).tap();
    await expect(confirm).toBeDisabled();
    await page.getByRole('button', { name: 'Skip lesson', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Your move is complete' })).toHaveCount(0);
    expect(await context.cookies()).toEqual(cookies);
    expect(access).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, 'nightLessonStorageCalls'))).toEqual([]);
    await page.getByRole('link', { name: 'Back to the shelf', exact: true }).tap();
    await expect(entry).toBeVisible();
  });
});
