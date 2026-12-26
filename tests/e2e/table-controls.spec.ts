import { expect, test } from '@playwright/test';

test('supports lobby presets, pause/resume, nudge, seat-bot handoff, and table reactions', async ({ browser, baseURL }) => {
  const ctxHost = await browser.newContext({ baseURL });
  const ctxGuest = await browser.newContext({ baseURL });
  const [host, guest] = await Promise.all([ctxHost.newPage(), ctxGuest.newPage()]);
  try {
    await host.setViewportSize({ width: 1440, height: 1000 });
    await host.goto('/');
    await host.getByLabel('Your name').fill('Ada');
    await host.getByLabel('Choose a game').selectOption('collector');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Collector', exact: true })).toBeVisible();
    const code = new URL(host.url()).pathname.split('/').pop()!;

    // Select a curated lobby preset.
    const quickBtn = host.getByRole('button', { name: 'Quick Gallery' });
    await expect(quickBtn).toBeVisible();
    await quickBtn.click();
    await expect(quickBtn).toHaveAttribute('aria-pressed', 'true');

    // Guest joins and sees the selected preset.
    await guest.goto(`/t/${code}`);
    await guest.getByLabel('Your name').fill('Ben');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await expect(guest.getByRole('button', { name: 'Quick Gallery' })).toHaveAttribute('aria-pressed', 'true');

    await host.screenshot({ path: '.test-data/table-controls-lobby-1440.png', fullPage: true });

    // Start the match.
    await host.getByRole('button', { name: 'Begin Collector' }).click();
    await expect(host.locator('.club-table-bar')).toBeVisible();
    await expect(guest.locator('.club-table-bar')).toBeVisible();

    // Reaction chip appears on both screens without free-text chat.
    await guest.getByRole('button', { name: 'Nice move' }).click();
    await expect(host.locator('.club-reaction-strip')).toContainText('Ben: Nice move');
    await expect(guest.locator('.club-reaction-strip')).toContainText('Ben: Nice move');

    // Rate limit rejects immediate duplicate reaction from same actor.
    const reactSpam = await guest.request.post(`/api/tables/${code}/react`, { data: { kind: 'gg' } });
    expect(reactSpam.status()).toBe(429);

    // Pause blocks state change and shows banner on both screens.
    await host.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(host.locator('.club-pause-banner')).toBeVisible();
    await expect(guest.locator('.club-pause-banner')).toBeVisible();
    await host.getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(host.locator('.club-pause-banner')).toHaveCount(0);

    // Nudge works once and is rate-limited for 10s.
    await host.getByRole('button', { name: 'Nudge turn' }).click();
    const nudgeSpam = await host.request.post(`/api/tables/${code}/nudge`, { data: {} });
    expect(nudgeSpam.status()).toBe(429);

    // Host hands guest seat to a bot and returns control.
    await host.locator('.club-seat-bot-menu summary').click();
    await host.getByRole('button', { name: 'Bot plays Ben' }).click();
    await expect(host.getByRole('button', { name: 'Return Ben' })).toBeVisible();
    await host.getByRole('button', { name: 'Return Ben' }).click();
    await expect(host.getByRole('button', { name: 'Bot plays Ben' })).toBeVisible();
    await host.locator('.club-seat-bot-menu summary').click();
    await expect(guest.locator('.club-table-bar')).toBeVisible();

    await host.screenshot({ path: '.test-data/table-controls-match-1440.png', fullPage: true });
    await guest.setViewportSize({ width: 320, height: 740 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({ path: '.test-data/table-controls-match-320.png', fullPage: true });
  } finally {
    await Promise.all([ctxHost.close(), ctxGuest.close()]);
  }
});
