import {expect,test} from '@playwright/test';

const preview=process.env.OPENTAVERNS_HEARTHLANDS_PREVIEW==='1';
const route='/learn/hearthlands';

test('Hearthlands lesson is absent from the default build',async({page})=>{
  test.skip(preview,'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link',{name:'Learn Hearthlands'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Hearthlands'})).toBeVisible();
});

test.describe('Hearthlands opt-in lodge lesson',()=>{
 test.skip(!preview,'Requires VITE_HEARTHLANDS_TUTORIAL=1 and OPENTAVERNS_HEARTHLANDS_PREVIEW=1.');
 test.use({hasTouch:true,isMobile:true,viewport:{width:320,height:760}});
 test('stages and confirms a real lodge, retries and skips without touching live state',async({page,context})=>{
   const access:string[]=[];
   await page.goto('/');
   await expect(page.getByRole('link',{name:'Learn Hearthlands'})).toHaveAttribute('href',route+'?lang=en');
   const cookies=await context.cookies();
   page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))access.push(req.url());});
   page.on('websocket',socket=>access.push(socket.url()));
   await page.addInitScript(()=>{
     if(location.pathname!=='/learn/hearthlands')return;
     for(const key of ['getItem','setItem','removeItem','clear'] as const)Object.defineProperty(Storage.prototype,key,{value(){throw Error('Lesson touched storage');}});
   });
   const failures:string[]=[];
   page.on('pageerror',err=>failures.push(err.message));
   await page.goto(route+'?lang=vi');
   await expect(page.getByRole('heading',{name:'Dựng nhà đầu tiên'})).toBeVisible();
   const site=page.getByRole('button',{name:'Địa điểm 1'});
   const confirm=page.getByRole('button',{name:'Dựng nhà',exact:true});
   await expect(confirm).toBeDisabled();
   expect((await site.boundingBox())!.height).toBeGreaterThanOrEqual(44);
   await site.focus();
   await page.keyboard.press('Space');
   await expect(site).toHaveAttribute('aria-pressed','true');
   await expect(confirm).toBeEnabled();
   await confirm.tap();
   await expect(page.getByRole('heading',{name:'Đã dựng nhà'})).toBeFocused();
   await expect(page.getByText('Trong ván chơi đầy đủ',{exact:false})).toBeVisible();
   await expect(page.locator('.hl-atlas .hl-picked')).toHaveCount(1);
   await page.getByRole('button',{name:'Làm lại'}).tap();
   await expect(confirm).toBeDisabled();
   await expect(page.locator('.hl-atlas .hl-picked')).toHaveCount(0);
   await page.getByRole('button',{name:'Bỏ qua bài học'}).tap();
   await expect(page.getByRole('heading',{name:'Đã bỏ qua bài học'})).toBeFocused();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   expect(await context.cookies()).toEqual(cookies);
   expect(access).toEqual([]);
   expect(failures).toEqual([]);
 });
});
