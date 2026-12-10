import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { nextBotAction } from '../../packages/clockwork-couriers/src/simulate';
import type { View } from '../../packages/clockwork-couriers/src/types';
type Room={code:string;matchId:string;self:string|null;host:string;game:View;deadlineAt:number|null;seats:{id:string;connected:boolean;bot:boolean}[]};
type WireWindow=Window&{ccWire?:WebSocket};
const state=(page:Page,code:string):Promise<Room>=>page.evaluate(async code=>(await(await fetch(`/api/tables/${code}`)).json()),code);
async function wire(page:Page,code:string){if(page.url().includes('/t/')){await expect(page.locator('.cc, main.club-lobby')).toBeVisible();await expect(page.locator('.club-connection')).toHaveCount(0);}await page.evaluate(code=>new Promise<void>((resolve,reject)=>{const w=window as WireWindow;w.ccWire?.close();const ws=new WebSocket(`${location.origin.replace(/^http/,'ws')}/ws?table=${code}`);w.ccWire=ws;ws.onopen=()=>resolve();ws.onerror=()=>reject(Error('Socket failed'));}),code);}
async function raw(page:Page,room:Room,action:object,id=crypto.randomUUID(),revision=room.game.revision,matchId=room.matchId){return page.evaluate(({action,id,revision,matchId})=>new Promise<{type:string;error?:string}>(resolve=>{const ws=(window as WireWindow).ccWire!;const listener=(e:MessageEvent)=>{const m=JSON.parse(e.data);if(['STATE','ACTION_ACK','ACTION_REJECTED'].includes(m.type)){ws.removeEventListener('message',listener);resolve(m);}};ws.addEventListener('message',listener);ws.send(JSON.stringify({type:'GAME_ACTION',id,action,expectedRevision:revision,matchId}));}),{action,id,revision,matchId});}
const devKey='e2e-only-key-abcdefghijklmnopqrstuvwxyz0123456789';
async function advance(page:Page,code:string){const r=await page.request.post(`/api/debug/tables/${code}/advance`,{headers:{'x-opentaverns-dev-key':devKey}});expect(r.ok(),await r.text()).toBe(true);}
async function noOverflow(page:Page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}

test('five private seats complete a match with parallel locks, retries, reconnect, spectators and fresh rematch',async({browser})=>{
  test.setTimeout(180000);
  const contexts=await Promise.all(Array.from({length:6},()=>browser.newContext({viewport:{width:390,height:844}})));
  try{
    const pages=await Promise.all(contexts.map(c=>c.newPage()));for(const p of pages)await p.goto('/');
    const host=pages[0]!,created=await host.request.post('/api/tables',{data:{name:'Dispatch',gameId:'clockwork-couriers'}});expect(created.ok()).toBe(true);const first=await created.json(),code=first.code;
    for(let i=1;i<6;i++)expect((await pages[i]!.request.post(`/api/tables/${code}/join`,{data:{name:`Robot ${i}`,spectator:i===5}})).ok()).toBe(true);
    for(const p of pages){await p.goto(`/t/${code}`);await wire(p,code);}
    expect((await host.request.post(`/api/tables/${code}/start`,{data:{}})).ok()).toBe(true);
    let room=await state(host,code);const intent=nextBotAction(room.game,room.self!)!;const retryId=crypto.randomUUID();expect((await raw(host,room,intent,retryId)).type).toBe('STATE');
    const locked=await state(host,code);expect(locked.game.self!.program).toEqual(intent.program);expect((await raw(host,locked,intent,retryId)).type).toBe('ACTION_ACK');expect((await state(host,code)).game.revision).toBe(locked.game.revision);
    const publicView=(await state(pages[5]!,code)).game;expect(publicView.self).toBeNull();expect(publicView.revealed).toBeNull();expect(publicView.rounds).toHaveLength(0);for(const key of ['programs','seed','rng','actionLog','serial'])expect(publicView).not.toHaveProperty(key);expect(JSON.stringify(publicView)).not.toContain('"commands"');
    expect((await raw(host,locked,intent)).type).toBe('ACTION_REJECTED');
    await host.reload();await expect(host.locator('.cc-lock-note')).toBeVisible();expect((await state(host,code)).game.self!.program).toEqual(intent.program);await wire(host,code);
    const before=await state(pages[1]!,code),id=before.self!;
    for(const action of [{type:'SET_SCORE',score:999},{type:'MOVE_ROBOT',x:1,y:1},{type:'RESOLVE_TICK',tick:1},{type:'TIMEOUT'},{type:'CLAIM_PARCEL',contract:'missing'},{type:'DELIVER',points:999},{...nextBotAction(before.game,id)!,actor:room.self},{type:'LOCK_PROGRAM',round:1,program:{commands:['FLY','EAST','WAIT'],priority:null}},{type:'LOCK_PROGRAM',round:1,program:{commands:['WAIT','WAIT','WAIT'],priority:0}},{type:'LOCK_PROGRAM',round:1,program:{commands:['EAST','EAST','EAST'],priority:[0,1,2]}}])expect((await raw(pages[1]!,before,action)).type).toBe('ACTION_REJECTED');
    expect((await raw(pages[1]!,before,nextBotAction(before.game,id)!,crypto.randomUUID(),99999)).type).toBe('ACTION_REJECTED');
    // Every seat can submit against the same planning revision, regardless of arrival order.
    for(let i=1;i<5;i++){const r=await state(pages[i]!,code);expect((await raw(pages[i]!,r,nextBotAction(r.game,r.self!)!,crypto.randomUUID(),room.game.planningRevision)).type).toBe('STATE');}
    await expect.poll(async()=>(await state(host,code)).game.phase).toBe('PROGRAM_REVEAL');room=await state(host,code);expect(Object.keys(room.game.revealed!)).toHaveLength(5);
    await pages[2]!.reload();await expect(pages[2]!.locator('.cc-programmer .cc-program-reveal')).toBeVisible();await wire(pages[2]!,code);
    let safety=0,pickupReconnect=false,deliveryReconnect=false;
    while(room.game.phase!=='MATCH_OVER'&&safety++<700){
      if(room.game.phase==='PLANNING')for(let i=0;i<5;i++){const r=await state(pages[i]!,code);const a=nextBotAction(r.game,r.self!);if(a)await raw(pages[i]!,r,a);}
      else if(process.env.OPENTAVERNS_E2E_SCENARIOS)await advance(host,code);
      else await host.waitForTimeout(200);
      room=await state(host,code);
      if(process.env.OPENTAVERNS_E2E_SCENARIOS){
        const event=room.game.history.at(-1)?.parcels.find(e=>e.type==='PICKUP'?!pickupReconnect:!deliveryReconnect);
        if(event){const page=pages[room.seats.findIndex(s=>s.id===event.player)]!,before=room.game.players.find(p=>p.id===event.player)!;await page.reload();await expect(page.locator('.cc-city')).toBeVisible();await wire(page,code);const restored=(await state(page,code)).game.players.find(p=>p.id===event.player)!;expect(restored.position).toEqual(before.position);expect(restored.cargo).toBe(before.cargo);expect(restored.score).toBe(before.score);if(event.type==='PICKUP')pickupReconnect=true;else deliveryReconnect=true;}
      }
    }
    if(process.env.OPENTAVERNS_E2E_SCENARIOS){expect(pickupReconnect).toBe(true);expect(deliveryReconnect).toBe(true);}expect(room.game.phase).toBe('MATCH_OVER');expect(room.game.history).toHaveLength(24);expect(room.game.rounds).toHaveLength(8);expect(room.game.winners.length).toBeGreaterThan(0);expect(room.game.players.some(p=>p.deliveries>0)).toBe(true);
    for(const tick of room.game.history)expect(new Set(tick.movements.map(m=>`${m.to.x},${m.to.y}`)).size).toBe(5);
    expect((await raw(pages[5]!,room,intent)).type).toBe('ACTION_REJECTED');
    const currentHost=pages[room.seats.findIndex(s=>s.id===room.host)]!,nonHost=pages[room.seats.findIndex(s=>s.id!==room.host)]!;expect((await nonHost.request.post(`/api/tables/${code}/rematch`,{data:{}})).ok()).toBe(false);
    const oldMatch=room.matchId,oldMap=room.game.city;expect((await currentHost.request.post(`/api/tables/${code}/rematch`,{data:{}})).ok()).toBe(true);room=await state(host,code);expect(room.matchId).not.toBe(oldMatch);expect(room.game.round).toBe(1);expect(room.game.history).toHaveLength(0);expect(room.game.players.every(p=>p.score===0&&p.passes===2&&p.cargo===null)).toBe(true);expect(room.game.city).toBeDefined();expect(oldMap.edges.length).toBe(room.game.city.edges.length);
    expect((await raw(host,room,intent,crypto.randomUUID(),room.game.revision,oldMatch)).type).toBe('ACTION_REJECTED');expect((await raw(host,room,intent,retryId)).type).toBe('ACTION_ACK');
    await expect(pages[5]!.locator('.cc-city')).toBeVisible();expect((await state(pages[5]!,code)).game.self).toBeNull();
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});

test('mobile command editing, reorder, draft recovery, keyboard, Rules and one atomic lock',async({browser})=>{
  const contexts=await Promise.all([0,1].map(()=>browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})));
  try{const pages=await Promise.all(contexts.map(c=>c.newPage()));for(const p of pages)await p.goto('/');const host=pages[0]!,other=pages[1]!;
    await host.getByRole('button',{name:/Choose Clockwork Couriers/}).click();await host.getByPlaceholder('What should friends call you?').fill('Nguyễn Huệ');await host.getByRole('button',{name:/Create a table/}).click();await expect(host.locator('main.club-lobby')).toBeVisible();const code=host.url().split('/').pop()!;
    await other.request.post(`/api/tables/${code}/join`,{data:{name:'Werkstattkurier'}});await other.goto(`/t/${code}`);await expect(host.getByRole('button',{name:'Begin deliveries'})).toBeEnabled();await host.getByRole('button',{name:'Begin deliveries'}).tap();await expect(host.locator('.cc-city')).toBeVisible();
    await host.locator('.cc-directions').getByRole('button',{name:'Step 1: East',exact:true}).tap();await host.locator('.cc-directions').getByRole('button',{name:'Step 2: South',exact:true}).tap();await host.locator('.cc-directions').getByRole('button',{name:'Step 3: West',exact:true}).tap();await host.getByRole('button',{name:'Attach pass to selected step'}).tap();await expect(host.locator('.cc-slot-pass')).toHaveCount(1);
    await host.getByRole('button',{name:'Swap steps 1, 2',exact:true}).tap();await expect(host.locator('.cc-slot').first()).toHaveAttribute('aria-label','Step 1: South');
    await host.reload();await expect(host.locator('.cc-slot').first()).toHaveAttribute('aria-label','Step 1: South');await expect(host.locator('.cc-slot-pass')).toHaveCount(1);
    await host.getByRole('button',{name:'Rules',exact:true}).tap();await expect(host.getByRole('dialog')).toContainText('Direct two-robot swaps');await host.getByRole('button',{name:'Close rules'}).tap();await expect(host.locator('.cc-slot-pass')).toHaveCount(1);
    await host.locator('.cc-contract').first().tap();await expect(host.locator('.cc-highlight')).toHaveCount(2);await host.locator('.cc-directions button').first().focus();await host.keyboard.press('ArrowRight');
    const before=await state(host,code);await host.getByRole('button',{name:'Lock three commands',exact:true}).tap();await expect(host.locator('.cc-lock-note')).toBeVisible();expect((await state(host,code)).game.revision).toBe(before.game.revision+1);expect((await state(other,code)).game.revealed).toBeNull();await noOverflow(host);
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});

for(const count of [2,3,4])test(`${count} independent seats finish all eight rounds`,async({browser})=>{
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS);
  const contexts=await Promise.all(Array.from({length:count},()=>browser.newContext()));
  try{const pages=await Promise.all(contexts.map(c=>c.newPage()));for(const p of pages)await p.goto('/');const host=pages[0]!,created=await(await host.request.post('/api/tables',{data:{name:'Host',gameId:'clockwork-couriers',seed:40+count}})).json(),code=created.code;
    for(let i=1;i<count;i++)await pages[i]!.request.post(`/api/tables/${code}/join`,{data:{name:`Courier ${i}`}});for(const p of pages)await wire(p,code);expect((await host.request.post(`/api/tables/${code}/start`,{data:{}})).ok()).toBe(true);
    let room=await state(host,code),steps=0;while(room.game.phase!=='MATCH_OVER'&&steps++<80){if(room.game.phase==='PLANNING')for(const p of pages){const r=await state(p,code),a=nextBotAction(r.game,r.self!);expect(a).not.toBeNull();expect((await raw(p,r,a!)).type).toBe('STATE');}else await advance(host,code);room=await state(host,code);}
    expect(room.game.phase).toBe('MATCH_OVER');expect(room.game.history).toHaveLength(24);expect(room.game.players.some(p=>p.deliveries)).toBe(true);for(const p of pages){const r=await state(p,code);expect(r.game.history).toEqual(room.game.history);expect(r.game.self).not.toBeNull();}
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});

test('latest tab control and Away bot takeover preserve robot, cargo and program',async({browser})=>{
  const hostContext=await browser.newContext(),awayContext=await browser.newContext();
  try{const host=await hostContext.newPage(),away=await awayContext.newPage();await host.goto('/');await away.goto('/');const r=await(await host.request.post('/api/tables',{data:{name:'Host',gameId:'clockwork-couriers'}})).json();const joined=await(await away.request.post(`/api/tables/${r.code}/join`,{data:{name:'Away'}})).json();await host.goto(`/t/${r.code}`);await wire(host,r.code);await away.goto(`/t/${r.code}`);await wire(away,r.code);const started=await host.request.post(`/api/tables/${r.code}/start`,{data:{}});expect(started.ok(),await started.text()).toBe(true);
    const old=await state(host,r.code),tab=await hostContext.newPage();await tab.goto(`/t/${r.code}`);await expect(tab.locator('.cc-city')).toBeVisible();expect((await raw(host,old,nextBotAction(old.game,old.self!)!)).error).toContain('newer tab');await tab.close();await wire(host,r.code);
    const before=(await state(host,r.code)).game.players.find(p=>p.id===joined.self)!;await awayContext.setOffline(true);await away.close();await expect.poll(async()=>(await state(host,r.code)).seats.find(s=>s.id===joined.self)!.connected).toBe(false);const replaced=await host.request.post(`/api/tables/${r.code}/bots`,{data:{replaceSeatId:joined.self}});expect(replaced.ok(),await replaced.text()).toBe(true);
    await expect.poll(async()=>(await state(host,r.code)).game.locked.includes(joined.self)).toBe(true);const after=await state(host,r.code),robot=after.game.players.find(p=>p.id===joined.self)!;expect(robot.position).toEqual(before.position);expect(robot.cargo).toBe(before.cargo);expect(robot.score).toBe(before.score);expect(after.game.revealed).toBeNull();
  }finally{await hostContext.close();await awayContext.close();}
});

test('FAST planning timeout defaults to three Waits without spending a pass',async({page})=>{
  test.setTimeout(65000);await page.goto('/');const r=await(await page.request.post('/api/tables',{data:{name:'Idle',gameId:'clockwork-couriers',pacing:'FAST'}})).json();await wire(page,r.code);await page.request.post(`/api/tables/${r.code}/bots`,{data:{}});await page.request.post(`/api/tables/${r.code}/start`,{data:{}});const before=await state(page,r.code);
  await expect.poll(async()=>(await state(page,r.code)).game.phase,{timeout:52000,intervals:[500]}).toBe('PROGRAM_REVEAL');const after=await state(page,r.code);expect(after.game.revealed![after.self!]).toEqual({commands:['WAIT','WAIT','WAIT'],priority:null});expect(after.game.players.find(p=>p.id===after.self)!.passes).toBe(2);expect(after.game.players.find(p=>p.id===after.self)!.position).toEqual(before.game.players.find(p=>p.id===after.self)!.position);
});

test('production hides development controls and rejects unrecognized outcomes',async({page})=>{
  test.skip(!!process.env.OPENTAVERNS_E2E_SCENARIOS);await page.goto('/');expect((await page.request.post('/api/tables',{data:{gameId:'clockwork-couriers',name:'Attacker',scenario:'COLLISION'}})).ok()).toBe(false);
  const r=await(await page.request.post('/api/tables',{data:{gameId:'clockwork-couriers',name:'Host'}})).json();expect((await page.request.get(`/api/debug/tables/${r.code}`)).status()).toBe(404);expect((await page.request.post(`/api/debug/tables/${r.code}/advance`,{data:{}})).status()).toBe(404);
});

test('Impeccable board states, desktop/phone, localization, themes and accessible command targets',async({page,browser})=>{
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS);test.setTimeout(180000);
  const pass=process.env.CLOCKWORK_QA_PASS,directory=`.test-data/clockwork/${pass||'checks'}`;if(pass)mkdirSync(directory,{recursive:true});
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const capture=async(name:string,target=page)=>{if(pass){await target.evaluate(()=>document.fonts.ready);await target.screenshot({path:`${directory}/${name}.png`,fullPage:true,animations:'disabled'});}};
  for(const width of [1440,390,320,360,768]){
    await page.setViewportSize({width,height:width===1440?1000:844});await page.goto('/');await capture(`collection-${width}`);
    const created=await(await page.request.post('/api/tables',{data:{name:'Nguyễn Huệ',gameId:'clockwork-couriers'}})).json();await page.goto(`/t/${created.code}`);await expect(page.locator('main.club-lobby')).toBeVisible();await capture(`lobby-${width}`);await noOverflow(page);
    const scenes=[1440,390].includes(width)?['PLANNING','PROGRAM_LOCKED','PROGRAM_REVEAL','COLLISION','PRIORITY_WIN','PRIORITY_TIE','ROBOT_CHAIN','FOUR_ROBOT_CYCLE','PICKUP','DELIVERY','LATE_GAME','FINAL_SCORING','SHARED_VICTORY']:['PLANNING','FINAL_SCORING'];
    for(const scenario of scenes){const response=await page.request.post('/api/tables',{data:{name:'Cách Mạng Tháng Tám',gameId:'clockwork-couriers',scenario,seed:42}});expect(response.ok(),await response.text()).toBe(true);const room=await response.json();await page.goto(`/t/${room.code}`);await expect(page.locator('.cc-city')).toBeVisible();await noOverflow(page);
      if(scenario==='PLANNING'){
        await page.locator('.cc-directions button').nth(1).click();await page.locator('.cc-directions button').nth(2).click();await page.locator('.cc-directions button').nth(3).click();await page.locator('.cc-contract').first().click();await capture(`preview-${width}`);
        const targets=await page.locator('.cc-directions button,.cc-slot,.cc-lock,.cc-pass-control button,.cc-program-tools button').evaluateAll(buttons=>buttons.map(b=>({name:b.textContent,height:b.getBoundingClientRect().height,width:b.getBoundingClientRect().width})));for(const target of targets){expect(target.height,`${target.name} height`).toBeGreaterThanOrEqual(44);expect(target.width,`${target.name} width`).toBeGreaterThanOrEqual(44);}
        await page.getByRole('button',{name:'Dark',exact:true}).click();await capture(`dark-${width}`);await noOverflow(page);await page.getByRole('button',{name:'Light',exact:true}).click();
        for(const locale of ['de','vi']){await page.locator('.cc-language select').selectOption(locale);await noOverflow(page);await capture(`${locale}-${width}`);await page.locator('.cc-header nav>button').last().click();await expect(page.getByRole('dialog')).toBeVisible();await capture(`rules-${locale}-${width}`);await page.keyboard.press('Escape');}await page.locator('.cc-language select').selectOption('en');
      }
      if(scenario==='PROGRAM_LOCKED'){await page.reload();await expect(page.locator('.cc-lock-note')).toBeVisible();await capture(`RECONNECT-${width}`);}
      if(scenario==='PROGRAM_REVEAL'){
        const context=await browser.newContext({viewport:{width,height:844}});try{const watcher=await context.newPage();await watcher.goto('/');await watcher.request.post(`/api/tables/${room.code}/join`,{data:{name:'Watcher',spectator:true}});await watcher.goto(`/t/${room.code}`);await expect(watcher.locator('.cc-city')).toBeVisible();await capture(`SPECTATOR-${width}`,watcher);}finally{await context.close();}
      }
      await capture(`${scenario}-${width}`);
    }
  }
  expect(errors).toEqual([]);
});

test('terminal copy and shared Rules hover keep the correct state and contrast',async({page})=>{
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS);
  const directory='.impeccable/review/clockwork/fixes';if(process.env.CLOCKWORK_REVIEW_FIXES)mkdirSync(directory,{recursive:true});
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===1440?1000:844});await page.goto('/');const response=await page.request.post('/api/tables',{data:{name:'Nguyễn Huệ',gameId:'clockwork-couriers',scenario:'FINAL_SCORING',seed:42}});expect(response.ok()).toBe(true);const room=await response.json();await page.goto(`/t/${room.code}`);await expect(page.locator('.cc-results')).toBeVisible();await expect(page.locator('.cc-programmer')).not.toContainText('Your next program opens');
    if(process.env.CLOCKWORK_REVIEW_FIXES){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:`${directory}/FINAL_SCORING-${width}.png`,fullPage:true,animations:'disabled'});}
    for(const locale of ['en','de','vi']){
      await page.locator('.cc-language select').selectOption(locale);await page.locator('.cc-header nav>button').last().click();const close=page.locator('.ot-rules-head button');await close.hover();
      const ratio=await close.evaluate(el=>{
        const luminance=(color:string)=>{const c=(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return c[0]!*.2126+c[1]!*.7152+c[2]!*.0722;};
        let bg:Element|null=el;while(bg&&['rgba(0, 0, 0, 0)','transparent'].includes(getComputedStyle(bg).backgroundColor))bg=bg.parentElement;const ink=luminance(getComputedStyle(el).color),paper=luminance(getComputedStyle(bg!).backgroundColor);return(Math.max(ink,paper)+.05)/(Math.min(ink,paper)+.05);
      });expect(ratio).toBeGreaterThanOrEqual(4.5);
      if(locale==='de'&&process.env.CLOCKWORK_REVIEW_FIXES)await page.screenshot({path:`${directory}/rules-de-${width}.png`,fullPage:true,animations:'disabled'});
      await page.keyboard.press('Escape');
    }
    await page.locator('.cc-language select').selectOption('en');await noOverflow(page);
  }
});

test('five couriers keep scores and programming controls within narrow localized phones',async({page})=>{
  await page.goto('/');const response=await page.request.post('/api/tables',{data:{name:'Nguyễn Huệ',gameId:'clockwork-couriers'}});expect(response.ok()).toBe(true);const room=await response.json();await page.goto(`/t/${room.code}`);await expect(page.locator('main.club-lobby')).toBeVisible();await expect(page.locator('.club-connection')).toHaveCount(0);
  for(let i=0;i<4;i++)expect((await page.request.post(`/api/tables/${room.code}/bots`,{data:{}})).ok()).toBe(true);expect((await page.request.post(`/api/tables/${room.code}/start`,{data:{}})).ok()).toBe(true);await expect(page.locator('.cc-city')).toBeVisible();
  for(const width of [320,360,390])for(const locale of ['en','de','vi']){await page.setViewportSize({width,height:740});await page.locator('.cc-language select').selectOption(locale);await noOverflow(page);const boxes=await page.locator('.cc-score-glance').evaluate(el=>{const b=el.getBoundingClientRect();return{left:b.left,right:b.right,viewport:innerWidth};});expect(boxes.left).toBeGreaterThanOrEqual(0);expect(boxes.right).toBeLessThanOrEqual(boxes.viewport);await expect(page.locator('.cc-score-glance li')).toHaveCount(5);}
  await page.setViewportSize({width:320,height:740});await page.locator('.cc-score-glance b').evaluateAll(labels=>labels.forEach(label=>label.textContent='88'));await noOverflow(page);if(process.env.CLOCKWORK_REVIEW_FIXES){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'.impeccable/review/clockwork/fixes/five-couriers-vi-320.png',fullPage:true,animations:'disabled'});}
});
