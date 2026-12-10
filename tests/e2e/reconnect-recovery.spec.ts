import { expect, test } from '@playwright/test';

test('a seated guest recovers from a lost initial room request', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const created = await page.request.post('/api/tables', { data: { name: 'Table Host', gameId: 'hearthlands' } });
  expect(created.ok()).toBe(true);
  const { code, self } = await created.json();
  expect(self).toBeTruthy();

  const roomPath = `/api/tables/${code}`;
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'));
  let dropped = false;
  await page.route(`**${roomPath}`, async route => {
    dropped = true;
    await route.abort('internetdisconnected');
  }, { times: 1 });

  await page.goto(`/t/${code}`);
  await expect(page.getByRole('status')).toHaveText('Reconnecting to the table…');
  await expect(page.getByRole('button', { name: /Join table/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hearthlands', exact: true })).toBeVisible();
  expect(dropped).toBe(true);
  await expect(page.getByText('Reconnecting to the table…')).toBeHidden();
  const room = await page.request.get(roomPath).then(response => response.json());
  expect(room.self).toBe(self);
  expect(room.seats).toEqual([expect.objectContaining({ id: self, connected: true })]);
});
