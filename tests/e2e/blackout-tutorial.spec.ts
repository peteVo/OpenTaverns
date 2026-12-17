import { expect, test } from '@playwright/test';
const enabled = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_BLACKOUT_TUTORIAL !== '0';
const route = '/learn/blackout', label = 'Blackout: Seal a response';
test('Blackout training dispatch is absent by default', async ({page}) => {
  test.skip(enabled, 'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link',{name:label})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Blackout'})).toBeVisible();
});
test.describe('Blackout local training dispatch', () => {
  test.skip(!enabled, 'Requires VITE_BLACKOUT_TUTORIAL=1 and OPENTAVERNS_BLACKOUT_PREVIEW=1.');
  test.use({hasTouch:true,viewport:{width:320,height:760}});
  test('private receipt and public tally remain separate across retry, skip and translations', async ({page,context}, info) => {
    await page.goto('/');
    const link = page.getByRole('link',{name:label});
    await expect(link).toHaveAttribute('href',route+'?lang=en');
    const net:string[] = [];
    page.on('request',req=>{if (/^(fetch|xhr)$/.test(req.resourceType()) || new URL(req.url()).pathname.startsWith('/api/')) net.push(req.resourceType());});
    page.on('websocket',()=>net.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname!=='/learn/blackout') return;
      const calls:string[] = []; Reflect.set(window,'blackoutStorageCalls',calls);
      for(const method of ['getItem','setItem','removeItem','clear'] as const){
        const original=Storage.prototype[method] as (...args:string[])=>unknown;
        Object.defineProperty(Storage.prototype,method,{configurable:true,value:function(this:Storage,...args:string[]){calls.push(method);return original.apply(this,args);}});
      }
    });
    const cookies=await context.cookies(); await link.tap();
    await expect(page.getByRole('heading',{name:'Seal a response'})).toBeVisible();
    const board=page.getByRole('region',{name:'Public shift board'}), seal=page.getByRole('button',{name:'Seal selected response'});
    await expect(seal).toBeDisabled(); await expect(board).toContainText('0 / 2');
    await page.getByRole('button',{name:'Diagnose'}).tap(); await seal.tap();
    await expect(page.getByRole('heading',{name:'Response sealed'})).toBeFocused();
    await expect(board).toContainText('1 / 2');
    await expect(board).not.toContainText('Diagnose');
    await expect(board).not.toContainText('Public insight');
    await page.getByRole('button',{name:'Close the practice response window'}).press('Enter');
    await expect(board.getByRole('heading',{name:'Work order resolved'})).toBeFocused();
    await expect(board).toContainText('Public progress: 1 / 1');
    await expect(board).toContainText('Public insight: 1');
    await expect(page.getByRole('region',{name:'Your private dispatch'})).toContainText('Your sealed response: Diagnose.');
    for(const [lang,panel,insight,receipt] of [
      ['de','Öffentliche Schichttafel','Öffentliche Erkenntnisse: 1','Deine versiegelte Antwort: Diagnostizieren.'],
      ['vi','Bảng ca trực công khai','Thông tin công khai: 1','Phản hồi bạn đã niêm phong: Chẩn đoán.'],
    ] as const){
      await page.getByRole('combobox').selectOption(lang);
      await expect(page.getByRole('region',{name:panel})).toContainText(insight);
      await expect(page.getByRole('region',{name:panel})).not.toContainText(receipt);
      await expect(page.getByRole('status')).toContainText(receipt);
    }
    await page.screenshot({path:info.outputPath('diagnose-receipt-vi.png'),fullPage:true});
    await page.getByRole('combobox').selectOption('en');
    await page.getByRole('button',{name:'Start again'}).tap();
    await expect(board).toContainText('0 / 2');
    await page.getByRole('button',{name:'Stabilize'}).press('Enter'); await seal.tap();
    await expect(page.getByRole('heading',{name:'Response sealed'})).toBeFocused();
    await expect(page.getByRole('region',{name:'Your private dispatch'})).toContainText('Your sealed response: Stabilize.');
    await expect(board).toContainText('1 / 2'); await expect(board).not.toContainText('Stabilize');
    await expect(board.getByRole('heading',{name:'Work order resolved'})).toHaveCount(0);
    const resolve=page.getByRole('button',{name:'Close the practice response window'});
    expect((await resolve.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await resolve.press('Enter');
    await expect(board.getByRole('heading',{name:'Work order resolved'})).toBeFocused();
    await expect(board.getByRole('heading',{name:'Work order resolved'})).toHaveCSS('outline-color','rgb(243, 232, 179)');
    await expect(board).toContainText('Public progress: 2 / 1');
    await expect(board).toContainText('Public insight: 0');
    await expect(board).toContainText('Target met');
    await expect(board).not.toContainText('Stabilize');
    await expect(page.getByRole('region',{name:'Your private dispatch'})).toContainText('Your sealed response: Stabilize.');
    await page.getByRole('combobox').selectOption('de');
    await expect(page.getByRole('region',{name:'Öffentliche Schichttafel'})).toContainText('Öffentlicher Fortschritt: 2 / 1');
    await page.getByRole('combobox').selectOption('vi');
    await expect(page.getByRole('region',{name:'Bảng ca trực công khai'})).toContainText('Tiến độ công khai: 2 / 1');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({path:info.outputPath('blackout-resolution-vi.png'),fullPage:true});
    await page.getByRole('combobox').selectOption('en');
    await page.getByRole('button',{name:'Start again'}).tap(); await expect(page.getByRole('button',{name:'Stabilize'})).toBeFocused();
    await expect(board).toContainText('0 / 2'); await page.getByRole('button',{name:'Skip lesson'}).tap();
    await expect(page.getByRole('heading',{name:'Lesson skipped'})).toBeFocused();
    for(const [lang,title] of [['de','Eine Antwort versiegeln'],['vi','Niêm phong phản hồi']] as const){
      await page.getByRole('combobox').selectOption(lang); await expect(page.getByRole('heading',{name:title})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    expect(await page.evaluate(()=>Reflect.get(window,'blackoutStorageCalls'))).toEqual([]);
    expect(await context.cookies()).toEqual(cookies); expect(net).toEqual([]);
  });
});
