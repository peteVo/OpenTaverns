import { expect, test, type Locator, type Page } from '@playwright/test';
import type { GameId } from '@opentaverns/game-catalog';

type Scene = { gameId:GameId; scenario?:string; signature:(page:Page)=>Locator };
const scenes:Scene[] = [
  {gameId:'hearthlands',signature:p=>p.getByRole('button',{name:'Center map',exact:true})},
  {gameId:'saigon-grid',scenario:'DEBT_TEST',signature:p=>p.getByRole('button',{name:'Inspect recovery options'})},
  {gameId:'blackout',scenario:'SECRET_ACTION_OPERATOR',signature:p=>p.getByRole('button',{name:/^Diagnose/})},
  {gameId:'tidecall',scenario:'SEVEN_CARD_HAND',signature:p=>p.getByRole('button',{name:'Following suit',exact:true})},
  {gameId:'werewolf',scenario:'VILLAGE_VOTE',signature:p=>p.locator('.ww-targets button:enabled').first()},
  {gameId:'mosaic',scenario:'MIDGAME',signature:p=>p.locator('.mx-palette:enabled').first()},
  {gameId:'wildways',scenario:'MIDGAME',signature:p=>p.getByRole('button',{name:'Zoom in',exact:true})},
  {gameId:'clockwork-couriers',scenario:'PLANNING',signature:p=>p.locator('.cc-slot:enabled').first()},
  {gameId:'starloom',scenario:'INSTRUMENT_PURCHASE',signature:p=>p.locator('.sl-market-card button:enabled').first()},
  {gameId:'night-transit',scenario:'SHADOW_TURN',signature:p=>p.locator('.nt-legal-routes button:enabled').first()},
];

async function prepareHearthlands(page:Page,code:string) {
  const view=async()=>await (await page.request.get(`/api/tables/${code}`)).json().then(room=>room.game);
  const add=page.getByRole('button',{name:'Add a bot',exact:true});
  await add.click();
  await add.click();
  await page.getByRole('button',{name:'Begin Hearthlands',exact:true}).click();
  const map=page.getByRole('region',{name:'Hearthlands board',exact:true});
  const picker=map.getByRole('combobox',{name:'Map target',exact:true});
  const confirm=map.getByRole('button',{name:'Confirm target',exact:true});
  for(const setupIndex of [0,5]){
    await expect.poll(async()=>(await view()).setupIndex).toBe(setupIndex);
    await map.locator('summary').press('Enter');
    await picker.selectOption({index:1});
    await confirm.press('Enter');
    await expect.poll(async()=>(await view()).setupSite).not.toBeNull();
    await expect(picker.locator('option').nth(1)).toContainText('Link');
    await picker.selectOption({index:1});
    await confirm.press('Enter');
  }
  await page.getByRole('button',{name:'Draw production',exact:true}).click();
  await expect.poll(async()=>(await view()).lastProduction).not.toBeNull();
  if((await view()).phase==='ROVER_MOVE_REQUIRED'){
    await map.locator('.region-selectable').first().press('Enter');
    await expect.poll(async()=>(await view()).phase).not.toBe('ROVER_MOVE_REQUIRED');
  }
}

test.describe('M03 legal gameplay visual matrix',()=>{
  test.skip(process.env.OPENTAVERNS_E2E_SCENARIOS!=='1'||process.env.OPENTAVERNS_M03_VISUAL!=='1','Opt-in local renderer evidence using development-only tables.');
  test.use({viewport:{width:320,height:780},reducedMotion:'reduce'});

  for(const scene of scenes)test(scene.gameId,async({page},info)=>{
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    const created=await page.request.post('/api/tables',{
      data:{name:'Cách Mạng Tháng Tám',gameId:scene.gameId,scenario:scene.scenario,seed:42,pacing:'RELAXED',
        ...(scene.gameId==='night-transit'?{nightTransitSettings:{shadowSeat:0,assistance:true}}:{})},
    });
    expect(created.ok(),await created.text()).toBe(true);
    const {code}=await created.json();
    await page.goto(`/t/${code}`);
    if(scene.gameId==='hearthlands')await prepareHearthlands(page,code);
    const signature=scene.signature(page);

    for(const width of [320,1440]){
      await page.setViewportSize({width,height:width===320?780:960});
      await expect(signature).toBeVisible();
      await expect(signature).toBeEnabled();
      // Prove it can be reached through browser tab ordering without committing the decision.
      await signature.focus();
      await expect(signature).toBeFocused();
      await signature.press('Shift+Tab');
      await expect(signature).not.toBeFocused();
      await page.keyboard.press('Tab');
      await expect(signature).toBeFocused();
      await page.evaluate(async()=>{ await document.fonts.ready; window.scrollTo(0,0); });
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      await page.screenshot({path:info.outputPath(`${scene.gameId}-${width}.png`),animations:'disabled',fullPage:true});
      expect(overflow,`${scene.gameId} at ${width}px`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
});
