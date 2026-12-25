import { expect, test } from '@playwright/test';

test('lobby shows open QR and URL, supports seat kick, bot difficulty, and game switching', async ({ browser, baseURL }) => {
  const ctxHost = await browser.newContext({ baseURL });
  const ctxGuest = await browser.newContext({ baseURL });
  const ctxIdle = await browser.newContext({ baseURL });
  const [host, guest, idle] = await Promise.all([ctxHost.newPage(), ctxGuest.newPage(), ctxIdle.newPage()]);
  try {
    await host.setViewportSize({ width: 1440, height: 1000 });
    await host.goto('/');
    await host.getByLabel('Your name').fill('Ada');
    await host.getByLabel('Choose a game').selectOption('hearthlands');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Hearthlands', exact: true })).toBeVisible();
    const code = new URL(host.url()).pathname.split('/').pop()!;

    // QR code is open by default with a visible invite URL.
    await expect(host.locator('.club-invite-scan')).toHaveAttribute('open', '');
    await expect(host.locator('.club-invite-url')).toContainText(`/t/${code}`);

    // Guest and idle player join.
    await guest.goto(`/t/${code}`);
    await guest.getByLabel('Your name').fill('Ben');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await expect(guest.getByRole('heading', { name: 'Hearthlands', exact: true })).toBeVisible();

    await idle.goto(`/t/${code}`);
    await idle.getByLabel('Your name').fill('Carl');
    await idle.getByRole('button', { name: 'Join table' }).click();
    await expect(host.getByText('Carl', { exact: true })).toBeVisible();

    // Host sets bot difficulty to Casual and adds a bot.
    await host.getByLabel('Bot difficulty').selectOption('casual');
    await host.getByRole('button', { name: 'Add a bot' }).click();
    await expect(host.getByText('Wayfarer 1', { exact: true })).toBeVisible();

    // Capture 1440px and 320px lobby screenshots.
    await host.screenshot({ path: '.test-data/lobby-flow-1440.png', fullPage: true });
    await guest.setViewportSize({ width: 320, height: 740 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({ path: '.test-data/lobby-flow-320.png', fullPage: true });

    // Host removes the idle seat cleanly before start.
    await host.getByRole('button', { name: 'Remove Carl' }).click();
    await expect(host.getByText('Carl', { exact: true })).toHaveCount(0);

    // Host switches game in lobby; connected guest follows automatically on the same URL.
    await host.getByLabel('Switch game').selectOption('lanterns');
    await host.getByRole('button', { name: 'Switch', exact: true }).click();
    await expect(host.getByRole('heading', { name: 'Lanterns', exact: true })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'Lanterns', exact: true })).toBeVisible();
    expect(new URL(guest.url()).pathname).toBe(`/t/${code}`);
  } finally {
    await Promise.all([ctxHost.close(), ctxGuest.close(), ctxIdle.close()]);
  }
});
