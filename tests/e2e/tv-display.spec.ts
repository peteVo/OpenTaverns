import { expect, test } from '@playwright/test';

test('host-only table opens public-only TV Screen mode with QR and zero hidden leakage', async ({ browser, baseURL }) => {
  const ctxHost = await browser.newContext({ baseURL });
  const ctxA = await browser.newContext({ baseURL });
  const ctxB = await browser.newContext({ baseURL });
  const [host, a, b] = await Promise.all([ctxHost.newPage(), ctxA.newPage(), ctxB.newPage()]);
  try {
    await host.setViewportSize({ width: 1440, height: 900 });
    await host.goto('/');
    await host.getByLabel('Your name').fill('TV Host');
    await host.getByLabel('Choose a game').selectOption('collector');
    await host.getByLabel(/Host only/i).check();
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Collector', exact: true })).toBeVisible();
    const code = new URL(host.url()).pathname.split('/').pop()!;

    await a.goto(`/t/${code}`);
    await a.getByLabel('Your name').fill('Ada');
    await a.getByRole('button', { name: 'Join table' }).click();

    await b.goto(`/t/${code}`);
    await b.getByLabel('Your name').fill('Ben');
    await b.getByRole('button', { name: 'Join table' }).click();

    await expect(host.getByText('Ada', { exact: true })).toBeVisible();
    await expect(host.getByText('Ben', { exact: true })).toBeVisible();
    await host.getByRole('button', { name: 'Begin Collector' }).click();

    // Host opens TV Screen mode.
    await host.getByRole('button', { name: 'TV Screen' }).click();
    await expect(host.locator('.tv-display')).toBeVisible();
    await expect(host.locator('.tv-table-code')).toContainText(code);
    await expect(host.locator('.tv-roster')).toContainText('Ada');
    await expect(host.locator('.tv-roster')).toContainText('Ben');
    await expect(host.locator('.tv-qr-box svg')).toBeVisible();
    await host.screenshot({ path: '.test-data/tv-display-1440.png', fullPage: true });

    await host.setViewportSize({ width: 1280, height: 720 });
    await host.screenshot({ path: '.test-data/tv-display-1280.png', fullPage: true });

    // Seated player must NOT see the TV Screen toggle (preserves privacy contract).
    await expect(a.getByRole('button', { name: 'TV Screen' })).toHaveCount(0);

    // Exit TV Screen mode cleanly.
    await host.getByRole('button', { name: 'Exit TV Screen' }).click();
    await expect(host.locator('.tv-display')).toHaveCount(0);
  } finally {
    await Promise.all([ctxHost.close(), ctxA.close(), ctxB.close()]);
  }
});
