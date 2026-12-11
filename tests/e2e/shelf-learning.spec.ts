import { expect, test } from '@playwright/test';

const mosaicLesson = process.env.VITE_MOSAIC_TUTORIAL === '1', mosaicSolo = process.env.VITE_MOSAIC_PRACTICE === '1';
const nightSolo = process.env.VITE_NIGHT_TRANSIT_PRACTICE === '1', blackoutLesson = process.env.VITE_BLACKOUT_TUTORIAL === '1';

test('the shelf shows only the learning modes built for a title', async ({ page }) => {
  await page.goto('/');
  const mosaic = page.locator('article[data-game="mosaic"]');
  await expect(mosaic).toBeVisible();
  for (const [label, enabled] of [['Learn Mosaic', mosaicLesson], ['Practice Mosaic solo', mosaicSolo]] as const) {
    await expect(mosaic.getByRole('link', { name: label, exact: true })).toHaveCount(enabled ? 1 : 0);
  }
  const night = page.locator('article[data-game="night-transit"]');
  await expect(night.getByText('Full pursuit as the Detectives', { exact: true })).toHaveCount(nightSolo ? 1 : 0);
  const blackout = page.locator('article[data-game="blackout"]');
  await expect(blackout.getByText('Short guided lesson', { exact: true })).toHaveCount(blackoutLesson ? 1 : 0);
  await expect(blackout.locator('a[href^="/practice/"]')).toHaveCount(0);
});

test('guests can distinguish and enter a guided lesson or complete practice match', async ({ page }, info) => {
  test.skip(!mosaicLesson || !mosaicSolo, 'Needs both independently enabled Mosaic modes');
  const locales = [
    ['en', 'Learn Mosaic', 'Practice Mosaic solo', 'Short guided lesson', 'Full match against local bots', 'Build your first Mosaic', 'Mosaic practice table'],
    ['de', 'Mosaic lernen', 'Mosaic allein üben', 'Kurze geführte Lektion', 'Ganze Partie gegen lokale Bots', 'Lege dein erstes Mosaik', 'Mosaic am Übungstisch'],
    ['vi', 'Học chơi Mosaic', 'Tập chơi Mosaic một mình', 'Bài học ngắn có hướng dẫn', 'Chơi trọn ván với máy', 'Ghép bức khảm Mosaic đầu tiên', 'Bàn tập Mosaic'],
  ] as const;
  const shelf = page.locator('article[data-game="mosaic"]');
  await page.goto('/');
  for (const [locale, learn, play, short, full, learnTitle, playTitle] of locales) {
    await page.setViewportSize({ width: locale === 'en' ? 1440 : 320, height: 800 });
    await page.locator('select.club-language').selectOption(locale);
    const lesson = shelf.getByRole('link', { name: learn, exact: true });
    const practice = shelf.getByRole('link', { name: play, exact: true });
    await expect(lesson).toHaveAccessibleDescription(short);
    await expect(practice).toHaveAccessibleDescription(full);
    await expect(shelf.getByText(short, { exact: true })).toBeVisible();
    await expect(shelf.getByText(full, { exact: true })).toBeVisible();
    await lesson.focus();
    await page.keyboard.press('Tab');
    await expect(practice).toBeFocused();
    expect((await practice.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (locale === 'vi') await shelf.screenshot({ path: info.outputPath('mosaic-learning-320-vi.png') });
    await practice.press('Enter');
    await expect(page.getByRole('heading', { name: playTitle, exact: true })).toBeVisible();
    await page.goBack();
    await lesson.click();
    await expect(page.getByRole('heading', { name: learnTitle, exact: true })).toBeVisible();
    await page.goBack();
  }
});
