import {expect,test,type Page,type BrowserContext} from '@playwright/test';

const active=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_STARLOOM_PRACTICE!=='0';
const tidecall=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_TIDECALL_PRACTICE!=='0';
test.use({viewport:{width:320,height:760},hasTouch:true});
async function watch(page:Page,context:BrowserContext){
  const cookies=await context.cookies(),calls:string[]=[];
  page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType()))calls.push(req.resourceType());});
  page.on('websocket',()=>calls.push('ws'));
  await page.addInitScript(()=>{
    Reflect.set(window,'practiceStorageUses',[]);
    for(const method of ['getItem','setItem','removeItem','clear'] as const){
      const base=Storage.prototype[method] as (...args:string[])=>unknown;
      Object.defineProperty(Storage.prototype,method,{value:function(this:Storage,...args:string[]){
        Reflect.get(window,'practiceStorageUses').push(method);return base.apply(this,args);
      }});
    }
  });
  return async()=>{
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await page.evaluate(()=>Reflect.get(window,'practiceStorageUses'))).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(calls).toEqual([]);
  };
}
test('ordinary shelf and direct routes do not open new solo modes',async({page})=>{
  test.skip(active||tidecall);
  for(const [path,name] of [['starloom','Starloom'],['tidecall','Tidecall']]){
    await page.goto('/practice/'+path);
    await expect(page.getByRole('heading',{name:name+' solo practice',exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Choose '+name,exact:true})).toBeVisible();
    await expect(page.getByRole('link',{name:'Practice '+name+' solo',exact:true})).toHaveCount(0);
  }
});
test('Starloom finishes a whole offline six-round practice match',async({page,context})=>{
  test.skip(!active);
  const verify=await watch(page,context);
  await page.goto('/practice/starloom?lang=de');
  await expect(page.getByRole('heading',{name:'Starloom: Solo-Übung'})).toBeVisible();
  await page.getByLabel('Sprache',{exact:true}).selectOption('vi');
  await expect(page.getByRole('heading',{name:'Luyện Starloom một mình'})).toBeVisible();
  await page.getByLabel('Ngôn ngữ',{exact:true}).selectOption('en');
  for(let n=1;n<=6;n++){
    await expect(page.getByRole('status')).toContainText('Round '+n+'/6');
    for(let draft=0;draft<2;draft++){
      await page.locator('.starloom-practice-actions button').first().tap();
      await page.getByRole('button',{name:'Confirm draft',exact:true}).press('Enter');
    }
    await page.getByRole('button',{name:'Pass',exact:true}).tap();
    if(n<6)await page.getByRole('button',{name:'Next round',exact:true}).tap();
  }
  await expect(page.getByRole('heading',{name:'Final standings',exact:true})).toBeFocused();
  await expect(page.getByText(/^Practice bot:/)).toBeVisible();
  await page.getByRole('button',{name:'New match',exact:true}).tap();
  await expect(page.getByRole('status')).toContainText('Round 1/6');
  await verify();
});
