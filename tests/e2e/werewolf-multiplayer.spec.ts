import { test, expect, type Page } from '@playwright/test';
import { nextBotAction } from '@opentaverns/werewolf/simulate';
import type { View, Action } from '@opentaverns/werewolf/client';
type Room={code:string;matchId:string;self:string|null;host:string;game:View;seats:{id:string;connected:boolean;bot:boolean}[];deadlineAt:number|null};
type Wire=Window&{wwWire?:WebSocket};
const state=(page:Page,code:string):Promise<Room>=>page.evaluate(async code=>(await(await fetch(`/api/tables/${code}`)).json()),code);
async function wire(page:Page,code:string){await page.evaluate(code=>new Promise<void>((resolve,reject)=>{const windowWire=window as Wire;windowWire.wwWire?.close();const ws=new WebSocket(`${location.origin.replace(/^http/,'ws')}/ws?table=${code}`);windowWire.wwWire=ws;ws.onopen=()=>resolve();ws.onerror=()=>reject(Error('Socket failed'));}),code);}
async function send(page:Page,room:Room,action:Action|object,id:string=crypto.randomUUID(),matchId=room.matchId,rejectionOnly=false){return page.evaluate(({action,id,matchId,rejectionOnly})=>new Promise<{type:string;error?:string}>(resolve=>{const ws=(window as Wire).wwWire!;const listener=(event:MessageEvent)=>{const message=JSON.parse(event.data);if(['STATE','ACTION_ACK','ACTION_REJECTED'].includes(message.type)&&(!rejectionOnly||message.type==='ACTION_REJECTED')){ws.removeEventListener('message',listener);resolve(message);}};ws.addEventListener('message',listener);ws.send(JSON.stringify({type:'GAME_ACTION',id,matchId,action}));}),{action,id,matchId,rejectionOnly});}

test('Werewolf uses the pace from its match settings', async ({ request }) => {
  const created = await request.post('/api/tables', { data: {
    name: 'Table Host', gameId: 'werewolf', hostOnly: true,
    werewolfSettings: {
      ruleset: 'CLASSIC', preset: 'BASIC', sheriff: false, pacing: 'FAST',
      nightSeconds: 10, discussionSeconds: 0, revealDeaths: true,
    },
  } });
  expect(created.ok()).toBe(true);
  const { code } = await created.json();
  for (let bot = 0; bot < 8; bot++) {
    expect((await request.post(`/api/tables/${code}/bots`, { data: {} })).ok()).toBe(true);
  }

  const before = Date.now();
  const started = await request.post(`/api/tables/${code}/start`, { data: {} });
  const after = Date.now();
  expect(started.ok()).toBe(true);
  const room = await started.json();
  expect(room.game.phase).toBe('ROLE_REVEAL');
  expect(room.werewolfSettings.pacing).toBe('FAST');
  expect(room.deadlineAt).toBeGreaterThanOrEqual(before + 30_000);
  expect(room.deadlineAt).toBeLessThanOrEqual(after + 30_000);
});

test('eighteen independent seats complete private nights, deaths, voting and rematch',async({browser})=>{
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS);test.setTimeout(240000);
  const contexts=await Promise.all(Array.from({length:19},(_,i)=>browser.newContext({viewport:i%2?{width:390,height:844}:{width:1280,height:900}})));
  try{const pages=await Promise.all(contexts.map(c=>c.newPage()));const host=pages[0]!;await host.goto('/');const created=await host.request.post('/api/tables',{data:{name:'Host',gameId:'werewolf',seed:63,werewolfSettings:{ruleset:'CLASSIC',preset:'POWERS',sheriff:true,pacing:'FAST',nightSeconds:10,discussionSeconds:0,revealDeaths:true}}});expect(created.ok()).toBe(true);const code=(await created.json()).code as string;
    for(let i=0;i<19;i++){const page=pages[i]!;await page.goto('/');if(i>0)expect((await page.request.post(`/api/tables/${code}/join`,{data:{name:`Seat ${i+1}`,spectator:i===18}})).ok()).toBe(true);await page.goto(`/t/${code}`);await expect(page.locator('main.club-lobby')).toBeVisible();await wire(page,code);}
    expect((await host.request.post(`/api/tables/${code}/start`,{data:{}})).ok()).toBe(true);await expect(host.locator('.ww-game')).toBeVisible();let room=await state(host,code);let actions=0;let checkedLock=false;let nightChecked=false;
    while(room.game.phase!=='GAME_OVER'&&actions++<2500){const choices=await Promise.all(pages.slice(0,18).map(async page=>{const r=await state(page,code);return {page,r,action:nextBotAction(r.game,r.self!)};}));const choice=choices.find(c=>c.action);
      if(choice){const {page,r,action}=choice;const id=crypto.randomUUID();const result=await send(page,r,action!,id);expect(result.type,result.error).toBe('STATE');if(!checkedLock&&action!.type==='CONFIRM_ROLE'){expect((await send(page,await state(page,code),action!,id)).type).toBe('ACTION_ACK');await page.reload();await expect(page.locator('.ww-game')).toBeVisible();await wire(page,code);checkedLock=true;}}
      else{const spectator=(await state(pages[18]!,code)).game;expect(spectator.self).toBeNull();expect(spectator.truth).toBeNull();expect(spectator).not.toHaveProperty('responses');expect(spectator).not.toHaveProperty('step');expect(spectator.players.filter(p=>p.alive&&!p.revealed).every(p=>p.role===null)).toBe(true);if(spectator.phase==='NIGHT'&&!nightChecked){expect(spectator.window).toBeNull();const before=JSON.stringify(spectator);await new Promise(r=>setTimeout(r,100));expect(JSON.stringify((await state(pages[18]!,code)).game)).toBe(before);nightChecked=true;}const advance=await host.request.post(`/api/debug/tables/${code}/advance`,{headers:{'x-opentaverns-dev-key':'e2e-only-key-abcdefghijklmnopqrstuvwxyz0123456789'},data:{}});expect(advance.ok()).toBe(true);}
      room=await state(host,code);
    }
    expect(room.game.phase).toBe('GAME_OVER');expect(room.game.truth!.players).toHaveLength(18);expect(room.game.truth!.events.length).toBeGreaterThan(10);expect(room.game.outcome).not.toBeNull();const currentHost=pages[room.seats.findIndex(p=>p.id===room.host)]!;const old=room.matchId;expect((await currentHost.request.post(`/api/tables/${code}/rematch`,{data:{}})).ok()).toBe(true);room=await state(currentHost,code);expect(room.matchId).not.toBe(old);expect(room.game.phase).toBe('ROLE_REVEAL');expect(room.game.players.every(p=>p.alive&&!p.role)).toBe(true);expect(room.game.voteResults).toEqual([]);expect((await send(currentHost,room,{type:'CONFIRM_ROLE',window:room.game.window!},crypto.randomUUID(),old)).type).toBe('ACTION_REJECTED');
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});
test('production keeps Werewolf debugging and forged moderator actions inaccessible',async({page})=>{
  test.skip(!!process.env.OPENTAVERNS_E2E_SCENARIOS);await page.goto('/');expect((await page.request.post('/api/tables',{data:{name:'Host',gameId:'werewolf',scenario:'THIEF_SETUP'}})).ok()).toBe(false);
  const created=await page.request.post('/api/tables',{data:{name:'Host',gameId:'werewolf'}});const code=(await created.json()).code;await wire(page,code);for(let i=0;i<7;i++)await page.request.post(`/api/tables/${code}/bots`,{data:{}});expect((await page.request.post(`/api/tables/${code}/start`,{data:{}})).ok()).toBe(true);const room=await state(page,code);for(const action of [{type:'TIMEOUT'},{type:'SET_ROLE',role:'Werewolf'},{type:'CONFIRM_ROLE',window:room.game.window,actor:'someone-else'},{type:'VOTE',window:room.game.window,target:'unknown',weight:100}])expect((await send(page,room,action,crypto.randomUUID(),room.matchId,true)).type).toBe('ACTION_REJECTED');expect((await page.request.post(`/api/debug/tables/${code}/advance`,{data:{}})).status()).toBe(404);
});

test('Werewolf keeps one tab controller, grants disconnect grace and preserves a bot takeover identity',async({browser})=>{
  test.skip(!process.env.OPENTAVERNS_E2E_SCENARIOS);test.setTimeout(60000);
  const owner=await browser.newContext();const visitor=await browser.newContext();
  try{const host=await owner.newPage();const guest=await visitor.newPage();await host.goto('/');await guest.goto('/');
    const created=await host.request.post('/api/tables',{data:{name:'Host',gameId:'werewolf',seed:37,werewolfSettings:{ruleset:'CLASSIC',preset:'BASIC',sheriff:false,pacing:'FAST',nightSeconds:10,discussionSeconds:0,revealDeaths:true}}});const code=(await created.json()).code;
    await guest.request.post(`/api/tables/${code}/join`,{data:{name:'Guest'}});await wire(host,code);await wire(guest,code);for(let i=0;i<6;i++)await host.request.post(`/api/tables/${code}/bots`,{data:{}});expect((await host.request.post(`/api/tables/${code}/start`,{data:{}})).ok()).toBe(true);
    const old=await state(host,code);const newer=await owner.newPage();await newer.goto('/');await wire(newer,code);const rejected=await send(host,old,{type:'CONFIRM_ROLE',window:old.game.window!},crypto.randomUUID(),old.matchId,true);expect(rejected.type).toBe('ACTION_REJECTED');expect(rejected.error).toContain('newer tab');expect((await send(newer,old,{type:'CONFIRM_ROLE',window:old.game.window!})).type).toBe('STATE');
    const guestRoom=await state(guest,code);const guestId=guestRoom.self!;const character=guestRoom.game.self!.role;expect((await send(guest,guestRoom,{type:'CONFIRM_ROLE',window:guestRoom.game.window!})).type).toBe('STATE');await expect.poll(async()=>(await state(newer,code)).game.phase).toBe('NIGHT');const deadline=(await state(newer,code)).deadlineAt!;
    await new Promise(r=>setTimeout(r,1000));expect((await state(newer,code)).deadlineAt).toBe(deadline);await expect.poll(async()=>(await state(newer,code)).deadlineAt,{timeout:15000}).toBeGreaterThan(deadline);const nextDeadline=(await state(newer,code)).deadlineAt!;
    await guest.close();await expect.poll(async()=>(await state(newer,code)).seats.find(p=>p.id===guestId)!.connected).toBe(false);expect((await state(newer,code)).deadlineAt).toBeGreaterThanOrEqual(nextDeadline+29000);
    expect((await newer.request.post(`/api/tables/${code}/bots`,{data:{replaceSeatId:guestId}})).ok()).toBe(true);const after=await state(newer,code);expect(after.seats.find(p=>p.id===guestId)!.bot).toBe(true);const internal=await newer.request.get(`/api/debug/tables/${code}`);expect((await internal.json()).game.players.find((p:{id:string})=>p.id===guestId).role).toBe(character);
    const returned=await visitor.newPage();await returned.goto('/');expect((await returned.request.get(`/api/tables/${code}`)).ok()).toBe(false);expect((await returned.request.post(`/api/tables/${code}/join`,{data:{name:'Observer',spectator:true}})).ok()).toBe(true);expect((await state(returned,code)).game.self).toBeNull();expect((await newer.request.post(`/api/debug/tables/${code}/advance`,{data:{}})).ok()).toBe(false);
  }finally{await owner.close();await visitor.close();}
});
