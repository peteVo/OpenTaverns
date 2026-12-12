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
  test('plays a real purchase, turn handoff and usage fee without touching a room', async ({ page, context }, info) => {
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
    const end = page.getByRole('button', { name: 'End your turn' });
    await expect(end).toBeFocused();
    await expect(page.getByText('642', { exact: true })).toBeVisible();
    await expect(page.getByText('−220', { exact: true })).toBeVisible();
    await end.press('Enter');
    const guide = page.getByRole('button', { name: 'Roll for the guide' });
    await expect(guide).toBeFocused();
    await guide.tap();
    await expect(page.getByRole('heading', { name: 'You collected a usage fee' })).toBeFocused();
    await expect(page.getByText('664', { exact: true })).toBeVisible();
    await expect(page.getByText('+22', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).tap();
    for (const [locale, title, labels] of [
      ['de', 'Kaufe deine erste Straße', ['Würfeln', 'Diese Straße kaufen', 'Zug beenden', 'Für die Begleitung würfeln', 'Du hast eine Nutzungsgebühr erhalten', 'Noch einmal']],
      ['vi', 'Mua con phố đầu tiên', ['Gieo xúc xắc', 'Mua con phố này', 'Kết thúc lượt', 'Gieo cho người hướng dẫn', 'Bạn đã nhận phí sử dụng', 'Thử lại']],
    ] as const) {
      await page.getByRole('combobox').selectOption(locale);
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      for (const label of labels.slice(0, 4)) {
        const button = page.getByRole('button', { name: label, exact: true });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await button.tap();
      }
      await expect(page.getByRole('heading', { name: labels[4], exact: true })).toBeFocused();
      await expect(page.getByText('+22', { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await expect(page.getByText('4 + 6', { exact: true }).last()).toHaveCSS('white-space', 'nowrap');
      await page.screenshot({path:info.outputPath(locale+'-fee.png'), fullPage:true});
      await page.getByRole('button', { name: labels[5], exact: true }).tap();
    }
    await page.getByRole('button', { name: 'Bỏ qua bài học' }).tap();
    await expect(page.getByRole('heading', { name: 'Đã bỏ qua bài học' })).toBeFocused();
    expect(await context.cookies()).toEqual(before);
    expect(await page.evaluate(() => Reflect.get(window, 'saigonStorageCalls'))).toEqual([]);
    expect(accesses).toEqual([]);
  });
});
