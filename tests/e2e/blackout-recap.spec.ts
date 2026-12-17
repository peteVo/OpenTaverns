import { expect,test,type Page } from '@playwright/test';
import type { Action,View } from '@opentaverns/blackout';
import { nextBotAction } from '@opentaverns/blackout/simulate';

const enabled=process.env.VITE_DISABLE_HISTORY!=='1'&&process.env.OPENTAVERNS_DISABLE_HISTORY!=='1'&&
  process.env.VITE_DISABLE_GAME_NIGHT!=='1'&&process.env.OPENTAVERNS_DISABLE_GAME_NIGHT!=='1'&&
  process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW!=='0'&&
  process.env.VITE_BLACKOUT_RECAP_PREVIEW!=='0'&&process.env.OPENTAVERNS_BLACKOUT_RECAP_PREVIEW!=='0';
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

test('ordinary builds deny Blackout recaps',async({page})=>{
  test.skip(enabled);
  await page.goto('/');
  expect((await call(page,'/api/previews/blackout-recap')).data).toEqual({enabled:false});
  expect((await call(page,'/api/parties/'+'a'.repeat(48)+'/blackout-recap')).code).toBe(404);
  await expect(page.getByRole('button',{name:'Show Blackout recaps'})).toHaveCount(0);
});

test('five Game Night players finish a real Blackout match and only original members can read the recap',async({browser,baseURL},info)=>{
  test.skip(!enabled);
  test.setTimeout(120000);
  const contexts=await Promise.all(Array.from({length:6},(_,i)=>browser.newContext(i===1
    ? {baseURL,viewport:{width:320,height:760},hasTouch:true,isMobile:true,reducedMotion:'reduce'} : {baseURL})));
  try{
    const pages=await Promise.all(contexts.map(async context=>{const page=await context.newPage();await page.goto('/');return page;}));
    const host=pages[0]!, guest=pages[1]!, watcher=pages[5]!;
    const made=await call(host,'/api/parties',{name:'Host',role:'player'});
    expect(made.code).toBe(201);
    const party=made.data.id,path='/api/parties/'+party, recap=path+'/blackout-recap';
    const invitation=(await call(host,path+'/invite',{})).data.invite;
    for(const [index,page] of pages.slice(1).entries()) expect((await call(page,path+'/join',{
      invite:invitation,name:index===4?'Listener':'Crew '+(index+1),role:index===4?'spectator':'player',
    })).code).toBe(200);
    const snapshot=(await call(host,path)).data;
    expect((await call(host,path+'/command',{type:'vote',epoch:snapshot.epoch,version:snapshot.self.voteVersion,gameId:'blackout'})).code).toBe(200);
    for(const page of pages.slice(0,5)){
      const partyView=(await call(page,path)).data;
      expect((await call(page,path+'/command',{type:'ready',epoch:partyView.epoch,version:partyView.self.readyVersion,ready:true})).code).toBe(200);
    }
    const ready=(await call(host,path)).data;
    const opened=await call(host,path+'/launch',{epoch:ready.epoch,revision:ready.revision,requestId:'blackout-e2e'});
    expect(opened.code).toBe(200);
    const code=opened.data.roomCode as string, roomPath='/api/tables/'+code;
    await host.goto('/t/'+code);
    await Promise.all(pages.slice(1,5).map(page=>page.goto('/t/'+code)));
    const begin=host.getByRole('button',{name:'Begin Blackout',exact:true});
    await expect(begin).toBeEnabled();
    await begin.click();
    await expect.poll(async()=>(await call(host,roomPath)).data.game?.phase).toBe('ROLE_REVEAL');
    const initial=(await call(host,roomPath)).data as Room;
    const id=initial.matchId;
    expect((await call(host,recap)).data).toEqual({matches:[]});
    expect((await call(host,recap+'/'+id+'/0')).code).toBe(404);
    for(let n=0;n<200;n++){
      const rooms=await Promise.all(pages.slice(0,5).map(async p=>(await call(p,roomPath)).data as Room));
      if(rooms[0]!.game?.phase==='GAME_OVER')break;
      const i=rooms.findIndex(r=>r.game&&nextBotAction(r.game,r.self));
      expect(i).toBeGreaterThanOrEqual(0);
      const room=rooms[i]!;
      await act(pages[i]!,code,id,room.game!.revision,nextBotAction(room.game!,room.self)!);
    }
    const final=(await call(host,roomPath)).data.game as View;
    expect(final.phase).toBe('GAME_OVER');
    await expect.poll(async()=>(await call(guest,recap)).data.matches?.[0]?.matchId).toBe(id);
    const {count}=(await call(guest,recap)).data.matches[0];
    const terminal=await call(guest,recap+'/'+id+'/'+(count-1));
    expect(terminal).toMatchObject({code:200,cache:'no-store',data:{board:{stage:'finished',winner:final.winner,round:final.round,stability:final.stability}}});
    const publicText=JSON.stringify(terminal.data);
    expect(publicText).not.toMatch(/"(?:actionLog|truth|votes|locked|responders|faction|players|profession|seed|random)"|(?:STABILIZE|DIAGNOSE|INTERFERE)/);
    expect((await call(watcher,recap)).code).toBe(404);
    expect((await call(watcher,recap+'/'+id+'/0')).code).toBe(404);
    expect((await call(guest,recap+'/'+id+'/0?extra=1')).code).toBe(404);

    await guest.goto('/game-night/'+party);
    await watcher.goto('/game-night/'+party);
    await expect(watcher.locator('#party-results-title')).toBeVisible();
    await expect(watcher.getByRole('button',{name:'Show Blackout recaps'})).toHaveCount(0);
    const show=guest.getByRole('button',{name:'Show Blackout recaps'});
    await show.tap();
    await expect(guest.getByRole('heading',{name:'Blackout recaps'})).toBeFocused();
    await guest.getByRole('combobox',{name:'Completed Blackout match'}).selectOption(id);
    const section=guest.getByRole('region',{name:'Blackout recaps'});
    await expect(section.getByRole('status')).toContainText('Round 1');
    const slider=section.getByRole('slider');
    await slider.press('End');
    await expect(section.getByRole('status')).toContainText('Shift ended');
    await expect(section.getByText('Winner:',{exact:false})).toBeVisible();
    await guest.locator('.club-language').selectOption('de');
    await expect(guest.getByRole('region',{name:'Blackout-Berichte'}).getByRole('status')).toContainText('Schicht beendet');
    await guest.locator('.club-language').selectOption('vi');
    await expect(guest.getByRole('region',{name:'Báo cáo Blackout'}).getByRole('status')).toContainText('Ca trực đã xong');
    expect(await guest.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.screenshot({path:info.outputPath('blackout-recap-narrow.png'),fullPage:true});
    await guest.getByRole('button',{name:'Ẩn báo cáo Blackout'}).press('Enter');
    await expect(guest.getByRole('button',{name:'Hiện báo cáo Blackout'})).toBeFocused();
    const current=(await call(guest,path)).data;
    const spectates=await call(guest,path+'/command',{type:'role',epoch:current.epoch,role:'spectator'});
    expect(spectates.code).toBe(200);
    expect((await call(guest,recap+'/'+id+'/0')).code).toBe(404);
    const waiting=(await call(watcher,path)).data;
    expect((await call(watcher,path+'/command',{type:'role',epoch:waiting.epoch,role:'player'})).code).toBe(200);
    expect((await call(watcher,recap+'/'+id+'/0')).code).toBe(404);
    const leaving=(await call(guest,path)).data;
    expect((await call(guest,path+'/command',{type:'leave',epoch:leaving.epoch})).code).toBe(204);
    expect((await call(guest,recap+'/'+id+'/0')).code).toBe(404);
  }finally{await Promise.all(contexts.map(context=>context.close()));}
});
