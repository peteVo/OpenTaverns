import { expect,test,type Page } from '@playwright/test';
import type { Action,View } from '@opentaverns/tidecall';
import { nextBotAction } from '@opentaverns/tidecall/simulate';

const enabled=process.env.VITE_DISABLE_HISTORY!=='1'&&process.env.OPENTAVERNS_DISABLE_HISTORY!=='1'&&
  process.env.VITE_DISABLE_GAME_NIGHT!=='1'&&process.env.OPENTAVERNS_DISABLE_GAME_NIGHT!=='1'&&
  process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW!=='0'&&
  process.env.VITE_TIDECALL_SCORECARD_PREVIEW!=='0'&&process.env.OPENTAVERNS_TIDECALL_SCORECARD_PREVIEW!=='0';
const call=(page:Page,path:string,body?:object)=>page.evaluate(async({path,body})=>{
  const r=await fetch(path,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  return {code:r.status,cache:r.headers.get('cache-control'),data:r.status===204?null:await r.json()};
},{path,body});
type Room={matchId:string;self:string;game:View|null};
async function act(page:Page,code:string,room:string,revision:number,action:Action){
  await page.evaluate(({code,room,revision,action})=>new Promise<void>((done,fail)=>{
    const ws=new WebSocket('/ws?table='+code), timer=setTimeout(()=>{ws.close();fail(Error('No action receipt'));},5000);
    ws.onopen=()=>ws.send(JSON.stringify({type:'GAME_ACTION',id:crypto.randomUUID(),matchId:room,expectedRevision:revision,action}));
    ws.onerror=()=>{clearTimeout(timer);fail(Error('Socket unavailable'));};
    ws.onmessage=e=>{
      const m=JSON.parse(e.data);
      if(m.type==='ACTION_REJECTED'){clearTimeout(timer);ws.close();fail(Error(m.error));}
      if(m.type==='STATE'&&m.state.game?.revision>revision){clearTimeout(timer);ws.close();done();}
    };
  }),{code,room,revision,action});
}

test('ordinary builds deny Tidecall scorecards',async({page})=>{
  test.skip(enabled);
  await page.goto('/');
  expect((await call(page,'/api/previews/tidecall-scorecard')).data).toEqual({enabled:false});
  expect((await call(page,'/api/parties/'+'a'.repeat(48)+'/tidecall-scorecard')).code).toBe(404);
  await expect(page.getByRole('button',{name:'Show Tidecall scorecards'})).toHaveCount(0);
});

test('three Game Night seats complete all ten Tidecall rounds and receive only their authorized scorecard',async({browser,baseURL},info)=>{
  test.skip(!enabled);
  test.setTimeout(150000);
  const contexts=await Promise.all(Array.from({length:4},(_,i)=>browser.newContext(i===1
    ? {baseURL,viewport:{width:320,height:760},hasTouch:true,isMobile:true,reducedMotion:'reduce'} : {baseURL})));
  try{
    const pages=await Promise.all(contexts.map(async context=>{const page=await context.newPage();await page.goto('/');return page;}));
    const host=pages[0]!, guest=pages[1]!, watcher=pages[3]!;
    const made=await call(host,'/api/parties',{name:'Synthetic Host',role:'player'});
    expect(made.code).toBe(201);
    const party=made.data.id,path='/api/parties/'+party, recap=path+'/tidecall-scorecard';
    const invitation=(await call(host,path+'/invite',{})).data.invite;
    for(const [index,page] of pages.slice(1).entries()) expect((await call(page,path+'/join',{
      invite:invitation,name:index===2?'Observer':'Synthetic Crew '+(index+1),role:index===2?'spectator':'player',
    })).code).toBe(200);
    const snapshot=(await call(host,path)).data;
    expect((await call(host,path+'/command',{type:'vote',epoch:snapshot.epoch,version:snapshot.self.voteVersion,gameId:'tidecall'})).code).toBe(200);
    for(const page of pages.slice(0,3)){
      const partyView=(await call(page,path)).data;
      expect((await call(page,path+'/command',{type:'ready',epoch:partyView.epoch,version:partyView.self.readyVersion,ready:true})).code).toBe(200);
    }
    const ready=(await call(host,path)).data;
    const opened=await call(host,path+'/launch',{epoch:ready.epoch,revision:ready.revision,requestId:'tidecall-e2e'});
    expect(opened.code).toBe(200);
    const code=opened.data.roomCode as string, roomPath='/api/tables/'+code;
    await host.goto('/t/'+code);
    await Promise.all(pages.slice(1,3).map(page=>page.goto('/t/'+code)));
    const begin=host.getByRole('button',{name:/Begin Tidecall/});
    await expect(begin).toBeEnabled();
    await begin.click();
    await expect.poll(async()=>(await call(host,roomPath)).data.game?.phase).toBe('DEALING');
    const initial=(await call(host,roomPath)).data as Room;
    const id=initial.matchId;
    expect((await call(host,recap)).data).toEqual({matches:[]});
    expect((await call(host,recap+'/'+id)).code).toBe(404);
    for(let n=0;n<360;n++){
      const rooms=await Promise.all(pages.slice(0,3).map(async p=>(await call(p,roomPath)).data as Room));
      if(rooms[0]!.game?.phase==='MATCH_OVER')break;
      const i=rooms.findIndex(r=>r.game&&nextBotAction(r.game,r.self));
      expect(i).toBeGreaterThanOrEqual(0);
      const room=rooms[i]!;
      await act(pages[i]!,code,id,room.game!.revision,nextBotAction(room.game!,room.self)!);
    }
    const final=(await call(host,roomPath)).data.game as View;
    expect(final.phase).toBe('MATCH_OVER');
    expect(final.rounds).toHaveLength(10);
    await expect.poll(async()=>(await call(guest,recap)).data.matches?.[0]?.matchId).toBe(id);
    const read=await call(guest,recap+'/'+id);
    expect(read).toMatchObject({code:200,cache:'no-store',data:{matchId:id,self:2}});
    expect(read.data.report.rounds[9].scores.map((s:{total:number})=>s.total)).toEqual(final.players.map(p=>p.score));
    expect(read.data.report.winners).toEqual(final.winners.map(player=>final.players.findIndex(p=>p.id===player)+1));
    expect(JSON.stringify(read.data)).not.toMatch(/"(?:actionLog|tricks|players|deck|startSeed|hand|originalForecasts|compassDecision)"|Synthetic|sailorKey/);
    expect((await call(watcher,recap)).code).toBe(404);
    expect((await call(watcher,recap+'/'+id)).code).toBe(404);
    expect((await call(guest,recap+'/'+id+'?extra=1')).code).toBe(404);

    await guest.goto('/game-night/'+party);
    await watcher.goto('/game-night/'+party);
    await expect(watcher.locator('#party-results-title')).toBeVisible();
    await expect(watcher.getByRole('button',{name:'Show Tidecall scorecards'})).toHaveCount(0);
    await guest.getByRole('button',{name:'Show Tidecall scorecards'}).tap();
    await expect(guest.getByRole('heading',{name:'Tidecall scorecards'})).toBeFocused();
    const card=guest.getByRole('region',{name:'Tidecall scorecards'});
    await guest.route('**'+recap+'/'+id,route=>route.fulfill({json:{...read.data,self:99}}));
    await card.getByRole('combobox',{name:'Completed Tidecall match'}).selectOption(id);
    await expect(card.getByRole('status')).toHaveText('This Tidecall scorecard is unavailable.');
    await expect(card.getByRole('region',{name:'Round scorecard'})).toHaveCount(0);
    await guest.unroute('**'+recap+'/'+id);
    await card.getByRole('button',{name:'Try again'}).tap();
    await card.getByRole('combobox',{name:'Round',exact:true}).selectOption('9');
    await expect(card.getByRole('region',{name:'Round scorecard'})).toContainText('Seat 2 · You');
    await expect(card.getByRole('combobox',{name:'Round',exact:true})).toHaveValue('9');
    await guest.locator('.club-language').selectOption('de');
    await expect(guest.getByRole('region',{name:'Tidecall-Punkteblätter'}).getByRole('region',{name:'Rundenwertung'})).toContainText('Platz 2 · Du');
    await guest.locator('.club-language').selectOption('vi');
    await expect(guest.getByRole('region',{name:'Bảng điểm Tidecall'}).getByRole('combobox',{name:'Vòng',exact:true})).toHaveValue('9');
    expect(await guest.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({path:info.outputPath('tidecall-scorecard-narrow.png'),fullPage:true});
    await guest.getByRole('button',{name:'Ẩn bảng điểm Tidecall'}).press('Enter');
    await expect(guest.getByRole('button',{name:'Hiện bảng điểm Tidecall'})).toBeFocused();
    const current=(await call(guest,path)).data;
    expect((await call(guest,path+'/command',{type:'leave',epoch:current.epoch})).code).toBe(204);
    expect((await call(guest,recap+'/'+id)).code).toBe(404);
  }finally{await Promise.all(contexts.map(context=>context.close()));}
});
