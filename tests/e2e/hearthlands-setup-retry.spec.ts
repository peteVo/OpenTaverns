import {expect,test} from '@playwright/test';

const fixtures=[
 {locale:'en',add:'Add a bot',begin:'Begin Hearthlands',width:1440,pending:'Confirming target…',retry:'That placement was not accepted. Review the selected target and try again.'},
 {locale:'de',add:'Bot hinzufügen',begin:'Hearthlands starten',width:320,pending:'Ziel wird bestätigt…',retry:'Der Bauzug wurde nicht angenommen. Prüfe das gewählte Ziel und versuche es erneut.'},
 {locale:'vi',add:'Thêm người chơi máy',begin:'Bắt đầu Hearthlands',width:320,pending:'Đang xác nhận vị trí…',retry:'Không thể đặt công trình. Hãy xem lại vị trí đã chọn và thử lại.'},
] as const;
for(const f of fixtures)test('Hearthlands keeps a rejected setup target staged ('+f.locale+')',async({browser,baseURL},info)=>{
 const touch=f.width===320,host=await browser.newContext({baseURL,viewport:{width:f.width,height:760},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'}),viewer=await browser.newContext({baseURL});
 try{
  const created=await host.request.post('/api/tables',{data:{gameId:'hearthlands',name:'Atlas Keeper'}});
  expect(created.ok()).toBe(true);
  const {code,self}=await created.json(),path='/api/tables/'+code;
  const page=await host.newPage();
  let connected=false,release:(()=>void)|undefined;
  const sent:number[]=[];
  await page.addInitScript(locale=>localStorage.setItem('opentaverns.club.language',locale),f.locale);
  await page.routeWebSocket('**/ws?table='+code, route=>{
   const server=route.connectToServer();
   server.onMessage(wire=>{
    if(typeof wire==='string'){
     const m=JSON.parse(wire);
     if(m.type==='STATE'&&m.state.seats.some((s:{id:string;connected:boolean})=>s.id===self&&s.connected))connected=true;
    }
    route.send(wire);
   });
   route.onMessage(wire=>{
    if(typeof wire==='string'){
     const m=JSON.parse(wire);
     if(m.type==='GAME_ACTION'&&m.action.type==='SETUP_LODGE'){
      sent.push(m.action.site);
      if(sent.length===1){release=()=>server.send(JSON.stringify({...m,action:{...m.action,site:999}}));return;}
     }
    }
    server.send(wire);
   });
  });
  await page.goto('/t/'+code);
  await expect.poll(()=>connected).toBe(true);
  const activate=async(control:ReturnType<typeof page.getByRole>)=>{if(touch)await control.tap();else await control.press('Enter');};
  const add=page.getByRole('button',{name:f.add,exact:true});
  await activate(add);
  await expect(page.getByText('Wayfarer 1',{exact:true})).toBeVisible();
  await expect(add).toBeEnabled();
  await activate(add);
  await expect(page.getByText('Wayfarer 2',{exact:true})).toBeVisible();
  const begin=page.getByRole('button',{name:f.begin,exact:true});
  await expect(begin).toBeEnabled();
  await activate(begin);
  await expect(page.getByRole('region',{name:'Hearthlands board'})).toBeVisible();
  if(touch)await activate(page.getByRole('button',{name:'After Hours',exact:true}));
  expect((await viewer.request.post(path+'/join',{data:{name:'Observer',spectator:true}})).ok()).toBe(true);
  const spectator=await viewer.newPage();
  await spectator.goto('/t/'+code);
  await expect(spectator.getByRole('region',{name:'Hearthlands board'})).toBeVisible();
  const map=page.getByRole('region',{name:'Hearthlands board'});
  await map.locator('summary').press('Enter');
  const picker=map.getByRole('combobox',{name:'Map target'}),confirm=map.locator('button[type=submit]');
  const target=await picker.locator('option').nth(1).getAttribute('value');
  expect(target).toMatch(/^site:\d+$/);
  await picker.selectOption(target!);
  await activate(confirm);
  await expect(confirm).toHaveText(f.pending);
  await expect(confirm).toHaveAttribute('aria-disabled','true');
  if(!touch)await expect(confirm).toBeFocused();
  // Native keyboard activation reaches the form; the pending guard must own the dedupe.
  await confirm.press('Enter');
  expect(sent).toHaveLength(1);
  release!();
  const alert=map.getByRole('alert');
  await expect(alert).toHaveText(f.retry);
  await expect(alert).toBeInViewport();
  await expect(picker).toHaveValue(target!);
  if(!touch)await expect(confirm).toBeFocused();
  await expect(spectator.getByText(f.retry)).toHaveCount(0);
  const state=async()=>await host.request.get(path).then(r=>r.json()).then(r=>r.game);
  const rejected=await state();
  expect(rejected.setupSite).toBeNull();
  expect(rejected.sites.filter((s:{owner?:string})=>s.owner)).toHaveLength(0);
  await page.screenshot({path:info.outputPath('setup-retry.png'),fullPage:true});
  await activate(confirm);
  await expect.poll(async()=> (await state()).setupSite).toBe(Number(target!.split(':')[1]));
  expect(sent).toEqual([Number(target!.split(':')[1]),Number(target!.split(':')[1])]);
  expect((await state()).sites.filter((s:{owner?:string})=>s.owner)).toHaveLength(1);
  await expect(alert).toHaveCount(0);
 }finally{await host.close();await viewer.close();}
});
