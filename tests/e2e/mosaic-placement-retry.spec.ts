import { expect,test,type BrowserContext } from '@playwright/test';
import type { DraftAction,View } from '@opentaverns/mosaic/client';

type Room={code:string;self:string;game:View};
const fixtures=[
  {locale:'en',touch:false,error:'The turn or palette changed. Your tiles are still staged. Review them and try again.'},
  {locale:'de',touch:true,error:'Zug oder Palette haben sich geändert. Deine Vorschau bleibt erhalten. Prüfe sie und versuche es erneut.'},
  {locale:'vi',touch:true,error:'Lượt hoặc bảng màu đã thay đổi. Hai ô vẫn ở bản xem trước. Hãy kiểm tra rồi thử lại.'},
] as const;
for(const fixture of fixtures){
  test(`Mosaic keeps both tiles staged after a rejected placement (${fixture.locale})`,async({browser,baseURL},info)=>{
    test.setTimeout(30000);
    const settings={baseURL,viewport:fixture.touch?{width:320,height:760}:{width:1440,height:900},
      isMobile:fixture.touch,hasTouch:fixture.touch,reducedMotion:'reduce'} as const;
    const host=await browser.newContext(settings),guest=await browser.newContext(settings),spectator=await browser.newContext({baseURL});
    try{
      const created=await host.request.post('/api/tables',{data:{gameId:'mosaic',name:'Maker',pacing:'RELAXED'}});
      expect(created.ok()).toBe(true);
      const {code}=await created.json() as Room,path='/api/tables/'+code;
      const submissions:DraftAction[]=[];
      let release:(()=>void)|undefined;
      async function open(context:BrowserContext){
        const page=await context.newPage();
        let connected=false;
        await page.addInitScript(locale=>localStorage.setItem('opentaverns.club.language',locale),fixture.locale);
        await page.routeWebSocket('**/ws?table='+code, route=>{
          const server=route.connectToServer();
          route.onMessage(wire=>{
            if(typeof wire==='string'){
              const message=JSON.parse(wire);
              if(message.type==='GAME_ACTION'&&message.action.type==='DRAFT_AND_PLACE'){
                submissions.push(message.action);
                if(submissions.length===1)return server.send(JSON.stringify({...message,action:{...message.action,turn:message.action.turn+1}}));
              }
            }
            server.send(wire);
          });
          server.onMessage(wire=>{
            if(typeof wire==='string'){
              const {type}=JSON.parse(wire);
              if(type==='STATE')connected=true;
              if(type==='ACTION_REJECTED'){release=()=>route.send(wire);return;}
            }
            route.send(wire);
          });
        });
        await page.goto('/t/'+code);
        await expect.poll(()=>connected).toBe(true);
        return page;
      }
      const owner=await open(host);
      expect((await guest.request.post(path+'/join',{data:{name:'Glazer'}})).ok()).toBe(true);
      const visitor=await open(guest);
      expect((await spectator.request.post(path+'/join',{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
      const observer=await spectator.newPage();await observer.goto('/t/'+code);
      await owner.getByRole('button',{name:{en:'Begin Mosaic',de:'Mosaic starten',vi:'Bắt đầu Mosaic'}[fixture.locale],exact:true}).click();
      const read=async(context=host)=>(await (await context.request.get(path)).json()) as Room;
      await expect.poll(async()=>(await read()).game?.active).toBeTruthy();
      const before=await read(),page=before.self===before.game.active?owner:visitor;
      const activate=async(button:ReturnType<typeof page.locator>)=>{
        await expect(button).toBeEnabled();
        if(fixture.touch)await button.tap();else await button.press('Enter');
      };
      const palettes=page.locator('.mx-palette');
      await activate(palettes.first());
      await activate(page.locator('.mx-cell-legal').first());
      await activate(page.locator('.mx-cell-legal').first());
      const confirm=page.locator('.mx-confirm'),staged=page.locator('.mx-cell-staged');
      const labels=await staged.evaluateAll(cells=>cells.map(c=>c.getAttribute('aria-label')));
      expect(labels).toHaveLength(2);
      await activate(confirm);
      await expect.poll(()=>!!release).toBe(true);
      await expect(confirm).toBeDisabled();
      if(!fixture.touch){
        await expect(confirm).toBeFocused({timeout:1500});
        await page.keyboard.press('Enter');
      }
      await expect(palettes.first()).toBeDisabled();
      await expect(page.getByRole('button',{name:'Reverse order'})).toBeDisabled();
      await expect(page.getByRole('button',{name:'Undo',exact:true})).toBeDisabled();
      expect(submissions).toHaveLength(1);
      expect((await read(spectator)).game.revision).toBe(before.game.revision);
      release!();
      const alert=page.locator('.mx-confirm-bar').getByRole('alert');
      await expect(alert).toHaveText(fixture.error);
      await expect(alert).toBeInViewport();
      expect(await staged.evaluateAll(cells=>cells.map(c=>c.getAttribute('aria-label')))).toEqual(labels);
      if(!fixture.touch)await expect(confirm).toBeFocused();
      await expect(observer.getByRole('alert')).toHaveCount(0);
      await expect(observer.locator('.mx-cell-staged')).toHaveCount(0);
      await page.screenshot({path:info.outputPath('mosaic-retry.png')});
      await activate(confirm);
      await expect.poll(async()=>(await read()).game.revision).toBe(before.game.revision+1);
      const placed=(await read()).game.players.find(p=>p.id===before.game.active)!.board.filter(Boolean);
      expect(placed).toHaveLength(2);
      expect(submissions).toEqual([submissions[0],submissions[0]]);
      await expect(alert).toHaveCount(0);
    }finally{await Promise.all([host.close(),guest.close(),spectator.close()]);}
  });
}
