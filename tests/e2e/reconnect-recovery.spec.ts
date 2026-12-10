import { expect, test } from '@playwright/test';

test('a seated guest recovers from a lost initial room request', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const created = await page.request.post('/api/tables', { data: { name: 'Table Host', gameId: 'hearthlands' } });
  expect(created.ok()).toBe(true);
  const { code, self } = await created.json();
  expect(self).toBeTruthy();

  const roomPath = `/api/tables/${code}`;
  let dropped = false;
  await page.route(`**${roomPath}`, async route => {
    dropped = true;
    await route.abort('internetdisconnected');
  }, { times: 1 });

  await page.goto(`/t/${code}`);
  await expect(page.getByRole('heading', { name: 'Pull up a chair.' })).toBeVisible();
  expect(dropped).toBe(true);
  await expect(page.getByText('Reconnecting to the table…')).toBeHidden();
  const room = await page.request.get(roomPath).then(response => response.json());
  expect(room.self).toBe(self);
  expect(room.seats).toEqual([expect.objectContaining({ id: self, connected: true })]);
});
