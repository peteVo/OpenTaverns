import { expect, test } from '@playwright/test';

const preview = process.env.VITE_DISABLE_LEARNING !== '1' && process.env.VITE_SAIGON_GRID_TUTORIAL !== '0';
const route = '/learn/saigon-grid';

test('Saigon Grid lesson stays off in the ordinary build', async ({ page }) => {
  test.skip(preview);
  await page.goto(route);
  await expect(page.getByRole('link', { name: 'Learn Saigon Grid' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Saigon Grid' })).toBeVisible();
});

test.describe('Saigon Grid practice deed', () => {
  test.skip(!preview);
  test.use({ hasTouch: true, viewport: { width: 320, height: 760 } });
  test('plays a real purchase, turn handoff and usage fee without touching a room', async ({ page, context }, info) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Learn Saigon Grid' });
    await expect(link).toHaveAttribute('href', route + '?lang=en');
    const before = await context.cookies(), accesses: string[] = [];
    page.on('request', r => { if (['xhr','fetch'].includes(r.resourceType()) || new URL(r.url()).pathname.startsWith('/api/')) accesses.push(r.resourceType()); });
    page.on('websocket', () => accesses.push('websocket'));
    await page.addInitScript(() => {
      if (location.pathname !== '/learn/saigon-grid') return;
      const calls: string[] = [];
      Reflect.set(window, 'saigonStorageCalls', calls);
      for (const method of ['getItem','setItem','removeItem','clear'] as const) {
        const original = Storage.prototype[method] as (...args: string[]) => unknown;
        Object.defineProperty(Storage.prototype, method, { configurable: true, value: function(this: Storage, ...args: string[]) { calls.push(method); return original.apply(this, args); } });
      }
    });
    await link.tap();
    await expect(page.getByRole('heading', { name: 'Buy your first street' })).toBeVisible();
    await page.getByRole('button', { name: 'Roll the dice' }).press('Enter');
    await expect(page.getByRole('heading', { name: 'Võ Văn Tần' })).toBeVisible();
    for (const value of ['4 + 6','862','−38','220']) await expect(page.getByText(value, { exact: true })).toBeVisible();
    const buy = page.getByRole('button', { name: 'Buy this street' });
    await expect(buy).toBeFocused();
    expect((await buy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await buy.tap();
    const end = page.getByRole('button', { name: 'End your turn' });
    await expect(end).toBeFocused();
    await expect(page.getByText('642', { exact: true })).toBeVisible();
    await expect(page.getByText('−220', { exact: true })).toBeVisible();
    await end.press('Enter');
    const guide = page.getByRole('button', { name: 'Roll for the guide' });
    await expect(guide).toBeFocused();
    await guide.tap();
    await expect(page.getByRole('heading', { name: 'You collected a usage fee' })).toBeFocused();
    await expect(page.getByText('664', { exact: true })).toBeVisible();
    await expect(page.getByText('+22', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).tap();
    for (const [locale, title, labels] of [
      ['de', 'Kaufe deine erste Straße', ['Würfeln', 'Diese Straße kaufen', 'Zug beenden', 'Für die Begleitung würfeln', 'Du hast eine Nutzungsgebühr erhalten', 'Noch einmal']],
      ['vi', 'Mua con phố đầu tiên', ['Gieo xúc xắc', 'Mua con phố này', 'Kết thúc lượt', 'Gieo cho người hướng dẫn', 'Bạn đã nhận phí sử dụng', 'Thử lại']],
    ] as const) {
      await page.getByRole('combobox').selectOption(locale);
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      for (const label of labels.slice(0, 4)) {
        const button = page.getByRole('button', { name: label, exact: true });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await button.tap();
      }
      await expect(page.getByRole('heading', { name: labels[4], exact: true })).toBeFocused();
      await expect(page.getByText('+22', { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await expect(page.getByText('4 + 6', { exact: true }).last()).toHaveCSS('white-space', 'nowrap');
      await page.screenshot({path:info.outputPath(locale+'-fee.png'), fullPage:true});
      await page.getByRole('button', { name: labels[5], exact: true }).tap();
    }
    await page.getByRole('button', { name: 'Bỏ qua bài học' }).tap();
    await expect(page.getByRole('heading', { name: 'Đã bỏ qua bài học' })).toBeFocused();
    expect(await context.cookies()).toEqual(before);
    expect(await page.evaluate(() => Reflect.get(window, 'saigonStorageCalls'))).toEqual([]);
    expect(accesses).toEqual([]);
  });
});

const auctionCases = [
  {locale:'en', width:1440, labels:['Roll the dice','Start an auction instead','Place a bid','Let the guide bid','Raise your bid','Let the guide withdraw','You won the auction'], balance:832},
  {locale:'de', width:320, labels:['Würfeln','Stattdessen versteigern','Gebot abgeben','Begleitung bieten lassen','Aussteigen','Die Begleitung hat die Auktion gewonnen'], balance:862},
  {locale:'vi', width:320, labels:['Gieo xúc xắc','Mở đấu giá thay vì mua','Đặt giá','Để người hướng dẫn trả giá','Nâng giá','Để người hướng dẫn rút lui','Bạn đã thắng đấu giá'], balance:832},
] as const;
for(const {locale,width,labels,balance} of auctionCases){
  test.describe(`auction ${locale}`,()=>{
    test.use({hasTouch:width===320,isMobile:width===320,viewport:{width,height:760}});
    test('a real bid is charged only if it wins, without joining a room',async({page,context},info)=>{
      test.skip(!preview);
      const calls:string[]=[];
      const cookies=await context.cookies();
      page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType()))calls.push(r.resourceType());});
      page.on('websocket',()=>calls.push('websocket'));
      await page.goto(route+'?lang='+locale);
      for(const [index,label] of labels.slice(0,-1).entries()){
        const button=page.getByRole('button',{name:label,exact:true});
        await expect(button).toBeVisible();
        const box=await button.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        if(index===2||index===3)await expect(button).toBeFocused();
        if(index>=1)await expect(page.getByText('862',{exact:true})).toBeVisible();
        if(width===320)await button.tap();else await button.press('Enter');
      }
      await expect(page.getByRole('heading',{name:labels.at(-1),exact:true})).toBeFocused();
      await expect(page.getByText(String(balance),{exact:true})).toBeVisible();
      await expect(page.getByText(balance===832?'30':'20',{exact:true})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({path:info.outputPath('auction-receipt.png'),fullPage:true});
      expect(calls).toEqual([]);
      expect(await context.cookies()).toEqual(cookies);
    });
  });
}
