import { expect, test } from '@playwright/test';
import { getLegalPlacementCells, stageTile, type Board, type Palette } from '@opentaverns/mosaic';

type Match = {
  matchId: string; phase: string; revision: number; selfSeat: number; activeSeat: number | null;
  deadlineAt: number | null; winningSeats: number[]; market: (Palette | null)[];
  players: { seat: number; name: string; board: Board; score: { total: number } }[];
};

test('both async Mosaic guests play all 20 moves in the browser and reopen the same final result', async ({ browser, baseURL }) => {
  test.skip(process.env.VITE_ASYNC_MOSAIC_PREVIEW !== '1' || process.env.OPENTAVERNS_ASYNC_MOSAIC_PREVIEW !== '1',
    'Requires the local async Mosaic server and browser previews.');
  test.setTimeout(90_000);
  const host = await browser.newContext({ baseURL });
  const guest = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, hasTouch: true });
  try {
    const origin = new URL(baseURL!).origin;
    const post = async (context: typeof host, path: string, data: object) => {
      const response = await context.request.post(path, { headers: { origin }, data });
      expect(response.ok()).toBe(true);
      return response.json();
    };
    // Arrange the eligible party through its normal API. Consent, start and every game
    // action below are performed through the real browser interface.
    const made = await post(host, '/api/parties', { name: 'Host', role: 'player' });
    const party = '/api/parties/' + made.id;
    const invite = await post(host, party + '/invite', {});
    const { epoch } = await post(guest, party + '/join', { name: 'Guest', role: 'player', invite: invite.invite });
    await post(host, party + '/command', { type: 'vote', epoch, version: 0, gameId: 'mosaic' });
    for (const context of [host, guest]) await post(context, party + '/command', { type: 'ready', epoch, version: 0, ready: true });

    const matchPath = party + '/async-mosaic';
    const read = async (context: typeof host): Promise<Match> => {
      const response = await context.request.get(matchPath);
      expect(response.ok()).toBe(true);
      return response.json();
    };
    const [hostPage, guestPage] = await Promise.all([host.newPage(), guest.newPage()]);
    const route = '/async-mosaic/' + made.id;
    await Promise.all([hostPage.goto(route), guestPage.goto(route)]);
    const start = hostPage.getByRole('button', { name: 'Start match', exact: true });
    await expect(start).toBeDisabled();
    await hostPage.getByRole('button', { name: 'Agree', exact: true }).press('Enter');
    await expect(start).toBeDisabled();
    await guestPage.getByRole('button', { name: 'Agree', exact: true }).tap();
    await expect(guestPage.getByText('Consent updated.', { exact: true })).toBeVisible();
    await hostPage.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(start).toBeEnabled();
    await start.press('Enter');

    const moveCounts = [0, 0];
    const initial = await read(host);
    const matchId = initial.matchId;
    for (let revision = 0; revision < 20; revision++) {
      const state = await read(host);
      expect(state).toMatchObject({ matchId, revision, phase: 'DRAFTING' });
      const mobile = state.activeSeat !== state.selfSeat;
      const actor = mobile ? guest : host;
      const page = mobile ? guestPage : hostPage;
      const own = await read(actor);
      expect(own.selfSeat).toBe(state.activeSeat);
      const board = own.players.find(p => p.seat === own.selfSeat)!.board;
      const index = own.market.findIndex(offer => offer !== null);
      expect(index).toBeGreaterThanOrEqual(0);
      const offer = own.market[index]!;
      const first = getLegalPlacementCells(board)[0]!;
      const staged = stageTile(board, offer.tiles[0], Math.floor(first / 5), first % 5);
      const second = getLegalPlacementCells(staged)[0]!;
      const secondBoard = stageTile(staged, offer.tiles[1], Math.floor(second / 5), second % 5);
      // Refresh is an explicit part of the asynchronous UI; no route interception,
      // direct move submission, or clock control.
      const activate = async (control: ReturnType<typeof page.getByRole>) => {
        if (mobile) await control.tap();
        else await control.press('Enter');
      };
      await activate(page.getByRole('button', { name: 'Refresh', exact: true }));
      const palette = page.getByRole('button', { name: (index + 1) + ': ' + offer.tiles.map(tile => tile.family).join(' + '), exact: true });
      await expect(palette).toBeVisible();
      await activate(palette);
      const cells = page.locator('.async-grid button');
      for (const cell of [first, second]) {
        await expect(cells.nth(cell)).toHaveAttribute('aria-disabled', 'false');
        await activate(cells.nth(cell));
      }
      const confirm = page.getByRole('button', { name: 'Confirm move', exact: true });
      await expect(confirm).toBeEnabled();
      await activate(confirm);
      await expect.poll(async () => (await read(actor)).revision).toBe(revision + 1);
      expect((await read(actor)).players.find(p => p.seat === own.selfSeat)!.board).toEqual(secondBoard);
      moveCounts[own.selfSeat]!++;
    }
    expect(moveCounts).toEqual([10, 10]);

    const terminal = await read(host);
    expect(terminal).toMatchObject({ matchId, revision: 20, phase: 'GAME_OVER', activeSeat: null, deadlineAt: null });
    expect(terminal.winningSeats.length).toBeGreaterThan(0);
    for (const [page, context] of [[hostPage, host], [guestPage, guest]] as const) {
      await page.reload();
      const saved = await read(context);
      const { selfSeat: actualSeat, ...actual } = saved;
      const { selfSeat: hostSeat, ...expected } = terminal;
      expect(actualSeat).toBe(context === host ? hostSeat : 1 - hostSeat);
      expect(actual).toEqual(expected);
      await expect(page.getByRole('heading', { level: 2 })).toHaveText('Match finished');
      await expect(page.getByRole('button', { name: 'Confirm move', exact: true })).toHaveCount(0);
      await expect(page.locator('time')).toHaveCount(0);
      for (const player of terminal.players) {
        const card = page.locator('section').filter({ has: page.getByRole('heading', { name: player.name, exact: true, level: 3 }) });
        await expect(card.locator('p')).toHaveText('Points: ' + player.score.total + (terminal.winningSeats.includes(player.seat) ? ' · Winner' : ''));
        const table = page.getByRole('table', { name: player.name, exact: true });
        await expect(table.getByRole('cell')).toHaveText(player.board.map(tile => tile?.family ?? 'Empty'));
      }
    }
  } finally { await Promise.all([host.close(), guest.close()]); }
});
