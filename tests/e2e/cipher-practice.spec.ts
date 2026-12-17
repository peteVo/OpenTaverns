import { expect,test,type Page } from '@playwright/test';
import { applyAction,createFixture,nextBotAction,project } from '@opentaverns/cipher';
import { cipherText } from '../../apps/web/src/cipher-text';
import { packs,fold } from '../../packages/cipher/src/packs';

const preview=process.env.VITE_DISABLE_LEARNING!=='1'&&process.env.VITE_CIPHER_PRACTICE!=='0';
const route='/practice/cipher';
const fixtureSeats=['amber-writer','indigo-writer','field-reader','indigo-reader'].map(id=>({id,name:id}));
async function seed(page:Page,key:number){
  await page.addInitScript(seed=>{
    if(location.pathname!=='/practice/cipher')return;
    const original=crypto.getRandomValues.bind(crypto);
    let s=seed>>>0, first=true;
    Reflect.set(window,'cipherPracticeReseed',(next:number)=>{s=next>>>0;first=true;});
    Object.defineProperty(crypto,'getRandomValues',{value:(array:Uint32Array)=>{
      if(!(array instanceof Uint32Array)||array.length!==1)return original(array);
      if(first){first=false;array[0]=42;return array;}
      s=(s+0x6d2b79f5)>>>0;let x=s;
      x=Math.imul(x^x>>>15,x|1);x^=x+Math.imul(x^x>>>7,x|61);array[0]=(x^x>>>14)>>>0;
      return array;
    }});
    const calls:string[]=[];
    Reflect.set(window,'cipherPracticeStorage',calls);
    for(const method of ['getItem','setItem','removeItem','clear'] as const){
      const original=Storage.prototype[method] as (...args:string[])=>unknown;
      Object.defineProperty(Storage.prototype,method,{configurable:true,value:function(this:Storage,...args:string[]){calls.push(method);return original.apply(this,args);}});
    }
  },key);
}

test('ordinary builds keep the Cipher practice route off',async({page})=>{
  test.skip(preview);
  await page.goto(route);
  await expect(page.getByRole('button',{name:'Choose Mosaic'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Practice Cipher solo'})).toHaveCount(0);
});

test('keyboard completes an actual match through the field reader without a hidden key',async({page},info)=>{
  test.skip(!preview);
  await seed(page,11);
  await page.setViewportSize({width:1440,height:900});
  await page.goto(route);
  const title=page.locator('#cipher-practice-phase'), grid=page.getByRole('list',{name:'Public word board'});
  const expected=createFixture(fixtureSeats,42,11);
  await expect(grid.getByRole('listitem')).toHaveCount(20);
  expect(await grid.locator('li').allTextContents()).toEqual(expected.words);
  const advance=page.getByRole('button',{name:/Let your writer give a clue|Advance the Indigo turn/});
  const confirm=page.getByRole('button',{name:'Confirm guess',exact:true});
  const pass=page.getByRole('button',{name:'End guessing',exact:true});
  let guesses=0;
  for(let i=0;i<200;i++){
    if(await title.textContent()==='Case closed')break;
    if(await advance.isVisible()){await advance.press('Enter');continue;}
    const clue=(await page.locator('.cipher-practice-dispatch strong').textContent())!;
    const used=Number((await page.locator('.cipher-practice-dispatch small').textContent())?.match(/\d+$/)?.[0]);
    const choices=await grid.getByRole('button').allTextContents();
    const group=packs.en.find(g=>fold(g.clue)===fold(clue));
    const option=choices.find(w=>group?.words.includes(w));
    const count=Number((await page.locator('.cipher-practice-dispatch p').nth(1).textContent())?.match(/· (\d+)/)?.[1]);
    if(used>0&&(used>=count||!option)){await pass.press('Enter');continue;}
    await grid.getByRole('button',{name:option??choices[0]!,exact:true}).press('Enter');
    await expect(confirm).toBeFocused();
    await confirm.press('Enter');
    guesses++;
  }
  await expect(title).toHaveText('Case closed');
  await expect(title).toBeFocused();
  expect(guesses).toBeGreaterThan(1);
  await expect(page.getByText('Private decoding key',{exact:true})).toHaveCount(0);
  expect(await grid.locator('[data-mark]').count()).toBeLessThan(20);
  await page.screenshot({path:info.outputPath('cipher-reader-finale.png'),fullPage:true});
});

test.describe('Cipher reader on a phone viewport',()=>{
  test.use({viewport:{width:320,height:760},hasTouch:true,isMobile:true});
  test('hidden trap, localized restart, and no live calls or saved result',async({page,context},info)=>{
    test.skip(!preview);
    await seed(page,7);
    const requests:string[]=[], cookies=await context.cookies();
    page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))requests.push(req.resourceType());});
    page.on('websocket',()=>requests.push('websocket'));
    await page.goto(route+'?lang=vi');
    await page.getByRole('button',{name:'Để máy đưa ra gợi ý'}).tap();
    const fixture=createFixture(fixtureSeats,42,7,'vi');
    const board=page.getByRole('list',{name:'Bảng từ công khai'});
    const trapWord=fixture.words[fixture.key.indexOf('trap')]!;
    const trap=board.getByRole('button',{name:trapWord,exact:true});
    await expect(board.locator('[data-mark="trap"]')).toHaveCount(0);
    expect((await trap.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await trap.tap();
    await page.getByRole('button',{name:'Xác nhận lựa chọn'}).tap();
    await expect(page.locator('#cipher-practice-phase')).toHaveText('Hồ sơ đã đóng');
    await expect(board.locator('[data-mark="trap"]')).toContainText(trapWord);
    await expect(page.getByText(/Chàm thắng/)).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({path:info.outputPath('cipher-reader-trap-narrow.png'),fullPage:true});
    await page.getByRole('button',{name:'Bảng từ mới'}).tap();
    await expect(page.getByRole('button',{name:'Giữ ván này'})).toBeFocused();
    await page.getByLabel('Chọn ngôn ngữ cho bảng từ tiếp theo').selectOption('de');
    await page.getByRole('button',{name:'Bảng từ mới'}).tap();
    await expect(page.getByRole('heading',{name:'Cipher: Hinweise entschlüsseln'})).toBeVisible();
    await expect(page.getByRole('list',{name:'Öffentliche Worttafel'}).locator('[data-mark]')).toHaveCount(0);
    expect(requests).toEqual([]);
    expect(await context.cookies()).toEqual(cookies);
    expect(await page.evaluate(()=>Reflect.get(window,'cipherPracticeStorage'))).toEqual([]);
  });
});

const writing=[
  {locale:'en',touch:false,key:11,open:'Practice as clue writer',swapBack:'Practice as field reader',start:'New board',picker:'Choose a clue',send:'Send clue',board:'Your private key',writer:'Cipher clue writer practice',reader:'Cipher reader practice'},
  {locale:'de',touch:true,key:11,open:'Hinweise geben üben',swapBack:'Raten üben',start:'Neue Worttafel',picker:'Hinweis auswählen',send:'Hinweis geben',board:'Dein geheimer Schlüssel',writer:'Cipher: Hinweise geben',reader:'Cipher: Hinweise entschlüsseln'},
  {locale:'vi',touch:true,key:7,open:'Tập ra gợi ý',swapBack:'Tập giải gợi ý',start:'Bảng từ mới',picker:'Chọn gợi ý',send:'Gửi gợi ý',board:'Bảng mã bí mật của bạn',writer:'Tập ra gợi ý Cipher',reader:'Tập giải gợi ý Cipher'},
] as const;
for(const item of writing){
  test.describe('Cipher writer '+item.locale,()=>{
    test.use({viewport:item.touch?{width:320,height:760}:{width:1440,height:900},hasTouch:item.touch,isMobile:item.touch});
    test('authors real legal clues and observes the keyless teammate',async({page,context},info)=>{
      test.skip(!preview);
      test.setTimeout(45000);
      await seed(page,item.key);
      const requests:string[]=[];
      page.on('request',req=>{if(['fetch','xhr'].includes(req.resourceType())||new URL(req.url()).pathname.startsWith('/api/'))requests.push(req.resourceType());});
      page.on('websocket',()=>requests.push('websocket'));
      const cookies=await context.cookies();
      await page.goto(route+'?lang='+item.locale);
      const t=cipherText[item.locale];
      const activate=async(name:string)=>{const button=page.getByRole('button',{name,exact:true});
        await expect(button).toBeEnabled();
        if(item.touch)await button.tap();else await button.press('Enter');
      };
      await expect(page.getByRole('list',{name:t.board}).locator('[data-mark]')).toHaveCount(0);
      await activate(item.open);
      if(!item.touch){
        await expect(page.getByRole('button',{name:'Keep this match'})).toBeFocused();
        await activate('Keep this match');
        await expect(page.getByRole('button',{name:item.open,exact:true})).toBeFocused();
        await expect(page.getByRole('list',{name:t.board}).locator('[data-mark]')).toHaveCount(0);
        await activate(item.open);
      }
      await page.evaluate(key=>Reflect.get(window,'cipherPracticeReseed')(key),item.key);
      const reset=page.locator('footer').getByRole('button',{name:item.start,exact:true});
      if(item.touch)await reset.tap();else await reset.press('Enter');
      await expect(page.getByRole('heading',{name:item.writer})).toBeVisible();
      const board=page.getByRole('list',{name:item.board});
      const phase=page.locator('#cipher-practice-phase');
      await expect(phase).toBeFocused();
      let game=createFixture(fixtureSeats,42,item.key,item.locale),guessed=0;
      const goal=item.touch?1:Infinity;
      await expect(board.locator('.cipher-private-key')).toHaveCount(20);
      for(let i=0;i<200&&game.phase!=='GAME_OVER'&&guessed<goal;i++){
        const actor=game.players.find(p=>p.team===game.active&&p.master===(game.phase==='CLUE'))!;
        const input=project(game,actor.id);
        const move=nextBotAction(input)!;
        if(actor.id==='amber-writer'){
          if(move.type!=='CLUE')throw Error('Missing writer clue');
          const submit=page.getByRole('button',{name:item.send,exact:true});
          await expect(submit).toBeDisabled();
          await page.getByLabel(item.picker).selectOption(move.word);
          await page.getByLabel(t.count,{exact:true}).selectOption(String(move.count));
          expect((await submit.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          if(guessed===0)await page.screenshot({path:info.outputPath('writer-clue.png'),fullPage:true});
          await activate(item.send);
        }else{
          if(actor.id==='field-reader'){
            expect(input.self?.key).toBeNull();
            if(move.type==='GUESS')guessed++;
          }
          const advance=page.locator('.cipher-practice-advance');
          if(item.touch)await advance.tap();else await advance.press('Enter');
        }
        game=applyAction(game,actor.id,move);
        await expect(board.locator('.cipher-private-key')).toHaveCount(game.revealed.filter(r=>!r).length);
      }
      expect(guessed).toBeGreaterThan(0);
      if(!item.touch){
        expect(game.phase).toBe('GAME_OVER');
        await expect(phase).toHaveText(t.GAME_OVER);
        await expect(phase).toBeFocused();
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(item.touch?320:1440);
      await activate(item.swapBack);
      if(item.touch)await reset.tap();else await reset.press('Enter');
      await expect(page.getByRole('heading',{name:item.reader})).toBeVisible();
      await expect(page.getByRole('list',{name:t.board}).locator('[data-mark]')).toHaveCount(0);
      expect(requests).toEqual([]);
      expect(await context.cookies()).toEqual(cookies);
      expect(await page.evaluate(()=>Reflect.get(window,'cipherPracticeStorage'))).toEqual([]);
    });
  });
}
