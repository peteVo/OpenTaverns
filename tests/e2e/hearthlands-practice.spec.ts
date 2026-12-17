import { expect, test, type Page } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_HEARTHLANDS_PRACTICE !== '0';
const route = '/practice/hearthlands';

async function instrumentOfflinePage(page: Page, seedValue: number) {
  await page.addInitScript(seed => {
    if (location.pathname !== '/practice/hearthlands') return;
    const random = crypto.getRandomValues.bind(crypto);
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (array: Uint32Array) => {
        if (array instanceof Uint32Array && array.length === 1) {
          array[0] = seed;
          return array;
        }
        return random(array);
      },
    });
    const calls: string[] = [];
    Reflect.set(window, 'hearthlandsPracticeStorage', calls);
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      const original = Storage.prototype[method] as (...args: string[]) => unknown;
      Object.defineProperty(Storage.prototype, method, {
        configurable: true,
        value: function (this: Storage, ...args: string[]) {
          calls.push(method);
          return original.apply(this, args);
        },
      });
    }
  }, seedValue);
}

test('the ordinary shelf and direct route keep Hearthlands solo practice off', async ({ page }) => {
  test.skip(preview, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Practice Hearthlands solo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Hearthlands' })).toBeVisible();
});

test('desktop keyboard plays Hearthlands solo practice offline without storage or network writes', async ({ browser, baseURL }, info) => {
  test.skip(!preview, 'Requires VITE_HEARTHLANDS_PRACTICE=1 and OPENTAVERNS_HEARTHLANDS_PRACTICE=1.');
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const network: string[] = [];
    const errors: string[] = [];
    await instrumentOfflinePage(page, 482913);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Practice Hearthlands solo' })).toHaveAttribute('href', route + '?lang=en');
    const cookies = await context.cookies();
    page.on('request', req => {
      if (['fetch', 'xhr'].includes(req.resourceType()) || new URL(req.url()).pathname.startsWith('/api/')) network.push(req.url());
    });
    page.on('websocket', ws => network.push(ws.url()));
    page.on('pageerror', err => errors.push(err.message));

    await page.goto(route + '?lang=en');
    const shell = page.locator('.hearthlands-table');
    await expect(page.getByText('SOLO PRACTICE · OFFLINE · NOTHING IS SAVED')).toBeVisible();

    const map = page.getByRole('region', { name: 'Hearthlands board', exact: true });
    const picker = map.getByRole('combobox', { name: 'Map target', exact: true });
    const confirm = map.getByRole('button', { name: 'Confirm target', exact: true });
    await map.locator('summary').press('Enter');
    await picker.selectOption({ index: 1 });
    await confirm.press('Enter');
    await expect(picker.locator('option').nth(1)).toContainText('Link');
    await picker.selectOption({ index: 1 });
    await confirm.press('Enter');

    const draw = page.getByRole('button', { name: 'Draw production', exact: true });
    await expect(page.getByRole('heading', { name: 'Place a second Lodge and Trail' })).toBeVisible({ timeout: 10000 });
    await map.locator('summary').press('Enter');
    await expect(picker.locator('option').nth(1)).toContainText('Site');
    await picker.selectOption({ index: 1 });
    await confirm.press('Enter');
    await expect(picker.locator('option').nth(1)).toContainText('Link');
    await picker.selectOption({ index: 1 });
    await confirm.press('Enter');

    await expect(draw).toBeVisible({ timeout: 10000 });
    await draw.focus();
    await page.keyboard.press('Enter');
    await expect(draw).toHaveCount(0);

    const endTurn = page.getByRole('button', { name: /End turn/ });
    if (await endTurn.isVisible()) {
      await endTurn.focus();
      await page.keyboard.press('Enter');
    }

    const theme = page.getByRole('button', { name: 'After Hours', exact: true });
    await theme.focus();
    await page.keyboard.press('Enter');
    await expect(shell).toHaveAttribute('data-hearthlands-theme', 'after-hours');
    await page.getByRole('button', { name: 'Rules', exact: true }).press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    await page.screenshot({ path: info.outputPath('hearthlands-practice-1440.png'), fullPage: true, animations: 'disabled' });

    await page.getByRole('button', { name: 'New match', exact: true }).press('Enter');
    await expect(page.getByText(/TURN SETUP/)).toBeVisible();
    expect(await page.evaluate(() => Reflect.get(window, 'hearthlandsPracticeStorage'))).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(network).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('320px touch plays Hearthlands solo practice across DE and VI', async ({ browser, baseURL }, info) => {
  test.skip(!preview, 'Requires VITE_HEARTHLANDS_PRACTICE=1 and OPENTAVERNS_HEARTHLANDS_PRACTICE=1.');
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    await instrumentOfflinePage(page, 17);
    await page.goto(route + '?lang=de');
    await expect(page.getByText('SOLO-ÜBUNG · OFFLINE · NICHTS WIRD GESPEICHERT')).toBeVisible();

    for (const label of ['Zurück zum Regal', 'Regeln', 'Neue Partie']) {
      const box = await page.locator('.game-header').getByText(label, { exact: true }).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    const lang = page.getByRole('combobox', { name: 'Sprache', exact: true });
    await lang.selectOption('vi');
    await expect(page.getByText('LUYỆN TẬP · NGOẠI TUYẾN · KHÔNG LƯU DỮ LIỆU')).toBeVisible();

    const map = page.getByRole('region', { name: 'Hearthlands board', exact: true });
    const picker = map.getByRole('combobox', { name: 'Map target', exact: true });
    const confirm = map.getByRole('button', { name: 'Confirm target', exact: true });
    await map.locator('summary').tap();
    await picker.selectOption({ index: 1 });
    await confirm.tap();
    await expect(picker.locator('option').nth(1)).toContainText('Link');
    await picker.selectOption({ index: 1 });
    await confirm.tap();

    await expect(page.getByRole('heading', { name: 'Place a second Lodge and Trail' })).toBeVisible({ timeout: 10000 });
    await map.locator('summary').tap();
    await expect(picker.locator('option').nth(1)).toContainText('Site');
    await picker.selectOption({ index: 1 });
    await confirm.tap();
    await expect(picker.locator('option').nth(1)).toContainText('Link');
    await picker.selectOption({ index: 1 });
    await confirm.tap();

    await expect(page.getByRole('button', { name: 'Draw production', exact: true })).toBeVisible({ timeout: 10000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({ path: info.outputPath('hearthlands-practice-vi-320.png'), fullPage: true, animations: 'disabled' });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
