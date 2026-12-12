import {expect, test} from '@playwright/test';
import type {View} from '../../packages/night-transit/src/index';

const cases = [
 {locale:'en',theme:'light',width:1440,confirm:'Confirm move',error:'The pursuit changed. Review the latest state.'},
 {locale:'de',theme:'light',width:320,confirm:'Zug bestätigen',error:'Die Verfolgung hat sich geändert. Prüfe den aktuellen Stand.'},
 {locale:'vi',theme:'dark',width:320,confirm:'Xác nhận di chuyển',error:'Cuộc truy đuổi đã thay đổi. Hãy xem trạng thái mới.'},
] as const;
type Room = {code:string;matchId:string;self:string|null;game:View};

for (const setup of cases) {
 test(`Night Transit recovers a rejected route in ${setup.locale} ${setup.theme} at ${setup.width}px`,async({browser,baseURL},info)=>{
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS,'Uses an isolated development table.');
  const touch=setup.width===320;
  const player=await browser.newContext({baseURL,viewport:{width:setup.width,height:844},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const watcher=await browser.newContext({baseURL});
  try {
   const page=await player.newPage();
   await page.addInitScript(({locale,theme})=>{
    localStorage.setItem('opentaverns_night_locale',locale);
    localStorage.setItem('opentaverns_night_theme',theme);
   },setup);
   const started=await player.request.post('/api/tables',{data:{name:'Shadow',gameId:'night-transit',scenario:'SHADOW_TURN',seed:42}});
   expect(started.ok()).toBe(true);
   const {code}=await started.json() as Room;
   const path='/api/tables/'+code;
   expect((await watcher.request.post(path+'/join',{data:{name:'Watcher',spectator:true}})).ok()).toBe(true);
   const read=async(context:typeof player)=>(await context.request.get(path)).json() as Promise<Room>;
   const initialRevision=(await read(player)).game.revision;
   let count=0, release:undefined|(()=>void);
   await page.routeWebSocket('**/ws?table='+code, route=>{
    const server=route.connectToServer();
    route.onMessage(message=>{
     if(typeof message!=='string')return server.send(message);
     const action=JSON.parse(message);
     if(action.type==='GAME_ACTION' && ++count===1){
      // A stale/future snapshot must not turn a private route into an accepted move.
      action.expectedRevision=initialRevision===0?1:initialRevision-1;
      return server.send(JSON.stringify(action));
     }
     server.send(message);
    });
    server.onMessage(message=>{
     if(typeof message==='string' && JSON.parse(message).type==='ACTION_REJECTED'){
      release=()=>route.send(message);
      return;
     }
     route.send(message);
    });
   });
   await page.goto('/t/'+code);
   await expect(page.locator('.nt')).toHaveAttribute('lang',setup.locale);
   const route=page.locator('.nt-legal-routes button').first();
   if(touch)await route.tap();
   else {await route.focus();await page.keyboard.press('Enter');}
   const preview=page.locator('.nt-route-preview');
   const choice=await preview.innerText();
   const confirm=page.getByRole('button',{name:setup.confirm,exact:true});
   await expect(confirm).toBeEnabled();
   await expect.poll(async()=>{const room=await read(player);return room.game.players.find(seat=>seat.id===room.self)?.connected;}).toBe(true);
   const before=await read(player),publicBefore=await read(watcher);
   const submit=async()=>{if(touch)await confirm.tap();else{await confirm.focus();await page.keyboard.press('Enter');}};
   await submit();
   await expect.poll(()=>!!release).toBe(true);
   await expect(confirm).toBeDisabled();
   if(!touch){await expect(confirm).toBeFocused();await page.keyboard.press('Enter');}
   expect(count).toBe(1);
   release!();
   const alert=page.getByRole('alert');
   await expect(alert).toHaveText(setup.error);
   await expect(confirm).toBeEnabled();
   await expect(preview).toHaveText(choice,{useInnerText:true});
   await page.screenshot({path:info.outputPath('rejection.png'),animations:'disabled'});
   if(!touch)await expect(confirm).toBeFocused();
   await expect(alert).toBeInViewport({ratio:1});
   await expect(confirm).toBeInViewport({ratio:1});
   await expect(page.locator('.nt-action-panel').getByRole('alert')).toHaveCount(1);
   expect((await read(player)).game).toEqual(before.game);
   expect((await read(watcher)).game).toEqual(publicBefore.game);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(setup.width);

   if(touch)await confirm.tap();else await page.keyboard.press('Enter');
   await expect.poll(async()=>(await read(player)).game.step).toBe(before.game.step+1);
   await expect(alert).toHaveCount(0);
   expect(count).toBe(2);
   const after=await read(player),publicAfter=await read(watcher);
   expect(after).toMatchObject({matchId:before.matchId,self:before.self});
   expect(after.game.step).toBe(before.game.step+1);
   expect(publicAfter.game).toMatchObject({self:null,shadowLocation:null,truth:null});
   const shadowEvents=publicAfter.game.events.filter(event=>event.type==='SHADOW');
   expect(shadowEvents).toHaveLength(1); // The fixture bots can take Detective turns immediately.
   expect(shadowEvents[0]).toMatchObject({type:'SHADOW',step:1,sighting:null});
   expect(shadowEvents[0]).not.toHaveProperty('to');
  }finally{await player.close();await watcher.close();}
 });
}
