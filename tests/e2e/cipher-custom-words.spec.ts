import { expect, test } from '@playwright/test';

const customList = Array.from({ length: 26 }, (_, i) => `Customword${i + 1}`);

test('host configures a custom Cipher word pack in the lobby and starts with those words', async ({ browser, baseURL }) => {
  const ctxHost = await browser.newContext({ baseURL });
  const ctxBots = await browser.newContext({ baseURL });
  const host = await ctxHost.newPage();
  try {
    await host.goto('/');
    await host.getByLabel('Your name').fill('Ada');
    await host.getByLabel('Choose a game').selectOption('cipher');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host.getByRole('heading', { name: 'Cipher', exact: true })).toBeVisible();

    // Open Custom word pack editor and save 26 words.
    await host.locator('.club-custom-words summary').click();
    await host.getByLabel('Custom word pack').fill(customList.join('\n'));
    await host.getByRole('button', { name: 'Use pack' }).click();
    await expect(host.locator('.club-custom-words summary')).toContainText('Using 26 custom words');

    // Fill with 3 bots so Cipher (min 4 players) can start.
    for (let i = 0; i < 3; i++) {
      await host.getByRole('button', { name: 'Add a bot' }).click();
    }
    await host.getByRole('button', { name: 'Begin Cipher' }).click();
    await expect(host.locator('.cipher-board li')).toHaveCount(20);
    const boardWords = await host.locator('.cipher-board li strong').allTextContents();
    expect(boardWords.every(w => customList.includes(w))).toBe(true);
  } finally {
    await Promise.all([ctxHost.close(), ctxBots.close()]);
  }
});
