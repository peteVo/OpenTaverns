import { expect, test } from '@playwright/test';

test('Scriptorium runs live 2p deck-builder with market, lesson, and practice', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL });
  const ctxB = await browser.newContext({ baseURL });
  const [host, guest] = await Promise.all([ctx.newPage(), ctxB.newPage()]);
  try {
    await host.setViewportSize({ width: 1440, height: 960 });
    await host.goto('/');
    await host.getByLabel('Your name').fill('Ada');
    await host.getByLabel('Choose a game').selectOption('scriptorium');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Scriptorium', exact: true })).toBeVisible();
    const code = new URL(host.url()).pathname.split('/').pop()!;
    await guest.goto(`/t/${code}`);
    await guest.getByLabel('Your name').fill('Ben');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await host.getByRole('button', { name: 'Begin Scriptorium' }).click();

    await expect(host.getByRole('heading', { name: 'Scriptorium', exact: true })).toBeVisible();
    await host.getByRole('button', { name: 'Play all coin' }).click();
    await host.screenshot({ path: '.test-data/scriptorium-1440.png', fullPage: true });
    await guest.setViewportSize({ width: 320, height: 740 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({ path: '.test-data/scriptorium-320.png', fullPage: true });

    await host.goto('/learn/scriptorium');
    await expect(host.getByRole('heading', { name: 'Learn Scriptorium' })).toBeVisible();
    await host.getByRole('button', { name: 'Play all coin' }).click();
    await expect(host.getByText(/Lesson complete/)).toBeVisible();

    await host.goto('/practice/scriptorium');
    await expect(host.getByRole('heading', { name: 'Scriptorium solo practice' })).toBeVisible();
  } finally {
    await Promise.all([ctx.close(), ctxB.close()]);
  }
});
