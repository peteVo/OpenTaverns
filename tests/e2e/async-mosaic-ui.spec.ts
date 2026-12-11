import {expect,test} from '@playwright/test';

const partyId='c'.repeat(48),base='/api/parties/'+partyId+'/async-mosaic';
const frame={matchId:partyId,revision:0,round:1,turn:0,phase:'DRAFTING',turnHours:24,deadlineAt:4102444800000,selfSeat:0,activeSeat:0,
 market:[{id:'p',slot:0,tiles:[{id:'t1',family:'Fern'},{id:'t2',family:'Tide'}]}],
 players:[{seat:0,name:'Ada',score:{total:0},board:Array(25).fill(null)}],winningSeats:[]};
test('async Mosaic sends only the selected legal cells with the current revision',async({page})=>{
 test.skip(process.env.OPENTAVERNS_ASYNC_MOSAIC_PREVIEW!=='1');
 await page.setViewportSize({width:320,height:760});
 await page.route('**/api/previews/async-mosaic',r=>r.fulfill({json:{enabled:true}}));
 await page.route('**'+base,r=>r.fulfill({json:frame}));
 await page.route('**'+base+'/move',r=>r.fulfill({json:{...frame,revision:1,activeSeat:1}}));
 await page.goto('/async-mosaic/'+partyId);
 await expect(page.getByRole('heading',{name:'Your turn'})).toBeVisible();
 await page.getByRole('button',{name:'Fern + Tide',exact:false}).click();
 await page.getByRole('button',{name:'1, 1: Empty',exact:true}).focus();
 await page.keyboard.press('Enter');
 await expect(page.getByRole('button',{name:'2, 2: Empty',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'1, 2: Empty',exact:true}).click();
 const move=page.waitForRequest(r=>r.url().endsWith(base+'/move'));
 await page.getByRole('button',{name:'Confirm move',exact:true}).click();
 expect((await move).postDataJSON()).toMatchObject({matchId:partyId,expectedRevision:0,action:{placements:[{tile:'t1',row:0,col:0},{tile:'t2',row:0,col:1}]}});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
