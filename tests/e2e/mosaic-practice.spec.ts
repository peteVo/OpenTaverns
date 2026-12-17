import {expect,test} from '@playwright/test';
const enabled=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_MOSAIC_PRACTICE!=='0';
test('the shelf and direct route hide Mosaic practice when disabled',async({page})=>{
  test.skip(enabled);
  await page.goto('/');
  await expect(page.locator('a[href^="/practice/mosaic"]')).toHaveCount(0);
  await page.goto('/practice/mosaic');
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Mosaic practice table'})).toHaveCount(0);
});
test.describe('Mosaic practice preview',()=>{
  test.skip(!enabled);
  test.use({viewport:{width:320,height:760},isMobile:true,hasTouch:true});
  test('ten real human turns produce final standings, without live traffic or browser storage',async({page,context})=>{
    const unexpected:string[]=[];
    const cookies=await context.cookies();
    await page.goto('/');
    const link=page.locator('a[href="/practice/mosaic?lang=en"]');
    await expect(link).toBeVisible();
    await page.addInitScript(()=>{
      if(location.pathname!=='/practice/mosaic')return;
      Reflect.set(window,'mosaicPracticeStorage',[]);
      for(const method of ['getItem','setItem','removeItem','clear'] as const){
        const original=Storage.prototype[method] as (...args:string[])=>unknown;
        Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
          Reflect.get(window,'mosaicPracticeStorage').push(method);return original.apply(this,args);
        }});
      }
    });
    page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))unexpected.push(req.resourceType());});
    page.on('websocket',()=>unexpected.push('socket'));
    await link.tap();
    await expect(page.getByRole('heading',{name:'Mosaic practice table'})).toBeVisible();
    for(const [lang,title] of [['de','Mosaic am Übungstisch'],['vi','Bàn tập Mosaic'],['en','Mosaic practice table']]){
      await page.getByRole('combobox').selectOption(lang!);
      await expect(page.getByRole('heading',{name:title})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    for(let round=1;round<=10;round++){
      await expect(page.getByRole('status').filter({hasText:'Round '+round+' / 10'})).toBeVisible();
      await page.getByRole('button',{name:/^Palette 1:/}).tap();
      const legal=page.locator('button[data-legal="true"]').first();
      await legal.press('Enter');await legal.tap();
      await page.getByRole('button',{name:'Confirm placement',exact:true}).tap();
    }
    await expect(page.getByRole('heading',{name:'Final gallery'})).toBeFocused();
    const standings=page.getByRole('list',{name:'Final gallery'});
    await expect(standings.getByRole('listitem')).toHaveCount(2);
    await expect(standings).toContainText(/You: \d+/);
    await expect(standings).toContainText(/Practice bot: \d+/);
    await expect(standings).toContainText(/Winner|Shared victory/);
    await page.getByRole('button',{name:'Play again'}).tap();
    await expect(page.getByRole('button',{name:/^Palette 1:/})).toBeFocused();
    await page.getByRole('button',{name:'End practice'}).tap();
    await expect(page.getByRole('heading',{name:'Practice ended'})).toBeFocused();
    expect(unexpected).toEqual([]);expect(await context.cookies()).toEqual(cookies);
    expect(await page.evaluate(()=>Reflect.get(window,'mosaicPracticeStorage'))).toEqual([]);
  });
});
