import {expect,test,type Browser,type BrowserContext,type Page} from '@playwright/test';

const enabled=process.env.VITE_DISABLE_NEW_GAMES!=='1'&&process.env.OPENTAVERNS_DISABLE_NEW_GAMES!=='1';
const capability='/api/capabilities';
const legacyCapability='/api/previews/new-games';
type Title='cipher'|'guildforge';
type Row={id:string;name:string;master?:boolean;team?:string;handCount?:number;score?:number|null};
type View={
  matchId:string;self:string|null;game:{
    revision:number;phase:string;active:string|null;players:Row[];winners?:string[];round?:number;
    self:{id:string;key?:Array<string>|null;hand?:string[]}|null;
    locale?:string;cells?:Array<{word:string;mark:string|null}>;
  };
};
const getView=async(context:BrowserContext,path:string):Promise<View>=>{
  const response=await context.request.get('/api/tables/'+path);
  expect(response.ok()).toBe(true);
  return response.json();
};
async function setup(browser:Browser,baseURL:string|undefined,gameId:Title,seats:number){
  const contexts=await Promise.all(Array.from({length:seats+1},(_,i)=>browser.newContext({
    baseURL,viewport:i===1?{width:320,height:760}:{width:1200,height:850},hasTouch:i===1,
  })));
  try{
    const created=await contexts[0]!.request.post('/api/tables',{data:{gameId,name:'Host',...(gameId==='cipher'?{cipherLocale:'de'}:{})}});
    expect(created.status()).toBe(201);
    const {code}=await created.json() as {code:string};
    for(let i=1;i<contexts.length;i++){
      const joined=await contexts[i]!.request.post('/api/tables/'+code+'/join',{data:{name:'Guest '+i,spectator:i===seats}});
      expect(joined.ok()).toBe(true);
    }
    const host=await contexts[0]!.newPage();
    await host.goto('/t/'+code);
    const title=gameId==='cipher'?'Cipher':'Guildforge';
    await expect(host.getByRole('button',{name:'Begin '+title,exact:true})).toBeVisible();
    await expect.poll(async()=>{
      const snapshot=await (await contexts[0]!.request.get('/api/tables/'+code)).json() as
        {self:string;seats:{id:string;connected:boolean}[]};
      return snapshot.seats.some(seat=>seat.id===snapshot.self&&seat.connected);
    }).toBe(true);
    // The existing ordinary-table host migrates to the first live seat when
    // the initial host has not connected. Connect the host first here.
    const others=await Promise.all(contexts.slice(1).map(async context=>{
      const page=await context.newPage();await page.goto('/t/'+code);return page;
    }));
    const pages=[host,...others];
    return {contexts,pages,code};
  }catch(error){await Promise.all(contexts.map(context=>context.close()));throw error;}
}
const end=async(contexts:BrowserContext[])=>Promise.all(contexts.map(context=>context.close()));
const selectTitle=(page:Page,title:string)=>page.getByRole('button',{name:'Choose '+title,exact:true});

test('the shelf hides Cipher and Guildforge and refuses tables when rolled back',async({page,context})=>{
  test.skip(enabled);
  await page.goto('/');
  await expect(selectTitle(page,'Cipher')).toHaveCount(0);
  await expect(selectTitle(page,'Guildforge')).toHaveCount(0);
  const c=await context.request.get(capability);
  expect((await c.json()).games).not.toContain('cipher');
  expect(c.headers()['set-cookie']).toBeUndefined();
  expect(await (await context.request.get(legacyCapability)).json()).toEqual({enabled:false});
  for(const gameId of ['cipher','guildforge']){
    const response=await context.request.post('/api/tables',{data:{gameId,name:'Host'}});
    expect(response.ok()).toBe(false);
  }
});

test('the ordinary shelf serves Cipher and Guildforge with localized boards and role-separated terminal state',async({browser,baseURL,page},info)=>{
  test.skip(!enabled);
  await page.setViewportSize({width:1440,height:960});
  await page.goto('/');
  const cap=await page.request.get(capability);
  expect(cap.headers()['cache-control']).toBe('no-store');
  expect(cap.headers()['set-cookie']).toBeUndefined();
  expect((await cap.json()).games).toEqual(expect.arrayContaining(['cipher','guildforge']));
  expect(await (await page.request.get(legacyCapability)).json()).toEqual({enabled:false});
  await expect(selectTitle(page,'Cipher')).toBeVisible();
  await expect(selectTitle(page,'Guildforge')).toBeVisible();
  await page.screenshot({path:info.outputPath('shelf-12-1440-daylight.png'),fullPage:true});
  await page.setViewportSize({width:320,height:800});
  await page.getByRole('button',{name:/After Hours/i}).click();
  await page.screenshot({path:info.outputPath('shelf-12-320-afterhours.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const {contexts,pages,code}=await setup(browser,baseURL,'cipher',4);
  try{
    await expect(pages[0]!.getByRole('button',{name:'Add a bot',exact:true})).toBeVisible();
    await pages[0]!.getByRole('button',{name:'Begin Cipher',exact:true}).click();
    await Promise.all(pages.map(p=>expect(p.locator('.cipher-sheet')).toBeVisible()));
    const views=await Promise.all(contexts.map(c=>getView(c,code)));
    const publicGame=views[4]!.game;
    expect(publicGame.self).toBeNull();
    expect(publicGame.locale).toBe('de');
    expect(publicGame.cells).toHaveLength(20);
    expect(publicGame.cells?.every(c=>c.mark===null)).toBe(true);
    expect(Object.keys(publicGame)).not.toContain('key');
    const masterIndex=views.findIndex(v=>v.game.self?.key&&v.game.players.some(p=>p.id===v.self&&p.team===v.game.active));
    const guesserIndex=views.findIndex(v=>v.self&&v.game.players.some(p=>p.id===v.self&&!p.master&&p.team===v.game.active));
    expect(masterIndex).toBeGreaterThanOrEqual(0);
    expect(guesserIndex).toBeGreaterThanOrEqual(0);
    const master=pages[masterIndex]!,guesser=pages[guesserIndex]!;
    await expect(master.getByText('Private decoding key',{exact:true})).toBeVisible();
    await expect(guesser.getByText('Private decoding key',{exact:true})).toHaveCount(0);
    await expect(pages[4]!.getByText('Private decoding key',{exact:true})).toHaveCount(0);
    const trap=views[masterIndex]!.game.self!.key!.indexOf('trap');
    expect(trap).toBeGreaterThanOrEqual(0);
    await master.getByLabel('Clue',{exact:true}).fill('Xylophon');
    await master.getByRole('button',{name:'Transmit clue',exact:true}).press('Enter');
    await expect(guesser.locator('.cipher-board button')).toHaveCount(20);
    await guesser.locator('.cipher-board button').nth(trap).click();
    await guesser.getByRole('button',{name:/Confirm guess/}).click();
    await expect(pages[4]!.getByRole('heading',{name:'Case closed',exact:true})).toBeVisible();
    await guesser.reload();
    await expect(guesser.getByRole('heading',{name:'Case closed',exact:true})).toBeVisible();
    expect((await getView(contexts[guesserIndex]!,code)).game.self?.key).toBeNull();
    expect(await pages[1]!.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }finally{await end(contexts);}
});

for(const seats of [2,3,4])test(`Guildforge plays twelve rounds for ${seats} seats from the phone and keeps other hands private`,async({browser,baseURL,page})=>{
  test.skip(!enabled);
  await page.goto('/');
  await expect(selectTitle(page,'Guildforge')).toBeVisible();
  const {contexts,pages,code}=await setup(browser,baseURL,'guildforge',seats);
  try{
    await pages[0]!.getByRole('button',{name:'Begin Guildforge',exact:true}).click();
    await Promise.all(pages.map(p=>expect(p.locator('main.gf')).toBeVisible()));
    const firstViews=await Promise.all(contexts.map(c=>getView(c,code)));
    const watcher=contexts[seats]!,watchPage=pages[seats]!;
    expect(firstViews[seats]!.game.self).toBeNull();
    for(const view of firstViews){
      expect(view.game.players).toHaveLength(seats);
      for(const row of view.game.players){
        expect(row.score).toBeNull();
        for(const hidden of ['hand','deck','discard']) expect(row).not.toHaveProperty(hidden);
      }
    }
    for(const view of firstViews.slice(0,seats)){
      expect(view.game.self?.id).toBe(view.self);
      expect(view.game.self?.hand).toHaveLength(5);
    }
    const initialActive=firstViews.findIndex(v=>v.self===v.game.active);
    expect(initialActive).toBeGreaterThanOrEqual(0);
    const move=async(index:number,buy=false)=>{
      await pages[index]!.getByRole('button',{name:'Go to market',exact:true}).click();
      if(buy)await pages[index]!.getByRole('button',{name:'Buy: Bench Seal',exact:true}).click();
      await pages[index]!.getByRole('button',{name:'End turn',exact:true}).click();
    };
    const turns=Array<number>(seats).fill(0);
    for(let turn=0;turn<12*seats;turn++){
      const index=(initialActive+turn)%seats;
      await move(index,turn===0);
      turns[index]=turns[index]!+1;
      if(turn===1){
        // Wait for the acknowledged end before reloading the phone and checking its own hand.
        await expect.poll(async()=> (await getView(watcher,code)).game.revision).toBe(5);
        await pages[1]!.reload();
        await expect(pages[1]!.locator('main.gf')).toBeVisible();
        const views=await Promise.all(contexts.map(c=>getView(c,code)));
        expect(views.every(v=>v.game.revision===5)).toBe(true);
        expect(views[1]!.game.self?.id).toBe(firstViews[1]!.self);
        expect(views[1]!.game.self?.hand).toHaveLength(5);
        expect(views[seats]!.game.self).toBeNull();
      }
    }
    expect(turns).toEqual(Array<number>(seats).fill(12));
    await expect.poll(async()=> (await getView(watcher,code)).game.phase).toBe('GAME_OVER');
    await watchPage.reload();
    const standings=watchPage.locator('ol.gf-seats li');
    await expect(standings).toHaveCount(seats);
    const final=await getView(watcher,code);
    expect(final.matchId).toBe(firstViews[0]!.matchId);
    expect(final.game).toMatchObject({self:null,active:null,round:12,revision:24*seats+1,winners:[firstViews[initialActive]!.self]});
    for(const [index,v] of firstViews.slice(0,seats).entries()){
      const player=final.game.players.find(row=>row.id===v.self)!;
      const score=index===initialActive?4:3;
      expect(player.score).toBe(score);
      expect(player).not.toHaveProperty('hand');
      await expect(standings.filter({has:watchPage.getByText(player.name,{exact:true})}).locator('b')).toHaveText(String(score));
    }
    expect(await pages[1]!.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }finally{await end(contexts);}
});
