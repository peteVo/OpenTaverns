import { expect, test } from '@playwright/test';

const enabled=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_CLOCKWORK_PRACTICE!=='0';
const practicePath='/practice/clockwork-couriers';

test('the default shelf and direct route keep Clockwork Couriers practice off',async({page})=>{
  test.skip(enabled);
  await page.goto('/');
  await expect(page.getByRole('link',{name:'Practice Clockwork Couriers solo'})).toHaveCount(0);
  await page.goto(practicePath);
  await expect(page.getByRole('button',{name:'Choose Clockwork Couriers'})).toBeVisible();
  await expect(page.locator('.cc-match')).toHaveCount(0);
});

test.describe('Clockwork Couriers practice preview',()=>{
  test.skip(!enabled);
  test.use({viewport:{width:320,height:760},isMobile:true,hasTouch:true});

  test('eight private programs resolve twenty-four ticks locally and show the final standings',async({page,context,browser,baseURL},testInfo)=>{
    test.setTimeout(65000);
    const unexpected:string[]=[];
    const cookies=await context.cookies();
    await page.goto('/');
    const link=page.getByRole('link',{name:'Practice Clockwork Couriers solo'});
    await expect(link).toBeVisible();
    await page.addInitScript(path=>{
      if(location.pathname!==path)return;
      const calls:string[]=[];
      Reflect.set(window,'clockworkPracticeStorage',calls);
      for(const method of ['getItem','setItem','removeItem','clear'] as const){
        const original=Storage.prototype[method] as (...args:string[])=>unknown;
        Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
          calls.push(method);
          return original.apply(this,args);
        }});
      }
    },practicePath);
    page.on('request',req=>{
      if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))unexpected.push(req.resourceType());
    });
    page.on('websocket',()=>unexpected.push('socket'));
    await link.tap();
    await expect(page.getByRole('heading',{name:'Clockwork Couriers'})).toBeVisible();
    for(const [locale,label] of [['de','Soloübung'],['vi','Tập chơi một mình'],['en','Solo practice']]){
      await page.getByRole('combobox').selectOption(locale!);
      await expect(page.locator('.cc-status')).toContainText(label!);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    await page.getByRole('button',{name:'Dark',exact:true}).tap();
    await expect(page.locator('.cc')).toHaveClass(/cc-dark/);
    await expect(page.locator('.cc-status')).toContainText('1/2 locked');
    await expect(page.locator('.cc-programmer .cc-program-reveal')).toHaveCount(0);
    const lock=page.getByRole('button',{name:'Lock three commands'});
    for(let round=1;round<=8;round++){
      await expect(page.locator('.cc-status')).toContainText(`Round ${round} / 8`);
      await expect(lock).toBeEnabled();
      await page.locator('.cc-directions').getByRole('button',{name:'Step 1: East'}).tap();
      await page.locator('.cc-slot').nth(1).tap();
      await page.locator('.cc-directions button').first().press('ArrowDown');
      await expect(page.locator('.cc-slot').nth(1)).toHaveAccessibleName('Step 2: South');
      if(round===1)await page.screenshot({path:testInfo.outputPath('practice-program-phone.png')});
      await lock.tap();
    }
    await expect(page.getByRole('heading',{name:'The last delivery is in.'})).toBeFocused();
    await expect(page.locator('.cc-ledger>summary')).toContainText('24/24');
    const standings=page.locator('.cc-results ol');
    await expect(standings.getByRole('listitem')).toHaveCount(2);
    await expect(standings).toContainText('Practice bot');
    await expect(standings).toContainText('You');
    await page.screenshot({path:testInfo.outputPath('practice-result-phone.png'),fullPage:true});
    await page.getByRole('button',{name:'Play Again'}).tap();
    await expect(lock).toBeVisible();
    await expect(page.locator('.cc-status')).toContainText('Round 1 / 8');
    expect(unexpected).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(await page.evaluate(()=>Reflect.get(window,'clockworkPracticeStorage'))).toEqual([]);

    const desktop=await browser.newContext({baseURL,viewport:{width:1440,height:1000}});
    try{
      const wide=await desktop.newPage();
      await wide.goto(`${practicePath}?lang=de`);
      await expect(wide.locator('.cc-status')).toContainText('Soloübung');
      await wide.screenshot({path:testInfo.outputPath('practice-desktop.png'),fullPage:true});
    }finally{await desktop.close();}
  });
});
