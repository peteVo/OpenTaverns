import { expect, test } from '@playwright/test';

test('the shelf and a private table load their typefaces from the app origin', async ({ browser, baseURL }, info) => {
  const origin = new URL(baseURL!).origin;
  const context = await browser.newContext({ baseURL, viewport: { width:320,height:800 }, isMobile:true,hasTouch:true });
  try {
    const external = new Set<string>(), fonts = new Map<string,string>();
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      external.add(url.origin);
      return route.abort();
    });
    context.on('response', response => {
      if(response.request().resourceType()==='font'&&response.ok())fonts.set(new URL(response.url()).pathname,response.headers()['content-type']??'');
    });
    const page=await context.newPage();
    await page.goto('/');
    await expect(page.locator('article[data-game="mosaic"]')).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    expect([...external]).toEqual([]);
    await expect(page.locator('link[rel="preconnect"][href^="http"]')).toHaveCount(0);
    for(const language of ['en','de','vi']){
      await page.locator('select.club-language').selectOption(language);
      await page.evaluate(()=>document.fonts.ready);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    const checks=await page.evaluate(async()=>{
      const results=await Promise.all([
        document.fonts.load('500 24px "Fraunces"','Aß'),document.fonts.load('500 24px "Fraunces"','Tiếng Việt'),
        document.fonts.load('600 16px "DM Sans"','Aß'),document.fonts.load('500 16px "DM Sans"','Ā'),
      ]);
      return results.map(faces=>faces.some(face=>face.status==='loaded'));
    });
    expect(checks).toEqual([true,true,true,true]);
    await page.screenshot({path:info.outputPath('shelf-vi-320.png'),animations:'disabled'});
    const created=await context.request.post('/api/tables',{data:{gameId:'mosaic',name:'Nguyễn Huệ'}});
    expect(created.ok()).toBe(true);
    const {code}=await created.json();
    await page.goto('/t/'+code);
    await expect(page.locator('main.club-lobby')).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    expect([...external]).toEqual([]);
    for(const family of ['dmsans-v17','fraunces-v40'])
      expect([...fonts.keys()].some(path=>path.startsWith('/fonts/'+family)&&path.endsWith('.woff2'))).toBe(true);
    expect([...fonts.values()].every(value=>value==='font/woff2')).toBe(true);
    for(const name of ['dmsans-OFL.txt','fraunces-OFL.txt']){
      const response=await context.request.get('/fonts/'+name);
      expect(response.status()).toBe(200);
      expect(await response.text()).toContain('SIL OPEN FONT LICENSE');
    }
  }finally{await context.close();}
});
