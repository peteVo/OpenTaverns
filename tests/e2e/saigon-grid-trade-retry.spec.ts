import { expect,test } from '@playwright/test';
import type { Action,View } from '@opentaverns/saigon-grid/client';

type Room={code:string;self:string;game:View};
const variants=[
  {locale:'en',width:1440,failure:'The trade was not accepted. Review the current offer and your draft, then try again.'},
  {locale:'de',width:320,failure:'Der Handel wurde nicht angenommen. Prüfe das aktuelle Angebot und deinen Entwurf und versuche es erneut.'},
  {locale:'vi',width:320,failure:'Giao dịch chưa được chấp nhận. Hãy xem đề nghị hiện tại và bản nháp rồi thử lại.'},
] as const;
for(const {locale,width,failure} of variants){
  test(`Saigon Grid preserves rejected trade drafts and requires explicit stale-counter reuse (${locale}, ${width}px)`,async({browser,baseURL},info)=>{
    test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS!=='1','Requires a deterministic development starting roll.');
    test.setTimeout(30000);
    const touch=width===320;
    const owner=await browser.newContext({baseURL,viewport:{width,height:touch?760:900},isMobile:touch,hasTouch:touch});
    const peer=await browser.newContext({baseURL}), spectator=await browser.newContext({baseURL});
    try{
      const created=await owner.request.post('/api/tables',{data:{gameId:'saigon-grid',name:'Minh',seed:88}});
      expect(created.ok()).toBe(true);
      const {code}=await created.json() as Room,path='/api/tables/'+code;
      expect((await peer.request.post(path+'/join',{data:{name:'Linh'}})).ok()).toBe(true);
      expect((await spectator.request.post(path+'/join',{data:{name:'Watcher',spectator:true}})).ok()).toBe(true);
      const read=async(context=owner)=>await (await context.request.get(path)).json() as Room;
      const page=await owner.newPage(), other=await peer.newPage(), watcher=await spectator.newPage();
      await page.addInitScript(locale=>{localStorage.setItem('opentaverns.club.language',locale);},locale);
      let release:(()=>void)|undefined;
      const submitted:Action[]=[];
      await page.routeWebSocket('**/ws?table='+code, route=>{
        const server=route.connectToServer();
        route.onMessage(wire=>{
          if(typeof wire==='string'){
            const data=JSON.parse(wire);
            if(data.type==='GAME_ACTION'&&data.action.type==='PROPOSE_TRADE'){
              submitted.push(data.action);
              // Delay delivery while the other player makes a legitimate offer.
              // The real server, not a browser mock, rejects the obsolete revision.
              if(submitted.length===1){release=()=>server.send(wire);return;}
            }
          }
          server.send(wire);
        });
      });
      await page.goto('/t/'+code);
      await other.goto('/t/'+code);
      const start=page.getByRole('button',{name:/Begin Saigon Grid|Saigon Grid starten|Bắt đầu Saigon Grid/});
      await expect(start).toBeEnabled();
      await start.click();
      await expect(page.getByRole('button',{name:'Roll the dice'})).toBeVisible();
      await watcher.goto('/t/'+code);
      await page.getByRole('button',{name:'Roll the dice'}).click();
      await page.getByRole('button',{name:/Acquire for 220 Cr/}).click();
      const p=await read(), q=await read(peer);
      const selected=p.game.holdings.find(h=>h.owner===p.self)!;
      expect(selected.space).toBe(10);
      await Promise.all([page,other,watcher].map(tab=>tab.getByRole('button',{name:'trade',exact:true}).click()));
      const draft=page.locator('.grid-trade-panel'), otherDraft=other.locator('.grid-trade-panel');
      await draft.getByRole('combobox',{name:'Negotiate with'}).selectOption(q.self);
      await draft.getByRole('spinbutton',{name:'Credits'}).nth(0).fill('41');
      await draft.getByRole('spinbutton',{name:'Credits'}).nth(1).fill('5');
      const asset=draft.getByRole('checkbox',{name:/Võ Văn Tần/});
      await asset.check();
      const send=draft.getByRole('button',{name:/Send proposal/});
      if(touch)await send.tap();else await send.press('Enter');
      await expect.poll(()=>!!release).toBe(true);
      await expect(send).toBeDisabled();
      if(!touch)await page.keyboard.press('Enter');
      expect(submitted).toHaveLength(1);
      await otherDraft.getByRole('combobox',{name:'Negotiate with'}).selectOption(p.self);
      await otherDraft.getByRole('spinbutton',{name:'Credits'}).nth(0).fill('11');
      await otherDraft.getByRole('button',{name:/Send proposal/}).click();
      await expect(draft.locator('.grid-trade-offer')).toContainText('11 Cr');
      const before=await read();
      release!();
      const alert=draft.getByRole('alert');
      await expect(alert).toHaveText(failure);
      expect((await read()).game).toEqual(before.game);
      await expect(asset).toBeChecked();
      await expect(draft.getByRole('spinbutton',{name:'Credits'}).nth(0)).toHaveValue('41');
      await expect(draft.getByRole('spinbutton',{name:'Credits'}).nth(1)).toHaveValue('5');
      await expect(alert).toBeInViewport();
      await expect(watcher.getByRole('alert')).toHaveCount(0);
      await expect(watcher.locator('.grid-trade-offer')).not.toContainText('41 Cr');
      expect((await send.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if(!touch){await expect(send).toBeFocused();await page.keyboard.press('Enter');}else await send.tap();
      await expect.poll(async()=>(await read()).game.trade?.give.credits).toBe(41);
      expect(submitted).toEqual([submitted[0],submitted[0]]);
      expect((await read()).game.revision).toBe(before.game.revision+1);
      await expect(draft.getByRole('spinbutton',{name:'Credits'}).nth(0)).toHaveValue('0');
      expect((await read()).game.trade).toMatchObject({from:p.self,to:q.self,give:{credits:41,assets:[10]},receive:{credits:5,assets:[]}});

      await otherDraft.getByRole('button',{name:'Prepare counter'}).click();
      const counter=otherDraft.getByRole('button',{name:'Send counteroffer'});
      await otherDraft.getByRole('spinbutton',{name:'Credits'}).nth(0).fill('60');
      await draft.getByRole('button',{name:'Cancel proposal'}).click();
      await expect(otherDraft.getByRole('status')).toContainText('Your draft was kept.');
      await expect(counter).toBeDisabled();
      await counter.press('Enter');
      expect((await read()).game.trade).toBeNull();
      await expect(otherDraft.getByRole('spinbutton',{name:'Credits'}).nth(0)).toHaveValue('60');
      await otherDraft.getByRole('button',{name:'Use draft as a new proposal'}).click();
      await otherDraft.getByRole('button',{name:/Send proposal/}).click();
      await expect.poll(async()=>(await read()).game.trade?.give.credits).toBe(60);
      await page.screenshot({path:info.outputPath('saigon-trade-recovery.png'),fullPage:true});
    }finally{await Promise.all([owner.close(),peer.close(),spectator.close()]);}
  });
}
