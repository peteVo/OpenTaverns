import {expect,test} from '@playwright/test';

const followup={
  en:{next:'Continue to the second Lodge',title:'Place your second Lodge',secondSite:'Site 1',lodge:'Place second Lodge',link:'Link A',trail:'Place second Trail',done:'Opening complete',bag:'Your starting materials'},
  de:{next:'Zur zweiten Hütte',title:'Baue deine zweite Hütte',secondSite:'Bauplatz 1',lodge:'Zweite Hütte bauen',link:'Kante A',trail:'Zweiten Weg bauen',done:'Aufbau abgeschlossen',bag:'Deine Startmaterialien'},
  vi:{next:'Tiếp tục dựng nhà thứ hai',title:'Dựng ngôi nhà thứ hai',secondSite:'Địa điểm 1',lodge:'Dựng nhà thứ hai',link:'Cạnh A',trail:'Đặt đường mòn thứ hai',done:'Đã hoàn thành chuẩn bị',bag:'Vật liệu khởi đầu của bạn'},
};

const production={
  en:{draw:'Draw production',done:'First production complete',received:'Materials from this draw',total:'Your materials after production'},
  de:{draw:'Produktion ziehen',done:'Erste Produktion abgeschlossen',received:'Materialien aus dieser Ziehung',total:'Deine Materialien nach der Produktion'},
  vi:{draw:'Rút số sản xuất',done:'Đã hoàn thành lượt sản xuất đầu tiên',received:'Vật liệu nhận từ lượt này',total:'Vật liệu của bạn sau sản xuất'},
};

const preview=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_HEARTHLANDS_TUTORIAL!=='0';
const route='/learn/hearthlands';

test('Hearthlands lesson is absent from the default build',async({page})=>{
  test.skip(preview,'Checks the default-off build.');
  await page.goto(route);
  await expect(page.getByRole('link',{name:'Learn Hearthlands'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Hearthlands'})).toBeVisible();
});

const cases=[
 {locale:'en',width:1440,title:'Raise your first Lodge',site:'Site 1',lodge:'Place Lodge',trailTitle:'Connect your new Lodge',link:'Link A',trail:'Place Trail',done:'Lodge and Trail placed',retry:'Start over',skip:'Skip lesson',skipped:'Lesson skipped'},
 {locale:'de',width:320,title:'Baue deine erste Hütte',site:'Bauplatz 1',lodge:'Hütte bauen',trailTitle:'Verbinde deine neue Hütte',link:'Kante A',trail:'Weg bauen',done:'Hütte und Weg gebaut',retry:'Neu beginnen',skip:'Lektion überspringen',skipped:'Lektion übersprungen'},
 {locale:'vi',width:320,title:'Dựng nhà đầu tiên',site:'Địa điểm 1',lodge:'Dựng nhà',trailTitle:'Nối đường với ngôi nhà mới',link:'Cạnh A',trail:'Đặt đường mòn',done:'Đã dựng nhà và đặt đường mòn',retry:'Làm lại',skip:'Bỏ qua bài học',skipped:'Đã bỏ qua bài học'},
] as const;

for(const c of cases){
 test(`Hearthlands places a real Lodge and Trail in ${c.locale} at ${c.width}px`,async({browser,baseURL},info)=>{
   test.skip(!preview,'Requires VITE_HEARTHLANDS_TUTORIAL=1 and OPENTAVERNS_HEARTHLANDS_PREVIEW=1.');
   const touch=c.width===320;
   const context=await browser.newContext({baseURL,hasTouch:touch,isMobile:touch,viewport:{width:c.width,height:840}});
   try{
    const page=await context.newPage(),access:string[]=[],failures:string[]=[];
    const activate=async(button:ReturnType<typeof page.getByRole>)=>{if(touch)await button.tap();else{await button.focus();await page.keyboard.press('Enter');}};
    await page.goto('/');
    await expect(page.getByRole('link',{name:'Learn Hearthlands'})).toHaveAttribute('href',route+'?lang=en');
    const cookies=await context.cookies();
    page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))access.push(req.url());});
    page.on('websocket',socket=>access.push(socket.url()));
    page.on('pageerror',err=>failures.push(err.message));
    await page.addInitScript(()=>{
     if(location.pathname!=='/learn/hearthlands')return;
     for(const key of ['getItem','setItem','removeItem','clear'] as const)Object.defineProperty(Storage.prototype,key,{value(){throw Error('Lesson touched storage');}});
    });
    await page.goto(route+'?lang='+c.locale);
    await expect(page.getByRole('heading',{name:c.title})).toBeVisible();
    const site=page.getByRole('button',{name:c.site,exact:true}),lodge=page.getByRole('button',{name:c.lodge,exact:true});
    const link=page.getByRole('button',{name:c.link,exact:true}),trail=page.getByRole('button',{name:c.trail,exact:true});
    await expect(lodge).toBeDisabled();
    expect((await site.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await activate(site);
    await expect(site).toHaveAttribute('aria-pressed','true');
    await activate(lodge);
    await expect(page.getByRole('heading',{name:c.trailTitle})).toBeFocused();
    await expect(trail).toBeDisabled();
    await expect(page.locator('.hl-atlas .hl-picked')).toHaveCount(1);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await activate(link);
    await expect(link).toHaveAttribute('aria-pressed','true');
    await expect(link).toHaveCSS('transition-duration','0s');
    await expect(link).toHaveCSS('background-color','rgb(28, 52, 42)');
    await expect(link).toHaveCSS('color','rgb(255, 248, 230)');
    await expect(page.locator('.hl-atlas .hl-draft-trail')).toHaveCount(1);
    await page.screenshot({path:info.outputPath('trail-choice.png'),fullPage:true});
    await activate(trail);
    await expect(page.getByRole('heading',{name:c.done})).toBeFocused();
    await expect(page.locator('.hl-atlas .hl-built-trail')).toHaveCount(1);
    await expect(trail).toHaveCount(0);
    const f=followup[c.locale];
    await activate(page.getByRole('button',{name:f.next}));
    await expect(page.getByRole('heading',{name:f.title})).toBeFocused();
    await activate(page.getByRole('button',{name:f.secondSite,exact:true}));
    const preview=page.locator('.hl-opening-yield');
    await expect(preview).toBeVisible();
    const bought=(await preview.innerText()).split(': ')[1]!.split(' · ');
    await activate(page.getByRole('button',{name:f.lodge,exact:true}));
    await activate(page.getByRole('button',{name:f.link,exact:true}));
    await activate(page.getByRole('button',{name:f.trail,exact:true}));
    await expect(page.getByRole('heading',{name:f.done})).toBeFocused();
    const goods=page.getByRole('region',{name:f.bag});
    const rows=await goods.locator('dl div').evaluateAll(nodes=>nodes.map(node=>({
      material:node.querySelector('dt')!.textContent!, count:Number(node.querySelector('dd')!.textContent),
    })));
    expect(rows.flatMap(r=>Array<string>(r.count).fill(r.material)).sort()).toEqual(bought.sort());
    await page.screenshot({path:info.outputPath('starting-materials.png'),fullPage:true});

    const pr=production[c.locale],draw=page.getByRole('button',{name:pr.draw,exact:true});
    expect((await draw.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await activate(draw);
    await expect(page.getByRole('heading',{name:pr.done,exact:true})).toBeFocused();
    await expect(draw).toHaveCount(0);
    const marks=page.locator('.hl-production-mark text');
    expect(await marks.count()).toBeGreaterThan(0);
    expect(new Set(await marks.allTextContents()).size).toBe(1);
    const inventory=(name:string)=>page.getByRole('region',{name}).locator('dl div').evaluateAll(nodes=>nodes.map(node=>({
      material:node.querySelector('dt')!.textContent!, count:Number(node.querySelector('dd')!.textContent),
    })));
    const fromDraw=await inventory(pr.received),totals=await inventory(pr.total);
    expect(fromDraw.length).toBeGreaterThan(0);
    expect(totals).toEqual(rows.map(row=>({material:row.material,count:row.count+(fromDraw.find(g=>g.material===row.material)?.count??0)})));
    await page.screenshot({path:info.outputPath('production-receipt.png'),fullPage:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(c.width);
    await activate(page.getByRole('button',{name:c.retry}));
    await expect(lodge).toBeDisabled();
    await expect(page.locator('.hl-atlas .hl-picked, .hl-atlas .hl-built-trail')).toHaveCount(0);
    await activate(page.getByRole('button',{name:c.skip}));
    await expect(page.getByRole('heading',{name:c.skipped})).toBeFocused();
    expect(await context.cookies()).toEqual(cookies);
    expect(access).toEqual([]);
    expect(failures).toEqual([]);
   }finally{await context.close();}
 });
}
