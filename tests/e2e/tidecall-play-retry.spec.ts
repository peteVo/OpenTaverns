import { expect, test } from '@playwright/test';
import type { View } from '../../packages/tidecall/src/index';

const cases = [
  { width: 1440, height: 900, touch: false, locale: 'en', theme: 'daylight', alert: 'The table changed. Review the latest state and try again.' },
  { width: 320, height: 760, touch: true, locale: 'vi', theme: 'after-hours', alert: 'Bàn chơi đã thay đổi. Hãy xem trạng thái mới rồi thử lại.' },
] as const;
type Room = { code:string; self:string; game:View };
for (const setup of cases) {
  test(`Tidecall keeps a rejected card private and retryable at ${setup.width}px`, async ({ browser, baseURL }, info) => {
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS !== '1', 'Uses a development scenario.');
    const player = await browser.newContext({ baseURL, viewport: { width:setup.width,height:setup.height }, isMobile:setup.touch,
      hasTouch:setup.touch, reducedMotion:'reduce' });
    const spectator = await browser.newContext({ baseURL });
    try {
      const created = await player.request.post('/api/tables', { data: {
        name:'Nguyễn Huệ',gameId:'tidecall',scenario:'NORMAL_TRICK',seed:42,pacing:'RELAXED',
      } });
      expect(created.ok()).toBe(true);
      const {code}=await created.json() as Room;
      const path='/api/tables/'+code;
      expect((await spectator.request.post(path+'/join',{data:{name:'Watcher',spectator:true}})).ok()).toBe(true);
      const read=async(context:typeof player)=>(await (await context.request.get(path)).json()) as Room;
      const page=await player.newPage(), watcher=await spectator.newPage();
      await page.addInitScript(({locale,theme})=>{
        localStorage.setItem('opentaverns.club.language',locale);
        localStorage.setItem('opentaverns.club.theme',theme);
      },setup);
      let submitted=0, release:undefined|(()=>void), cardId='';
      await page.routeWebSocket('**/ws?table='+code, route=>{
        const server=route.connectToServer();
        route.onMessage(message=>{
          if(typeof message==='string'){
            const command=JSON.parse(message);
            if(command.type==='GAME_ACTION'&&command.action.type==='PLAY_CARD'){
              if(++submitted===1){
                cardId=command.action.card;
                // Exercise the server's ordinary revision check in this isolated test only.
                command.expectedRevision=command.expectedRevision===0?1:command.expectedRevision-1;
                return server.send(JSON.stringify(command));
              }
            }
          }
          server.send(message);
        });
        server.onMessage(message=>{
          if(typeof message==='string'&&JSON.parse(message).type==='ACTION_REJECTED'){
            release=()=>route.send(message);
            return;
          }
          route.send(message);
        });
      });
      await page.goto('/t/'+code);
      await watcher.goto('/t/'+code);
      await expect.poll(async()=>{const r=await read(player);return r.game.players.find(p=>p.id===r.self)?.connected;}).toBe(true);
      const card=page.getByRole('button',{name:/, playable$/}).first();
      const play=page.getByRole('button',{name:/Play card/});
      if(setup.touch)await card.tap();else await card.press('Enter');
      await expect(card).toHaveAttribute('aria-pressed','true');
      const intended=await play.innerText(), before=await read(player), seen=await read(spectator);
      if(setup.touch)await play.tap();else await play.press('Enter');
      await expect.poll(()=>!!release).toBe(true);
      if(!setup.touch){await expect(play).toBeFocused({timeout:1000});await page.keyboard.press('Enter');}
      expect(submitted).toBe(1);
      expect((await read(player)).game).toEqual(before.game);
      expect((await read(spectator)).game).toEqual(seen.game);
      release!();
      const alert=page.getByRole('alert');
      await expect(alert).toHaveText(setup.alert,{timeout:1500});
      await expect(page.getByRole('region',{name:'Your action'}).getByRole('alert')).toHaveCount(1);
      await expect(alert).toBeInViewport({ratio:1});
      await expect(play).toBeInViewport({ratio:1});
      await expect(play).toHaveText(intended);
      await expect(card).toHaveAttribute('aria-pressed','true');
      await expect(watcher.getByRole('region',{name:'Your private hand'})).toHaveCount(0);
      await expect(watcher.getByRole('alert')).toHaveCount(0);
      await page.screenshot({path:info.outputPath('rejected-card.png'),animations:'disabled'});
      if(setup.touch)await play.tap();else await page.keyboard.press('Enter');
      await expect.poll(async()=>(await read(player)).game.trick.cards.filter(p=>p.player===before.self).map(p=>p.card.id)).toEqual([cardId]);
      const after=await read(player), publicAfter=await read(spectator);
      expect(submitted).toBe(2);
      expect(after.game.self?.hand.some(c=>c.id===cardId)).toBe(false);
      expect(publicAfter.game.self).toBeNull();
      expect(publicAfter.game.trick.cards.filter(p=>p.player===before.self).map(p=>p.card.id)).toEqual([cardId]);
      await expect(alert).toHaveCount(0);
    } finally {await player.close();await spectator.close();}
  });
}
