import { test, expect } from '@playwright/test';
import { gameCatalog, releasedGameIds } from '@opentaverns/game-catalog';
import { mkdirSync } from 'node:fs';

test('home Rules keep readable controls from the entry panel and game shelf', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByPlaceholder('What should friends call you?').fill('Rules reader');
    for (const game of releasedGameIds) {
      await page.getByLabel('Choose a game').selectOption(game);
      for (const trigger of [page.locator('.entry-game-note > button'), page.getByRole('button', { name: `How to play ${gameCatalog[game].name}`, exact: true })]) {
        await trigger.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const contrast = await dialog.locator('nav button:visible, nav select:visible, .ot-rules-head button, .ot-rules-top').evaluateAll(buttons => {
          const luminance = (color: string) => {
            const rgb = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(value => {
              const channel = value / 255;
              return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
            });
            return rgb[0]! * .2126 + rgb[1]! * .7152 + rgb[2]! * .0722;
          };
          return buttons.map(button => {
            let surface: Element | null = button;
            while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') surface = surface.parentElement;
            const foreground = luminance(getComputedStyle(button).color);
            const background = luminance(getComputedStyle(surface!).backgroundColor);
            return { text: button.textContent, ratio: (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05) };
          });
        });
        for (const control of contrast) expect(control.ratio, `${game} ${width}px: ${control.text}`).toBeGreaterThanOrEqual(4.5);
        const picker = dialog.getByRole('combobox', { name: 'Rules sections', exact: true });
        if (width === 390) {
          const [section] = await picker.selectOption({ index: 1 });
          await expect(picker).toHaveValue(section!);
          await expect(dialog.locator(`#rules-${section}`)).toBeInViewport();
        } else {
          const section = dialog.locator('nav button').nth(1);
          await section.click();
          await expect(section).toHaveAttribute('aria-current', 'location');
        }
        if (game === 'blackout' && await trigger.getAttribute('class') !== 'edition-rules') {
          await page.screenshot({ path: `test-results/home-blackout-rules-${width}.png` });
        }
        await dialog.getByRole('button', { name: 'Close rules' }).click();
        await expect(trigger).toBeFocused();
        expect(new URL(page.url()).pathname).toBe('/');
      }
    }
    await expect(page.getByPlaceholder('What should friends call you?')).toHaveValue('Rules reader');
  }
});

test('phone touch supports invitation joining and Rules focus return', async ({ browser }) => {
  const host = await browser.newContext();
  const friend = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const hostPage = await host.newPage();
  const phone = await friend.newPage();
  try {
    await hostPage.goto('/');
    await hostPage.getByPlaceholder('What should friends call you?').fill('Nguyễn Huệ');
    await hostPage.getByRole('button', { name: /Create a table/ }).click();
    await expect(hostPage.locator('main.club-lobby')).toBeVisible();
    await phone.goto(hostPage.url());
    await phone.getByPlaceholder('What should friends call you?').fill('Gemeinsamer Spieleabend');
    await phone.getByRole('button', { name: /Join table/ }).tap();
    await expect(phone.locator('main.club-lobby')).toBeVisible();
    await expect(hostPage.getByText('Gemeinsamer Spieleabend', { exact: true })).toBeVisible();
    const rules = phone.getByRole('button', { name: 'Rules', exact: true });
    await rules.tap();
    const dialog = phone.getByRole('dialog', { name: 'Hearthlands field notes rules' });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate(el => Math.round(el.getBoundingClientRect().width))).toBe(360);
    await phone.getByRole('button', { name: 'Close rules' }).tap();
    await expect(dialog).not.toBeVisible();
    await expect(rules).toBeFocused();
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  } finally { await host.close(); await friend.close(); }
});

test('Rules remain usable in phone landscape with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'How to play', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Hearthlands field notes rules' });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(360);
  const navigation = page.getByRole('navigation', { name: 'Rules sections' });
  const last = navigation.getByRole('button').last();
  await last.click();
  await expect(last).toHaveAttribute('aria-current','location');
  await expect(page.getByRole('button', { name: 'Close rules' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('shared lobby keeps invitation and setup usable across widths, themes, and languages', async ({ page }) => {
  const directory = '.test-data/m02-shared-lobby';
  mkdirSync(directory, { recursive: true });
  const created = await page.request.post('/api/tables', { data: { name: 'Nguyễn Huệ', gameId: 'night-transit', hostOnly: true } });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto(`/t/${code}`);
  const lobby = page.locator('main.club-lobby');
  await expect(lobby.getByRole('heading', { name: 'Night Transit', exact: true })).toBeVisible();
  await expect(lobby.getByText('Hosting only', { exact: true })).toBeVisible();
  await expect(lobby.getByRole('button', { name: 'Begin pursuit' })).toBeDisabled();
  await lobby.getByRole('button', { name: 'Add a bot' }).click();
  await lobby.getByRole('button', { name: 'Add a bot' }).click();
  await expect(lobby.getByRole('button', { name: 'Begin pursuit' })).toBeEnabled();
  await lobby.getByLabel('Shadow seat', { exact: true }).selectOption('1');
  await expect(lobby.getByLabel('Shadow seat', { exact: true })).toHaveValue('1');
  await expect(lobby.getByRole('button', { name: 'Begin pursuit' })).toBeEnabled();
  await lobby.locator('.club-invite-scan > summary').press('Enter');
  await expect(lobby.locator('.club-invite-scan svg')).toBeVisible();
  await lobby.locator('.club-invite-scan > summary').press('Enter');

  for (const [locale, width, theme, heading] of [
    ['en', 1440, 'daylight', 'Invite players'],
    ['de', 390, 'daylight', 'Mitspielende einladen'],
    ['vi', 360, 'after-hours', 'Mời người chơi'],
    ['vi', 320, 'after-hours', 'Mời người chơi'],
  ] as const) {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 780 });
    await lobby.locator('.club-language').selectOption(locale);
    if (await lobby.getAttribute('data-theme') !== theme) await lobby.locator('.club-theme').click();
    await expect(lobby).toHaveAttribute('lang', locale);
    await expect(lobby.getByRole('heading', { name: heading })).toBeInViewport();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const contrasts = await lobby.evaluate(element => {
      const style = getComputedStyle(element);
      const luminance = (token: string) => {
        const hex = style.getPropertyValue(`--club-${token}`).trim().slice(1);
        const channels = hex.match(/.{2}/g)!.map(byte => {
          const value = Number.parseInt(byte, 16) / 255;
          return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
        });
        return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722;
      };
      return [['ink', 'paper', 4.5], ['muted', 'counter', 4.5], ['ink', 'field', 4.5], ['accent', 'paper', 4.5],
        ['on-accent', 'accent', 4.5], ['focus', 'counter', 3], ['control-line', 'counter', 3]].map(([front, back, minimum]) => {
        const values = [luminance(String(front)), luminance(String(back))];
        return { front, back, minimum: Number(minimum), ratio: (Math.max(...values) + .05) / (Math.min(...values) + .05) };
      });
    });
    for (const { front, back, minimum, ratio } of contrasts) expect(ratio, `${theme} ${front}/${back}`).toBeGreaterThanOrEqual(minimum);
    await page.screenshot({ path: `${directory}/lobby-${locale}-${theme}-${width}.png`, fullPage: true, animations: 'disabled' });
  }

  const rules = lobby.getByRole('button', { name: 'Luật chơi', exact: true });
  await rules.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('background-color', 'rgb(41, 41, 35)');
  await page.screenshot({ path: `${directory}/rules-vi-after-hours-320.png`, animations: 'disabled' });
  const picker = dialog.getByRole('combobox', { name: 'Các mục luật chơi', exact: true });
  await expect(picker).toBeVisible();
  const last = await picker.locator('option').last().getAttribute('value');
  await picker.selectOption(last!);
  await expect(picker).toHaveValue(last!);
  await expect(dialog.locator(`#rules-${last} > h3`)).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(rules).toBeFocused();
  await lobby.getByRole('link', { name: 'OpenTaverns' }).click();
  await expect(page.getByRole('heading', { name: 'Kệ trò chơi', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'After Hours' })).toHaveAttribute('aria-pressed', 'true');
});
