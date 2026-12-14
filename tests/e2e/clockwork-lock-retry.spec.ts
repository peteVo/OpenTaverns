import { expect, test } from '@playwright/test';
import type { View, Program } from '../../packages/clockwork-couriers/src/types';

type Room = {code:string; self:string|null; game:View};
const cases = [
  { width:1440, locale:'en', alert:'The program was rejected. Review the current round and try again.' },
  { width:320, locale:'vi', alert:'Lệnh bị từ chối. Xem vòng hiện tại và thử lại.' },
  { width:320, locale:'de', alert:'Programm abgelehnt. Prüfe die aktuelle Runde und versuche es erneut.' },
] as const;

for(const setup of cases){
  test(`Clockwork rejected program stays private and retryable at ${setup.width}px in ${setup.locale}`,async({browser,baseURL},info)=>{
    const touch=setup.width===320;
    const player=await browser.newContext({baseURL,viewport:{width:setup.width,height:touch?740:900},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
    const other=await browser.newContext({baseURL}), spectator=await browser.newContext({baseURL});
    try{
      const created=await player.request.post('/api/tables',{data:{gameId:'clockwork-couriers',name:'Nguyễn Huệ',pacing:'RELAXED'}});
      expect(created.ok()).toBe(true);
      const {code}=await created.json() as Room;
      const path='/api/tables/'+code;
      expect((await other.request.post(path+'/join',{data:{name:'Mira'}})).ok()).toBe(true);
      expect((await spectator.request.post(path+'/join',{data:{name:'Watcher',spectator:true}})).ok()).toBe(true);
      const read=async(context:typeof player)=>(await (await context.request.get(path)).json()) as Room;
      const page=await player.newPage(), peer=await other.newPage(), watcher=await spectator.newPage();
      await page.addInitScript(({locale,touch})=>{
        localStorage.setItem('opentaverns_clockwork_locale',locale);
        localStorage.setItem('opentaverns_clockwork_theme',touch?'dark':'light');
      },{locale:setup.locale,touch});
      const sent:Program[]=[];
      let release:(()=>void)|undefined;
      await page.routeWebSocket('**/ws?table='+code, route=>{
        const server=route.connectToServer();
        route.onMessage(message=>{
          if(typeof message==='string'){
            const wire=JSON.parse(message);
            if(wire.type==='GAME_ACTION'&&wire.action.type==='LOCK_PROGRAM'){
              sent.push(wire.action.program);
              // First confirmation represents a draft sent against an obsolete table.
              if(sent.length===1)return server.send(JSON.stringify({...wire,expectedRevision:wire.expectedRevision+1}));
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
      await expect.poll(async()=>{
        const lobby=await (await player.request.get(path)).json();
        return lobby.isHost && lobby.seats.some((seat:{id:string;connected:boolean})=>seat.id===lobby.self&&seat.connected);
      }).toBe(true);
      await Promise.all([peer.goto('/t/'+code),watcher.goto('/t/'+code)]);
      const start=page.getByRole('button',{name:'Begin deliveries',exact:true});
      await expect(start).toBeEnabled();
      await start.click();
      await expect(watcher.locator('.cc-programmer')).toBeVisible();
      const direction=page.locator('.cc-directions button').first(), lock=page.locator('.cc-lock');
      const press=(button:typeof lock)=>touch?button.tap():button.press('Enter');
      await press(direction);
      await press(page.locator('.cc-slot').first());
      await press(page.locator('.cc-pass-control button'));
      const plan=await page.locator('.cc-slots').innerText();
      const before=await read(player), seen=await read(spectator), shared=await read(other);
      await press(lock);
      await expect.poll(()=>!!release).toBe(true);
      if(!touch){
        await expect(lock).toBeFocused({timeout:1500});
        await page.keyboard.press('Enter');
      }
      expect(sent).toHaveLength(1);
      expect((await read(player)).game).toEqual(before.game);
      expect((await read(spectator)).game).toEqual(seen.game);
      expect((await read(other)).game).toEqual(shared.game);
      release!();
      const alert=page.locator('.cc-commit-row').getByRole('alert');
      await expect(alert).toHaveText(setup.alert);
      await expect(alert).toBeInViewport({ratio:1});
      await expect(lock).toBeInViewport({ratio:1});
      await expect(page.locator('.cc-slots')).toHaveText(plan,{useInnerText:true});
      await expect(page.locator('.cc-slot-pass')).toHaveCount(1);
      await expect(watcher.getByRole('alert')).toHaveCount(0);
      await expect(watcher.locator('.cc-slots, .cc-program-reveal')).toHaveCount(0);
      await page.screenshot({path:info.outputPath('lock-retry.png'),animations:'disabled'});
      if(touch)await lock.tap();else await page.keyboard.press('Enter');
      await expect.poll(async()=>(await read(player)).game.self?.program).toEqual(sent[0]);
      const after=await read(player), publicAfter=await read(spectator), peerAfter=await read(other);
      expect(sent).toEqual([sent[0],sent[0]]);
      expect(after.game.revision).toBe(before.game.revision+1);
      expect(publicAfter.game).toMatchObject({self:null,revealed:null,phase:'PLANNING',locked:[before.self]});
      expect(peerAfter.game.self?.program).toBeNull();
      expect(peerAfter.game.revealed).toBeNull();
      await expect(page.getByRole('alert')).toHaveCount(0);
    }finally{await player.close();await other.close();await spectator.close();}
  });
}
