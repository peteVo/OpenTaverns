import { expect, test } from '@playwright/test';

test('shared replay link stays 404 until all human participants consent, and revokes immediately', async ({ browser }) => {
  const hostCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  const anonCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  const anon = await anonCtx.newPage();
  try {
    // Finish a fast Deepvault 2-player match (both retreat on step 1 -> expedition ends; repeat 5x).
    await host.goto('/');
    await host.getByLabel('Your name').fill('Alice');
    await host.getByLabel('Choose a game').selectOption('deepvault');
    await host.getByRole('button', { name: 'Create a table' }).click();
    await expect(host).toHaveURL(/\/t\/[A-Z0-9]{6}$/);
    const url = host.url();
    const code = url.split('/').pop()!;

    await guest.goto(url);
    await guest.getByLabel('Your name').fill('Bob');
    await guest.getByRole('button', { name: 'Join table' }).click();
    await expect(guest.getByText('Alice')).toBeVisible();

    await host.getByRole('button', { name: 'Begin Deepvault' }).click();
    await expect(host.getByRole('heading', { name: 'Deepvault', exact: true })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'Deepvault', exact: true })).toBeVisible();

    for (let exp = 0; exp < 5; exp++) {
      await host.getByRole('button', { name: 'Retreat & bank' }).click();
      await guest.getByRole('button', { name: 'Retreat & bank' }).click();
      if (exp < 4) await expect(host.getByText(`Expedition ${exp + 2} / 5`)).toBeVisible();
    }
    await expect(host.getByRole('heading', { name: 'Final treasury' })).toBeVisible();

    const room = await host.evaluate(async c => (await fetch(`/api/tables/${c}`)).json(), code);
    const matchId: string = room.matchId;

    // 1. Before consent: status shows 0/2, no shareId.
    const status0 = await host.evaluate(async m => (await fetch(`/api/replay-share/${m}`)).json(), matchId);
    expect(status0.allConsented).toBe(false);
    expect(status0.shareId).toBeNull();

    // 2. Host consents alone: 1/2, still no public shareId.
    const status1 = await host.evaluate(async m => (await fetch(`/api/replay-share/${m}/consent`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consented: true }),
    })).json(), matchId);
    expect(status1.consentedCount).toBe(1);
    expect(status1.shareId).toBeNull();

    // 3. Guest consents too: 2/2, public share opens cleanly for anonymous viewer.
    const status2 = await guest.evaluate(async m => (await fetch(`/api/replay-share/${m}/consent`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consented: true }),
    })).json(), matchId);
    expect(status2.allConsented).toBe(true);
    expect(status2.shareId).toMatch(/^[a-f0-9]{32}$/);

    await anon.goto(`/replay/shared/${status2.shareId}`);
    await expect(anon.getByRole('heading', { name: 'Deepvault' })).toBeVisible();
    await expect(anon.getByText('Alice')).toBeVisible();
    await expect(anon.getByText('Bob')).toBeVisible();

    // 4. Host revokes consent -> public link immediately returns 404.
    const revoked = await host.evaluate(async m => (await fetch(`/api/replay-share/${m}/consent`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consented: false }),
    })).json(), matchId);
    expect(revoked.allConsented).toBe(false);
    await anon.goto(`/replay/shared/${status2.shareId}`);
    await expect(anon.getByRole('alert')).toContainText('unavailable');
  } finally {
    await hostCtx.close();
    await guestCtx.close();
    await anonCtx.close();
  }
});
