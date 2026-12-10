import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, scenario: string) {
  const response = await page.request.post('/api/tables', { data: { name: 'Lan', gameId: 'werewolf', scenario, seed: 42, pacing: 'RELAXED' } });
  expect(response.ok()).toBe(true);
  const { code } = await response.json();
  await page.goto(`/t/${code}`);
  await expect(page.locator('.ww-game')).toBeVisible();
  return code as string;
}

test('Werewolf separates private night decisions and the public village on narrow screens', async ({ browser, page }, info) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development scenario required');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const code = await open(page, 'SEER_DISCOVERY');
  const toggle = page.getByRole('button', { name: /private area/ });
  const decision = page.getByRole('heading', { name: 'Whose character will you read?' });
  const roster = page.locator('.ww-seat-list summary');
  for (const width of [320, 360, 390, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 760 : 900 });
    await expect(roster).toBeInViewport();
    const title = page.locator('.ww-game-title');
    await expect(title).toBeInViewport();
    const contrast = await title.evaluate(element => {
      const luminance = (color: string) => {
        const [r, g, b] = color.match(/\d+/g)!.slice(0, 3).map(value => {
          const c = Number(value) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
        });
        return .2126 * r! + .7152 * g! + .0722 * b!;
      };
      const ink = luminance(getComputedStyle(element).color);
      const bg = luminance(getComputedStyle(element.closest('header')!).backgroundColor);
      return (Math.max(ink,bg) + .05) / (Math.min(ink,bg) + .05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(decision).toHaveCount(0);
    await toggle.press('Enter');
    await expect(decision).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path: info.outputPath(`night-${width}.png`), fullPage: true, animations: 'disabled'});
    await toggle.press('Enter');
    await expect(decision).toHaveCount(0);
  }
  await page.setViewportSize({width:320,height:760});
  await toggle.press('Enter');
  const target = page.locator('.ww-targets button').first();
  await target.press('Enter');
  await expect(target).toHaveAttribute('aria-pressed','true');
  const other = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: {width:320,height:760}, hasTouch:true });
  try {
    const spectator = await other.newPage();
    expect((await spectator.request.post(`/api/tables/${code}/join`,{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
    await spectator.goto(`/t/${code}`);
    await expect(spectator.getByRole('heading',{name:'Keep the night quiet.'})).toBeVisible();
    await expect(spectator.locator('.ww-seat-list summary')).toHaveText(await roster.innerText());
    await expect(spectator.locator('.ww-prompt, .ww-knowledge, .ww-private-toggle')).toHaveCount(0);
    const publicGame = (await (await spectator.request.get(`/api/tables/${code}`)).json()).game;
    expect(publicGame.self).toBeNull();
    expect(publicGame.truth).toBeNull();
    await spectator.screenshot({path:info.outputPath('spectator-320.png'), fullPage:true, animations:'disabled'});
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-expanded','false');
    await expect(decision).toHaveCount(0);
    await toggle.press('Enter');
    await expect(target).toHaveAttribute('aria-pressed','true');
  } finally { await other.close(); }
});

for (const [scenario, title] of [['VILLAGE_VOTE', 'Who does the village suspect?'], ['HUNTER_CHAIN', 'Your final shot.']]) {
  test(`Werewolf preserves the ${scenario} decision outside the night disclosure`, async ({ page }) => {
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development scenario required');
    await page.setViewportSize({width:320,height:760});
    const code = await open(page, scenario!);
    await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
    await expect(page.locator('.ww-private-toggle')).toHaveCount(0);
    if (scenario === 'HUNTER_CHAIN') {
      await expect(page.getByText(/^Your Lover:/)).toHaveCount(0);
      await page.getByRole('button',{name:'My sealed character'}).click();
      const dialog = page.getByRole('dialog',{name:'Your private character'});
      await expect(dialog.getByText(/^Your Lover:/)).toHaveCount(0);
      await dialog.getByRole('button',{name:'Reveal my role'}).click();
      await expect(dialog.getByText(/^Your Lover:/)).toBeVisible();
      await dialog.getByRole('button',{name:'Hide my character'}).click();
      await expect(page.getByText(/^Your Lover:/)).toHaveCount(0);
    }
    const first = page.locator('.ww-targets button').first();
    await first.press('Enter');
    await expect(first).toHaveAttribute('aria-pressed','true');
    const read = async () => (await (await page.request.get(`/api/tables/${code}`)).json()).game;
    const initial = await read();
    expect(initial.self.prompt.locked).toBe(false);
    await page.getByRole('button',{name:'Lock decision →'}).press('Enter');
    await expect.poll(async () => { const game = await read(); return game.self?.prompt?.locked === true || game.self?.prompt?.window !== initial.self.prompt.window; }).toBe(true);
  });
}

test('Werewolf After Hours preserves public day and night cues and does not open private decisions', async ({browser,page}, info) => {
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Development scenario required');
  await page.emulateMedia({reducedMotion:'reduce'});
  for (const [scenario, phase, glyph] of [['VILLAGE_VOTE','DAY','☼'],['SEER_DISCOVERY','NIGHT','☾']] as const) {
    const code = await open(page, scenario);
    const theme = page.getByRole('button',{name:'After Hours',exact:true});
    const shell = page.locator('.ww-game');
    const privateToggle = page.getByRole('button',{name:'Open private area'});
    const label = page.locator('.ww-scene-heading .ww-kicker');
    await expect(theme).toHaveAttribute('aria-pressed','false');
    const oldInk = await shell.evaluate(node=>getComputedStyle(node).backgroundColor);
    await theme.press('Enter');
    await expect(theme).toBeFocused();
    await expect(shell).toHaveAttribute('data-werewolf-theme','after-hours');
    expect(await shell.evaluate(node=>getComputedStyle(node).backgroundColor)).not.toBe(oldInk);
    await page.reload();
    await expect(theme).toHaveAttribute('aria-pressed','true');
    for (const width of [320,1440]) {
      await page.setViewportSize({width,height:width===320 ? 760 : 900});
      await expect(theme).toBeInViewport();
      expect(await page.locator('.ww-game-title').evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
      await expect(label).toHaveText(new RegExp(`^${phase} `));
      await expect(page.locator('.ww-square > span')).toHaveText(glyph);
      if (phase==='NIGHT') {
        await expect(privateToggle).toHaveAttribute('aria-expanded','false');
        await expect(page.locator('.ww-prompt, .ww-knowledge')).toHaveCount(0);
      }
      for (const [selector, surface] of [['.ww-game-title','.ww-game-header'],['.ww-scene-heading .ww-kicker','.ww-game'],['.ww-seat-list summary','.ww-game']] as const) {
        const ratio = await page.locator(selector).evaluate((element, scope) => {
          const light = (color:string) => color.match(/\d+/g)!.slice(0,3).map(value=>{
            const c=Number(value)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
          }).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i]!,0);
          const a=light(getComputedStyle(element).color),b=light(getComputedStyle(element.closest(scope)!).backgroundColor);
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        },surface);
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await shell.evaluate(node=>getComputedStyle(node).transitionDuration)).toBe('0s');
      await page.screenshot({path:info.outputPath(`after-hours-${phase}-${width}.png`),fullPage:true,animations:'disabled'});
    }
    if (phase==='NIGHT') {
      const publicContext = await browser.newContext({baseURL:new URL(page.url()).origin,viewport:{width:320,height:760},hasTouch:true});
      try {
        const spectator = await publicContext.newPage();
        expect((await spectator.request.post(`/api/tables/${code}/join`,{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
        await spectator.goto(`/t/${code}`);
        await spectator.getByRole('button',{name:'After Hours',exact:true}).tap();
        await expect(spectator.locator('.ww-game')).toHaveAttribute('data-werewolf-theme','after-hours');
        await expect(spectator.locator('.ww-private-toggle, .ww-prompt, .ww-knowledge')).toHaveCount(0);
        await expect(spectator.getByRole('heading',{name:'Keep the night quiet.'})).toBeVisible();
        await spectator.screenshot({path:info.outputPath('after-hours-spectator-320.png'),fullPage:true,animations:'disabled'});
      } finally { await publicContext.close(); }
    }
    await theme.press('Enter');
    await expect(shell).toHaveAttribute('data-werewolf-theme','daylight');
    await expect(label).toHaveText(new RegExp(`^${phase} `));
  }
});
