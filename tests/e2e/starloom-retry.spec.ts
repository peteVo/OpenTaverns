import { expect, test } from '@playwright/test';
import type { View } from '../../packages/starloom/src/types';

const cases = [
  { phase:'draft', width:1440, locale:'en', alert:'The table changed. Review the latest state.' },
  { phase:'draft', width:320, locale:'vi', alert:'Bàn đã thay đổi. Hãy xem trạng thái mới nhất.' },
  { phase:'buy', width:320, locale:'de', alert:'Der Tisch hat sich geändert. Prüfe den aktuellen Stand.' },
] as const;
type Room = {code:string; self:string|null; game:View};

for (const setup of cases) {
  test(`Starloom ${setup.phase} recovery at ${setup.width}px in ${setup.locale}`, async ({browser,baseURL}, info) => {
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses a development scenario.');
    const touch = setup.width === 320;
    const player = await browser.newContext({baseURL,viewport:{width:setup.width,height:touch?740:900},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
    const spectator = await browser.newContext({baseURL});
    try {
      const draft = setup.phase === 'draft';
      const response = await player.request.post('/api/tables',{data:{name:'Observer',gameId:'starloom',
        scenario:draft?'DICE_MARKET':'INSTRUMENT_PURCHASE',seed:42,pacing:'RELAXED'}});
      expect(response.ok()).toBe(true);
      const {code} = await response.json() as Room;
      const path = '/api/tables/'+code;
      expect((await spectator.request.post(path+'/join',{data:{name:'Watcher',spectator:true}})).ok()).toBe(true);
      const read = async (viewer:typeof player) => (await (await viewer.request.get(path)).json()) as Room;
      const page = await player.newPage(), watcher = await spectator.newPage();
      await page.addInitScript(({locale,touch})=>{
        localStorage.setItem('opentaverns_starloom_locale',locale);
        localStorage.setItem('opentaverns_starloom_theme',touch?'dark':'light');
      },{locale:setup.locale,touch});
      const sent:object[] = [];
      let release:(()=>void)|undefined;
      await page.routeWebSocket('**/ws?table='+code, route=>{
        const server = route.connectToServer();
        route.onMessage(message=>{
          if (typeof message === 'string') {
            const wire = JSON.parse(message);
            if (wire.type==='GAME_ACTION' && wire.action.type === (draft?'DRAFT_DIE':'BUY_INSTRUMENT')) {
              sent.push(wire.action);
              if(sent.length===1) return server.send(JSON.stringify({...wire,expectedRevision:wire.expectedRevision+1}));
            }
          }
          server.send(message);
        });
        server.onMessage(message=>{
          if(typeof message==='string' && JSON.parse(message).type==='ACTION_REJECTED'){
            release = () => route.send(message);
            return;
          }
          route.send(message);
        });
      });
      await page.goto('/t/'+code);
      await watcher.goto('/t/'+code);
      await expect(page.locator('.club-connection')).toHaveCount(0);
      await expect(watcher.locator('.sl-game')).toBeVisible();
      const before = await read(player), publiclyBefore=await read(spectator);
      expect(before.game.active).toBe(before.self);
      expect(publiclyBefore.self).toBeNull();
      const bar = page.locator(draft?'.sl-commit':'.sl-purchase-actions');
      const confirm = bar.locator('.sl-primary');
      const option = page.locator(draft?'.sl-die:not(:disabled)':'.sl-market-card button:not(:disabled)').first();
      const press = async (control:typeof confirm)=>touch?control.tap():control.press('Enter');
      await press(option);
      const selected = page.locator(draft?'.sl-die[aria-pressed=true]':'.sl-market-card button[aria-pressed=true]');
      if(draft){
        await press(page.locator('.sl-focus-controls button:not([aria-pressed=true]):not(:disabled)').first());
        await press(page.locator('.sl-observatory .sl-track-choice').nth(1));
      }
      const preview = draft ? await page.locator('.sl-preview').innerText() : '';
      await expect(selected).toHaveCount(1);
      await press(confirm);
      await expect.poll(()=>!!release).toBe(true);
      if(!touch){
        await expect(confirm).toBeFocused({timeout:1000});
        await page.keyboard.press('Enter');
      }
      expect(sent).toHaveLength(1);
      expect((await read(player)).game).toEqual(before.game);
      expect((await read(spectator)).game).toEqual(publiclyBefore.game);
      release!();
      const alert = bar.getByRole('alert');
      await expect(alert).toHaveText(setup.alert,{timeout:1500});
      await expect(alert).toBeInViewport({ratio:1});
      await expect(confirm).toBeInViewport({ratio:1});
      await expect(selected).toHaveCount(1);
      await expect(watcher.getByRole('alert')).toHaveCount(0);
      if(draft) await expect(page.locator('.sl-preview')).toHaveText(preview,{useInnerText:true});
      await page.screenshot({path:info.outputPath('starloom-rejected.png'),animations:'disabled'});
      if(touch) await confirm.tap();
      else {
        await expect(confirm).toBeFocused();
        await page.keyboard.press('Enter');
      }
      const ownActions = (room:Room) => room.game.history.slice(before.game.history.length)
        .filter(event=>event.actor===before.self);
      await expect.poll(async()=>ownActions(await read(player)).length).toBe(1);
      expect(sent).toHaveLength(2);
      expect(sent[1]).toEqual(sent[0]);
      const after = await read(player);
      const [result] = ownActions(after);
      const intent = sent[0] as {die:string; focus:number; track:string; instrument:string};
      expect(result).toMatchObject({type:draft?'DRAFT':'BUY',actor:before.self});
      const playerAfter=after.game.players.find(p=>p.id===before.self)!;
      const playerBefore=before.game.players.find(p=>p.id===before.self)!;
      if(draft){
        expect(playerAfter.focus).toBe(playerBefore.focus-1);
        expect(result).toMatchObject({activation:{die:{id:intent.die},track:'Research',focus:intent.focus}});
      } else {
        expect(playerAfter.instruments).toHaveLength(playerBefore.instruments.length+1);
        expect(result).toMatchObject({instrument:{id:intent.instrument}});
      }
      expect(ownActions(await read(spectator))).toEqual([result]);
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    } finally {await player.close(); await spectator.close();}
  });
}
