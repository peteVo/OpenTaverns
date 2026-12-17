import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_SAIGON_GRID_PRACTICE !== '0';
const route = '/practice/saigon-grid';

test('Saigon Grid solo is not offered in the ordinary build', async ({ page }) => {
  test.skip(preview);
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Practice Saigon Grid solo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Saigon Grid' })).toBeVisible();
});

test.describe('Saigon Grid full solo preview', () => {
  test.skip(!preview);
  test.use({ hasTouch: true });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (location.pathname !== '/practice/saigon-grid') return;
      const original = crypto.getRandomValues.bind(crypto);
      Object.defineProperty(crypto, 'getRandomValues', { value: (array: Uint32Array) => {
        if (array instanceof Uint32Array && array.length === 1) { array[0] = 88; return array; }
        return original(array);
      } });
      const calls: string[] = [];
      Reflect.set(window, 'gridStorageCalls', calls);
      for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
        const original = Storage.prototype[method] as (...args: string[]) => unknown;
        Object.defineProperty(Storage.prototype, method, { configurable: true, value: function(this: Storage, ...args: string[]) {
          calls.push(method);
          return original.apply(this, args);
        } });
      }
    });
  });
  test('phone auction and trade preserve player choice; the route stays local', async ({ page, context }, info) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Practice Saigon Grid solo' });
    await expect(link).toHaveAttribute('href', route + '?lang=en');
    const cookies = await context.cookies(), requests: string[] = [];
    page.on('request', r => { if (['fetch', 'xhr'].includes(r.resourceType()) || new URL(r.url()).pathname.startsWith('/api/')) requests.push(r.url()); });
    page.on('websocket', () => requests.push('websocket'));
    await link.tap();
    await page.getByRole('combobox', { name: 'Language' }).selectOption('vi');
    await page.getByRole('button', { name: 'Gieo xúc xắc' }).press('Enter');
    await expect(page.getByRole('heading', { name: 'Mua hoặc đấu giá' })).toBeFocused();
    await expect(page.getByText('Võ Văn Tần · 220 Tín dụng')).toBeVisible();
    await page.getByRole('button', { name: 'Mở đấu giá' }).click();
    const bid = page.getByRole('button', { name: 'Đặt giá' });
    expect((await bid.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await bid.tap();
    await page.getByRole('button', { name: 'Để đối thủ chơi tiếp' }).click();
    await expect(page.getByRole('heading', { name: 'Mở đấu giá' })).toBeFocused();
    await expect(page.getByText('Võ Văn Tần · Giá dẫn đầu: Đối thủ máy (35)')).toBeVisible();
    await page.getByRole('button', { name: 'Rút lui' }).click();
    await expect(page.getByText('862 · Tín dụng', { exact: true })).toBeVisible();
    await page.getByText('Đề nghị mua tài sản bằng tín dụng', { exact: true }).click();
    await page.getByRole('button', { name: 'Gửi đề nghị' }).click();
    await page.getByRole('button', { name: 'Để đối thủ chơi tiếp' }).press('Enter');
    await page.getByText('Tài sản trong thành phố', { exact: true }).click();
    await expect(page.getByText('Võ Văn Tần · Đối thủ máy', { exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('de');
    await page.getByRole('button', { name: 'Neue Partie starten' }).click();
    await expect(page.getByRole('button', { name: 'Weiterspielen' })).toBeFocused();
    await page.getByRole('button', { name: 'Weiterspielen' }).press('Enter');
    await expect(page.getByRole('heading', { name: 'Besitz verwalten' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({ path: info.outputPath('saigon-grid-solo-narrow.png'), fullPage: true });
    expect(requests).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, 'gridStorageCalls'))).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
  });
  test('desktop plays through to the real last solvent player and restarts', async ({ page }, info) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    const prompt = page.locator('#sgp-decision');
    const moves: Record<string, string> = {
      'Your roll': 'Roll the dice', 'Buy or auction': 'Start auction', 'Start auction': 'Withdraw',
      'Manage your holdings': 'End your turn', 'Opponent to act': 'Continue opponent play',
      'Resolve your debt': 'Declare insolvency', 'Trade offer': 'Decline offer',
    };
    for (let i = 0; i < 350; i++) {
      const current = await prompt.textContent();
      if (current === 'Match finished') break;
      const label = moves[current ?? ''];
      expect(label, current ?? '').toBeTruthy();
      await page.getByRole('button', { name: label!, exact: true }).press('Enter');
    }
    await expect(prompt).toHaveText('Match finished');
    await expect(prompt).toBeFocused();
    await expect(page.getByText(/is the last solvent player/)).toBeVisible();
    await page.screenshot({ path: info.outputPath('saigon-grid-solo-finale.png'), fullPage: true });
    await page.getByRole('button', { name: 'Start a new match' }).press('Enter');
    await expect(prompt).toHaveText('Your roll');
    await expect(page.getByText('900 · Credits', { exact: true })).toHaveCount(2);
  });
});
