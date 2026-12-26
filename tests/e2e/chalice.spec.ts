import { expect, test } from '@playwright/test';

test('Chalice runs live 3p multiplayer with bots, hidden coasters, lesson, and practice', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL });
  const ctxB = await browser.newContext({ baseURL });
  const [host, guest] = await Promise.all([ctx.newPage(), ctxB.newPage()]);
  try {
    await host.setViewportSize({ width: 1440, height: 960 });
    await host.goto('/');
    await host.getByLabel('Your name').fill('Ada');
    await host.getByLabel('Choose a game').selectOption('chalice');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Chalice', exact: true })).toBeVisible();
    const code = new URL(host.url()).pathname.split('/').pop()!;
    await guest.goto(`/t/${code}`);
    await guest.getByLabel('Your name').fill('Ben');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await host.getByRole('button', { name: 'Add a bot' }).click();
    await host.getByRole('button', { name: 'Begin Chalice' }).click();

    await expect(host.getByRole('heading', { name: 'Chalice', exact: true })).toBeVisible();
    await host.getByRole('region', { name: 'Your secret coasters' }).getByRole('button').first().click();
    await host.screenshot({ path: '.test-data/chalice-1440.png', fullPage: true });
    await expect(guest.getByRole('region', { name: 'Table stacks' })).toContainText('?');

    await guest.setViewportSize({ width: 320, height: 740 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({ path: '.test-data/chalice-320.png', fullPage: true });

    await host.goto('/learn/chalice');
    await expect(host.getByRole('heading', { name: 'Learn Chalice' })).toBeVisible();
    await host.getByRole('region', { name: 'Your secret coasters' }).getByRole('button').first().click();
    await expect(host.getByText(/Lesson complete/)).toBeVisible();

    await host.goto('/practice/chalice');
    await expect(host.getByRole('heading', { name: 'Chalice solo practice' })).toBeVisible();
  } finally {
    await Promise.all([ctx.close(), ctxB.close()]);
  }
});
