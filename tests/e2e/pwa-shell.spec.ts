import {expect,test} from '@playwright/test';
const active=process.env.VITE_PWA_SHELL==='1';
test('the ordinary build does not register the offline shell',async({page})=>{
  test.skip(active);
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  expect(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration('/')))).toBe(false);
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href','/manifest.webmanifest');
  // Simulate an existing device returning online after preview rollback.
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register('/ot-offline-sw.js',{scope:'/'});
    await navigator.serviceWorker.ready;
    await caches.open('another-feature');
  });
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect.poll(()=>page.evaluate(async()=>!!await navigator.serviceWorker.getRegistration('/'))).toBe(false);
  await expect.poll(()=>page.evaluate(()=>caches.keys())).toEqual(['another-feature']);
});

test('installable shelf has an offline fallback but never records private routes, payloads, or API responses',async({page,context,baseURL})=>{
  test.skip(!active);
  const marker='synthetic-private-marker';
  // Test stale-version cleanup and preservation of unrelated origin caches.
  await page.goto('/icon.svg');
  await page.evaluate(async()=>{
    await caches.open('opentaverns:neutral-shell:old');
    await caches.open('unrelated-demo-cache');
  });
  await page.goto('/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href','/pwa/club.webmanifest');
  const cdp=await context.newCDPSession(page);
  const info=await cdp.send('Page.getAppManifest');
  expect(info.errors.filter(e=>e.critical)).toEqual([]);
  expect(info.url).toBe(baseURL+'/pwa/club.webmanifest');
  const m=JSON.parse(info.data!);
  expect(m.display).toBe('standalone');
  for(const size of [192,512]){
    const icon=m.icons.find((i:{sizes:string})=>i.sizes===size+'x'+size);
    expect(icon).toBeDefined();
    const [w,h]=await page.evaluate(async src=>{
      const img=new Image();img.src=src;await img.decode();return [img.naturalWidth,img.naturalHeight];
    },icon.src);
    expect([w,h]).toEqual([size,size]);
  }
  const install=await cdp.send('Page.getInstallabilityErrors');
  expect(install.installabilityErrors).toEqual([]);
  // Exercise private endpoints online and read a private no-store reply.
  const network=await page.evaluate(async marker=>{
    const res=await fetch('/api/parties/'+marker,{cache:'no-store'});
    await fetch('/api/parties',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:marker,role:'player'})});
    return [res.status,res.headers.get('cache-control')];
  },marker);
  expect(network).toEqual([404,'no-store']);
  expect(await page.evaluate(async()=>{
    const names=(await caches.keys()).sort();
    const c=await caches.open('opentaverns:neutral-shell:1');
    return [names,(await c.keys()).map(x=>new URL(x.url).pathname),await (await c.match('/pwa/offline-document-v1'))?.text()];
  })).toEqual([['opentaverns:neutral-shell:1','unrelated-demo-cache'],['/pwa/offline-document-v1'],expect.not.stringContaining(marker)]);
  await context.setOffline(true);
  for(const path of ['/api/parties/'+marker,'/t/ABC123','/game-night/'+marker,'/?private='+marker]){
    const privatePage=await context.newPage();
    await expect(privatePage.goto(baseURL+path,{timeout:8000})).rejects.toThrow();
    await privatePage.close();
  }
  const offline=await page.reload();
  expect(offline?.status()).toBe(503);
  await expect(page.getByRole('heading',{name:'You’re offline.'})).toBeVisible();
  await expect(page).toHaveTitle('OpenTaverns · Offline');
  expect(await page.locator('body').innerText()).not.toContain(marker);
  await context.setOffline(false);
  await page.getByRole('link',{name:'Try the shelf again'}).click();
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
});
