import { expect,test,type BrowserContext } from '@playwright/test';
import type { PlaceAction,View } from '@opentaverns/wildways/client';

type Room={code:string;self:string;isHost:boolean;seats:{id:string;connected:boolean}[];game:View};
const fixtures=[
  {locale:'en',touch:false,rotate:'Rotate right',marker:/^Habitat survey/,confirm:/^Confirm placement/,error:'That turn or market selection is stale.'},
  {locale:'de',touch:true,rotate:'Nach rechts drehen',marker:/^Lebensraum vermessen/,confirm:/^Platzierung bestätigen/,error:'Der Spielzug hat sich geändert. Wähle erneut aus dem aktuellen Markt.'},
  {locale:'vi',touch:true,rotate:'Xoay phải',marker:/^Khảo sát sinh cảnh/,confirm:/^Xác nhận đặt ô/,error:'Lượt hoặc chợ đã thay đổi. Hãy chọn lại từ chợ hiện tại.'},
] as const;

for(const fixture of fixtures){
  test(`Wildways keeps a rejected placement editable (${fixture.locale}, ${fixture.touch?'320px':'desktop'})`,async({browser,baseURL},info)=>{
    test.setTimeout(30000);
    const settings={baseURL,viewport:fixture.touch?{width:320,height:760}:{width:1440,height:900},
      isMobile:fixture.touch,hasTouch:fixture.touch,reducedMotion:'reduce'} as const;
    const host=await browser.newContext(settings),guest=await browser.newContext(settings);
    const spectator=await browser.newContext({baseURL});
    try{
      const created=await host.request.post('/api/tables',{data:{gameId:'wildways',name:'Host',pacing:'RELAXED'}});
      expect(created.ok()).toBe(true);
      const {code}=await created.json() as Room,path='/api/tables/'+code;
      const read=async(context=host)=>await (await context.request.get(path)).json() as Room;
      const submissions:PlaceAction[]=[];
      const rejections:Array<()=>void>=[];
      async function openPlayer(context:BrowserContext){
        const page=await context.newPage();
        let gotState=false;
        await page.routeWebSocket('**/ws?table='+code, route=>{
          const server=route.connectToServer();
          route.onMessage(wire=>{
            if(typeof wire==='string'){
              const message=JSON.parse(wire);
              if(message.type==='GAME_ACTION'&&message.action.type==='PLACE_LANDSCAPE_TILE'){
                submissions.push(message.action);
                // A normal stale game intention in this disposable table. Hold the
                // real server response to observe the pending controls.
                if(submissions.length<=2)return server.send(JSON.stringify({...message,action:{...message.action,turn:message.action.turn+1}}));
              }
            }
            server.send(wire);
          });
          server.onMessage(wire=>{
            if(typeof wire==='string'){
              const {type}=JSON.parse(wire);
              if(type==='STATE')gotState=true;
              if(type==='ACTION_REJECTED'){rejections.push(()=>route.send(wire));return;}
            }
            route.send(wire);
          });
        });
        await page.goto('/t/'+code);
        await expect.poll(()=>gotState).toBe(true);
        return page;
      }
      const hostPage=await openPlayer(host);
      // Start with the owner connected, not two racing initial connections.
      // Otherwise the lobby can transfer an away host before this test starts.
      await expect.poll(async()=>{
        const room=await read();
        return room.isHost&&room.seats.some(seat=>seat.id===room.self&&seat.connected);
      }).toBe(true);
      expect((await guest.request.post(path+'/join',{data:{name:'Scout'}})).ok()).toBe(true);
      const players=[hostPage,await openPlayer(guest)];
      expect((await spectator.request.post(path+'/join',{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
      const observer=await spectator.newPage();
      await observer.goto('/t/'+code);
      await players[0]!.getByRole('button',{name:/^Begin Wildways/}).click();
      await expect.poll(async()=>(await read()).game?.active).toBeTruthy();
      const before=await read(), active=before.game.active===before.self?0:1;
      const page=players[active]!;
      await page.locator('.wy-language select').selectOption(fixture.locale);
      const choose=async(locator:ReturnType<typeof page.locator>)=>{
        await expect(locator).toBeEnabled();
        if(fixture.touch)await locator.tap();else await locator.press('Enter');
      };
      await choose(page.locator('.wy-offer').first());
      const rotate=page.getByRole('button',{name:fixture.rotate,exact:true});
      await choose(rotate);
      await choose(page.locator('.wy-map-cell.is-legal').first());
      const panel=page.locator('.wy-confirm-panel');
      const marker=panel.getByRole('button',{name:fixture.marker});
      await choose(marker);
      const confirm=panel.getByRole('button',{name:fixture.confirm});
      const submit=panel.locator('.wy-confirm-actions .wy-primary');
      const staged=page.locator('.wy-map-cell.is-staged');
      const initial=(await read(spectator)).game;
      for(let attempt=1;attempt<=2;attempt++){
        await choose(confirm);
        await expect.poll(()=>rejections.length).toBe(attempt);
        await expect(submit).toBeDisabled();
        if(!fixture.touch){
          await expect(submit).toBeFocused({timeout:2000});
          await page.keyboard.press('Enter');
        }
        await expect(rotate).toBeDisabled();
        await expect(marker).toBeDisabled();
        expect(submissions).toHaveLength(attempt);
        expect((await read(spectator)).game.board).toEqual(initial.board);
        expect((await read(spectator)).game.revision).toBe(initial.revision);
        rejections[attempt-1]!();
        const alert=panel.getByRole('alert');
        await expect(alert).toHaveText(fixture.error);
        await expect(alert).toBeInViewport();
        await expect(marker).toHaveAttribute('aria-pressed','true');
        await expect(staged.locator('.wy-survey-marker')).toHaveCount(1);
        await expect(rotate).toBeEnabled();
        await expect(confirm).toBeEnabled();
        if(!fixture.touch)await expect(confirm).toBeFocused();
        await expect(observer.getByRole('alert')).toHaveCount(0);
        await expect(observer.locator('.wy-map-cell.is-staged')).toHaveCount(0);
        if(attempt===1){
          expect((await confirm.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          await page.screenshot({path:info.outputPath('placement-retry.png')});
        }
      }
      await choose(confirm);
      await expect.poll(async()=>(await read()).game.revision).toBe(initial.revision+1);
      expect(submissions).toEqual([submissions[0],submissions[0],submissions[0]]);
      const committed=(await read(spectator)).game.board;
      expect(committed).toHaveLength(initial.board.length+1);
      expect(committed.at(-1)).toMatchObject({orientation:1,marker:{mode:'habitat'}});
      await expect(staged).toHaveCount(0);
      await expect(panel.getByRole('alert')).toHaveCount(0);
    }finally{await Promise.all([host.close(),guest.close(),spectator.close()]);}
  });
}
