import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_WEREWOLF_TUTORIAL !== '0';
const route = '/learn/werewolf';
test('Werewolf tutorial is absent by default', async ({page}) => {
  test.skip(preview, 'Default-off build only');
  await page.goto(route);
  await expect(page.getByRole('link',{name:'Learn Werewolf'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Werewolf'})).toBeVisible();
});
test.describe('private Werewolf preview', () => {
  test.skip(!preview,'Requires VITE_WEREWOLF_TUTORIAL=1');
  test.use({hasTouch:true,viewport:{width:320,height:760}});
  test('private note, language switches, retry and skip without room traffic or storage', async ({page,context}, info) => {
    await page.goto('/');
    const entry = page.getByRole('link',{name:'Learn Werewolf'});
    await expect(entry).toHaveAttribute('href',route+'?lang=en');
    const before = await context.cookies(), traffic:string[] = [];
    page.on('request', r => { if (['fetch','xhr'].includes(r.resourceType()) || new URL(r.url()).pathname.startsWith('/api/')) traffic.push(r.resourceType()); });
    page.on('websocket', () => traffic.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/werewolf') return;
      const calls:string[] = [];
      Reflect.set(window,'wwStorageCalls',calls);
      for (const method of ['getItem','setItem','removeItem','clear'] as const) {
        const original = Storage.prototype[method] as (...args:string[])=>unknown;
        Object.defineProperty(Storage.prototype,method,{configurable:true,value:function(this:Storage,...args:string[]){ calls.push(method); return original.apply(this,args); }});
      }
    });
    await entry.tap();
    await expect(page.getByRole('heading',{name:'The Seer’s notebook'})).toBeVisible();
    const inspect = page.getByRole('button',{name:'Inspect this villager'});
    await expect(inspect).toBeDisabled();
    await page.getByRole('button',{name:'Bela',exact:true}).press('Enter');
    await inspect.tap();
    await expect(page.getByRole('heading',{name:'Private discovery'})).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Night 1 · Bela: Werewolf');
    await expect(page.getByRole('region',{name:'Village square'})).not.toContainText(/Bela|Werewolf/);
    const dawn = page.getByRole('button',{name:'See the village at dawn'});
    expect((await dawn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await dawn.press('Enter');
    await expect(page.getByRole('heading',{name:'Private discovery'})).toBeFocused();
    await expect(page.getByRole('region',{name:'Village square'})).toContainText('Dawn 1');
    await expect(page.getByRole('region',{name:'Village square'})).not.toContainText(/Bela|Werewolf/);
    await expect(page.getByRole('status')).toHaveText('Night 1 · Bela: Werewolf');
    await page.getByRole('combobox').selectOption('de');
    await expect(page.getByRole('status')).toHaveText('Nacht 1 · Bela: Werwolf');
    await expect(page.getByRole('region',{name:'Dorfplatz'})).toContainText('Morgengrauen 1');
    await page.getByRole('button',{name:'Erneut versuchen'}).tap();
    await expect(page.getByRole('button',{name:'Bela',exact:true})).toBeFocused();
    await page.getByRole('combobox').selectOption('vi');
    await page.getByRole('button',{name:'Bela',exact:true}).tap();
    await page.getByRole('button',{name:'Xem vai người này'}).tap();
    await page.getByRole('button',{name:'Xem làng lúc bình minh'}).tap();
    await expect(page.getByRole('region',{name:'Quảng trường làng'})).toContainText('Bình minh 1');
    await expect(page.getByRole('region',{name:'Quảng trường làng'})).not.toContainText(/Bela|Ma sói/);
    await expect(page.getByRole('status')).toHaveText('Đêm 1 · Bela: Ma sói');
    await page.screenshot({path:info.outputPath('dawn-phone-vi.png'),fullPage:true});
    await page.getByRole('button',{name:'Thử lại'}).tap();
    await page.getByRole('button',{name:'Bỏ qua bài học'}).tap();
    await expect(page.getByRole('heading',{name:'Đã bỏ qua bài học'})).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await context.cookies()).toEqual(before); expect(traffic).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window,'wwStorageCalls'))).toEqual([]);
  });
});

const ballots = [
  {locale:'en', width:1440, labels:['Inspect this villager','See the village at dawn','Try the village vote','Cato','Seal ballot','Ballot sealed','Close and count the ballots','Public vote count','The village selected Cato.']},
  {locale:'de', width:320, labels:['Diese Person untersuchen','Das Dorf bei Morgengrauen ansehen','Die Dorfabstimmung ausprobieren','Enthalten','Stimme versiegeln','Stimme versiegelt','Abstimmung beenden und auszählen','Öffentliche Auszählung','Stimmengleichheit. Niemand wurde ausgewählt.']},
  {locale:'vi', width:320, labels:['Xem vai người này','Xem làng lúc bình minh','Thử bỏ phiếu trong làng','Cato','Niêm phong phiếu','Đã niêm phong phiếu','Đóng lượt và kiểm phiếu','Kết quả kiểm phiếu công khai','Dân làng đã chọn Cato.']},
] as const;
for(const {locale,width,labels} of ballots){
  test.describe(`practice ballot ${locale}`,()=>{
    test.use({hasTouch:width===320,isMobile:width===320,viewport:{width,height:760}});
    test('a sealed ballot changes the real public count without exposing the notebook',async({page,context},info)=>{
      test.skip(!preview);
      const traffic:string[]=[];
      const cookies=await context.cookies();
      page.on('request', r=>{if(['fetch','xhr'].includes(r.resourceType()))traffic.push(r.resourceType());});
      page.on('websocket',()=>traffic.push('websocket'));
      await page.goto(route+'?lang='+locale);
      const button=(name:string)=>page.getByRole('button',{name,exact:true});
      const press=async(name:string)=>{
        const target=button(name);
        await expect(target).toBeVisible();
        expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if(width===320)await target.tap();else await target.press('Enter');
      };
      await press('Bela');
      for(const label of labels.slice(0,3))await press(label);
      await expect(button(labels[4])).toBeDisabled();
      await press(labels[3]);
      await press(labels[4]);
      await expect(page.getByRole('heading',{name:labels[5],exact:true})).toBeFocused();
      await expect(page.locator('.ww-ballot-lesson li')).toHaveCount(0);
      await press(labels[6]);
      await expect(page.getByRole('heading',{name:labels[7],exact:true})).toBeFocused();
      const tally=page.getByRole('region',{name:labels[7]});
      await expect(tally).toContainText(labels[8]);
      await expect(tally.getByRole('listitem')).toHaveText(['Bela1',locale==='de'?'Cato1':'Cato2']);
      await expect(tally).not.toContainText(/Werewolf|Werwolf|Ma sói/);
      await expect(page.getByRole('status')).toContainText('Bela');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({path:info.outputPath('practice-tally.png'),fullPage:true});
      expect(traffic).toEqual([]);
      expect(await context.cookies()).toEqual(cookies);
    });
  });
}
