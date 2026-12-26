import { expect, test } from '@playwright/test';

const pwaEnabled = process.env.VITE_DISABLE_PWA_SHELL !== '1' && process.env.VITE_PWA_SHELL !== '0';

test('masthead navigation connects Shelf, Game Night, and Archive cleanly across breakpoints, themes, languages, and reduced motion', async ({ browser, baseURL, browserName }, info) => {
  test.setTimeout(90000);
  const mobile = browserName !== 'firefox' ? { isMobile: true } : {};

  // 1. Desktop 1440px Daylight EN + PWA tray contrast check.
  const desktopCtx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 } });
  const desktop = await desktopCtx.newPage();
  try {
    await desktop.goto('/');
    await expect(desktop.getByRole('link', { name: 'Game shelf', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(desktop.getByRole('link', { name: 'Game Night', exact: true })).toBeVisible();
    await expect(desktop.getByRole('link', { name: 'Archive', exact: true })).toBeVisible();
    expect(await desktop.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    if (pwaEnabled) {
      const tray = desktop.locator('.pwa-shelf-tools');
      await expect(tray).toBeVisible();
      await expect(tray).toHaveAttribute('data-theme', 'daylight');
      const box = await tray.locator('summary').boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await desktop.screenshot({ path: info.outputPath('club-shelf-pwa-1440-daylight.png'), fullPage: true });

    // Keyboard tab through top navigation onto Game Night -> Archive -> Shelf.
    await desktop.getByRole('link', { name: 'Game Night', exact: true }).focus();
    await desktop.keyboard.press('Enter');
    await expect(desktop.getByRole('heading', { name: 'Game Night', exact: true })).toBeVisible();
    await expect(desktop.getByRole('link', { name: 'Game Night', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(desktop.locator('.pwa-shelf-tools')).toHaveCount(0);

    await desktop.getByRole('link', { name: 'Archive', exact: true }).click();
    await expect(desktop.getByRole('heading', { name: 'Club Archive', exact: true })).toBeVisible();
    await expect(desktop.getByRole('link', { name: 'Archive', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(desktop.locator('.pwa-shelf-tools')).toHaveCount(0);
  } finally {
    await desktopCtx.close();
  }

  // 2. 390px After Hours German + reduced motion on Shelf & PWA tray.
  const phone390Ctx = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    ...mobile,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const phone390 = await phone390Ctx.newPage();
  try {
    await phone390.goto('/');
    await phone390.getByRole('combobox', { name: 'Language', exact: true }).selectOption('de');
    await phone390.getByRole('button', { name: 'After Hours', exact: true }).tap();
    await expect(phone390.getByRole('link', { name: 'Spieleabend', exact: true })).toBeVisible();
    await expect(phone390.getByRole('link', { name: 'Archiv', exact: true })).toBeVisible();
    if (pwaEnabled) {
      const tray = phone390.locator('.pwa-shelf-tools');
      await expect(tray).toHaveAttribute('data-theme', 'after-hours');
      await tray.locator('summary').tap();
      await expect(tray.getByText('Für Live-Spiele brauchst du eine Internetverbindung.')).toBeVisible();
    }
    expect(await phone390.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await phone390.screenshot({ path: info.outputPath('club-shelf-pwa-390-afterhours-de.png'), fullPage: true });
  } finally {
    await phone390Ctx.close();
  }

  // 3. 320px Vietnamese Shelf + 360px After Hours Game Night zero-overflow & target sizes.
  const phone320Ctx = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 760 },
    ...mobile,
    hasTouch: true,
  });
  const phone320 = await phone320Ctx.newPage();
  try {
    await phone320.goto('/');
    await phone320.getByRole('combobox', { name: 'Language', exact: true }).selectOption('vi');
    await expect(phone320.getByRole('link', { name: 'Đêm trò chơi', exact: true })).toBeVisible();
    await expect(phone320.getByRole('link', { name: 'Kho lưu trữ', exact: true })).toBeVisible();
    const linkBox = await phone320.getByRole('link', { name: 'Kho lưu trữ', exact: true }).boundingBox();
    expect(linkBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await phone320.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await phone320.screenshot({ path: info.outputPath('club-shelf-pwa-320-vi.png'), fullPage: true });
    await phone320.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('fr');
    await expect(phone320.getByRole('link', { name: 'Soirée jeux', exact: true })).toBeVisible();
    await expect(phone320.getByRole('link', { name: 'Archives', exact: true })).toBeVisible();
    expect(await phone320.evaluate(() => document.documentElement.lang)).toBe('fr');
    expect(await phone320.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    // Open a French rulebook lazily from the shelf.
    await phone320.getByRole('button', { name: 'Règles du jeu Watchtower', exact: true }).click();
    await expect(phone320.getByText(/Défense coopérative pure/)).toBeVisible();
    await phone320.getByRole('button', { name: 'Fermer règles', exact: true }).click();
    // Switch to 5th locale (Spanish).
    await phone320.getByRole('combobox', { name: 'Langue', exact: true }).selectOption('es');
    await expect(phone320.getByRole('link', { name: 'Noche de juegos', exact: true })).toBeVisible();
    await expect(phone320.getByRole('link', { name: 'Archivo', exact: true })).toBeVisible();
    expect(await phone320.evaluate(() => document.documentElement.lang)).toBe('es');
    expect(await phone320.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    // Open a Spanish rulebook lazily from the shelf.
    await phone320.getByRole('button', { name: 'Reglas del juego Watchtower', exact: true }).click();
    await expect(phone320.getByText(/Defensa cooperativa pura/)).toBeVisible();
    await phone320.getByRole('button', { name: 'Cerrar reglas', exact: true }).click();
  } finally {
    await phone320Ctx.close();
  }

  const phone360Ctx = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 800 },
    ...mobile,
    hasTouch: true,
  });
  const phone360 = await phone360Ctx.newPage();
  try {
    await phone360.goto('/game-night');
    await phone360.getByRole('button', { name: 'After Hours', exact: true }).tap();
    await expect(phone360.locator('header').getByRole('link', { name: 'Game shelf', exact: true })).toBeVisible();
    await expect(phone360.getByRole('link', { name: 'Archive', exact: true })).toBeVisible();
    expect(await phone360.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await phone360.screenshot({ path: info.outputPath('club-gamenight-360-afterhours.png'), fullPage: true });
  } finally {
    await phone360Ctx.close();
  }
});
