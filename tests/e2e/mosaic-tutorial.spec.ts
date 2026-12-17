import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_MOSAIC_TUTORIAL !== '0';

test('Mosaic lesson is absent when learning is disabled', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Learn Mosaic' })).toHaveCount(0);
  await page.goto('/learn/mosaic?lang=de');
  await expect(page.getByRole('heading', { name: 'Build your first Mosaic' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Mosaic' })).toBeVisible();
});

test.describe('Mosaic tutorial preview', () => {
  test.skip(!preview, 'Build with VITE_MOSAIC_TUTORIAL=1 and set OPENTAVERNS_TUTORIAL_PREVIEW=1.');
  test.use({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true });

  test('teaches a real placement through touch and keyboard without accessing live table data', async ({ page, context }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Learn Mosaic' });
    await expect(link).toHaveAttribute('href', '/learn/mosaic?lang=en');
    await page.evaluate(() => {
      localStorage.setItem('opentaverns_name', 'Synthetic player');
      sessionStorage.setItem('opentaverns.test-session', 'preserve');
    });
    const liveRequests: string[] = [];
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/mosaic') return;
      const calls: string[] = [];
      Reflect.set(window, 'mosaicTestStorageCalls', calls);
      for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
        const original = Storage.prototype[method] as (...args: string[]) => unknown;
        Object.defineProperty(Storage.prototype, method, { configurable: true, value: function(this: Storage, ...args: string[]) {
          calls.push(method);
          return original.apply(this, args);
        } });
      }
    });
    page.on('request', request => {
      if (/^(fetch|xhr)$/.test(request.resourceType()) || new URL(request.url()).pathname.startsWith('/api/')) liveRequests.push(request.resourceType());
    });
    page.on('websocket', () => liveRequests.push('websocket'));
    const startingCookies = await context.cookies();
    await link.tap();
    await expect(page.getByRole('heading', { name: 'Build your first Mosaic' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.getByRole('button', { name: 'Palette 1: Ochre + Ochre', exact: true }).tap();
    const center = page.getByRole('button', { name: 'C3: empty', exact: true });
    await center.press('Enter');
    await page.keyboard.press('ArrowRight');
    const right = page.getByRole('button', { name: 'D3: empty', exact: true });
    await expect(right).toBeFocused();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Confirm placement', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'You made a connection' })).toBeFocused();
    await expect(page.getByRole('heading', { name: 'The guide’s move' })).toBeVisible();
    const language = page.getByRole('combobox', { name: 'Lesson language' });
    await language.focus();
    await language.selectOption('de');
    await expect(page.getByRole('combobox', { name: 'Sprache der Lektion' })).toBeFocused();
    await page.getByRole('combobox', { name: 'Sprache der Lektion' }).selectOption('en');
    expect(liveRequests).toEqual([]);
    expect(await context.cookies()).toEqual(startingCookies);
    expect(await page.evaluate(() => Reflect.get(window, 'mosaicTestStorageCalls'))).toEqual([]);
    await page.getByRole('link', { name: 'Back to the shelf' }).tap();
    await expect(link).toBeVisible();
    expect(await page.evaluate(() => [localStorage.getItem('opentaverns_name'), sessionStorage.getItem('opentaverns.test-session')])).toEqual(['Synthetic player', 'preserve']);
  });

  test('localizes direct entry and keeps skip and retry separate from completion', async ({ page }) => {
    for (const [lang, heading] of [['de', 'Lege dein erstes Mosaik'], ['vi', 'Ghép bức khảm Mosaic đầu tiên']]) {
      await page.goto(`/learn/mosaic?lang=${lang}`);
      await expect(page.locator('main')).toHaveAttribute('lang', lang!);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading!);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    await page.goto('/learn/mosaic?lang=not-a-locale');
    await expect(page.getByRole('heading', { name: 'Build your first Mosaic' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip lesson', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'You made a connection' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Try again', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Confirm placement', exact: true })).toBeDisabled();
  });
});
