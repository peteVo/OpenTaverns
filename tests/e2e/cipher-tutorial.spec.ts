import {expect,test} from '@playwright/test';
const active=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_CIPHER_TUTORIAL!=='0';
test.use({hasTouch:true});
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
  const cases=[
    ['en','Learn Cipher','Private decoding key','Transmit clue','Confirm guess','End guessing','Try again','gust','hail','Both targets found. The other team now writes a clue.'],
    ['de','Cipher lernen','Geheimer Schlüssel','Hinweis senden','Tipp bestätigen','Raten beenden','Erneut versuchen','Böe','Frost','Beide Zielwörter gefunden. Jetzt schreibt das andere Team einen Hinweis.'],
    ['vi','Học chơi Cipher','Khóa giải mã riêng','Gửi gợi ý','Xác nhận lựa chọn','Dừng đoán','Thử lại','gió','chớp','Đã tìm được cả hai mục tiêu. Đội kia sẽ đưa ra gợi ý tiếp theo.'],
  ] as const;
  for(const [lang,title,key,send,guess,pass,retry,first,second,summary] of cases){
    await page.goto('/learn/cipher?lang='+lang);
    const heading=page.getByRole('heading',{name:title}),writer=page.getByText(key,{exact:true});
    await expect(heading).toBeVisible();
    await expect(writer).toBeVisible();
    await page.getByRole('button',{name:send,exact:true}).press('Enter');
    await expect(writer).toHaveCount(0);
    const confirm=page.getByRole('button',{name:guess,exact:true});
    const handoff=page.getByRole('button',{name:pass,exact:true});
    const status=page.getByRole('status');
    await expect(confirm).toBeDisabled();
    await expect(handoff).toHaveCount(0);
    const target=page.getByRole('button',{name:first,exact:true});
    if(lang==='en')await target.press('Enter');else await target.tap();
    await expect(target).toHaveAttribute('aria-pressed','true');
    if(lang==='en')await confirm.press('Enter');else await confirm.tap();
    await expect(status).toBeFocused();
    await expect(target).toHaveCount(0);
    await expect(confirm).toBeDisabled();
    await expect(handoff).toBeEnabled();
    await page.getByRole('button',{name:second,exact:true}).tap();
    await confirm.tap();
    await expect(confirm).toHaveCount(0);
    await expect(page.locator('.cipher-revealed')).toHaveCount(2);
    await handoff.press('Enter');
    await expect(status).toHaveText(summary);
    await expect(status).toBeFocused();
    await expect(page.locator('.cipher-revealed')).toHaveCount(2);
    await expect(handoff).toHaveCount(0);
    await page.getByRole('button',{name:retry,exact:true}).press('Enter');
    await expect(heading).toBeFocused();
    await expect(writer).toBeVisible();
  }
  await page.goto('/learn/cipher?lang=en');
  await page.getByRole('button',{name:'Transmit clue',exact:true}).press('Enter');
  await page.getByRole('button',{name:'gust',exact:true}).press('Enter');
  await page.getByRole('button',{name:'Confirm guess',exact:true}).press('Enter');
  await page.getByRole('button',{name:'End guessing',exact:true}).press('Enter');
  await expect(page.getByRole('status')).toHaveText('You ended guessing after one target. The other team now writes a clue.');
  await expect(page.locator('.cipher-revealed')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>Reflect.get(window,'lessonStorage'))).toEqual([]);
  expect(await context.cookies()).toEqual(cookies);
  expect(calls).toEqual([]);
});
