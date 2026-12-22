import { expect, test } from '@playwright/test';

test('Game Night host can start, view, and end a multi-round series', async ({ page }) => {
  await page.goto('/game-night');
  await page.getByLabel('Display name').fill('Series Host');
  await page.locator('fieldset').getByRole('button', { name: 'Host a party' }).click();
  await expect(page).toHaveURL(/\/game-night\/[a-f0-9]{48}$/);

  const seriesSection = page.getByRole('region', { name: 'Multi-round series' });
  await expect(seriesSection).toBeVisible();
  await seriesSection.getByLabel('Rounds').selectOption('5');
  await seriesSection.getByRole('button', { name: 'Start series' }).click();
  await expect(seriesSection.getByText('0 / 5 rounds complete')).toBeVisible();
  await expect(seriesSection.getByText('Series Host')).toBeVisible();
  await expect(seriesSection.getByRole('button', { name: 'Export summary JSON' })).toBeVisible();

  await seriesSection.getByRole('button', { name: 'End series' }).click();
  await expect(seriesSection.getByRole('button', { name: 'Start series' })).toBeVisible();
});

test('Game Night host can pair and clear multi-table tournament pods with 4 players', async ({ browser, baseURL }) => {
  const ctxs = await Promise.all([0, 1, 2, 3].map(() => browser.newContext({ baseURL })));
  try {
    const pages = await Promise.all(ctxs.map(c => c.newPage()));
    const host = pages[0]!;
    await host.goto('/game-night');
    await host.getByLabel('Display name').fill('Tourney Host');
    await host.locator('fieldset').getByRole('button', { name: 'Host a party' }).click();
    await expect(host).toHaveURL(/\/game-night\/[a-f0-9]{48}$/);

    const partyId = new URL(host.url()).pathname.split('/').pop()!;
    const [inviteRes] = await Promise.all([
      host.waitForResponse(res => res.url().endsWith(`/api/parties/${partyId}/invite`) && res.ok()),
      host.getByRole('button', { name: 'Make an invitation code' }).click(),
    ]);
    const { invite } = await inviteRes.json() as { invite: string };
    const code = `${partyId}.${invite}`;

    for (let i = 1; i < 4; i++) {
      const p = pages[i]!;
      await p.goto('/game-night');
      await p.locator('.club-entry-switch').getByRole('button', { name: 'Join a party' }).click();
      await p.getByLabel('Display name').fill(`Guest ${i}`);
      await p.getByLabel('Invitation code').fill(code);
      await p.locator('fieldset').getByRole('button', { name: 'Join a party' }).click();
      await expect(p).toHaveURL(/\/game-night\/[a-f0-9]{48}$/);
    }

    const section = host.getByRole('region', { name: 'Tournament pods' });
    await expect(section).toBeVisible();
    await section.getByLabel('Pod size').selectOption('2');
    await section.getByRole('button', { name: 'Pair pods' }).click();
    await expect(section.getByText('Table 1')).toBeVisible();
    await expect(section.getByText('Table 2')).toBeVisible();
    await section.getByRole('button', { name: 'Clear pods' }).click();
    await expect(section.getByRole('button', { name: 'Pair pods' })).toBeVisible();
  } finally {
    await Promise.all(ctxs.map(c => c.close()));
  }
});
