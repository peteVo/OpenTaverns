import {expect,test} from '@playwright/test';

const enabled=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_TIDECALL_PRACTICE!=='0';
test('the default route does not expose Tidecall solo practice',async({page})=>{
 test.skip(enabled);
 await page.goto('/practice/tidecall');
 await expect(page.getByRole('heading',{name:'Tidecall solo practice'})).toHaveCount(0);
});
test('a ten-round Tidecall match stays local at 320px with touch and keyboard',async({browser,baseURL})=>{
 test.skip(!enabled);
 const ctx=await browser.newContext({baseURL,viewport:{width:320,height:760},hasTouch:true,isMobile:true});
 try{
  const page=await ctx.newPage(),outgoing:string[]=[];
  page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType()))outgoing.push(r.url());});
  page.on('websocket',s=>outgoing.push(s.url()));
  await page.goto('/practice/tidecall');
  await expect(page.getByRole('heading',{name:'Tidecall solo practice'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const next=page.getByRole('button',{name:'Continue',exact:true});
  await next.focus();await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'Round 1 / 10'})).toBeFocused();
  let finished=false;
  for(let i=0;i<200;i++){
   if(await page.getByRole('heading',{name:'Match complete'}).count()){finished=true;break;}
   const target=next.or(page.getByRole('button',{name:'1',exact:true})).or(page.getByRole('button',{name:'Keep forecast'})).or(page.locator('.tcp-hand button:enabled').first());
   await target.tap();
  }
  expect(finished).toBe(true);
  await page.getByRole('combobox',{name:'Language'}).selectOption('de');
  await expect(page.getByRole('heading',{name:'Partie beendet'})).toBeVisible();
  await page.getByRole('combobox',{name:'Sprache'}).selectOption('vi');
  await expect(page.getByRole('heading',{name:'Ván đấu kết thúc'})).toBeVisible();
  expect(outgoing).toEqual([]);expect(await ctx.cookies()).toEqual([]);
  expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
 }finally{await ctx.close();}
});
