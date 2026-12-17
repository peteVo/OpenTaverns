import { expect, test, type Page } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_CLOCKWORK_TUTORIAL !== '0';
const route = '/learn/clockwork-couriers';

async function enterProgram(page: Page, commands: readonly string[]) {
  for (const [index, command] of commands.entries()) {
    await page.getByRole('button', { name: `Step ${index + 1}: unset`, exact: true }).press('Enter');
    await page.getByRole('button', { name: command, exact: true }).tap();
  }
  await page.getByRole('button', { name: 'Run program', exact: true }).tap();
}

test('Clockwork lesson is absent from the default build', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Clockwork Couriers' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Clockwork Couriers' })).toBeVisible();
});

test.describe('Clockwork preview', () => {
  test.use({ hasTouch: true, isMobile: true });

test('Clockwork preview reports a real roadblock and pickup without accessing live matches', async ({ page, context }) => {
  test.skip(!preview, 'Requires VITE_CLOCKWORK_TUTORIAL=1 and OPENTAVERNS_CLOCKWORK_PREVIEW=1.');
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/');
  const entry = page.getByRole('link', { name: 'Learn Clockwork Couriers' });
  await expect(entry).toHaveAttribute('href', route + '?lang=en');
  const access: string[] = [];
  page.on('request', request => { if (/^(fetch|xhr)$/.test(request.resourceType()) || new URL(request.url()).pathname.startsWith('/api/')) access.push(request.resourceType()); });
  page.on('websocket', () => access.push('websocket'));
  await page.addInitScript(() => {
    if (location.pathname !== '/learn/clockwork-couriers') return;
    const calls: string[] = [];
    Reflect.set(window, 'clockworkTestStorageCalls', calls);
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      const original = Storage.prototype[method] as (...args: string[]) => unknown;
      Object.defineProperty(Storage.prototype, method, { configurable: true, value: function(this: Storage, ...args: string[]) {
        calls.push(method);
        return original.apply(this, args);
      } });
    }
  });
  const cookies = await context.cookies();
  await entry.click();
  await expect(page.getByRole('heading', { name: 'Plan your first delivery route' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await enterProgram(page, ['East', 'Wait', 'Wait']);
  await expect(page.getByRole('heading', { name: 'No pickup this round' })).toBeFocused();
  await expect(page.getByText(/roadworks/i).last()).toBeVisible();
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await enterProgram(page, ['North', 'North', 'Wait']);
  await expect(page.getByRole('heading', { name: 'Parcel picked up' })).toBeFocused();
  expect(access).toEqual([]);
  expect(await context.cookies()).toEqual(cookies);
  expect(await page.evaluate(() => Reflect.get(window, 'clockworkTestStorageCalls'))).toEqual([]);
  await page.getByRole('link', { name: 'Back to the shelf' }).click();
  await expect(entry).toBeVisible();
});
});
