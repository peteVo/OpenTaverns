import {expect,test} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
const active=process.env.VITE_DISABLE_PWA_SHELL!=='1'&&process.env.VITE_PWA_SHELL!=='0';
test('the ordinary build does not register the offline shell',async({page})=>{
  test.skip(active);
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  expect(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration('/')))).toBe(false);
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href','/manifest.webmanifest');
  await expect(page.locator('.pwa-shelf-tools')).toHaveCount(0);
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

test('rollback clears stranded OpenTaverns offline caches without an installed worker',async({page})=>{
  test.skip(active);
  await page.goto('/icon.svg');
  await page.evaluate(async()=>{
    await caches.open('opentaverns:neutral-shell:orphan');
    await caches.open('unrelated-preview');
  });
  const clean=await page.evaluate(async()=>!await navigator.serviceWorker.getRegistration('/'));
  expect(clean).toBe(true);
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>caches.keys()),{timeout:1500}).toEqual(['unrelated-preview']);
  expect(await page.evaluate(async()=>!!await navigator.serviceWorker.getRegistration('/'))).toBe(false);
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
  for(const path of ['/api/parties/'+marker,'/t/ABC123','/game-night/'+marker,'/archive','/?private='+marker]){
    const privatePage=await context.newPage();
    await expect(privatePage.goto(baseURL+path,{timeout:8000})).rejects.toThrow();
    await privatePage.close();
  }
  const frameResponses:number[]=[];
  page.on('response',response=>{
    if(response.url()===baseURL+'/'&&response.request().isNavigationRequest())frameResponses.push(response.status());
  });
  await page.evaluate(()=>new Promise<void>(resolve=>{
    const child=document.createElement('iframe');
    child.title='Embedded shelf';
    child.onload=()=>resolve();
    child.src='/';
    document.body.append(child);
  }));
  await expect(page.frameLocator('iframe[title="Embedded shelf"]').getByRole('heading',{name:'You’re offline.'})).toHaveCount(0,{timeout:1500});
  expect(frameResponses).not.toContain(503);
  const offline=await page.reload();
  expect(offline?.status()).toBe(503);
  await expect(page.getByRole('heading',{name:'You’re offline.'})).toBeVisible();
  await expect(page).toHaveTitle('OpenTaverns · Offline');
  expect(await page.locator('body').innerText()).not.toContain(marker);
  await context.setOffline(false);
  await page.getByRole('link',{name:'Try the shelf again'}).click();
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
});

test('a new offline worker waits for the shelf update button and replaces only its neutral cache',async({browser,baseURL})=>{
  test.skip(!active);
  const upstream=new URL(baseURL!);
  expect(upstream.hostname).toBe('127.0.0.1');
  const first=readFileSync('apps/web/public/ot-offline-sw.js','utf8');
  const second=first.replace("const current = prefix + '1';","const current = prefix + '2';")
    .replace('/pwa/offline-document-v1','/pwa/offline-document-v2').replace('OpenTaverns · Offline','OpenTaverns · Updated offline shelf');
  let next=false;
  // A test origin serves byte-distinct versions of the real shell worker and
  // forwards only ordinary GETs to the isolated, built E2E server.
  const fixture=createServer(async(req,res)=>{
    const target=new URL(req.url??'/',upstream);
    if(req.method!=='GET'||target.origin!==upstream.origin){res.writeHead(404).end();return;}
    if(target.pathname==='/ot-offline-sw.js'&&!target.search){
      res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'});
      res.end(next?second:first);
      return;
    }
    try{
      const response=await fetch(target,{redirect:'error'});
      const type=response.headers.get('content-type');
      res.writeHead(response.status,{...(type?{'content-type':type}:{}),'cache-control':'no-store'});
      res.end(Buffer.from(await response.arrayBuffer()));
    }catch{res.writeHead(502).end();}
  });
  fixture.listen(0,'127.0.0.1');
  await once(fixture,'listening');
  const port=(fixture.address() as {port:number}).port;
  const context=await browser.newContext({baseURL:'http://127.0.0.1:'+port,viewport:{width:320,height:760}});
  try{
    const page=await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
    await page.evaluate(()=>caches.open('another-feature'));
    const update=page.getByRole('button',{name:'Apply shelf update'});
    await expect(update).toHaveCount(0);
    next=true;
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
    await expect(update).toBeVisible();
    expect(await page.evaluate(async()=>{
      const reg=await navigator.serviceWorker.ready;
      return [reg.waiting?.state,(await caches.keys()).sort()];
    })).toEqual(['installed',['another-feature','opentaverns:neutral-shell:1','opentaverns:neutral-shell:2']]);
    const previous=await page.evaluateHandle(()=>navigator.serviceWorker.controller);
    await update.press('Enter');
    await page.waitForFunction(old=>!!navigator.serviceWorker.controller&&navigator.serviceWorker.controller!==old,previous);
    await previous.dispose();
    const status=page.locator('.pwa-shelf-tools').getByRole('status');
    await expect(status).toHaveText('Offline shelf updated.');
    await expect(status).toBeFocused();
    await page.locator('select.club-language').focus();
    await page.locator('select.club-language').selectOption('de');
    await expect(status).toHaveText('Das Offline-Spieleregal wurde aktualisiert.');
    await expect(page.locator('select.club-language')).toBeFocused();
    await page.locator('select.club-language').selectOption('en');
    await expect.poll(()=>page.evaluate(async()=>(await caches.keys()).sort())).toEqual(['another-feature','opentaverns:neutral-shell:2']);
    await expect(update).toHaveCount(0);
    expect(await page.evaluate(async()=>{
      const cache=await caches.open('opentaverns:neutral-shell:2');
      return (await cache.keys()).map(key=>new URL(key.url).pathname);
    })).toEqual(['/pwa/offline-document-v2']);
    await context.setOffline(true);
    expect((await page.reload())?.status()).toBe(503);
    await expect(page).toHaveTitle('OpenTaverns · Updated offline shelf');
    await expect(page.getByRole('heading',{name:'You’re offline.'})).toBeVisible();
    await context.setOffline(false);
    await page.getByRole('link',{name:'Try the shelf again'}).click();
    await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  }finally{
    await context.close();
    await new Promise<void>(r=>{fixture.close(()=>r());fixture.closeAllConnections();});
  }
});

test('the preview explains manual install, localizes it, and falls back after the one-time prompt', async ({page})=>{
  test.skip(!active);
  await page.setViewportSize({width:320,height:760});
  // Suppress the real prompt so absence, then a rejected synthetic prompt, are deterministic.
  await page.addInitScript(()=>window.addEventListener('beforeinstallprompt',event=>{
    if(event.isTrusted){event.preventDefault();event.stopImmediatePropagation();}
  }));
  await page.goto('/');
  const tray=page.locator('.pwa-shelf-tools');
  const help=tray.locator('summary');
  await expect(help).toHaveText('How to install');
  await help.press('Enter');
  await expect(tray.getByText('Live games need a connection.')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('select.club-language').selectOption('de');
  await expect(help).toHaveText('So installierst du die App');
  await expect(tray.getByText('Für Live-Spiele brauchst du eine Internetverbindung.')).toBeVisible();
  await page.locator('select.club-language').selectOption('vi');
  await expect(help).toHaveText('Cách cài đặt');
  await expect(tray.getByText('Cần kết nối mạng để chơi trực tuyến.')).toBeVisible();
  await page.evaluate(()=>{
    let calls=0;
    Object.defineProperty(window,'testInstallPromptCalls',{get:()=>calls});
    const event=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt:()=>{calls++;return Promise.reject(new Error('Browser declined'));}});
    window.dispatchEvent(event);
  });
  const button=tray.getByRole('button',{name:'Cài OpenTaverns'});
  await button.press('Enter');
  await expect(help).toBeFocused();
  await expect(tray.getByText('Cần kết nối mạng để chơi trực tuyến.')).toBeVisible();
  expect(await page.evaluate(()=>Reflect.get(window,'testInstallPromptCalls'))).toBe(1);
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
  await expect(tray).toHaveCount(0);
  await page.goto('/?invite=synthetic');
  await expect(page.locator('.pwa-shelf-tools')).toHaveCount(0);
});
