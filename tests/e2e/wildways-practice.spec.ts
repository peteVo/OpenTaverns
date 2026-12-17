import { expect, test } from '@playwright/test';

const enabled=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_WILDWAYS_PRACTICE!=='0';

test('the default shelf and direct route keep Wildways practice off',async({page})=>{
  test.skip(enabled);
  await page.goto('/');
  await expect(page.getByRole('link',{name:'Practice Wildways solo'})).toHaveCount(0);
  await page.goto('/practice/wildways');
  await expect(page.getByRole('button',{name:'Choose Wildways'})).toBeVisible();
  await expect(page.locator('.wy-playing')).toHaveCount(0);
});

test.describe('Wildways practice preview',()=>{
  test.skip(!enabled);
  test.use({viewport:{width:320,height:760},isMobile:true,hasTouch:true});

  test('a full eighteen-round practice match keeps each placement and result in the browser',async({page,context,browser,baseURL},testInfo)=>{
    test.setTimeout(65000);
    const unexpected:string[]=[];
    const cookies=await context.cookies();
    await page.goto('/');
    const link=page.getByRole('link',{name:'Practice Wildways solo'});
    await expect(link).toBeVisible();
    await page.addInitScript(()=>{
      if(location.pathname!=='/practice/wildways')return;
      const calls:string[]=[];
      Reflect.set(window,'wildwaysPracticeStorage',calls);
      for(const method of ['getItem','setItem','removeItem','clear'] as const){
        const original=Storage.prototype[method] as (...args:string[])=>unknown;
        Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
          calls.push(method);
          return original.apply(this,args);
        }});
      }
    });
    page.on('request',req=>{
      if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))unexpected.push(req.resourceType());
    });
    page.on('websocket',()=>unexpected.push('socket'));
    await link.tap();
    await expect(page.getByRole('heading',{name:'Your turn'})).toBeVisible();
    for(const [locale,label] of [['de','Soloübung'],['vi','Tập chơi một mình'],['en','Solo practice']]){
      await page.getByRole('combobox').selectOption(locale!);
      await expect(page.locator('.wy-turnbar')).toContainText(label!);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    await page.getByRole('button',{name:'Dark',exact:true}).tap();
    await expect(page.locator('.wy-playing')).toHaveClass(/wy-dark/);
    for(let turn=0;turn<18;turn++){
      await expect(page.getByRole('heading',{name:'Your turn'})).toBeVisible();
      await page.locator('.wy-offer').first().tap();
      const coordinate=page.locator('.wy-coordinate-list button').first();
      if(turn===0)await coordinate.press('Enter');
      else await coordinate.tap();
      if(turn<3)await page.getByRole('button',{name:/^Habitat survey/}).tap();
      if(turn===0)await page.screenshot({path:testInfo.outputPath('practice-placement-phone.png')});
      await page.getByRole('button',{name:/^Confirm placement/}).tap();
      await expect(page.locator('.wy-offer[aria-pressed="true"]')).toHaveCount(0);
    }
    await expect(page.getByRole('heading',{name:'Wildways is complete'})).toBeFocused();
    await expect(page.locator('.wy-history summary')).toContainText('36');
    const standings=page.locator('.wy-result ol');
    await expect(standings.getByRole('listitem')).toHaveCount(2);
    await expect(standings).toContainText(/You.*\d+ pts/);
    await expect(standings).toContainText(/Practice bot.*\d+ pts/);
    await expect(page.getByRole('heading',{name:'Tile market'})).toHaveCount(0);
    await page.screenshot({path:testInfo.outputPath('practice-result-phone.png'),fullPage:true});
    await page.getByRole('button',{name:/^Play again/}).tap();
    await expect(page.getByRole('heading',{name:'Your turn'})).toBeFocused();
    await expect(page.locator('.wy-result')).toHaveCount(0);
    expect(unexpected).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(await page.evaluate(()=>Reflect.get(window,'wildwaysPracticeStorage'))).toEqual([]);

    const desktop=await browser.newContext({baseURL,viewport:{width:1440,height:1000}});
    try{
      const wide=await desktop.newPage();
      await wide.goto('/practice/wildways?lang=de');
      await expect(wide.getByRole('heading',{name:'Du bist dran'})).toBeVisible();
      await wide.screenshot({path:testInfo.outputPath('practice-desktop.png'),fullPage:true});
    }finally{await desktop.close();}
  });
});
