import {expect,test} from '@playwright/test';
const active=process.env.VITE_CIPHER_TUTORIAL==='1';
test('the ordinary build does not expose the Cipher lesson',async({page})=>{
  test.skip(active);
  await page.goto('/learn/cipher');
  await expect(page.getByRole('heading',{name:'Learn Cipher'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
});
test('Cipher lessons move from a real clue to a public reveal without live state',async({page,context})=>{
  test.skip(!active);
  await page.setViewportSize({width:320,height:760});
  const calls:string[]=[];
  page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType()))calls.push(req.resourceType());});
  page.on('websocket',()=>calls.push('ws'));
  await page.addInitScript(()=>{
    Reflect.set(window,'lessonStorage',[]);
    for(const method of ['getItem','setItem','removeItem','clear'] as const){
      const base=Storage.prototype[method] as (...args:string[])=>unknown;
      Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
        Reflect.get(window,'lessonStorage').push(method);return base.apply(this,args);
      }});
    }
  });
  const cookies=await context.cookies();
  await page.goto('/learn/cipher?lang=en');
  const writer=page.getByText('Private decoding key',{exact:true});
  await expect(writer).toBeVisible();
  await page.getByRole('button',{name:'Transmit clue',exact:true}).press('Enter');
  await expect(writer).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Confirm guess',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'gust',exact:true}).click();
  await page.getByRole('button',{name:'Confirm guess',exact:true}).click();
  await expect(page.getByRole('status')).toHaveText('You revealed a target for your team.');
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(writer).toBeVisible();
  await page.goto('/learn/cipher?lang=de');
  await expect(page.getByRole('heading',{name:'Cipher lernen'})).toBeVisible();
  await page.goto('/learn/cipher?lang=vi');
  await expect(page.getByRole('heading',{name:'Học chơi Cipher'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>Reflect.get(window,'lessonStorage'))).toEqual([]);
  expect(await context.cookies()).toEqual(cookies);
  expect(calls).toEqual([]);
});
