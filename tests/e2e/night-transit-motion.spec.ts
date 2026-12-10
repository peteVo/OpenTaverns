import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, reducedMotion: 'reduce' });

test('Night Transit map and route previews remain usable without motion on a phone', async ({ page }) => {
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS, 'Uses an isolated development table.');
  await page.goto('/');
  const response = await page.request.post('/api/tables', {
    data: { name: 'Shadow', gameId: 'night-transit', scenario: 'SHADOW_TURN', seed: 42, nightTransitSettings: { shadowSeat: 0, assistance: true } },
  });
  expect(response.ok()).toBe(true);
  const { code } = await response.json();
  await page.goto(`/t/${code}`);

  const map = page.locator('.nt-map');
  const zoom = map.locator('output');
  await map.getByRole('button', { name: 'Fit city', exact: true }).tap();
  await expect(zoom).toHaveText('100%');
  await map.getByRole('button', { name: 'Zoom in', exact: true }).tap();
  await expect(zoom).toHaveText('130%');
  await page.getByRole('button', { name: 'Center your position', exact: true }).tap();
  await expect(zoom).toHaveText('240%');
  await map.getByRole('button', { name: 'Fit city', exact: true }).tap();
  await expect(zoom).toHaveText('100%');

  await page.getByRole('checkbox', { name: 'Double Move', exact: true }).check();
  await page.locator('.nt-legal-routes button').first().tap();
  await page.locator('.nt-legal-routes button').first().tap();
  const preview = map.locator('.nt-preview-route');
  await expect(preview).toBeVisible();
  expect((await preview.getAttribute('points'))?.trim().split(/\s+/)).toHaveLength(3);
  await expect(preview).toHaveCSS('animation-name', 'none');
  await expect(preview).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('.nt-route-preview > div')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Confirm both moves', exact: true })).toBeEnabled();
  const room = await (await page.request.get(`/api/tables/${code}`)).json();
  expect(room.game.step).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Night Transit sightings stay visible without replaying the pulse under reduced motion', async ({ page }) => {
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS, 'Uses an isolated development table.');
  await page.goto('/');
  const response = await page.request.post('/api/tables', {
    data: { name: 'Detective', gameId: 'night-transit', scenario: 'DOUBLE_REVEAL', seed: 42, nightTransitSettings: { shadowSeat: 1, assistance: true } },
  });
  expect(response.ok()).toBe(true);
  const { code } = await response.json();
  await page.goto(`/t/${code}`);
  const room = await (await page.request.get(`/api/tables/${code}`)).json();
  expect(room.game.step).toBe(4);
  expect(room.game.shadowLocation).toBeNull();
  const sighting = room.game.events.find((event: { type: string; step: number }) => event.type === 'SHADOW' && event.step === 3)?.sighting;
  expect(sighting).toBeGreaterThan(0);

  const marker = page.locator(`.nt-map [data-station="${sighting}"] .nt-last-known`);
  const clue = page.locator('.nt-clue-sighting.nt-clue-used');
  await expect(marker).toBeVisible();
  await expect(clue).toHaveAccessibleName(new RegExp(`Step 3:.*\\b${sighting}\\b`));
  await expect(page.locator('.nt-map .nt-shadow-marker, .nt-map .nt-preview-route')).toHaveCount(0);
  for (const signal of [marker, clue]) await expect(signal).toHaveCSS('animation-name', 'none');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const signal of [marker, clue]) await expect(signal).toHaveCSS('animation-name', 'nt-sighting');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const signal of [marker, clue]) await expect(signal).toHaveCSS('animation-name', 'none');
  await expect(marker).toBeVisible();
});
