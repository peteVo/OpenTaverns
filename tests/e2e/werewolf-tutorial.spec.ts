import { expect, test } from '@playwright/test';

const preview = process.env.OPENTAVERNS_WEREWOLF_PREVIEW === '1';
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
