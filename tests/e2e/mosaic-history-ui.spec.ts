import {expect,test} from '@playwright/test';

const party='a'.repeat(48), matchId='b'.repeat(48), base='/api/parties/'+party+'/mosaic-history';
test.describe('participant Mosaic replay',()=>{
  test.skip(process.env.VITE_DISABLE_HISTORY==='1'||process.env.VITE_DISABLE_GAME_NIGHT==='1'||process.env.VITE_MOSAIC_REPLAY_PREVIEW==='0');
  test.use({viewport:{width:320,height:760},...(process.env.OPENTAVERNS_REPLAY_TEST_URL ? {baseURL:process.env.OPENTAVERNS_REPLAY_TEST_URL} : {})});
  test('keyboard stepping, translated board and responsive read-only navigation',async({page})=>{
    const methods:string[]=[];
    await page.route('**/api/previews/mosaic-replay',r=>r.fulfill({json:{enabled:true}}));
    await page.route('**'+base+'**',r=>{
      methods.push(r.request().method());
      const url=new URL(r.request().url());
      if(url.pathname===base+'/stats')return r.fulfill({json:{played:1,won:1,sharedWins:0,firstMatch:1760000000000,completed:1760000000000}});
      if(url.pathname===base)return r.fulfill({json:{matches:[{matchId,completedAt:1760000000000,frames:2}]}});
      const frame=Number(url.pathname.split('/').pop());
      return r.fulfill({json:{matchId,frame,frames:2,round:frame+1,finished:frame===2,boards:[{name:'Ada',score:frame,winner:frame===2,board:Array(25).fill(frame?'Fern':null)}],available:[['Tide','Ochre'],null]}});
    });
    await page.goto('/mosaic-history/'+party);
    await expect(page.getByRole('heading',{name:'My retained results',exact:true})).toBeVisible();
    const next=page.getByRole('button',{name:'Next move'});
    await next.focus();await page.keyboard.press('Enter');
    await expect(page.getByText('Round 2',{exact:true})).toBeVisible();
    await expect(next).toBeFocused();
    const slider=page.getByRole('slider');await slider.focus();await page.keyboard.press('End');
    await expect(page.getByText('Final board',{exact:true})).toBeVisible();
    await expect(page.getByRole('table',{name:'Ada'}).getByRole('cell')).toHaveCount(25);
    for(const [lang,title] of [['de','Mosaic-Wiederholung'],['vi','Xem lại Mosaic']]){
      await page.getByRole('combobox').first().selectOption(lang!);
      await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    expect(new Set(methods)).toEqual(new Set(['GET']));
  });
  test('hidden preview never requests the match list',async({page})=>{
    let lists=0;
    await page.route('**/api/previews/mosaic-replay',r=>r.fulfill({json:{enabled:false}}));
    await page.route('**'+base+'**',r=>{lists++;return r.abort();});
    await page.goto('/mosaic-history/'+party);
    await expect(page.getByText('Mosaic replay is unavailable.',{exact:true})).toBeVisible();expect(lists).toBe(0);
  });
});
