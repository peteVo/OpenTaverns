import {expect,test} from '@playwright/test';

test.use({viewport:{width:320,height:760},hasTouch:true});

const preview=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_GUILDFORGE_TUTORIAL!=='0';
test('Guildforge lesson is not available in a default build',async({page})=>{
  test.skip(preview,'Checks the default-off build.');
  await page.goto('/learn/guildforge');
  await expect(page.getByRole('heading',{name:'Guildforge: Your first commission'})).toHaveCount(0);
});

test('Guildforge teaches a real purchase with touch, keyboard and languages without network or storage',async({page})=>{
  test.skip(!preview,'Build with VITE_GUILDFORGE_TUTORIAL=1.');
  const requests:string[]=[];
  page.on('request',request=>{
    if(['fetch','xhr'].includes(request.resourceType())||new URL(request.url()).pathname.startsWith('/api/'))requests.push(request.url());
  });
  page.on('websocket',()=>requests.push('websocket'));
  await page.addInitScript(()=>{
    const calls:string[]=[];Reflect.set(window,'guildforgeLessonStorageCalls',calls);
    for(const method of ['getItem','setItem','removeItem','clear'] as const){
      const original=Storage.prototype[method] as (...args:string[])=>unknown;
      Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){calls.push(method);return original.apply(this,args);},configurable:true});
    }
  });
  await page.goto('/learn/guildforge?lang=de');
  await expect(page.getByRole('heading',{name:'Guildforge: Dein erster Auftrag'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const market=page.getByRole('button',{name:'Markt öffnen'});
  expect((await market.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await market.tap();
  const buy=page.getByRole('button',{name:'Werkbanksiegel kaufen'});
  await expect(buy).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'Auftrag erworben'})).toBeFocused();
  await expect(page.getByText('Bei Spielende bringt es dir 1 Ruhm.',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Erneut versuchen'}).click();
  await expect(market).toBeFocused();
  await page.getByRole('combobox').selectOption('vi');
  await expect(page.getByRole('heading',{name:'Guildforge: Đơn đặt hàng đầu tiên'})).toBeVisible();
  await page.getByRole('button',{name:'Bỏ qua bài học'}).click();
  await expect(page.getByRole('heading',{name:'Đã bỏ qua bài học'})).toBeFocused();
  await page.getByRole('combobox').selectOption('en');
  await expect(page.getByRole('heading',{name:'Lesson skipped'})).toBeVisible();
  expect(requests).toEqual([]);
  expect(await page.evaluate(()=>Reflect.get(window,'guildforgeLessonStorageCalls'))).toEqual([]);
});
