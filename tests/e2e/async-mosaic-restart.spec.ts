import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const hour = 60 * 60 * 1000;

test('the real Mosaic queue preserves or changes the active seat at the correct restart boundary', async ({ browser }, info) => {
  test.skip(process.env.VITE_ASYNC_MOSAIC_PREVIEW !== '1' || process.env.OPENTAVERNS_ASYNC_MOSAIC_PREVIEW !== '1',
    'Requires local async Mosaic browser and server previews.');
  test.setTimeout(60_000);

  const root = resolve('.test-data');
  mkdirSync(root, {recursive:true});
  const fixture = mkdtempSync(join(root, 'async-queue-restart-'));
  const clock = join(fixture, 'fixture-clock.mjs');
  writeFileSync(clock, 'Date.now = () => Number(process.env.ASYNC_QUEUE_FIXTURE_NOW);\n', {mode:0o600});
  const data = join(fixture, 'state');
  // Reserve an isolated port; fail if the child cannot bind it. The shared harness
  // is unrelated to these restarts and no existing process should be touched.
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const bound = reservation.address();
  if (!bound || typeof bound === 'string') throw Error('Could not reserve a loopback test port.');
  const port = bound.port;
  await new Promise<void>((done, fail) => reservation.close(error => error ? fail(error) : done()));
  const origin = 'http://127.0.0.1:' + port;
  let child: ChildProcess | undefined;
  let errors = '';
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  async function start(now:number) {
    errors = '';
    const env = Object.fromEntries(Object.entries(process.env)
      .filter(([name]) => !name.startsWith('OPENTAVERNS_') && name !== 'NODE_OPTIONS'));
    child = spawn(process.execPath, ['--import', clock, resolve('apps/server/dist/index.js'), '--loopback', '--development', '--port='+port], {
      env:{...env, ASYNC_QUEUE_FIXTURE_NOW:String(now),
        OPENTAVERNS_DATA_DIR:data, OPENTAVERNS_ADMIN_KEY:'synthetic-queue-admin-no-live-credentials',
        OPENTAVERNS_PARTY_LOCAL_PREVIEW:'1', OPENTAVERNS_ASYNC_MOSAIC_PREVIEW:'1',
        OPENTAVERNS_ASYNC_MOSAIC_TIMER_PREVIEW:'1', OPENTAVERNS_PARTY_IDENTITY_KEY:Buffer.alloc(32, 87).toString('base64url')},
      stdio:['ignore','pipe','pipe'],
    });
    let announced = false;
    child.stdout?.on('data', chunk => { if (chunk.toString().includes('OpenTaverns server listening')) announced = true; });
    child.stderr?.on('data', chunk => { errors += chunk.toString(); });
    await expect.poll(() => {
      if (child!.exitCode !== null || child!.signalCode !== null) throw Error(errors || 'Fixture server exited.');
      return announced;
    }).toBe(true);
    expect((await fetch(origin+'/health', {signal:AbortSignal.timeout(2000)})).ok).toBe(true);
  }

  const contexts:BrowserContext[] = [];
  try {
    const now = Date.now();
    await start(now);
    const host = await browser.newContext({baseURL:origin});
    contexts.push(host);
    const guest = await browser.newContext({baseURL:origin,viewport:{width:320,height:760},isMobile:true,hasTouch:true});
    contexts.push(guest);
    const outsider = await browser.newContext({baseURL:origin});
    contexts.push(outsider);
    async function post(context:BrowserContext, path:string, data:object) {
      const result = await context.request.post(path, {headers:{origin}, data});
      expect(result.ok(), await result.text()).toBe(true);
      return result.json();
    }
    const made = await post(host, '/api/parties', {name:'Queue host',role:'player'});
    const partyId = made.id as string;
    const party = '/api/parties/' + partyId;
    const path = party + '/async-mosaic';
    const route = '/async-mosaic/' + partyId;
    const invite = await post(host, party + '/invite', {});
    const joined = await post(guest, party + '/join', {name:'Queue guest',role:'player',invite:invite.invite});
    const epoch = joined.epoch;
    await post(outsider, '/api/parties', {name:'Other party',role:'player'});
    await post(host, party + '/command', {type:'vote',epoch,version:0,gameId:'mosaic'});
    for (const context of [host, guest]) {
      await post(context, party + '/command', {type:'ready',epoch,version:0,ready:true});
      await post(context, path + '/consent', {enabled:true,epoch,turnHours:1});
    }
    const opening = await post(host, path, {turnHours:1});
    expect(opening).toMatchObject({matchId:partyId,revision:0,deadlineAt:now+hour});
    const willExpire = opening.selfSeat === opening.activeSeat ? host : guest;
    const returns = willExpire === host ? guest : host;
    const [activePage, returningPage, outsiderPage] = await Promise.all([willExpire.newPage(), returns.newPage(), outsider.newPage()]);
    const queue = '/async-mosaic-queue';
    await Promise.all([activePage.goto(queue),returningPage.goto(queue),outsiderPage.goto(queue)]);
    const item = (page:Page) => page.getByRole('listitem');
    async function verifyRow(page:Page, own:boolean, at:number) {
      await expect(item(page)).toContainText(own ? 'Your move' : 'Waiting for another player');
      await expect(item(page).getByRole('link')).toHaveAttribute('href',route);
      await expect(item(page).locator('time')).toHaveAttribute('datetime',new Date(at).toISOString());
    }
    await verifyRow(activePage,true,now+hour);
    await verifyRow(returningPage,false,now+hour);
    await expect(outsiderPage.getByRole('status')).toHaveText('No active matches.');

    await stop();
    await start(now + hour - 1);
    await Promise.all([activePage.reload(), returningPage.reload()]);
    await verifyRow(activePage,true,now+hour);
    await verifyRow(returningPage,false,now+hour);

    await stop();
    await start(now + hour);
    // Refresh only the read-only queue before opening a table, so it cannot be
    // the table GET's catch-up that makes this timer test pass.
    await Promise.all([activePage.reload(),returningPage.reload(),outsiderPage.reload()]);
    await verifyRow(activePage,false,now+2*hour);
    await verifyRow(returningPage,true,now+2*hour);
    await expect(outsiderPage.getByRole('status')).toHaveText('No active matches.');
    await expect(outsiderPage.getByRole('link',{name:'Open match 1'})).toHaveCount(0);

    const mobile = guest === returns ? returningPage : activePage;
    await expect(item(mobile).getByText('Round 1', {exact:true})).toHaveCSS('white-space','nowrap');
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await mobile.screenshot({path:info.outputPath('returning-queue-phone.png')});
    const link = returningPage.getByRole('link',{name:'Open match 1',exact:true});
    if (returns === guest) await link.tap();
    else await link.press('Enter');
    await expect(returningPage.getByRole('button',{name:'Confirm move',exact:true})).toBeVisible();
    const response = await returns.request.get(path);
    expect(response.ok()).toBe(true);
    const resumed = await response.json();
    expect(resumed).toMatchObject({matchId:partyId,revision:1,deadlineAt:now+2*hour,phase:'DRAFTING'});
    expect(resumed.selfSeat).toBe(resumed.activeSeat);
    expect(resumed.activeSeat).not.toBe(opening.activeSeat);
    expect(resumed.players[opening.activeSeat].board.filter(Boolean)).toHaveLength(2);
    expect(resumed.players[resumed.activeSeat].board.filter(Boolean)).toHaveLength(0);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
    await stop();
    rmSync(fixture, {recursive:true,force:true});
  }
});
