import { expect, test } from '@playwright/test';
import { calculateStandings, type View as StarloomView } from '../../packages/starloom/src/index';

test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses isolated development-only terminal scenarios.');
test.use({ viewport: { width: 320, height: 760 }, hasTouch: true, reducedMotion: 'reduce' });

test('Saigon Grid preserves the After Hours terminal result across a room reload', async ({ page }, info) => {
  const created = await page.request.post('/api/tables', {
    data: { name: 'Minh', gameId: 'saigon-grid', scenario: 'INSOLVENCY_TEST', seed: 42 }
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto('/t/' + code);
  const board = page.locator('.grid-game');
  await page.getByRole('button', { name: 'After Hours', exact: true }).tap();
  await expect(board).toHaveAttribute('data-theme', 'after-hours');
  await page.getByRole('button', { name: 'Declare Insolvency' }).tap();
  const dialog = page.getByRole('dialog', { name: 'Saigon Grid match result' });
  await expect(dialog).toBeVisible();
  const summary = await dialog.innerText();
  const snapshot = async () => {
    const response = await page.request.get('/api/tables/' + code);
    expect(response.ok()).toBe(true);
    return (await response.json()).game;
  };
  const final = await snapshot();
  expect(final.phase).toBe('GAME_OVER');
  expect(final.winner).toBeTruthy();
  expect(final.holdings.filter((h: { owner: string | null }) => h.owner === final.winner)).toHaveLength(3);
  await page.reload();
  await expect(board).toHaveAttribute('data-theme', 'after-hours');
  await expect(dialog).toBeVisible();
  expect(await dialog.innerText()).toBe(summary);
  const resumed = await snapshot();
  expect(resumed.winner).toBe(final.winner);
  expect(resumed.holdings).toEqual(final.holdings);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const results = page.getByRole('button', { name: 'Results', exact: true });
    await results.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath('after-hours-result-' + width + '.png') });
  }
});

test('Tidecall keeps the terminal scores usable in Daylight and After Hours after reconnect', async ({ page }, info) => {
  const created = await page.request.post('/api/tables', {
    data: { name: 'Nguyễn Thị Minh Châu', gameId: 'tidecall', scenario: 'MATCH_OVER', seed: 42 }
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  await page.goto('/t/' + code);
  const theme = page.getByRole('button', { name: 'After Hours', exact: true });
  const result = page.locator('.tc-final');
  const winner = page.getByRole('region', { name: 'Trick table' }).getByRole('heading', { level: 2 });
  const round = result.locator('summary').filter({ hasText: /^Round 10 · / });
  const readResult = async () => {
    const response = await page.request.get('/api/tables/' + code);
    expect(response.ok()).toBe(true);
    const { game } = await response.json();
    return { phase: game.phase, winners: game.winners, rounds: game.rounds,
      scores: game.players.map((player: { score: number }) => player.score) };
  };
  const expected = await readResult();
  expect(expected.phase).toBe('MATCH_OVER');
  expect(expected.winners.length).toBeGreaterThan(0);
  expect(expected.rounds).toHaveLength(10);
  await expect(page.getByRole('heading', { name: 'The voyage, complete.' })).toBeVisible();
  await expect(winner).toBeVisible();
  const caption = await winner.innerText();
  for (const [width, height] of [[320, 760], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const afterHours of [false, true]) {
      if ((await theme.getAttribute('aria-pressed')) !== String(afterHours)) {
        if (width === 320) await theme.tap();
        else { await theme.focus(); await page.keyboard.press('Enter'); }
      }
      await expect(theme).toHaveAttribute('aria-pressed', String(afterHours));
      await page.reload();
      await expect(theme).toHaveAttribute('aria-pressed', String(afterHours));
      await expect(winner).toHaveText(caption);
      expect(await readResult()).toEqual(expected);
      const scoreLines = await result.locator('.tc-match-details h3 strong').evaluateAll(scores => scores.map(score => {
        const digits = document.createRange();
        digits.selectNodeContents(score);
        return new Set(Array.from(digits.getClientRects(), rect => rect.top)).size;
      }));
      expect(scoreLines).toEqual(expected.scores.map(() => 1));
      await expect(result.locator('details[open]')).toHaveCount(0);
      if (width === 320) await round.tap();
      else { await round.focus(); await page.keyboard.press('Enter'); }
      await expect(result.locator('details[open]')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: info.outputPath(`tidecall-${afterHours ? 'after-hours' : 'daylight'}-${width}.png`), fullPage: true });
    }
  }
});

test('Night Transit result and replay remain readable in both palettes after refresh', async ({ page, browser, baseURL }, info) => {
  const spectator = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  try {
    for (const [scenario, outcome, width] of [
      ['CAPTURE', 'The Detectives win together.', 320],
      ['SHADOW_VICTORY', 'The Shadow escapes alone.', 1440]
    ] as const) {
      await page.setViewportSize({ width, height: width===320?760:900 });
      const created = await page.request.post('/api/tables', {
        data:{name:'Nguyễn Huệ',gameId:'night-transit',scenario,seed:42},
      });
      expect(created.ok(),await created.text()).toBe(true);
      const { code } = await created.json();
      const path='/api/tables/'+code;
      await page.goto('/t/'+code);
      await expect(page.getByRole('heading',{name:outcome,exact:true})).toBeVisible();
      const terminal=(await (await page.request.get(path)).json()).game;
      expect(terminal.phase).toBe('GAME_OVER');
      expect(terminal.truth.moves.length).toBeGreaterThan(0);
      const playerReplay=page.getByRole('slider',{name:'Pursuit replay',exact:true});
      const mode=page.getByRole('checkbox',{name:'Post-game truth',exact:true});
      for (const light of [false,true]) {
        const board=page.locator('.nt');
        const setPalette=page.getByRole('button',{name:light?'Light':'Dark',exact:true});
        if ((await board.evaluate(e=>e.classList.contains('nt-light')))!==light) {
          if(width===320)await setPalette.tap();
          else{await setPalette.focus();await page.keyboard.press('Enter');}
        }
        await page.reload();
        if(light)await expect(board).toHaveClass(/nt-light/);else await expect(board).not.toHaveClass(/nt-light/);
        await expect(page.getByRole('heading',{name:outcome,exact:true})).toBeVisible();
        const restored=(await (await page.request.get(path)).json()).game;
        expect({phase:restored.phase,truth:restored.truth,winner:restored.winner}).toEqual({phase:terminal.phase,truth:terminal.truth,winner:terminal.winner});
        await expect(playerReplay).toHaveValue(String(terminal.events.length));
        await expect(page.locator('.nt-truth-route')).toHaveCount(1);
        await playerReplay.press('Home');
        await expect(playerReplay).toHaveValue('0');
        await expect(page.locator('.nt-truth-route')).toHaveCount(0);
        await playerReplay.press('End');
        await expect(playerReplay).toHaveValue(String(terminal.events.length));
        await mode.press('Space');
        await expect(mode).not.toBeChecked();
        await expect(mode).toBeFocused();
        await expect(page.locator('.nt-truth-route')).toHaveCount(0);
        await expect(page.getByText('Public knowledge at this point', {exact:true})).toBeVisible();
        await mode.press('Space');
        await expect(mode).toBeChecked();
        await expect(page.locator('.nt-truth-route')).toHaveCount(1);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await page.screenshot({path:info.outputPath(`night-transit-${scenario.toLowerCase()}-${light?'light':'dark'}-${width}.png`),fullPage:true,animations:'disabled'});
      }
      const viewer=await spectator.newPage();
      try{
        expect((await viewer.request.post(path+'/join',{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
        await viewer.goto('/t/'+code);
        await expect(viewer.getByRole('heading',{name:outcome,exact:true})).toBeVisible();
        const view=(await (await viewer.request.get(path)).json()).game;
        expect(view.truth).toEqual(terminal.truth);
        expect(view.self).toBeNull();
        expect(view.team).toBeNull();
      }finally{await viewer.close();}
    }
  }finally{await spectator.close();}
});

test('Blackout opens the terminal review at a named keyboard focus target', async ({page,browser,baseURL}, info) => {
  const spectator=await browser.newContext({baseURL,viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce'});
  try {
    const created=await page.request.post('/api/tables',{data:{gameId:'blackout',name:'Minh',scenario:'OPERATOR_WIN',seed:42}});
    expect(created.ok(),await created.text()).toBe(true);
    const {code}=await created.json();
    const path='/api/tables/'+code;
    const viewer=await spectator.newPage();
    expect((await viewer.request.post(path+'/join',{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
    const publicGame=(await (await viewer.request.get(path)).json()).game;
    expect(publicGame).toMatchObject({phase:'GAME_OVER',winner:'OPERATOR',self:null});
    expect(publicGame.truth.timeline).toHaveLength(8);
    await viewer.goto('/t/'+code);
    await expect(viewer.getByRole('heading',{name:'The city held.',exact:true})).toBeVisible();
    const theme=viewer.getByRole('button',{name:'After Hours',exact:true});
    const open=viewer.getByRole('button',{name:/Open the truth/});
    const review=viewer.getByRole('heading',{name:'What actually happened',exact:true});
    for (const [width,afterHours] of [[320,true],[1440,false]] as const) {
      await viewer.setViewportSize({width,height:width===320?760:900});
      if((await theme.getAttribute('aria-pressed'))!==String(afterHours))await theme.tap();
      await viewer.reload();
      await expect(theme).toHaveAttribute('aria-pressed',String(afterHours));
      await expect(review).toHaveCount(0);
      if(width===320)await open.tap();else await open.press('Enter');
      await expect(review).toBeFocused();
      await expect(viewer.getByRole('button',{name:'The truth',exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(viewer.locator('.bo-truth article')).toHaveCount(8);
      await expect(viewer.getByRole('button',{name:'My notebook',exact:true})).toHaveCount(0);
      expect(await viewer.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await viewer.screenshot({path:info.outputPath(`blackout-truth-${width}.png`),animations:'disabled'});
    }
  }finally{await spectator.close();}
});

test('Starloom closes all six rounds with readable scores in both palettes after refresh', async ({page},info)=>{
  const response=await page.request.post('/api/tables',{data:{gameId:'starloom',name:'NguyễnNhấtThiênNhãHương',scenario:'FINAL_RESULTS',seed:42}});
  expect(response.ok(),await response.text()).toBe(true);
  const {code}=await response.json(),path='/api/tables/'+code;
  const read=async()=>((await (await page.request.get(path)).json()).game as StarloomView);
  const terminal=await read();
  expect(terminal.phase).toBe('GAME_OVER');
  expect(terminal.rounds).toHaveLength(6);
  const standings=calculateStandings(terminal).map(p=>p.name);
  await page.goto('/t/'+code);
  const game=page.locator('.sl'),finale=page.locator('.sl-finale'),scores=page.locator('.sl-summary table');
  const winner=await finale.getByRole('heading').innerText();
  for(const [width,light] of [[320,true],[1440,false]] as const){
    await page.setViewportSize({width,height:width===320?760:900});
    const toggle=page.getByRole('button',{name:light?'Light':'Dark',exact:true});
    const isLight=await game.evaluate(e=>e.classList.contains('sl-light'));
    if(isLight!==light){if(width===320)await toggle.tap();else await toggle.press('Enter');}
    await page.reload();
    if(light)await expect(game).toHaveClass(/sl-light/);else await expect(game).not.toHaveClass(/sl-light/);
    await expect(finale.getByRole('heading')).toHaveText(winner);
    expect(calculateStandings(await read()).map(p=>p.name)).toEqual(standings);
    const rows=scores.locator('tbody tr');
    await expect(rows).toHaveCount(6);
    for(const [i,r] of terminal.rounds.entries()){
      await expect(rows.nth(i).getByRole('rowheader')).toHaveText(String(r.round));
      expect(await rows.nth(i).getByRole('cell').allTextContents()).toEqual(terminal.players.map(p=>String(r.scores[p.id])));
    }
    const allColumnsVisible=await scores.evaluate(table=>{
      const bounds=table.getBoundingClientRect();
      return Array.from(table.querySelectorAll('th, td')).every(cell=>{
        const cellBounds=cell.getBoundingClientRect();
        return cellBounds.left>=bounds.left-1&&cellBounds.right<=bounds.right+1;
      });
    });
    expect(allColumnsVisible).toBe(true);
    const summary=page.locator('.sl-summary details summary').first();
    if(width===320)await summary.tap();else await summary.press('Enter');
    await expect(page.locator('.sl-summary details[open]')).toHaveCount(1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:info.outputPath(`starloom-final-${width}.png`),fullPage:true,animations:'disabled'});
  }
});

test('Werewolf names the winning seats across palettes and keeps rematch host-only', async ({ page, browser, baseURL }, info) => {
  const name = 'WWWWWWWWWWWWWWWWWWWWWWWW';
  const created = await page.request.post('/api/tables', {
    data: { name, gameId: 'werewolf', scenario: 'CUPID_CROSS_TEAM_LOVERS', seed: 42 }
  });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  const path = '/api/tables/' + code;
  const room = await (await page.request.get(path)).json();
  expect(room.game.outcome.team).toBe('LOVERS');
  const winners = room.game.outcome.winners.map((id: string) => room.seats.find((seat: { id: string }) => seat.id === id).name);
  expect(winners).toHaveLength(2);
  expect(winners).toContain(name);
  await page.goto('/t/' + code);
  const theme = page.getByRole('button', { name: 'After Hours', exact: true });
  const result = page.getByRole('region', { name: 'Lovers victory' });
  const again = result.getByRole('button', { name: /Play Again/ });
  for (const [width, height] of [[320, 760], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const dark of [false, true]) {
      if ((await theme.getAttribute('aria-pressed')) !== String(dark)) {
        if (width === 320) await theme.tap();
        else { await theme.focus(); await page.keyboard.press('Enter'); }
      }
      await expect(theme).toHaveAttribute('aria-pressed', String(dark));
      await page.reload();
      await expect(theme).toHaveAttribute('aria-pressed', String(dark));
      await expect(result.getByRole('list', { name: 'Winning players' }).getByRole('listitem')).toHaveText(winners);
      await again.focus();
      await expect(again).toBeFocused();
      expect((await again.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await result.screenshot({ path: info.outputPath('werewolf-lovers-' + width + '-' + dark + '.png') });
    }
  }
  const spectator = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 } });
  try {
    const viewer = await spectator.newPage();
    expect((await viewer.request.post(path + '/join', { data: { name: 'Observer', spectator: true } })).ok()).toBe(true);
    await viewer.goto('/t/' + code);
    const publicResult = viewer.getByRole('region', { name: 'Lovers victory' });
    await expect(publicResult.getByRole('listitem')).toHaveText(winners);
    await expect(publicResult.getByRole('button', { name: /Play Again/ })).toHaveCount(0);
    await expect(viewer.getByRole('button', { name: 'Open private area', exact: true })).toHaveCount(0);
  } finally { await spectator.close(); }
});

test('Wildways preserves single and shared results across palettes, refresh, and spectators', async ({ page, browser, baseURL }, info) => {
  const longName = 'WWWWWWWWWWWWWWWWWWWWWWWW';
  const spectator = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, hasTouch: true, reducedMotion: 'reduce' });
  try {
    for (const scenario of ['FINAL_SCORING', 'SHARED_VICTORY'] as const) {
      const created = await page.request.post('/api/tables', {
        data: { name: longName, gameId: 'wildways', scenario, seed: 42 }
      });
      expect(created.ok(), await created.text()).toBe(true);
      const { code } = await created.json();
      const path = '/api/tables/' + code;
      const room = await (await page.request.get(path)).json();
      expect(room.game.phase).toBe('GAME_OVER');
      if (scenario === 'SHARED_VICTORY') expect(room.game.winners.length).toBeGreaterThan(1);
      const winnerNames = room.game.winners.map((id: string) => room.game.players.find((p: { id: string }) => p.id === id).name);
      const expectedHeadline = `${winnerNames.join(' & ')} ${winnerNames.length > 1 ? 'share the landscape' : 'wins the landscape'}`;

      await page.goto('/t/' + code);
      const root = page.locator('.wy');
      const result = page.getByRole('region', { name: 'Wildways is complete', exact: true });
      const rematch = result.getByRole('button', { name: /Play again/ });
      for (const [width, dark] of [[320, false], [1440, true]] as const) {
        await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
        const toggle = page.getByRole('button', { name: dark ? 'Dark' : 'Light', exact: true });
        if ((await root.evaluate(el => el.classList.contains('wy-dark'))) !== dark) {
          if (width === 320) await toggle.tap();
          else { await toggle.focus(); await page.keyboard.press('Enter'); }
        }
        await page.reload();
        if (dark) await expect(root).toHaveClass(/wy-dark/); else await expect(root).not.toHaveClass(/wy-dark/);
        await expect(result.getByRole('heading', { name: expectedHeadline, exact: true })).toBeVisible();
        await expect(result.locator('ol li')).toHaveCount(room.game.players.length);
        await rematch.focus();
        await expect(rematch).toBeFocused();
        expect((await rematch.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await page.screenshot({ path: info.outputPath(`wildways-${scenario.toLowerCase()}-${dark ? 'dark' : 'light'}-${width}.png`), fullPage: true, animations: 'disabled' });
      }

      const viewer = await spectator.newPage();
      try {
        expect((await viewer.request.post(path + '/join', { data: { name: 'Observer', spectator: true } })).ok()).toBe(true);
        await viewer.goto('/t/' + code);
        const publicResult = viewer.getByRole('region', { name: 'Wildways is complete', exact: true });
        await expect(publicResult.getByRole('heading', { name: expectedHeadline, exact: true })).toBeVisible();
        await expect(publicResult.getByRole('button', { name: /Play again/ })).toHaveCount(0);
      } finally { await viewer.close(); }
    }
  } finally { await spectator.close(); }
});

test('Hearthlands closes and reopens terminal results across palettes, reload, and spectators', async ({ page, browser, baseURL }, info) => {
  const longName = 'WWWWWWWWWWWWWWWWWWWWWWWW';
  const created = await page.request.post('/api/tables', {
    data: { name: longName, gameId: 'hearthlands', scenario: 'FINAL_RESULT', seed: 482913 }
  });
  expect(created.ok(), await created.text()).toBe(true);
  const { code } = await created.json();
  const path = '/api/tables/' + code;
  const room = await (await page.request.get(path)).json();
  expect(room.game.phase).toBe('GAME_OVER');
  const winnerName = room.game.players.find((p: { id: string }) => p.id === room.game.winner).name;
  const sortedNames = [...room.game.players]
    .sort((a: { finalRenown: number }, b: { finalRenown: number }) => (b.finalRenown || 0) - (a.finalRenown || 0))
    .map((p: { name: string }) => p.name);

  await page.goto('/t/' + code);
  const shell = page.locator('.hearthlands-table');
  const dialog = page.getByRole('dialog', { name: 'Hearthlands match result', exact: true });
  const resultsButton = page.getByRole('button', { name: 'Results', exact: true });
  const closeButton = dialog.getByRole('button', { name: /View final table/ });
  const theme = page.getByRole('button', { name: 'After Hours', exact: true });

  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: `${winnerName} claims the frontier.`, exact: true })).toBeVisible();
  expect(await dialog.locator('ol li b').allTextContents()).toEqual(sortedNames);

  for (const [width, afterHours] of [[320, true], [1440, false]] as const) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(resultsButton).toBeFocused();
    if ((await theme.getAttribute('aria-pressed')) !== String(afterHours)) {
      if (width === 320) await theme.tap();
      else { await theme.focus(); await page.keyboard.press('Enter'); }
    }
    await expect(theme).toHaveAttribute('aria-pressed', String(afterHours));
    await expect(shell).toHaveAttribute('data-hearthlands-theme', afterHours ? 'after-hours' : 'daylight');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.reload();
    await expect(shell).toHaveAttribute('data-hearthlands-theme', afterHours ? 'after-hours' : 'daylight');
    await expect(dialog).toBeVisible();
    await expect(closeButton).toBeVisible();
    expect((await closeButton.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath(`hearthlands-result-${afterHours ? 'after-hours' : 'daylight'}-${width}.png`), fullPage: true, animations: 'disabled' });

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(resultsButton).toBeFocused();
    expect((await resultsButton.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (width === 320) await resultsButton.tap();
    else await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
  }

  const spectator = await browser.newContext({ baseURL, viewport: { width: 320, height: 760 }, reducedMotion: 'reduce' });
  try {
    const viewer = await spectator.newPage();
    expect((await viewer.request.post(path + '/join', { data: { name: 'Observer', spectator: true } })).ok()).toBe(true);
    await viewer.goto('/t/' + code);
    const publicDialog = viewer.getByRole('dialog', { name: 'Hearthlands match result', exact: true });
    await expect(publicDialog).toBeVisible();
    await expect(publicDialog.getByRole('heading', { name: `${winnerName} claims the frontier.`, exact: true })).toBeVisible();
    const view = (await (await viewer.request.get(path)).json()).game;
    expect(view.private).toBeNull();
  } finally { await spectator.close(); }
});
