import {expect,test,type Page} from '@playwright/test';
import {applyAction,createGame,legalShadowMoves,project,type Action,type View} from '@opentaverns/night-transit';
import {nextBotAction} from '@opentaverns/night-transit/simulate';
import {captureNightHistoryRecipe,projectNightHistoryFrame} from '../../apps/server/src/night-transit-archive';

const flag=process.env.VITE_DISABLE_HISTORY!=='1'&&process.env.VITE_DISABLE_GAME_NIGHT!=='1'&&process.env.VITE_NIGHT_TRANSIT_HISTORY_PREVIEW!=='0';
const live=flag&&process.env.OPENTAVERNS_DISABLE_HISTORY!=='1'&&process.env.OPENTAVERNS_DISABLE_GAME_NIGHT!=='1'&&
 process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW!=='0'&&process.env.OPENTAVERNS_NIGHT_HISTORY_PREVIEW!=='0';

function fixture(matchId:string,completedAt:number,seed=42){
 const seats=[{id:'secret-seat-a',name:'Shadow'},{id:'secret-seat-b',name:'Nguyễn Thu Hà'}],settings={shadowSeat:0,assistance:true};
 let game=createGame(seats,seed,settings);
 const first=legalShadowMoves(game.shadow.station,game.agents)[0]!;
 const second=legalShadowMoves(first.to,game.agents)[0]!;
 game=applyAction(game,game.active!,{type:'SHADOW_DOUBLE_MOVE',revision:0,moves:[{...first,veil:true},{...second,veil:false}]});
 while(game.phase!=='GAME_OVER'){
  const action=nextBotAction(project(game,game.active),game.active!)!;
  game=applyAction(game,game.active!,action);
 }
 const recipe=captureNightHistoryRecipe(matchId,completedAt,{seed,settings,seats:seats.map((s,i)=>({...s,member:String(i+1).repeat(64)}))},game);
 return {matchId,completedAt,frames:game.revision,at:(frame:number)=>projectNightHistoryFrame(recipe,frame)};
}

test('Night Transit history loads only on request, supports browsing, and discards malformed or stale frames',async({page,baseURL},info)=>{
 const party='a'.repeat(48),match='b'.repeat(24),other='c'.repeat(24),base='/api/parties/'+party+'/night-transit-history';
 const a=fixture(match,1765450000000),b=fixture(other,1765440000000,25);
 const paths:string[]=[];
 let corrupt=false,delay=false,notFound=false;
 let seen!:()=>void,release!:()=>void,done!:()=>void;
 const started=new Promise<void>(r=>{seen=r;}),hold=new Promise<void>(r=>{release=r;}),finished=new Promise<void>(r=>{done=r;});
 await page.setViewportSize({width:320,height:780});
 await page.route('**/api/previews/night-transit-history',r=>r.fulfill({json:{enabled:true}}));
 await page.route('**'+base+'**',async r=>{
  const url=r.request().url(),suffix=url.slice((baseURL+base).length);
  expect(r.request().method()).toBe('GET');
  expect(url.startsWith(baseURL+base)).toBe(true);
  paths.push(suffix);
  if(!suffix){
   if(notFound)return r.fulfill({status:404,json:{error:'No such history.'}});
   return r.fulfill({json:{matches:[a,b].map(({matchId,completedAt,frames})=>({matchId,completedAt,frames}))}});
  }
  const p=new RegExp('^/('+match+'|'+other+')/([0-9]+)$').exec(suffix);
  if(!p)throw Error('Non-canonical archive request: '+url);
  const model=p[1]===match?a:b,frame=model.at(Number(p[2]));
  if(delay&&model===a){
   seen();await hold;await r.fulfill({json:frame}).catch(()=>{});done();return;
  }
  if(corrupt&&frame?.events[0]){
   return r.fulfill({json:{...frame,events:[{...frame.events[0],sighting:91,truth:'Private route text'},...frame.events.slice(1)]}});
  }
  await r.fulfill({json:frame});
 });
 await page.goto('/night-transit-history/'+party);
 expect(paths).toEqual([]);
 const open=page.getByRole('button',{name:'Show completed pursuits'});
 if(!flag){
  await expect(open).toHaveCount(0);expect(paths).toEqual([]);return;
 }
 await expect(page.getByRole('heading',{name:'Night Transit history'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Back to Game Night'})).toHaveAttribute('href','/game-night/'+party);
 const storage=()=>page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
 const initial=await storage();
 await open.press('Enter');
 const panel=page.getByRole('region',{name:'Public pursuit replay'});
 const picker=panel.getByRole('combobox',{name:'Completed pursuit'});
 await expect(picker.locator('option')).toHaveCount(3);
 expect(paths).toEqual(['']);
 await picker.selectOption(match);
 await expect(panel.getByRole('status')).toHaveText('Recorded action 0 of '+a.frames+' · Step 0 / 20');
 const range=panel.getByRole('slider',{name:'Recorded action'});
 await expect(panel.getByRole('list',{name:'Detective positions'}).getByRole('listitem')).toHaveCount(5);
 corrupt=true;
 await range.press('ArrowRight');
 await expect(panel.getByRole('status')).toHaveText('This pursuit history is unavailable.');
 await expect(panel.getByText('Private route text',{exact:false})).toHaveCount(0);
 await expect(panel.getByRole('list',{name:'Detective positions'})).toHaveCount(0);
 corrupt=false;
 await panel.getByRole('button',{name:'Try again'}).click();
 await expect(panel.getByRole('status')).toHaveText('Recorded action 1 of '+a.frames+' · Step 2 / 20');
 await expect(panel.getByText('Unknown · Double Move · Veil Ticket · Location hidden')).toBeVisible();
 expect(await range.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.screenshot({path:info.outputPath('public-case-320.png'),fullPage:true});
 delay=true;
 await range.press('ArrowRight');await started;
 await picker.selectOption(other);
 await expect(panel.getByRole('status')).toHaveText('Recorded action 0 of '+b.frames+' · Step 0 / 20');
 release();await finished;
 await expect(panel.getByRole('status')).toHaveText('Recorded action 0 of '+b.frames+' · Step 0 / 20');
 delay=false;
 await range.press('End');
 await expect(panel.getByRole('status')).toHaveText('Recorded action '+b.frames+' of '+b.frames+' · Pursuit complete');
 await expect(panel.getByRole('heading',{name:'Public case log'})).toBeVisible();
 expect(await storage()).toEqual(initial);
 await page.locator('.club-language').selectOption('de');
 await expect(page.getByRole('heading',{name:'Night-Transit-Verlauf'})).toBeVisible();
 await page.locator('.club-language').selectOption('vi');
 await expect(page.getByRole('heading',{name:'Lịch sử Night Transit'})).toBeVisible();
 await page.locator('.club-language').selectOption('en');
 const hide=page.getByRole('button',{name:'Hide pursuit history'});
 await hide.press('Enter');
 await expect(open).toBeFocused();
 await expect(panel).toHaveCount(0);
 notFound=true;
 await open.press('Enter');
 await expect(panel.getByRole('status')).toHaveText('This pursuit history is unavailable.');
 await expect(picker).toHaveCount(0);
});

const call=(page:Page,path:string,body?:object)=>page.evaluate(async({path,body})=>{
 const response=await fetch(path,body===undefined?undefined:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 return {status:response.status,data:response.status===204?null:await response.json()};
},{path,body});

async function act(page:Page,code:string,matchId:string,action:Action){
 await page.evaluate(({code,matchId,action})=>new Promise<void>((done,fail)=>{
  const ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws?table='+code),timer=setTimeout(()=>{ws.close();fail(Error('No action receipt'));},5000);
  ws.onopen=()=>ws.send(JSON.stringify({type:'GAME_ACTION',id:crypto.randomUUID(),matchId,expectedRevision:action.revision,action}));
  ws.onerror=()=>{clearTimeout(timer);fail(Error('Socket unavailable'));};
  ws.onmessage=e=>{
   const m=JSON.parse(e.data);
   if(m.type==='ACTION_REJECTED'){clearTimeout(timer);ws.close();fail(Error(m.error));}
   if(m.type==='STATE'&&m.state.game?.revision>action.revision){clearTimeout(timer);ws.close();done();}
  };
 }),{code,matchId,action});
}

test('A real completed Game Night pursuit exposes only public replay to the original browser seats',async({browser,baseURL},info)=>{
 test.skip(!flag||!live,'Requires local Game Night launch and participant history flags.');
 const contexts=await Promise.all([
  browser.newContext({baseURL,viewport:{width:1280,height:940}}),
  browser.newContext({baseURL,viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce'}),
  browser.newContext({baseURL}),
 ]);
 try{
  const [host,guest,outsider]=await Promise.all(contexts.map(async c=>{const p=await c.newPage();await p.goto('/');return p;})) as [Page,Page,Page];
  const made=await call(host,'/api/parties',{name:'Host',role:'player'});
  expect(made.status).toBe(201);
  const party=made.data.id,path='/api/parties/'+party,history=path+'/night-transit-history';
  const invitation=(await call(host,path+'/invite',{})).data.invite;
  expect((await call(guest,path+'/join',{invite:invitation,name:'Guest',role:'player'})).status).toBe(200);
  expect((await call(outsider,path+'/join',{invite:invitation,name:'Watcher',role:'spectator'})).status).toBe(200);
  await Promise.all([host,guest].map(p=>p.goto('/game-night/'+party)));
  await host.getByRole('button',{name:/^Night Transit/}).click();
  await host.getByRole('button',{name:'Mark ready',exact:true}).click();
  await guest.getByRole('button',{name:'Mark ready',exact:true}).tap();
  await host.getByRole('button',{name:'Open the party table'}).click();
  await Promise.all([host,guest].map(p=>p.getByRole('link',{name:'Go to the game table'}).click()));
  await host.getByRole('button',{name:'Begin pursuit'}).click();
  const code=new URL(host.url()).pathname.split('/').at(-1)!,roomPath='/api/tables/'+code;
  const hostId=(await call(host,roomPath)).data.self;
  for(let turn=0;turn<120;turn++){
   const snapshot=(await call(host,roomPath)).data;
   const publicView=snapshot.game as View;
   if(publicView.phase==='GAME_OVER')break;
   const p=publicView.active===hostId?host:guest;
   const view=p===host?publicView:(await call(guest,roomPath)).data.game as View;
   const move=nextBotAction(view,view.active!);
   expect(move).not.toBeNull();
   await act(p,code,snapshot.matchId,move!);
  }
  const ended=(await call(host,roomPath)).data;
  expect(ended.game.phase).toBe('GAME_OVER');
  await Promise.all([host,guest].map(p=>p.getByRole('link',{name:'Back to Game Night'}).click()));
  const link=guest.getByRole('link',{name:'Night Transit history',exact:true});
  await expect(link).toBeVisible();
  expect(await link.getAttribute('href')).toBe('/night-transit-history/'+party);
  await link.tap();
  await guest.getByRole('button',{name:'Show completed pursuits'}).tap();
  await guest.getByRole('combobox',{name:'Completed pursuit'}).selectOption(ended.matchId);
  const range=guest.getByRole('slider',{name:'Recorded action'});
  await range.press('End');
  await expect(guest.getByRole('status')).toContainText('Pursuit complete');
  const final=await call(guest,history+'/'+ended.matchId+'/'+ended.game.revision);
  expect(final.status).toBe(200);
  expect(final.data.phase).toBe('GAME_OVER');
  expect(JSON.stringify(final.data)).not.toMatch(/"(?:seed|rng|actionLog|shadowLocation|self|truth|team|shadow|pings|notes|occupied)":/);
  const denied=await call(outsider,history+'/'+ended.matchId+'/0');
  expect(denied.status).toBe(404);
  await expect(guest.getByRole('heading',{name:'Public case log'})).toBeVisible();
  await guest.screenshot({path:info.outputPath('real-terminal-mobile.png')});
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
