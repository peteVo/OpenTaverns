import {expect,test,type Page} from '@playwright/test';
import {nextBotAction as nextGuildforgeMove} from '@opentaverns/guildforge/simulate';
import {nextBotAction as nextMosaicMove} from '@opentaverns/mosaic/simulate';

const preview=process.env.OPENTAVERNS_DISABLE_GAME_NIGHT!=='1';
const uiPreview=process.env.VITE_DISABLE_GAME_NIGHT!=='1';
const replayPreview=preview&&uiPreview&&process.env.VITE_DISABLE_HISTORY!=='1'&&process.env.OPENTAVERNS_DISABLE_HISTORY!=='1'&&process.env.VITE_MOSAIC_REPLAY_PREVIEW!=='0'&&process.env.OPENTAVERNS_MOSAIC_REPLAY_PREVIEW!=='0';
const launchPreview=preview&&process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW!=='0';
const endpoint='/api/parties';
const call=(page:Page,path:string,body?:object)=>page.evaluate(async({path,body})=>{
  const response=await fetch(path,body===undefined?undefined:{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),
  });
  return {status:response.status,data:response.status===204?null:await response.json()};
},{path,body});

test('disabled server or build prevents Game Night party creation',async({page,context})=>{
  test.skip(preview);
  await page.goto('/');
  const initial=await context.cookies();
  expect((await call(page,endpoint,{name:'Host',role:'player'})).status).toBe(404);
  expect((await call(page,endpoint)).status).toBe(404);
  await expect(page.getByRole('link',{name:'Game Night',exact:true})).toHaveCount(0);
  await page.goto('/game-night');
  if(uiPreview) await expect(page.getByText('Game Night is unavailable here.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Host a party',exact:true})).toHaveCount(0);
  expect(await context.cookies()).toEqual(initial);
});

test('Game Night UI hosts, admits, and updates a private roster across browsers',async({browser,baseURL},testInfo)=>{
  test.skip(!preview||!uiPreview,'Requires the local API and flagged front-end build.');
  const hostBrowser=await browser.newContext({baseURL,viewport:{width:1440,height:1000}});
  const guestBrowser=await browser.newContext({baseURL,viewport:{width:320,height:760},isMobile:true,hasTouch:true});
  try {
    const [host,guest]=await Promise.all([hostBrowser.newPage(),guestBrowser.newPage()]);
    await host.addInitScript(() => Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await host.goto('/');
    await host.getByRole('link',{name:'Game Night',exact:true}).click();
    await host.getByLabel('Display name').fill('Host');
    await host.getByRole('button',{name:'Host a party',exact:true}).last().click();
    await expect(host.getByRole('heading',{name:'At the table'})).toBeVisible();
    if(!launchPreview)await expect(host.getByRole('button',{name:'Open the party table'})).toHaveCount(0);
    await host.getByRole('button',{name:'Make an invitation code'}).click();
    await host.getByRole('button',{name:'Copy invitation code'}).click();
    const invite=await host.getByLabel('Selected invitation code').inputValue();
    expect(invite).toMatch(/^[a-f0-9]{48}\.[A-Za-z0-9_-]{64}$/);

    await guest.goto('/game-night');
    await guest.getByRole('button',{name:'Join a party',exact:true}).tap();
    await guest.getByLabel('Display name').fill('Nguyễn Thu Hà');
    await guest.getByLabel('Invitation code',{exact:true}).fill(invite);
    await guest.getByRole('button',{name:'Join a party',exact:true}).last().tap();
    await expect(guest.getByRole('heading',{name:'At the table'})).toBeVisible();
    expect(new URL(guest.url())).toMatchObject({pathname:`/game-night/${invite.split('.')[0]}`,search:'',hash:''});
    for (const page of [host,guest]) {
      const saved=await page.evaluate(() => JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
      expect(saved).not.toContain(invite.split('.')[1]);
    }
    await guest.getByRole('button',{name:/^Mosaic/}).tap();
    await expect(guest.getByRole('button',{name:/^Mosaic/})).toHaveAttribute('aria-pressed','true');
    await expect(host.getByRole('button',{name:/^Mosaic.*1 vote/})).toHaveAttribute('aria-pressed','false');
    await guest.getByRole('button',{name:'Mark ready',exact:true}).tap();
    await expect(host.locator('.night-party-roster li').filter({hasText:'Nguyễn Thu Hà'})).toContainText('Ready');
    await guest.reload();
    await expect(guest.getByRole('button',{name:/^Mosaic/})).toHaveAttribute('aria-pressed','true');
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({path:testInfo.outputPath('party-phone.png'),fullPage:true});

    await host.getByLabel('Choose the next host').selectOption({label:'Nguyễn Thu Hà'});
    await host.getByRole('button',{name:'Hand over hosting'}).click();
    await expect(host.getByRole('button',{name:'Copy invitation code'})).toHaveCount(0);
    await expect(host.getByLabel('Selected invitation code')).toHaveCount(0);
    await expect(guest.getByRole('button',{name:'Close party',exact:true})).toBeVisible();
    await expect(guest.getByRole('button',{name:/^Mosaic/})).toHaveAttribute('aria-pressed','false');
    expect(await host.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    await host.screenshot({path:testInfo.outputPath('party-desktop.png'),fullPage:true});
    await guest.getByRole('button',{name:'After Hours',exact:true}).tap();
    await guest.getByLabel('Language',{exact:true}).selectOption('de');
    await expect(guest.locator('main')).toHaveAttribute('lang','de');
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.getByLabel('Sprache',{exact:true}).selectOption('vi');
    await expect(guest.getByRole('heading',{name:'Đêm trò chơi'})).toBeVisible();
    await expect(guest.locator('main')).toHaveAttribute('data-theme','after-hours');
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({path:testInfo.outputPath('party-phone-after-hours-vi.png'),fullPage:true});
    const rosterRequest=`**/api/parties/${invite.split('.')[0]}`;
    await host.route(rosterRequest,route=>route.fulfill({status:503}));
    await expect(host.getByRole('status')).toContainText('Could not reach the party');
    await guest.getByRole('button',{name:'Đóng nhóm',exact:true}).tap();
    await guest.getByRole('group',{name:'Đóng nhóm này với mọi người?'}).getByRole('button',{name:'Đóng nhóm',exact:true}).tap();
    await host.unroute(rosterRequest);
    await expect(host.getByRole('alert')).toContainText('This party is unavailable');
    await expect(host.getByText('Could not reach the party.',{exact:false})).toHaveCount(0);
    expect(new URL(guest.url()).pathname).toBe('/game-night');
  }finally{await Promise.all([hostBrowser.close(),guestBrowser.close()]);}
});

test('three independent browser guests share a private local party without opening a game room',async({browser,baseURL})=>{
  test.skip(!preview,'Requires local development preview and a synthetic identity key.');
  const contexts=await Promise.all([0,1,2].map(()=>browser.newContext({baseURL})));
  try {
    const [host,friend,observer]=await Promise.all(contexts.map(async context=>{
      const page=await context.newPage(); await page.goto('/'); return page;
    })) as [Page,Page,Page];
    const party=await call(host,endpoint,{name:'Host',role:'player'});
    expect(party.status).toBe(201);
    const path=endpoint+'/'+party.data.id;
    expect((await contexts[0]!.cookies()).find(cookie=>cookie.name==='ot_session')?.httpOnly).toBe(true);
    expect((await call(observer,path)).status).toBe(404);
    const {status,data}=await call(host,path+'/invite',{});
    expect(status).toBe(201);
    const secret=data.invite;
    const joined=await call(friend,path+'/join',{invite:secret,name:'Friend',role:'player'});
    expect(joined.status).toBe(200);
    expect(joined.data.members).toHaveLength(2);
    expect((await call(observer,path+'/invite',{})).status).toBe(404);
    const epoch=joined.data.epoch;
    const vote=await call(friend,path+'/command',{type:'vote',epoch,version:0,gameId:'mosaic'});
    expect(vote.status).toBe(200);
    expect(vote.data.self.vote).toBe('mosaic');
    const hostView=await call(host,path);
    expect(hostView.data.self.vote).toBeNull();
    expect(hostView.data.tally).toContainEqual({gameId:'mosaic',votes:1});
    expect(hostView.data.members[1]).not.toHaveProperty('vote');
    const transfer=await call(host,path+'/command',{type:'transfer-host',epoch,memberId:joined.data.self.id});
    expect(transfer.status).toBe(200);
    expect((await call(observer,path+'/join',{invite:secret,name:'Observer',role:'spectator'})).status).toBe(404);
    expect((await contexts[2]!.cookies()).some(cookie=>cookie.name==='ot_session')).toBe(false);
    expect((await call(host,path+'/launch',{})).status).toBe(404);
    expect((await call(friend,path+'/launch',{})).status).toBe(launchPreview?400:404);
    expect(new URL(friend.url()).pathname).toBe('/');
  }finally{await Promise.all(contexts.map(context=>context.close()));}
});

test('Game Night opens Mosaic and Guildforge consecutively and returns guests to their retained results',async({browser,baseURL},testInfo)=>{
  test.skip(!preview||!uiPreview||!launchPreview,'Requires Game Night API, launch, and UI enabled.');
  test.setTimeout(60000);
  const hostBrowser=await browser.newContext({baseURL,viewport:{width:1440,height:1000}});
  const guestBrowser=await browser.newContext({baseURL,viewport:{width:320,height:760},isMobile:true,hasTouch:true});
  try{
    const [host,guest]=await Promise.all([hostBrowser.newPage(),guestBrowser.newPage()]);
    await host.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await host.goto('/game-night');
    await host.getByLabel('Display name').fill('Host');
    await host.getByRole('button',{name:'Host a party',exact:true}).last().click();
    await host.getByRole('button',{name:'Make an invitation code'}).click();
    await host.getByRole('button',{name:'Copy invitation code'}).click();
    const code=await host.getByLabel('Selected invitation code').inputValue();

    await guest.goto('/game-night');
    await guest.getByRole('button',{name:'Join a party',exact:true}).tap();
    await guest.getByLabel('Display name').fill('Guest');
    await guest.getByLabel('Invitation code',{exact:true}).fill(code);
    await guest.getByRole('button',{name:'Join a party',exact:true}).last().tap();
    const start=host.getByRole('button',{name:'Open the party table'});
    await expect(start).toBeDisabled();
    await host.getByRole('button',{name:/^Mosaic/}).click();
    await host.getByRole('button',{name:'Mark ready',exact:true}).click();
    await expect(start).toBeDisabled();
    await guest.getByRole('button',{name:'Mark ready',exact:true}).tap();
    await expect(start).toBeEnabled();
    await start.click();
    const hostLink=host.getByRole('link',{name:'Go to the game table'});
    const guestLink=guest.getByRole('link',{name:'Go to the game table'});
    await expect(host.getByLabel('Selected invitation code')).toHaveCount(0);
    await expect(hostLink).toHaveAttribute('href',/^\/t\/[A-Z0-9]{6}$/);
    await expect(guestLink).toHaveAttribute('href',(await hostLink.getAttribute('href'))!);
    await guest.getByRole('button',{name:'After Hours',exact:true}).tap();
    await expect(guest.locator('main')).toHaveAttribute('data-theme','after-hours');
    expect(await guest.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({path:testInfo.outputPath('linked-party-phone.png'),fullPage:true});

    await guestLink.tap();
    await hostLink.click();
    await expect(guest.getByRole('link',{name:'Back to Game Night'})).toBeVisible();
    await expect(host.getByRole('button',{name:'Add a bot'})).toHaveCount(0);
    await expect(host.getByRole('button',{name:'Copy link'})).toHaveCount(0);
    const begin=host.getByRole('button',{name:'Begin Mosaic'});
    await expect(begin).toBeEnabled();
    await host.screenshot({path:testInfo.outputPath('linked-lobby-desktop.png'),fullPage:true});
    await begin.click();
    await expect(guest.locator('.mx-game')).toBeVisible();
    await expect(guest.getByRole('navigation',{name:'Game Night'})).toBeVisible();
    await guest.screenshot({path:testInfo.outputPath('linked-match-phone.png'),fullPage:true});
    await guest.getByRole('link',{name:'Back to Game Night'}).tap();
    await expect(guest.getByRole('link',{name:'Go to the game table'})).toBeVisible();
    await guest.getByRole('link',{name:'Go to the game table'}).tap();
    await expect(guest.locator('.mx-game')).toBeVisible();

    const tableCode=new URL(guest.url()).pathname.split('/').at(-1);
    const tablePath=`/api/tables/${tableCode}`;
    const hostSeat=(await call(host,tablePath)).data.self;
    for(let turn=0;turn<20;turn++){
      const {data:room}=await call(host,tablePath);
      const player=room.game.active===hostSeat?host:guest;
      const action=nextMosaicMove(room.game,room.game.active);
      expect(action).toBeTruthy();
      await player.evaluate(({tableCode,matchId,revision,action})=>new Promise<void>((resolve,reject)=>{
        const ws=new WebSocket(`${location.origin.replace(/^http/,'ws')}/ws?table=${tableCode}`);
        ws.onopen=()=>ws.send(JSON.stringify({type:'GAME_ACTION',id:crypto.randomUUID(),matchId,expectedRevision:revision,action}));
        ws.onerror=()=>reject(Error('Could not reconnect the reserved seat.'));
        ws.onmessage=event=>{
          const message=JSON.parse(event.data);
          if(message.type==='ACTION_REJECTED') { ws.close(); reject(Error(message.error)); }
          if(message.type==='STATE'&&message.state.game.revision>revision) { ws.close(); resolve(); }
        };
      }),{tableCode,matchId:room.matchId,revision:room.game.revision,action});
    }
    await expect(guest.locator('.mx-result')).toBeVisible();
    const finalRoom=(await call(guest,tablePath)).data;
    const winningNames=finalRoom.game.winners.map((id:string)=>finalRoom.game.players.find((player:{id:string})=>player.id===id).name);
    await guest.getByRole('link',{name:'Back to Game Night'}).tap();
    const results=guest.getByRole('region',{name:'Game Night results'});
    await expect(results.getByText('Mosaic',{exact:true})).toBeVisible();
    for(const name of winningNames)await expect(results).toContainText(name);
    await expect(guest.getByRole('button',{name:'Mark ready',exact:true})).toBeVisible();
    await expect(guest.getByRole('link',{name:'Go to the game table'})).toHaveCount(0);
    expect(await guest.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({path:testInfo.outputPath('linked-result-phone.png'),fullPage:true});
    const replay=guest.getByRole('link',{name:'Mosaic replays',exact:true});
    if(replayPreview){
      await replay.tap();
      await expect(guest.getByRole('heading',{name:'Mosaic replay',exact:true})).toBeVisible();
      const slider=guest.getByRole('slider',{name:'Move'});
      await expect(slider).toHaveValue('0');
      await guest.getByRole('button',{name:'Next move',exact:true}).tap();
      await expect(slider).toHaveValue('1');
      await slider.press('End');
      await expect(slider).toHaveValue('20');
      await expect(guest.getByRole('status')).toHaveText('Final board');
      for(const name of winningNames)await expect(guest.getByRole('heading',{name,exact:true})).toBeVisible();
      await expect(guest.getByRole('table')).toHaveCount(2);
      expect(await guest.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await guest.getByRole('link',{name:'Back to Game Night'}).tap();
      await expect(guest.getByRole('heading',{name:'Game Night',exact:true})).toBeVisible();
    }else await expect(replay).toHaveCount(0);

    await host.getByRole('link',{name:'Back to Game Night'}).click();
    await host.getByRole('button',{name:/^Guildforge/}).click();
    await host.getByRole('button',{name:'Mark ready',exact:true}).click();
    await guest.getByRole('button',{name:'Mark ready',exact:true}).tap();
    await host.getByRole('button',{name:'Open the party table'}).click();
    await guest.getByRole('link',{name:'Go to the game table'}).tap();
    await host.getByRole('link',{name:'Go to the game table'}).click();
    await host.getByRole('button',{name:'Begin Guildforge'}).click();
    await expect(guest.locator('.gf-status')).toBeVisible();
    const gfCode=new URL(guest.url()).pathname.split('/').at(-1)!;
    const gfPath=`/api/tables/${gfCode}`;
    const gfHostSeat=(await call(host,gfPath)).data.self;
    for(let step=0;step<240;step++){
      const {data:room}=await call(host,gfPath);
      if(room.game.phase==='GAME_OVER')break;
      const player=room.game.active===gfHostSeat?host:guest;
      const view=player===host?room:(await call(guest,gfPath)).data;
      const action=nextGuildforgeMove(view.game);
      expect(action).toBeTruthy();
      await player.evaluate(({tableCode,matchId,revision,action})=>new Promise<void>((resolve,reject)=>{
        const ws=new WebSocket(`${location.origin.replace(/^http/,'ws')}/ws?table=${tableCode}`);
        ws.onopen=()=>ws.send(JSON.stringify({type:'GAME_ACTION',id:crypto.randomUUID(),matchId,expectedRevision:revision,action}));
        ws.onerror=()=>reject(Error('Could not complete the Guildforge seat action.'));
        ws.onmessage=event=>{
          const message=JSON.parse(event.data);
          if(message.type==='ACTION_REJECTED') { ws.close(); reject(Error(message.error)); }
          if(message.type==='STATE'&&message.state.game.revision>revision) { ws.close(); resolve(); }
        };
      }),{tableCode:gfCode,matchId:view.matchId,revision:view.game.revision,action});
    }
    await expect(guest.getByRole('heading',{name:/^(?:Winner|Shared win): /})).toBeVisible();
    await guest.getByRole('link',{name:'Back to Game Night'}).tap();
    await expect(results.getByText('Guildforge',{exact:true})).toBeVisible();
    await results.locator('summary').tap();
    await expect(results.getByText('Mosaic',{exact:true})).toBeVisible();

    await host.getByRole('link',{name:'Back to Game Night'}).click();
    await host.getByRole('button',{name:/^Mosaic/}).click();
    await host.getByRole('button',{name:'Mark ready',exact:true}).click();
    await guest.getByRole('button',{name:'Mark ready',exact:true}).tap();
    await host.getByRole('button',{name:'Open the party table'}).click();
    await guest.getByRole('link',{name:'Go to the game table'}).tap();
    await expect(guest.getByRole('link',{name:'Back to Game Night'})).toBeVisible();
    await expect(guest.locator('.club-roster li').filter({hasText:'Guest'})).toContainText('Here');
    await host.getByRole('button',{name:'Cancel the table'}).click();
    await host.getByRole('group',{name:'Close this table and vote again?'}).getByRole('button',{name:'Cancel the table'}).click();
    await expect(guest.getByRole('heading',{name:'Game Night',exact:true})).toBeVisible();
    await expect(results.getByText('Guildforge',{exact:true})).toBeVisible();
    await results.locator('summary').tap();
    await expect(results.getByText('Mosaic',{exact:true})).toBeVisible();
  }finally{await Promise.all([hostBrowser.close(),guestBrowser.close()]);}
});
