import { expect, test } from '@playwright/test';

const preview = process.env.OPENTAVERNS_SAIGON_GRID_PREVIEW === '1';
const route = '/learn/saigon-grid';

test('Saigon Grid lesson stays off in the ordinary build', async ({ page }) => {
  test.skip(preview);
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Saigon Grid' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Saigon Grid' })).toBeVisible();
});

test.describe('Saigon Grid practice deed', () => {
  test.skip(!preview);
  test.use({ hasTouch: true, viewport: { width: 320, height: 760 } });
  test('pays upkeep and records a real purchase without touching a room', async ({ page, context }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Learn Saigon Grid' });
    await expect(link).toHaveAttribute('href', route + '?lang=en');
    const before = await context.cookies(), accesses: string[] = [];
    page.on('request', r => { if (['xhr','fetch'].includes(r.resourceType()) || new URL(r.url()).pathname.startsWith('/api/')) accesses.push(r.resourceType()); });
    page.on('websocket', () => accesses.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/saigon-grid') return;
      const calls: string[] = [];
      Reflect.set(window, 'saigonStorageCalls', calls);
      for (const method of ['getItem','setItem','removeItem','clear'] as const) {
        const original = Storage.prototype[method] as (...args: string[]) => unknown;
        Object.defineProperty(Storage.prototype, method, { configurable: true, value: function(this: Storage, ...args: string[]) { calls.push(method); return original.apply(this, args); } });
      }
    });
    await link.tap();
    await expect(page.getByRole('heading', { name: 'Buy your first street' })).toBeVisible();
    await page.getByRole('button', { name: 'Roll the dice' }).press('Enter');
    await expect(page.getByRole('heading', { name: 'Võ Văn Tần' })).toBeVisible();
    for (const value of ['4 + 6','862','−38','220']) await expect(page.getByText(value, { exact: true })).toBeVisible();
    const buy = page.getByRole('button', { name: 'Buy this street' });
    await expect(buy).toBeFocused();
    expect((await buy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await buy.tap();
    await expect(page.getByRole('heading', { name: 'The deed is yours' })).toBeFocused();
    await expect(page.getByText('642', { exact: true })).toBeVisible();
    await expect(page.getByText('−220', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).tap();
    for (const [locale, title] of [['de','Kaufe deine erste Straße'],['vi','Mua con phố đầu tiên']] as const) {
      await page.getByRole('combobox').selectOption(locale);
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    await page.getByRole('button', { name: 'Bỏ qua bài học' }).tap();
    await expect(page.getByRole('heading', { name: 'Đã bỏ qua bài học' })).toBeFocused();
    expect(await context.cookies()).toEqual(before);
    expect(await page.evaluate(() => Reflect.get(window, 'saigonStorageCalls'))).toEqual([]);
    expect(accesses).toEqual([]);
  });
});
