import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

async function open(page: Page, scenario: 'DEALING_TEST' | 'SEVEN_CARD_HAND') {
  const response = await page.request.post('/api/tables', { data: { name: 'Nguyễn Huệ', gameId: 'tidecall', scenario, pacing: 'RELAXED' } });
  expect(response.ok()).toBe(true);
  const { code } = await response.json();
  await page.goto(`/t/${code}`);
}

async function handRows(page: Page) {
  const hand = page.getByRole('region', { name: 'Your private hand', exact: true }).locator('.tc-hand');
  return hand.evaluate(element => {
    const tray = element.getBoundingClientRect();
    const cards = Array.from(element.querySelectorAll('.tc-hand-card'), card => card.getBoundingClientRect());
    const rows = new Map<number, DOMRect[]>();
    for (const card of cards) {
      const top = Math.round(card.top);
      rows.set(top, [...(rows.get(top) ?? []), card]);
    }
    return [...rows.values()].map(row => {
      const left = Math.min(...row.map(card => card.left));
      const right = Math.max(...row.map(card => card.right));
      return { count: row.length, centerError: Math.abs((left + right) / 2 - (tray.left + tray.right) / 2) };
    });
  });
}

test('Tidecall keeps the dealing status clear and centers partial phone hand rows', async ({ page }, testInfo) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development-only scenario QA.');
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await open(page, 'DEALING_TEST');
    const table = page.getByRole('region', { name: 'Trick table', exact: true });
    const title = table.getByRole('heading', { name: 'Your hand is ready.', exact: true });
    const dealer = table.getByText(/^Dealer: /);
    await expect(title).toBeVisible();
    await expect(dealer).toBeVisible();
    const [statusBox, dealerBox] = await Promise.all([title.boundingBox(), dealer.boundingBox()]);
    expect(dealerBox!.y - (statusBox!.y + statusBox!.height)).toBeGreaterThanOrEqual(4);
    const dealingRows = await handRows(page);
    expect(dealingRows.map(row => row.count)).toEqual([3]);
    expect(dealingRows[0]!.centerError).toBeLessThan(3);
    const clippedNames = await page.locator('.tc-player > div > b').evaluateAll(names => names.filter(name => name.scrollWidth > name.clientWidth).length);
    expect(clippedNames).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath(`dealing-${width}.png`), fullPage: true, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await open(page, 'SEVEN_CARD_HAND');
  const rows = await handRows(page);
  expect(rows.map(row => row.count)).toEqual([4, 3]);
  for (const row of rows) expect(row.centerError).toBeLessThan(3);
  await page.screenshot({ path: testInfo.outputPath('seven-card-hand-320.png'), fullPage: true, animations: 'disabled' });
});
