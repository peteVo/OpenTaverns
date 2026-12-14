import { expect,test } from '@playwright/test';
import type { Action,View } from '@opentaverns/tidecall/client';

type Room={code:string; self:string; game:View};
const setups=[
  {locale:'en',touch:false,phase:'forecast', choose:'Forecast 2', lock:'Lock Forecast', error:'The Forecast was not locked. Your selection is still private. Try again.'},
  {locale:'de',touch:true,phase:'forecast', choose:'Ansage 2', lock:'Ansage bestätigen', error:'Die Ansage wurde nicht bestätigt. Deine Auswahl bleibt geheim. Versuche es erneut.'},
  {locale:'vi',touch:true,phase:'compass', choose:'', lock:'Chốt la bàn', error:'Chưa chốt được lựa chọn la bàn. Lựa chọn của bạn vẫn được giữ kín. Hãy thử lại.'},
  {locale:'en',touch:false,phase:'compass', choose:'', lock:'Lock Compass', error:'The Compass decision was not locked. Your selection is still private. Try again.'},
] as const;
for(const setup of setups){
  test(`Tidecall keeps a rejected ${setup.phase} private and retryable (${setup.locale}, ${setup.touch?'320px':'desktop'})`,async({browser,baseURL},info)=>{
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS!=='1','Uses isolated decision-phase starting fixtures.');
    test.setTimeout(30000);
    const player=await browser.newContext({baseURL,viewport:setup.touch?{width:320,height:760}:{width:1440,height:900},
      isMobile:setup.touch,hasTouch:setup.touch,reducedMotion:'reduce'});
    const spectator=await browser.newContext({baseURL});
    try{
      const forecast=setup.phase==='forecast';
      const response=await player.request.post('/api/tables',{data:{gameId:'tidecall',name:'Minh',
        scenario:forecast?'FORECAST_TEST':'COMPASS_TEST',seed:42,pacing:'RELAXED'}});
      expect(response.ok()).toBe(true);
      const {code}=await response.json() as Room,path='/api/tables/'+code;
      expect((await spectator.request.post(path+'/join',{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
      const read=async(context=player)=>await (await context.request.get(path)).json() as Room;
      const page=await player.newPage(),observer=await spectator.newPage();
      await page.addInitScript(locale=>{localStorage.setItem('opentaverns.club.language',locale);},setup.locale);
      const submitted:Action[]=[];
      let release:(()=>void)|undefined;
      await page.routeWebSocket('**/ws?table='+code, route=>{
        const server=route.connectToServer();
        route.onMessage(wire=>{
          if(typeof wire==='string'){
            const command=JSON.parse(wire);
            if(command.type==='GAME_ACTION'&&command.action.type===(forecast?'LOCK_FORECAST':'LOCK_COMPASS')){
              submitted.push(command.action);
              // This isolated test submits an out-of-round game intention.
              // The normal server validates the round and sends the rejection.
              if(submitted.length===1)return server.send(JSON.stringify({...command,action:{...command.action,round:command.action.round+1}}));
            }
          }
          server.send(wire);
        });
        server.onMessage(wire=>{
          if(typeof wire==='string'&&JSON.parse(wire).type==='ACTION_REJECTED'){
            release=()=>route.send(wire);return;
          }
          route.send(wire);
        });
      });
      await page.goto('/t/'+code);
      await observer.goto('/t/'+code);
      await expect.poll(async()=>{const r=await read();return r.game.players.find(p=>p.id===r.self)?.connected;}).toBe(true);
      const before=await read(), current=before.game.self!;
      const adjustment=current.forecast===before.game.handSize?-1:1;
      const name=forecast?setup.choose:adjustment===1?'+1':'−1';
      const controls=page.locator('.tc-lock-controls');
      const choice=controls.getByRole('button',{name,exact:true});
      const lock=controls.getByRole('button',{name:setup.lock,exact:true});
      if(setup.touch)await choice.tap();else await choice.press('Enter');
      await expect(choice).toHaveAttribute('aria-pressed','true');
      if(setup.touch)await lock.tap();else await lock.press('Enter');
      await expect.poll(()=>!!release).toBe(true);
      await expect(lock).toBeDisabled();
      if(!setup.touch){await expect(lock).toBeFocused();await page.keyboard.press('Enter');}
      expect(submitted).toHaveLength(1);
      const latest=await read(), publicView=(await read(spectator)).game;
      expect(forecast?latest.game.self?.forecast:latest.game.self?.compassDecision).toBeNull();
      expect(publicView.self).toBeNull();
      const publicSeat=publicView.players.find(p=>p.id===latest.self)!;
      expect(forecast?publicSeat.forecast:publicSeat.compassLocked).toBe(forecast?null:false);

      release!();
      const alert=controls.getByRole('alert');
      await expect(alert).toHaveText(setup.error);
      await expect(alert).toBeInViewport();
      await expect(choice).toHaveAttribute('aria-pressed','true');
      await expect(observer.getByRole('alert')).toHaveCount(0);
      expect((await lock.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await page.screenshot({path:info.outputPath('private-lock-retry.png'),fullPage:true});
      if(setup.touch)await lock.tap();else {await expect(lock).toBeFocused();await page.keyboard.press('Enter');}
      await expect.poll(async()=>{const r=await read();return forecast?r.game.self?.forecast:r.game.self?.compassDecision;}).toBe(forecast?2:adjustment);
      expect(submitted).toEqual([submitted[0],submitted[0]]);
      await expect(alert).toHaveCount(0);
    }finally{await player.close();await spectator.close();}
  });
}
