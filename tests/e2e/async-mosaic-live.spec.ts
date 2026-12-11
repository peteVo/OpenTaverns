import {expect,test} from '@playwright/test';
const inboxOn=process.env.VITE_PARTY_INBOX_PREVIEW==='1'&&process.env.OPENTAVERNS_PARTY_INBOX_PREVIEW==='1';
const active=process.env.VITE_ASYNC_MOSAIC_PREVIEW==='1'&&process.env.OPENTAVERNS_ASYNC_MOSAIC_PREVIEW==='1';
test('two real guests agree to an async turn window, play, and reopen their saved board',async({browser,baseURL})=>{
  test.skip(!active);
  const host=await browser.newContext({baseURL}),guest=await browser.newContext({baseURL,viewport:{width:320,height:760},hasTouch:true});
  try {
    const [hostPage,guestPage]=await Promise.all([host.newPage(),guest.newPage()]);
    const origin=new URL(baseURL!).origin;
    const post=async(context:typeof host,path:string,data:object)=>{
      const response=await context.request.post(path,{headers:{origin},data});
      expect(response.ok()).toBe(true);
      return response.json();
    };
    const made=await post(host,'/api/parties',{name:'Host',role:'player'});
    const party='/api/parties/'+made.id;
    const invite=await post(host,party+'/invite',{});
    const joined=await post(guest,party+'/join',{invite:invite.invite,name:'Guest',role:'player'});
    const epoch=joined.epoch;
    await post(host,party+'/command',{type:'vote',epoch,version:0,gameId:'mosaic'});
    await post(host,party+'/command',{type:'ready',epoch,version:0,ready:true});
    await post(guest,party+'/command',{type:'ready',epoch,version:0,ready:true});
    await hostPage.goto('/game-night/'+made.id);
    if(inboxOn){
      await hostPage.getByRole('link',{name:'Party inbox',exact:true}).click();
      await guestPage.goto('/party-inbox/'+made.id);
      for(const playerPage of [hostPage,guestPage]){
        const pref=playerPage.getByRole('checkbox',{name:'Your Mosaic turn',exact:true});
        await expect(pref).not.toBeChecked();
        await pref.check();
        await playerPage.getByRole('button',{name:'Save preferences',exact:true}).click();
        await expect(playerPage.getByRole('status')).toHaveText('Preferences saved.');
      }
      await hostPage.getByRole('link',{name:'Back to Game Night'}).click();
    }
    await hostPage.getByRole('link',{name:'Mosaic by turns',exact:true}).click();
    await guestPage.goto('/async-mosaic/'+made.id);
    const start=hostPage.getByRole('button',{name:'Start match',exact:true});
    await expect(start).toBeDisabled();
    await hostPage.getByRole('button',{name:'Agree',exact:true}).click();
    await expect(start).toBeDisabled();
    await guestPage.getByRole('button',{name:'Agree',exact:true}).tap();
    await expect(guestPage.getByText('Consent updated.',{exact:true})).toBeVisible();
    await hostPage.getByRole('button',{name:'Refresh',exact:true}).click();
    await expect(start).toBeEnabled();
    await start.click();
    await guestPage.getByRole('button',{name:'Refresh',exact:true}).tap();
    await expect(guestPage.getByText('Deadline',{exact:false}).first()).toBeVisible();
    const before=await (await host.request.get(party+'/async-mosaic')).json();
    const player=before.selfSeat===before.activeSeat?hostPage:guestPage;
    await player.getByRole('button',{name:/^1: /}).first().press('Enter');
    const cells=player.locator('.async-grid button');
    await expect(cells).toHaveCount(25);
    await cells.nth(0).press('Enter');
    await cells.nth(1).press('Enter');
    await player.getByRole('button',{name:'Confirm move',exact:true}).press('Enter');
    await expect.poll(async()=> (await (await host.request.get(party+'/async-mosaic')).json()).revision).toBe(1);
    await guestPage.reload();
    await expect(guestPage.getByRole('heading',{name:'Async Mosaic',exact:true})).toBeVisible();
    await expect(guestPage.getByText('Deadline',{exact:false}).first()).toBeVisible();
    const after=await (await guest.request.get(party+'/async-mosaic')).json();
    expect(after.revision).toBe(1);
    expect(after.players.flatMap((p:{board:unknown[]})=>p.board).filter(Boolean)).toHaveLength(2);
    await guestPage.getByRole('link',{name:'My async turns',exact:true}).tap();
    await expect(guestPage.getByRole('heading',{name:'Mosaic turn queue',exact:true})).toBeVisible();
    const returnLink=guestPage.getByRole('link',{name:'Open match 1',exact:true});
    await expect(returnLink).toHaveAttribute('href','/async-mosaic/'+made.id);
    await expect(guestPage.locator('time')).toHaveAttribute('datetime',new Date(after.deadlineAt).toISOString());
    await returnLink.press('Enter');
    await expect(guestPage.getByRole('heading',{name:'Async Mosaic',exact:true})).toBeVisible();
    expect(await guestPage.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    if(inboxOn) {
      const first=await (await host.request.get(party+'/inbox')).json();
      const second=await (await guest.request.get(party+'/inbox')).json();
      expect(first.notices).toHaveLength(1);
      expect(second.notices).toHaveLength(1);
      expect(first.notices[0].id).not.toBe(second.notices[0].id);
      await guestPage.goto('/party-inbox/'+made.id);
      await expect(guestPage.getByRole('listitem').filter({hasText:'Your Mosaic turn'})).toHaveCount(1);
      await guestPage.getByRole('button',{name:'Mark as read',exact:true}).tap();
      await expect(guestPage.getByRole('button',{name:'Mark as read',exact:true})).toHaveCount(0);
      await guestPage.reload();
      await expect(guestPage.getByRole('listitem').filter({hasText:'Your Mosaic turn'})).toContainText('Read');
    }
  }finally{await Promise.all([host.close(),guest.close()]);}
});
