import { expect, test } from '@playwright/test';

const learningDisabled = process.env.VITE_DISABLE_LEARNING === '1';
const newGamesDisabled = process.env.VITE_DISABLE_NEW_GAMES === '1' || process.env.OPENTAVERNS_DISABLE_NEW_GAMES === '1';
const on = (flag: string | undefined) => !learningDisabled && flag !== '0';

const titles = [
  { id: 'mosaic', name: 'Mosaic', practice: 'Full match against local bots' },
  { id: 'wildways', name: 'Wildways', practice: 'Full match against local bots' },
  { id: 'clockwork-couriers', name: 'Clockwork Couriers', practice: 'Full match against local bots' },
  { id: 'starloom', name: 'Starloom', practice: 'Full match against local bots' },
  { id: 'tidecall', name: 'Tidecall', practice: 'Full match against local bots' },
  { id: 'night-transit', name: 'Night Transit', practice: 'Full pursuit as the Detectives' },
  { id: 'hearthlands', name: 'Hearthlands', practice: 'Full match against local bots' },
  { id: 'saigon-grid', name: 'Saigon Grid', practice: 'Full match against local bots' },
  { id: 'werewolf', name: 'Werewolf', practice: null },
  { id: 'blackout', name: 'Blackout', lesson: 'Blackout: Seal a response', practice: 'Full match against local bots' },
  { id: 'cipher', name: 'Cipher', practice: 'Full match as the field reader' },
  { id: 'guildforge', name: 'Guildforge', practice: 'Full match against local bots' },
  { id: 'collector', name: 'Collector', practice: 'Full match against local bots' },
  { id: 'labyrinth', name: 'Labyrinth', practice: 'Full match against local bots' },
  { id: 'deepvault', name: 'Deepvault', practice: 'Full match against local bots' },
  { id: 'watchtower', name: 'Watchtower', practice: 'Full match against local bots' },
  { id: 'ink-and-ridge', name: 'Ink & Ridge', practice: 'Full match against local bots' },
  { id: 'gilded-bid', name: 'Gilded Bid', practice: 'Full match against local bots' },
  { id: 'crownlands', name: 'Crownlands', practice: 'Full match against local bots' },
  { id: 'telegraph', name: 'Telegraph', practice: 'Full match against local bots' },
  { id: 'railwright', name: 'Railwright', practice: 'Full match against local bots' },
  { id: 'millbrook', name: 'Millbrook', practice: 'Full match against local bots' },
  { id: 'marketbell', name: 'Marketbell', practice: 'Full match against local bots' },
  { id: 'ironbridge', name: 'Ironbridge', practice: 'Full match against local bots' },
  { id: 'lanterns', name: 'Lanterns', practice: 'Full match against local bots' },
  { id: 'chalice', name: 'Chalice', practice: 'Full match against local bots' },
  { id: 'scriptorium', name: 'Scriptorium', practice: 'Full match against local bots' },
  { id: 'courtyard', name: 'Courtyard', practice: 'Full match against local bots' },
  { id: 'beacon', name: 'Beacon', practice: 'Full match against local bots' },
  { id: 'compass', name: 'Compass', practice: 'Full match against local bots' },
] as const;

const envKey: Record<(typeof titles)[number]['id'], { lesson: string; practice?: string }> = {
  mosaic: { lesson: 'VITE_MOSAIC_TUTORIAL', practice: 'VITE_MOSAIC_PRACTICE' },
  wildways: { lesson: 'VITE_WILDWAYS_TUTORIAL', practice: 'VITE_WILDWAYS_PRACTICE' },
  'clockwork-couriers': { lesson: 'VITE_CLOCKWORK_TUTORIAL', practice: 'VITE_CLOCKWORK_PRACTICE' },
  starloom: { lesson: 'VITE_STARLOOM_TUTORIAL', practice: 'VITE_STARLOOM_PRACTICE' },
  tidecall: { lesson: 'VITE_TIDECALL_TUTORIAL', practice: 'VITE_TIDECALL_PRACTICE' },
  'night-transit': { lesson: 'VITE_NIGHT_TRANSIT_TUTORIAL', practice: 'VITE_NIGHT_TRANSIT_PRACTICE' },
  hearthlands: { lesson: 'VITE_HEARTHLANDS_TUTORIAL', practice: 'VITE_HEARTHLANDS_PRACTICE' },
  'saigon-grid': { lesson: 'VITE_SAIGON_GRID_TUTORIAL', practice: 'VITE_SAIGON_GRID_PRACTICE' },
  werewolf: { lesson: 'VITE_WEREWOLF_TUTORIAL' },
  blackout: { lesson: 'VITE_BLACKOUT_TUTORIAL', practice: 'VITE_BLACKOUT_PRACTICE' },
  cipher: { lesson: 'VITE_CIPHER_TUTORIAL', practice: 'VITE_CIPHER_PRACTICE' },
  guildforge: { lesson: 'VITE_GUILDFORGE_TUTORIAL', practice: 'VITE_GUILDFORGE_PRACTICE' },
  collector: { lesson: 'VITE_COLLECTOR_TUTORIAL', practice: 'VITE_COLLECTOR_PRACTICE' },
  labyrinth: { lesson: 'VITE_LABYRINTH_TUTORIAL', practice: 'VITE_LABYRINTH_PRACTICE' },
  deepvault: { lesson: 'VITE_DEEPVAULT_TUTORIAL', practice: 'VITE_DEEPVAULT_PRACTICE' },
  watchtower: { lesson: 'VITE_WATCHTOWER_TUTORIAL', practice: 'VITE_WATCHTOWER_PRACTICE' },
  'ink-and-ridge': { lesson: 'VITE_INK_AND_RIDGE_TUTORIAL', practice: 'VITE_INK_AND_RIDGE_PRACTICE' },
  'gilded-bid': { lesson: 'VITE_GILDED_BID_TUTORIAL', practice: 'VITE_GILDED_BID_PRACTICE' },
  crownlands: { lesson: 'VITE_CROWNLANDS_TUTORIAL', practice: 'VITE_CROWNLANDS_PRACTICE' },
  telegraph: { lesson: 'VITE_TELEGRAPH_TUTORIAL', practice: 'VITE_TELEGRAPH_PRACTICE' },
  railwright: { lesson: 'VITE_RAILWRIGHT_TUTORIAL', practice: 'VITE_RAILWRIGHT_PRACTICE' },
  millbrook: { lesson: 'VITE_MILLBROOK_TUTORIAL', practice: 'VITE_MILLBROOK_PRACTICE' },
  marketbell: { lesson: 'VITE_MARKETBELL_TUTORIAL', practice: 'VITE_MARKETBELL_PRACTICE' },
  ironbridge: { lesson: 'VITE_IRONBRIDGE_TUTORIAL', practice: 'VITE_IRONBRIDGE_PRACTICE' },
  lanterns: { lesson: 'VITE_LANTERNS_TUTORIAL', practice: 'VITE_LANTERNS_PRACTICE' },
  chalice: { lesson: 'VITE_CHALICE_TUTORIAL', practice: 'VITE_CHALICE_PRACTICE' },
  scriptorium: { lesson: 'VITE_SCRIPTORIUM_TUTORIAL', practice: 'VITE_SCRIPTORIUM_PRACTICE' },
  courtyard: { lesson: 'VITE_COURTYARD_TUTORIAL', practice: 'VITE_COURTYARD_PRACTICE' },
  beacon: { lesson: 'VITE_BEACON_TUTORIAL', practice: 'VITE_BEACON_PRACTICE' },
  compass: { lesson: 'VITE_COMPASS_TUTORIAL', practice: 'VITE_COMPASS_PRACTICE' },
};

test('the shelf shows the 30 lessons, 29 solo practice modes, and Werewolf limitation (and hides them when disabled)', async ({ page }, info) => {
  if (learningDisabled) {
    await page.goto('/');
    await expect(page.locator('a[href^="/learn/"]')).toHaveCount(0);
    await expect(page.locator('a[href^="/practice/"]')).toHaveCount(0);
    for (const path of ['/learn/mosaic', '/practice/mosaic', '/practice/werewolf']) {
      await page.goto(path);
      await expect(page.getByRole('button', { name: 'Choose Mosaic', exact: true })).toBeVisible();
    }
    return;
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  for (const title of titles) {
    if (newGamesDisabled && (title.id === 'cipher' || title.id === 'guildforge')) continue;
    const card = page.locator(`article[data-game="${title.id}"]`);
    await expect(card).toBeVisible();
    const keys = envKey[title.id];
    const lessonEnabled = on(process.env[keys.lesson]);
    const lessonLabel = 'lesson' in title ? title.lesson : `Learn ${title.name}`;
    const lessonLink = card.getByRole('link', { name: lessonLabel, exact: true });
    await expect(lessonLink).toHaveCount(lessonEnabled ? 1 : 0);
    if (lessonEnabled) {
      await expect(lessonLink).toHaveAttribute('href', `/learn/${title.id}?lang=en`);
      await expect(lessonLink).toHaveAccessibleDescription('Short guided lesson');
    }
    if (title.practice && keys.practice) {
      const soloEnabled = on(process.env[keys.practice]);
      const soloLink = card.getByRole('link', { name: `Practice ${title.name} solo`, exact: true });
      await expect(soloLink).toHaveCount(soloEnabled ? 1 : 0);
      if (soloEnabled) {
        await expect(soloLink).toHaveAttribute('href', `/practice/${title.id}?lang=en`);
        await expect(soloLink).toHaveAccessibleDescription(title.practice);
      }
    }
  }
  const werewolf = page.locator('article[data-game="werewolf"]');
  await expect(werewolf.locator('a[href^="/practice/"]')).toHaveCount(0);
  await expect(werewolf.locator('.edition-learning-note')).toContainText('No solo practice');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('shelf-learning-1440-daylight.png'), fullPage: true });
});

test('guests can distinguish and enter a guided lesson or complete practice match across EN/DE/VI', async ({ page }, info) => {
  const mosaicLesson = on(process.env.VITE_MOSAIC_TUTORIAL);
  const mosaicSolo = on(process.env.VITE_MOSAIC_PRACTICE);
  test.skip(!mosaicLesson || !mosaicSolo, 'Needs both Mosaic learning modes enabled');
  const locales = [
    ['en', 'Learn Mosaic', 'Practice Mosaic solo', 'Short guided lesson', 'Full match against local bots', 'Build your first Mosaic', 'Mosaic practice table', 'No solo practice'],
    ['de', 'Mosaic lernen', 'Mosaic allein üben', 'Kurze geführte Lektion', 'Ganze Partie gegen lokale Bots', 'Lege dein erstes Mosaik', 'Mosaic am Übungstisch', 'Keine Soloübung'],
    ['vi', 'Học chơi Mosaic', 'Tập chơi Mosaic một mình', 'Bài học ngắn có hướng dẫn', 'Chơi trọn ván với máy', 'Ghép bức khảm Mosaic đầu tiên', 'Bàn tập Mosaic', 'Chưa có tập chơi một mình'],
  ] as const;
  const shelf = page.locator('article[data-game="mosaic"]');
  const werewolfNote = page.locator('article[data-game="werewolf"] .edition-learning-note');
  await page.goto('/');
  for (const [locale, learn, play, short, full, learnTitle, playTitle, wolfNote] of locales) {
    await page.setViewportSize({ width: locale === 'en' ? 1440 : 320, height: 800 });
    await page.locator('select.club-language').selectOption(locale);
    const lesson = shelf.getByRole('link', { name: learn, exact: true });
    const practice = shelf.getByRole('link', { name: play, exact: true });
    await expect(lesson).toHaveAccessibleDescription(short);
    await expect(practice).toHaveAccessibleDescription(full);
    await expect(shelf.getByText(short, { exact: true })).toBeVisible();
    await expect(shelf.getByText(full, { exact: true })).toBeVisible();
    await expect(werewolfNote).toContainText(wolfNote);
    await lesson.focus();
    await page.keyboard.press('Tab');
    await expect(practice).toBeFocused();
    expect((await practice.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (locale === 'vi') {
      await page.locator('button.club-theme').click();
      await page.screenshot({ path: info.outputPath('shelf-learning-320-afterhours.png'), fullPage: true });
      await page.locator('button.club-theme').click();
    }
    await practice.press('Enter');
    await expect(page.getByRole('heading', { name: playTitle, exact: true })).toBeVisible();
    await page.goBack();
    await lesson.click();
    await expect(page.getByRole('heading', { name: learnTitle, exact: true })).toBeVisible();
    await page.goBack();
  }
});

test('Werewolf direct practice route explains the limitation across EN/DE/VI without network or storage', async ({ browser, baseURL }, info) => {
  test.skip(learningDisabled, 'Learning disabled');
  const cases = [
    { locale: 'en', width: 320, heading: 'Werewolf solo practice is unavailable', learn: 'Learn Werewolf', shelf: 'Back to game shelf' },
    { locale: 'de', width: 320, heading: 'Keine Werwolf-Soloübung verfügbar', learn: 'Werwolf lernen', shelf: 'Zurück zum Spieleregal' },
    { locale: 'vi', width: 1440, heading: 'Không có chế độ tập chơi Ma Sói một mình', learn: 'Học chơi Ma Sói', shelf: 'Quay lại kệ trò chơi' },
  ] as const;

  for (const item of cases) {
    const context = await browser.newContext({ baseURL, viewport: { width: item.width, height: 760 } });
    try {
      const page = await context.newPage();
      const network: string[] = [];
      page.on('request', req => {
        if (['fetch', 'xhr'].includes(req.resourceType()) || new URL(req.url()).pathname.startsWith('/api/')) network.push(req.url());
      });
      page.on('websocket', ws => network.push(ws.url()));
      await page.addInitScript(() => {
        const calls: string[] = [];
        Reflect.set(window, 'wolfNoticeStorage', calls);
        for (const method of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
          const base = Storage.prototype[method] as (...args: string[]) => unknown;
          Object.defineProperty(Storage.prototype, method, {
            configurable: true,
            value: function (this: Storage, ...args: string[]) {
              calls.push(method);
              return base.apply(this, args);
            },
          });
        }
      });
      const cookiesBefore = await context.cookies();
      await page.goto(`/practice/werewolf?lang=${item.locale}`);
      await expect(page.getByRole('heading', { name: item.heading, exact: true })).toBeVisible();
      const learnLink = page.getByRole('link', { name: item.learn, exact: true });
      const shelfLink = page.getByRole('link', { name: item.shelf, exact: true });
      await expect(learnLink).toHaveAttribute('href', `/learn/werewolf?lang=${item.locale}`);
      await expect(shelfLink).toHaveAttribute('href', '/');
      expect((await learnLink.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await shelfLink.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(network).toEqual([]);
      expect(await context.cookies()).toEqual(cookiesBefore);
      expect(await page.evaluate(() => Reflect.get(window, 'wolfNoticeStorage'))).toEqual([]);
      if (item.locale === 'en') {
        await page.screenshot({ path: info.outputPath('werewolf-practice-unavailable-320.png'), fullPage: true });
      }
    } finally {
      await context.close();
    }
  }
});
