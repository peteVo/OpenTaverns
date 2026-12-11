import {expect,test} from '@playwright/test';
import type {View} from '@opentaverns/guildforge/client';

const gamePreview=process.env.OPENTAVERNS_NEW_GAMES_PREVIEW==='1'&&process.env.VITE_NEW_GAMES_PREVIEW==='1';
const replayPreview=process.env.OPENTAVERNS_GUILDFORGE_REPLAY_PREVIEW==='1'&&process.env.VITE_GUILDFORGE_REPLAY_PREVIEW==='1';
type Table={code:string;matchId:string;self:string|null;game:View|null;guildforgeReplayAvailable?:boolean};

test('Guildforge replay reviews a real match without revealing another player’s private zones',async({browser,baseURL},info)=>{
 test.skip(!gamePreview,'Requires the isolated Guildforge gameplay preview.');
 const contexts=await Promise.all([
  browser.newContext({baseURL,viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce'}),
  browser.newContext({baseURL,viewport:{width:1280,height:940},reducedMotion:'reduce'}),
  browser.newContext({baseURL,viewport:{width:360,height:800},reducedMotion:'reduce'}),
 ]);
 try{
  const owner=contexts[0]!,made=await owner.request.post('/api/tables',{data:{gameId:'guildforge',name:'Host'}});
  expect(made.status()).toBe(201);
  const {code}=await made.json() as Table,url='/api/tables/'+code;
  for(let i=1;i<contexts.length;i++)expect((await contexts[i]!.request.post(url+'/join',{data:{name:i===1?'Guest':'Watcher',spectator:i===2}})).ok()).toBe(true);
  const reads:{url:string;method:string}[]=[];
  for(const c of contexts)c.on('request',req=>{
   if(req.url().includes('/api/previews/guildforge-replay/'))reads.push({url:req.url(),method:req.method()});
  });
  const pages=await Promise.all(contexts.map(c=>c.newPage()));
  await pages[0]!.goto('/t/'+code);
  await expect.poll(async()=>{const r=await(await owner.request.get(url)).json();return r.seats.some((s:{id:string;connected:boolean})=>s.id===r.self&&s.connected);}).toBe(true);
  await Promise.all(pages.slice(1).map(p=>p.goto('/t/'+code)));
  await pages[0]!.getByRole('button',{name:'Begin Guildforge',exact:true}).click();
  for(const p of pages){
   await expect(p.locator('.gf')).toBeVisible();
   await expect(p.getByRole('button',{name:'Review this match'})).toHaveCount(0);
  }
  const views=await Promise.all(contexts.slice(0,2).map(async c=>(await(await c.request.get(url)).json()) as Table));
  const startingSeat=views.findIndex(v=>v.self===v.game?.active);
  expect(startingSeat).toBeGreaterThanOrEqual(0);
  // All real human room actions. Only the first turn buys, so the exact
  // revision and the market change are observable in the archived replay.
  for(let turn=0;turn<24;turn++){
   const player=pages[(startingSeat+turn)%2]!;
   await player.getByRole('button',{name:'Go to market',exact:true}).click();
   if(turn===0){
    await player.getByRole('button',{name:'Buy: Bench Seal',exact:true}).click();
    await expect(player.getByRole('button',{name:'Buy: Bench Seal',exact:true})).toHaveCount(0);
   }
   await player.getByRole('button',{name:'End turn',exact:true}).click();
  }
  const watcher=pages[2]!,host=pages[0]!,guest=pages[1]!;
  for(const p of pages)await expect(p.getByRole('heading',{name:'Final standings',exact:true})).toBeVisible();
  expect(reads).toEqual([]);
  await expect(watcher.getByRole('button',{name:'Review this match'})).toHaveCount(0);
  if(!replayPreview){
   for(const p of pages)await expect(p.locator('.gf-replay')).toHaveCount(0);
   return;
  }
  const stem='/api/previews/guildforge-replay/'+code+'/'+views[0]!.matchId+'/';
  const open=host.getByRole('button',{name:'Review this match'}),panel=host.getByRole('region',{name:'Match replay'});
  // The unavailable response must not leave private content behind; a new
  // explicit retry uses the real local service.
  await host.route('**'+stem+'0',r=>r.fulfill({status:404,contentType:'application/json',body:'{}'}),{times:1});
  await open.press('Enter');
  await expect(panel.getByRole('status')).toHaveText('This replay is not available.');
  await expect(panel.getByRole('list',{name:'Your hand'})).toHaveCount(0);
  await panel.getByRole('button',{name:'Try again'}).tap();
  await expect(panel.getByRole('status')).toHaveText('Step 0 of 49 · Round 1 / 12 · Workshop');
  const expectedHand=(seat:number)=>[...new Set(views[seat]!.game!.self!.hand)].map(card=>
   (card==='seal'?'Bench Seal':'Rivet')+' ×'+views[seat]!.game!.self!.hand.filter(c=>c===card).length);
  await expect(panel.getByRole('list',{name:'Your hand'}).getByRole('listitem')).toHaveText(expectedHand(0));
  const guestPanel=guest.getByRole('region',{name:'Match replay'});
  const guestFrame=guest.waitForResponse(r=>r.url()===baseURL+stem+'0');
  await guest.getByRole('button',{name:'Review this match'}).press('Enter');
  await expect(guestPanel.getByRole('list',{name:'Your hand'}).getByRole('listitem')).toHaveText(expectedHand(1));
  const decoded=await(await guestFrame).json();
  expect(decoded.self).toEqual({seat:1,hand:views[1]!.game!.self!.hand});
  expect(JSON.stringify(decoded)).not.toMatch(/"deck"|"discard"|"seed"|"rng"|"replay"|"memberId"|"actionId"/);
  await guestPanel.screenshot({path:info.outputPath('opening-desktop.png')});
  const slider=panel.getByRole('slider',{name:'Step'});
  await slider.press('ArrowRight');
  await expect(panel.getByRole('status')).toHaveText('Step 1 of 49 · Round 1 / 12 · Market');
  await expect(panel.getByText(/^Played this turn: Rivet/)).toBeVisible();
  await panel.getByText('Market stock',{exact:true}).tap();
  const stock=views[0]!.game!.market.seal!;
  await expect(panel.locator('.gf-replay-market').getByText('Bench Seal: '+stock,{exact:true})).toBeVisible();
  await panel.getByRole('button',{name:'Next step'}).tap();
  await expect(panel.getByRole('status')).toHaveText('Step 2 of 49 · Round 1 / 12 · Market');
  await expect(panel.locator('.gf-replay-market').getByText('Bench Seal: '+(stock-1),{exact:true})).toBeVisible();
  expect(await host.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await slider.evaluate(input=>input.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  await panel.screenshot({path:info.outputPath('market-mobile-320.png')});
  await slider.press('End');
  await expect(panel.getByRole('status')).toHaveText('Step 49 of 49 · Round 12 / 12 · Final standings');
  await expect(panel.getByText('Winner: '+views[startingSeat]!.game!.players[startingSeat]!.name,{exact:true})).toBeVisible();
  // A stale original frame can't be restored after closing; a shape with
  // extra hidden fields or a different viewer must not render at all.
  let seen!:()=>void,release!:()=>void,done!:()=>void;
  const started=new Promise<void>(r=>{seen=r;}),hold=new Promise<void>(r=>{release=r;}),finished=new Promise<void>(r=>{done=r;});
  await host.route('**'+stem+'48',async route=>{
   try{const response=await route.fetch();seen();await hold;await route.fulfill({response}).catch(()=>{});}
   finally{done();}
  },{times:1});
  await slider.press('ArrowLeft');await started;
  await host.getByRole('button',{name:'Close replay',exact:true}).press('Enter');
  release();await finished;
  await expect(panel).toHaveCount(0);
  await expect(open).toBeFocused();
  await host.route('**'+stem+'0',async route=>{
   const response=await route.fetch();
   const body=await response.json();
   await route.fulfill({response,json:{...body,self:{...body.self,seat:1},seed:123}});
  },{times:1});
  await open.press('Enter');
  await expect(panel.getByRole('status')).toHaveText('This replay is not available.');
  await expect(panel.getByRole('list',{name:'Your hand'})).toHaveCount(0);
  await panel.getByRole('button',{name:'Try again'}).tap();
  await host.locator('.club-language').selectOption('de');
  await expect(host.getByRole('region',{name:'Partieverlauf'}).getByRole('status')).toContainText('Schritt 0 von 49');
  await guest.locator('.club-language').selectOption('vi');
  await expect(guest.getByRole('region',{name:'Diễn biến ván chơi'}).getByRole('status')).toContainText('Bước 0 trên 49');
  expect(reads.every(r=>r.method==='GET'&&r.url.startsWith(baseURL+stem)&&/^\d+$/.test(r.url.slice((baseURL+stem).length)))).toBe(true);
  await host.getByRole('button',{name:'Erneut spielen',exact:true}).click();
  for(const p of pages)await expect(p.locator('.gf-replay')).toHaveCount(0);
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
