import {expect,test} from '@playwright/test';

const enabled=process.env.VITE_NIGHT_TRANSIT_PRACTICE==='1';
test.use({viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce',actionTimeout:7000});
test('Night Transit solo practice route and shelf link default off',async({page})=>{
 test.skip(enabled);
 await page.goto('/practice/night-transit');
 await expect(page.getByRole('heading',{name:'Night Transit solo practice'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Choose Night Transit',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Practice Night Transit solo',exact:true})).toHaveCount(0);
});
test('Night Transit enabled shelf opens practice',async({page})=>{
 test.skip(!enabled);
 await page.goto('/');
 await page.getByRole('link',{name:'Practice Night Transit solo',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Night Transit solo practice',exact:true})).toBeVisible();
});
test('Night Transit plays an original full Detective pursuit without network or persistence',async({page,context},info)=>{
 test.skip(!enabled);
 const cookies=await context.cookies(),network:string[]=[];
 page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType()))network.push(req.resourceType());});
 page.on('websocket',()=>network.push('ws'));
 await page.addInitScript(()=>{
  Reflect.set(window,'ntStorageCalls',[]);
  // Fix setup in this synthetic browser only. The production preview uses a fresh random seed.
  const real=crypto.getRandomValues.bind(crypto);
  Object.defineProperty(crypto,'getRandomValues',{value:(values:Uint32Array)=>{
   if(values instanceof Uint32Array&&values.length===1){values[0]=42;return values;}
   return real(values);
  }});
  for(const method of ['getItem','setItem','removeItem','clear'] as const){
   const base=Storage.prototype[method] as (...args:string[])=>unknown;
   Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
    Reflect.get(window,'ntStorageCalls').push(method);return base.apply(this,args);
   }});
  }
 });
 await page.goto('/practice/night-transit?lang=de');
 await expect(page.getByRole('heading',{name:'Night Transit: Solo-Übung'})).toBeVisible();
 await page.getByLabel('Sprache',{exact:true}).selectOption('vi');
 await expect(page.getByRole('heading',{name:'Night Transit: Luyện tập một mình'})).toBeVisible();
 await page.getByLabel('Ngôn ngữ',{exact:true}).selectOption('en');
 await expect(page.getByRole('img',{name:'City transit map'})).toBeVisible();
 await expect(page.getByText(/^Location hidden/)).toBeVisible();
 await expect(page.locator('.nt-truth-route')).toHaveCount(0);
 await page.getByRole('button',{name:'Center acting agent'}).press('Enter');
 await expect(page.getByLabel('Map zoom')).toHaveText('240%');
 const route=page.locator('.ntp-route').first();
 await route.tap();
 await expect(route).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.nt-preview-route')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.screenshot({path:info.outputPath('detective-route-320.png'),fullPage:true});
 await page.getByRole('button',{name:'Confirm move',exact:true}).press('Enter');
 const finish=page.getByRole('heading',{name:'Pursuit complete'});
 for(let turns=1;turns<100&&!await finish.isVisible();turns++) {
  await page.getByRole('button',{name:'Wait here',exact:true}).tap();
 }
 await expect(finish).toBeFocused();
 await expect(page.locator('.nt-truth-route')).toHaveCount(1);
 await page.getByText('Post-game truth',{exact:true}).press('Enter');
 await expect(page.getByText(/^Shadow starting station:/)).toBeVisible();
 await page.getByText('Post-game truth',{exact:true}).press('Enter');
 await expect(page.getByText(/The Shadow escapes alone|The Detectives win together/)).toBeVisible();
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:'Fit city'}).click();
 await page.screenshot({path:info.outputPath('detective-finale-1440.png'),fullPage:true});
 await page.getByRole('button',{name:'New practice pursuit',exact:true}).press('Enter');
 await expect(page.getByRole('heading',{name:/Step [12] \/ 20 · Agent D1/})).toBeFocused();
 await expect(page.locator('.nt-truth-route')).toHaveCount(0);
 expect(await page.evaluate(()=>Reflect.get(window,'ntStorageCalls'))).toEqual([]);
 expect(await context.cookies()).toEqual(cookies);
 expect(network).toEqual([]);
});
