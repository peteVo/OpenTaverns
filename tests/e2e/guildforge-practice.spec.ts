import {expect,test} from '@playwright/test';

const enabled=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_GUILDFORGE_PRACTICE!=='0';
test.use({actionTimeout:7000,viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce'});
test('Guildforge solo practice route is off when disabled',async({page})=>{
  test.skip(enabled);
  await page.goto('/practice/guildforge');
  await expect(page.getByRole('heading',{name:'Guildforge solo practice',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Mosaic',exact:true})).toBeVisible();
});
test('Guildforge shelf link follows the practice flag',async({page})=>{
  test.skip(process.env.VITE_DISABLE_NEW_GAMES==='1'||process.env.OPENTAVERNS_DISABLE_NEW_GAMES==='1');
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Choose Guildforge',exact:true})).toBeVisible();
  const link=page.getByRole('link',{name:'Practice Guildforge solo',exact:true});
  if(!enabled){await expect(link).toHaveCount(0);return;}
  await link.click();
  await expect(page.getByRole('heading',{name:'Guildforge solo practice',exact:true})).toBeVisible();
});
test('Guildforge completes a private, local 12-round practice match',async({page,context},info)=>{
  test.skip(!enabled);
  const cookieBefore=await context.cookies(),network:string[]=[];
  page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType()))network.push(req.resourceType());});
  page.on('websocket',()=>network.push('ws'));
  await page.addInitScript(()=>{
    Reflect.set(window,'practiceStorageUses',[]);
    for(const method of ['getItem','setItem','removeItem','clear'] as const){
      const base=Storage.prototype[method] as (...args:string[])=>unknown;
      Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
        Reflect.get(window,'practiceStorageUses').push(method);return base.apply(this,args);
      }});
    }
    const original=IDBFactory.prototype.open;
    IDBFactory.prototype.open=function(...args:Parameters<typeof original>){
      Reflect.get(window,'practiceStorageUses').push('indexedDB');return original.apply(this,args);
    };
  });
  await page.goto('/practice/guildforge?lang=de');
  await expect(page.getByRole('heading',{name:'Guildforge: Solo-Übung'})).toBeVisible();
  await page.getByLabel('Sprache',{exact:true}).selectOption('vi');
  await expect(page.getByRole('heading',{name:'Guildforge: Luyện tập một mình'})).toBeVisible();
  await page.getByLabel('Ngôn ngữ',{exact:true}).selectOption('en');
  await expect(page.getByRole('region',{name:'Your hand',exact:true})).toBeVisible();
  await expect(page.getByText('Practice opponent: Cards 5')).toBeVisible();
  await expect(page.getByRole('heading',{name:/opponent.*hand/i})).toHaveCount(0);
  await page.getByRole('button',{name:'Go to market',exact:true}).tap();
  await page.getByRole('button',{name:'Buy: Bench Seal',exact:true}).press('Enter');
  await expect(page.getByRole('button',{name:'Buy: Bench Seal',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('guildforge-market-320.png'),fullPage:true});
  await page.getByRole('button',{name:'End turn',exact:true}).tap();
  for(let round=2;round<=12;round++){
    await expect(page.getByRole('heading',{name:'Round '+round+' / 12',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Go to market',exact:true}).press('Enter');
    await page.getByRole('button',{name:'End turn',exact:true}).tap();
  }
  await expect(page.getByRole('heading',{name:'Final standings',exact:true})).toBeFocused();
  await expect(page.getByText('You: Renown 4', {exact:true})).toBeVisible();
  await expect(page.getByText(/^Practice opponent: Renown \d+$/)).toBeVisible();
  await expect(page.getByRole('region',{name:'Your hand',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('guildforge-finale-320.png'),fullPage:true});
  await page.setViewportSize({width:1440,height:900});
  await page.screenshot({path:info.outputPath('guildforge-finale-1440.png'),fullPage:true});
  await page.setViewportSize({width:320,height:760});
  await page.getByRole('button',{name:'New practice match',exact:true}).tap();
  await expect(page.getByRole('heading',{name:'Round 1 / 12',exact:true})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>Reflect.get(window,'practiceStorageUses'))).toEqual([]);
  expect(await context.cookies()).toEqual(cookieBefore);
  expect(network).toEqual([]);
});
