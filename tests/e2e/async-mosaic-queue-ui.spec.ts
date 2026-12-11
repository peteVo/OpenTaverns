import {expect,test} from '@playwright/test';

test('returns to an authorized active Mosaic match after refresh',async({page})=>{
 test.skip(process.env.OPENTAVERNS_ASYNC_MOSAIC_PREVIEW!=='1');
 await page.setViewportSize({width:320,height:760});
 await page.route('**/api/previews/async-mosaic',r=>r.fulfill({json:{enabled:true}}));
 const id='a'.repeat(48),due=1800000000000;
 let calls=0;
 await page.route('**/api/async-mosaic/queue',r=>{
  calls++;
  if(calls===1)return r.fulfill({json:{matches:[]}});
  if(calls===2)return r.fulfill({status:503});
  return r.fulfill({json:{matches:[{partyId:id,deadlineAt:due,ownTurn:true,round:2,phase:'DRAFTING'}]}});
 });
 await page.goto('/async-mosaic-queue');
 await expect(page.getByRole('status')).toHaveText('No active matches.');
 const refresh=page.getByRole('button',{name:'Refresh matches'});await refresh.focus();await page.keyboard.press('Enter');
 await expect(page.getByRole('status')).toHaveText('Could not load your matches.');
 await refresh.click();
 const link=page.getByRole('link',{name:'Open match 1'});
 await expect(link).toHaveAttribute('href','/async-mosaic/'+id);
 await expect(page.getByText('Your move · Round 2')).toBeVisible();
 await expect(page.locator('time')).toHaveAttribute('datetime',new Date(due).toISOString());
 await page.getByRole('combobox').selectOption('vi');
 await expect(page.getByRole('heading',{name:'Danh sách lượt Mosaic'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
