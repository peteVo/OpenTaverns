import { expect,test,type Page } from '@playwright/test';
import { createFixture } from '@opentaverns/cipher';
import { packs,fold } from '../../packages/cipher/src/packs';

const preview=process.env.VITE_CIPHER_PRACTICE==='1';
const route='/practice/cipher';
const fixtureSeats=['amber-writer','indigo-writer','field-reader','indigo-reader'].map(id=>({id,name:id}));
async function seed(page:Page,key:number){
  await page.addInitScript(seed=>{
    if(location.pathname!=='/practice/cipher')return;
    const original=crypto.getRandomValues.bind(crypto);
    let s=seed>>>0, first=true;
    Object.defineProperty(crypto,'getRandomValues',{value:(array:Uint32Array)=>{
      if(!(array instanceof Uint32Array)||array.length!==1)return original(array);
      if(first){first=false;array[0]=42;return array;}
      s=(s+0x6d2b79f5)>>>0;let x=s;
      x=Math.imul(x^x>>>15,x|1);x^=x+Math.imul(x^x>>>7,x|61);array[0]=(x^x>>>14)>>>0;
      return array;
    }});
    const calls:string[]=[];
    Reflect.set(window,'cipherPracticeStorage',calls);
    for(const method of ['getItem','setItem','removeItem','clear'] as const){
      const original=Storage.prototype[method] as (...args:string[])=>unknown;
      Object.defineProperty(Storage.prototype,method,{configurable:true,value:function(this:Storage,...args:string[]){calls.push(method);return original.apply(this,args);}});
    }
  },key);
}

test('ordinary builds keep the Cipher practice route off',async({page})=>{
  test.skip(preview);
  await page.goto(route);
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Practice Cipher solo'})).toHaveCount(0);
});

test('keyboard completes an actual match through the field reader without a hidden key',async({page},info)=>{
  test.skip(!preview);
  await seed(page,11);
  await page.setViewportSize({width:1440,height:900});
  await page.goto(route);
  const title=page.locator('#cipher-practice-phase'), grid=page.getByRole('list',{name:'Public word board'});
  const expected=createFixture(fixtureSeats,42,11);
  await expect(grid.getByRole('listitem')).toHaveCount(20);
  expect(await grid.locator('li').allTextContents()).toEqual(expected.words);
  const advance=page.getByRole('button',{name:/Let your writer give a clue|Advance the Indigo turn/});
  const confirm=page.getByRole('button',{name:'Confirm guess',exact:true});
  const pass=page.getByRole('button',{name:'End guessing',exact:true});
  let guesses=0;
  for(let i=0;i<200;i++){
    if(await title.textContent()==='Case closed')break;
    if(await advance.isVisible()){await advance.press('Enter');continue;}
    const clue=(await page.locator('.cipher-practice-dispatch strong').textContent())!;
    const used=Number((await page.locator('.cipher-practice-dispatch small').textContent())?.match(/\d+$/)?.[0]);
    const choices=await grid.getByRole('button').allTextContents();
    const group=packs.en.find(g=>fold(g.clue)===fold(clue));
    const option=choices.find(w=>group?.words.includes(w));
    const count=Number((await page.locator('.cipher-practice-dispatch p').nth(1).textContent())?.match(/· (\d+)/)?.[1]);
    if(used>0&&(used>=count||!option)){await pass.press('Enter');continue;}
    await grid.getByRole('button',{name:option??choices[0]!,exact:true}).press('Enter');
    await expect(confirm).toBeFocused();
    await confirm.press('Enter');
    guesses++;
  }
  await expect(title).toHaveText('Case closed');
  await expect(title).toBeFocused();
  expect(guesses).toBeGreaterThan(1);
  await expect(page.getByText('Private decoding key',{exact:true})).toHaveCount(0);
  expect(await grid.locator('[data-mark]').count()).toBeLessThan(20);
  await page.screenshot({path:info.outputPath('cipher-reader-finale.png'),fullPage:true});
});

test.describe('Cipher reader on a phone viewport',()=>{
  test.use({viewport:{width:320,height:760},hasTouch:true,isMobile:true});
  test('hidden trap, localized restart, and no live calls or saved result',async({page,context},info)=>{
    test.skip(!preview);
    await seed(page,7);
    const requests:string[]=[], cookies=await context.cookies();
    page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))requests.push(req.resourceType());});
    page.on('websocket',()=>requests.push('websocket'));
    await page.goto(route+'?lang=vi');
    await page.getByRole('button',{name:'Để máy đưa ra gợi ý'}).tap();
    const fixture=createFixture(fixtureSeats,42,7,'vi');
    const board=page.getByRole('list',{name:'Bảng từ công khai'});
    const trapWord=fixture.words[fixture.key.indexOf('trap')]!;
    const trap=board.getByRole('button',{name:trapWord,exact:true});
    await expect(board.locator('[data-mark="trap"]')).toHaveCount(0);
    expect((await trap.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await trap.tap();
    await page.getByRole('button',{name:'Xác nhận lựa chọn'}).tap();
    await expect(page.locator('#cipher-practice-phase')).toHaveText('Hồ sơ đã đóng');
    await expect(board.locator('[data-mark="trap"]')).toContainText(trapWord);
    await expect(page.getByText(/Chàm thắng/)).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({path:info.outputPath('cipher-reader-trap-narrow.png'),fullPage:true});
    await page.getByRole('button',{name:'Bảng từ mới'}).tap();
    await expect(page.getByRole('button',{name:'Giữ ván này'})).toBeFocused();
    await page.getByRole('combobox').selectOption('de');
    await page.getByRole('button',{name:'Bảng từ mới'}).tap();
    await expect(page.getByRole('heading',{name:'Cipher: Hinweise entschlüsseln'})).toBeVisible();
    await expect(page.getByRole('list',{name:'Öffentliche Worttafel'}).locator('[data-mark]')).toHaveCount(0);
    expect(requests).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(await page.evaluate(()=>Reflect.get(window,'cipherPracticeStorage'))).toEqual([]);
  });
});
