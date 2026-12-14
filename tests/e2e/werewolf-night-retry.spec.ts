import { expect, test } from '@playwright/test';
import type { View } from '../../packages/werewolf/src/index';

const cases = [
  { width:1440, locale:'en', alert:'Your decision was not locked. Review this prompt and try again.' },
  { width:320, locale:'vi', alert:'Lựa chọn của bạn chưa được khóa. Hãy xem lại yêu cầu và thử lại.' },
  { width:320, locale:'de', alert:'Deine Entscheidung wurde nicht gesperrt. Prüfe die Aufgabe und versuche es erneut.' },
] as const;
type Room = {code:string; self:string|null; game:View};

for(const setup of cases){
  test(`private Werewolf decision can be retried at ${setup.width}px in ${setup.locale}`,async({browser,baseURL},info)=>{
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS!=='1');
    const touch=setup.width===320;
    const player=await browser.newContext({baseURL,viewport:{width:setup.width,height:touch?740:900},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
    const spectator=await browser.newContext({baseURL});
    try{
      const fixture=await player.request.post('/api/tables',{data:{gameId:'werewolf',name:'Nguyễn Huệ',scenario:'SEER_DISCOVERY',seed:42,pacing:'RELAXED'}});
      expect(fixture.ok()).toBe(true);
      const {code}=await fixture.json() as Room, path='/api/tables/'+code;
      expect((await spectator.request.post(path+'/join',{data:{name:'Watcher',spectator:true}})).ok()).toBe(true);
      const read=async(context:typeof player)=>(await (await context.request.get(path)).json()) as Room;
      const page=await player.newPage(), watcher=await spectator.newPage();
      await page.addInitScript(({locale,touch})=>{
        localStorage.setItem('opentaverns.club.language',locale);
        localStorage.setItem('opentaverns.club.theme',touch?'after-hours':'daylight');
      },{locale:setup.locale,touch});
      const sent:{window:number;target:string|null}[]=[];
      let release:(()=>void)|undefined;
      await page.routeWebSocket('**/ws?table='+code, route=>{
        const server=route.connectToServer();
        route.onMessage(message=>{
          if(typeof message==='string'){
            const wire=JSON.parse(message);
            if(wire.type==='GAME_ACTION'&&wire.action.type==='SEER_CHOICE'){
              sent.push(wire.action);
              // Emulate submitting from an older night window; the live engine must refuse it.
              if(sent.length===1)return server.send(JSON.stringify({...wire,action:{...wire.action,window:wire.action.window+1}}));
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
      await expect(page.locator('.club-connection')).toHaveCount(0);
      await expect(watcher.locator('.ww-game')).toBeVisible();
      const toggle=page.getByRole('button',{name:/private area/}), lock=page.getByRole('button',{name:'Lock decision →',exact:true});
      const activate=(button:typeof lock)=>touch?button.tap():button.press('Enter');
      await activate(toggle);
      const option=page.locator('.ww-targets button').first();
      await activate(option);
      const [before,seen]=await Promise.all([read(player),read(spectator)]);
      expect(before.game.self?.prompt?.kind).toBe('SEER');
      await activate(lock);
      await expect.poll(()=>!!release).toBe(true);
      if(!touch){
        await expect(lock).toBeFocused();
        await page.keyboard.press('Enter');
      }
      expect(sent).toHaveLength(1);
      expect((await read(player)).game).toEqual(before.game);
      expect((await read(spectator)).game).toEqual(seen.game);
      release!();
      const alert=page.locator('#ww-private-area .ww-prompt-footer').getByRole('alert');
      await expect(alert).toHaveText(setup.alert);
      await expect(alert).toBeInViewport({ratio:1});
      await expect(lock).toBeInViewport({ratio:1});
      await expect(option).toHaveAttribute('aria-pressed','true');
      await expect(watcher.getByRole('alert')).toHaveCount(0);
      await expect(watcher.locator('.ww-prompt,.ww-knowledge')).toHaveCount(0);
      await page.screenshot({path:info.outputPath('private-retry.png'),animations:'disabled'});
      if(touch){
        await toggle.tap();
        await expect(page.getByRole('alert')).toHaveCount(0);
        await toggle.tap();
        await expect(alert).toHaveText(setup.alert);
        await expect(option).toHaveAttribute('aria-pressed','true');
        await lock.tap();
      }else{
        await expect(lock).toBeFocused();
        await page.keyboard.press('Enter');
      }
      expect(sent).toEqual([sent[0],sent[0]]);
      await expect.poll(async()=>{
        const own=(await read(player)).game.self;
        return own?.prompt?.locked===true||own?.knowledge.some(k=>k.player===sent[0]?.target)===true;
      }).toBe(true);
      await expect(page.getByRole('alert')).toHaveCount(0);
      const publicAfter=(await read(spectator)).game;
      expect(publicAfter).toMatchObject({self:null,truth:null});
      await expect(watcher.locator('.ww-knowledge')).toHaveCount(0);
    }finally{await player.close();await spectator.close();}
  });
}
