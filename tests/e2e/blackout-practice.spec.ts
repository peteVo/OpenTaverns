import { expect,test, type Page } from '@playwright/test';

const preview=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_BLACKOUT_PRACTICE!=='0';
const route='/practice/blackout';
const seed=async(page:Page,value:number)=>page.addInitScript(seed=>{
  if(location.pathname!=='/practice/blackout')return;
  const random=crypto.getRandomValues.bind(crypto);
  Object.defineProperty(crypto,'getRandomValues',{value:(array:Uint32Array)=>{
    if(array instanceof Uint32Array&&array.length===1){array[0]=seed;return array;}
    return random(array);
  }});
  const calls:string[]=[];
  Reflect.set(window,'blackoutPracticeStorage',calls);
  for(const method of ['getItem','setItem','removeItem','clear'] as const){
    const original=Storage.prototype[method] as (...args:string[])=>unknown;
    Object.defineProperty(Storage.prototype,method,{configurable:true,value:function(this:Storage,...args:string[]){calls.push(method);return original.apply(this,args);}});
  }
},value);

test('the ordinary shelf and direct route keep Blackout solo off',async({page})=>{
  test.skip(preview);
  await page.goto(route);
  await expect(page.getByRole('link',{name:'Practice Blackout solo'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Choose Blackout'})).toBeVisible();
});

test('keyboard completes an actual eight-round Operator shift',async({page},info)=>{
  test.skip(!preview);
  await seed(page,1);
  await page.setViewportSize({width:1440,height:900});
  await page.goto(route);
  const title=page.locator('#bop-decision'), panel=page.locator('.bop-turn');
  const decisions:Record<string,string>={'Private roles':'Confirm your role','Incident reveal':'Open briefing',
    Briefing:'Open assignments',Assignments:'Lock the teams','Secret responses':'Seal selected response',
    'Order results':'Finish resolution','Audit vote':'Save insight','Round report':'Close this round'};
  let votes=0;
  for(let n=0;n<150;n++){
    const current=(await title.textContent())!;
    if(current==='Shift finished')break;
    const advance=panel.getByRole('button',{name:'Continue the shift',exact:true});
    if(await advance.isVisible()){await advance.press('Enter');continue;}
    const action=panel.getByRole('button',{name:decisions[current]!,exact:true});
    if(current==='Assignments'&&await action.isDisabled())await panel.getByRole('button',{name:'Change the teams'}).press('Enter');
    if(current==='Secret responses'){
      await panel.getByRole('button',{name:'Stabilize',exact:true}).press('Enter');
      await expect(panel.getByRole('button',{name:'Interfere',exact:true})).toHaveCount(0);
    }
    if(current==='Audit vote')votes++;
    await action.press('Enter');
  }
  await expect(title).toHaveText('Shift finished');
  await expect(title).toBeFocused();
  await expect(panel).toContainText('Round 8 / 8');
  await expect(panel).toContainText('You win with your faction.');
  expect(votes).toBeGreaterThan(0);
  await panel.getByText('Reveal the final crew roles',{exact:true}).press('Enter');
  await expect(panel.locator('details li')).toHaveCount(5);
  await page.screenshot({path:info.outputPath('full-shift-finale.png'),fullPage:true});
  await page.getByRole('button',{name:'Start a new shift'}).press('Enter');
  await expect(title).toHaveText('Private roles');
  await expect(panel).toContainText('Round 1 / 8');
});

test.describe('Blackout solo on a narrow touch screen',()=>{
  test.use({viewport:{width:320,height:760},hasTouch:true,isMobile:true});
  test('the Disruptor can seal a private choice without exposing it on the board or opening a room',async({page,context},info)=>{
    test.skip(!preview);
    await seed(page,7);
    await page.goto('/');
    const link=page.getByRole('link',{name:'Practice Blackout solo'});
    await expect(link).toHaveAttribute('href',route+'?lang=en');
    const requests:string[]=[], cookies=await context.cookies();
    page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))requests.push(req.resourceType());});
    page.on('websocket',()=>requests.push('websocket'));
    await link.tap();
    await page.getByRole('combobox',{name:'Language'}).selectOption('de');
    await expect(page.getByRole('heading',{name:'Blackout allein üben'})).toBeVisible();
    await page.getByRole('button',{name:'Rolle bestätigen'}).tap();
    await page.getByRole('button',{name:'Schicht fortsetzen'}).tap();
    await page.getByRole('combobox',{name:'Sprache'}).selectOption('vi');
    for(const label of ['Mở họp giao ban','Mở phân công','Đổi đội','Chốt đội']) await page.getByRole('button',{name:label,exact:true}).tap();
    const privateSlip=page.locator('.bop-role'), publicBoard=page.locator('.bop-board'), hidden=page.getByRole('button',{name:'Phá hoại',exact:true});
    await expect(privateSlip).toContainText('Đồng minh của bạn');
    await expect(publicBoard).not.toContainText('Đồng minh của bạn');
    await expect(page.getByText('Mở toàn bộ vai trò')).toHaveCount(0);
    expect((await hidden.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await hidden.tap();
    await expect(hidden).toHaveAttribute('aria-pressed','true');
    await page.getByRole('button',{name:'Niêm phong phản hồi đã chọn'}).tap();
    await expect(privateSlip).toContainText('Phản hồi đã niêm phong: Phá hoại');
    await expect(publicBoard).not.toContainText('Phá hoại');
    await expect(publicBoard).toContainText('Phản hồi đã niêm phong: 1/2');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({path:info.outputPath('private-narrow-receipt.png'),fullPage:true});
    await page.getByRole('button',{name:'Tiếp tục ca trực'}).tap();
    await expect(page.locator('#bop-decision')).toHaveText('Kết quả lệnh');
    await expect(publicBoard).toContainText('Tiến độ');
    await expect(publicBoard).not.toContainText('Phá hoại');
    expect(requests).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(await page.evaluate(()=>Reflect.get(window,'blackoutPracticeStorage'))).toEqual([]);
  });
});
