import {expect,test} from '@playwright/test';

test('private inbox opts in by keyboard, suppresses equal UTC hours, and recovers after a failed read',async({page})=>{
 test.skip(process.env.OPENTAVERNS_PARTY_INBOX_PREVIEW!=='1');
 const partyId='c'.repeat(48),id='d'.repeat(32),commands:unknown[]=[];
 let preferences:{enabledKinds:string[];quiet:null|{start:number;end:number}}={enabledKinds:[],quiet:null};
 let notices:{id:string;kind:string;created:number;read:boolean}[]=[],fail=false;
 await page.setViewportSize({width:320,height:760});
 await page.route('**/api/previews/party-inbox',r=>r.fulfill({json:{enabled:true}}));
 await page.route('**/api/parties/'+partyId+'/inbox',async r=>{
  if(fail){fail=false;return r.fulfill({status:503});}
  if(r.request().method()==='POST'){
   const cmd=r.request().postDataJSON();commands.push(cmd);
   if(cmd.type==='preferences'){preferences={enabledKinds:cmd.enabledKinds,quiet:cmd.quiet};notices=[{id,kind:'turn',created:1800000000,read:false}];}
   if(cmd.type==='read')notices[0]!.read=true;
   if(cmd.type==='clear')notices=[];
  }
  return r.fulfill({json:{preferences,notices}});
 });
 await page.goto('/party-inbox/'+partyId);
 const turn=page.getByRole('checkbox',{name:'Your Mosaic turn'});
 await expect(turn).not.toBeChecked();await turn.focus();await page.keyboard.press('Space');
 await page.getByLabel(/Suppress new notices/).check();await page.getByLabel('End (UTC)').fill('22:00');
 await page.getByRole('button',{name:'Save preferences'}).click();await expect(page.getByRole('status')).toContainText('different');
 expect(commands).toHaveLength(0);await page.getByLabel('End (UTC)').fill('06:30');
 await page.getByRole('button',{name:'Save preferences'}).click();
 const mark=page.getByRole('button',{name:'Mark as read'});await expect(mark).toBeVisible();
 expect(commands).toEqual([{type:'preferences',enabledKinds:['turn'],quiet:{start:1320,end:390}}]);
 await mark.click();await expect(mark).toHaveCount(0);expect(commands[1]).toEqual({type:'read',id});
 await page.getByRole('button',{name:'Clear all notices'}).click();await expect(page.getByText('No notices.',{exact:true})).toBeVisible();
 expect(commands[2]).toEqual({type:'clear'});fail=true;const refresh=page.getByRole('button',{name:'Refresh inbox'});
 await refresh.click();await expect(page.getByRole('status')).toContainText('could not');await refresh.click();await expect(turn).toBeChecked();
 for(const [locale,heading] of [['de','Gruppenpostfach'],['vi','Hộp thư nhóm']] as const){
  await page.getByRole('combobox').selectOption(locale);await expect(page.getByRole('heading',{name:heading})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }
});

test('private inbox reconciles a failed save without replaying it or retaining a draft after access denial',async({page})=>{
 test.skip(process.env.OPENTAVERNS_PARTY_INBOX_PREVIEW!=='1');
 await page.setViewportSize({width:320,height:760});
 const partyId='e'.repeat(48),id='f'.repeat(32),commands:unknown[]=[];
 let preferences:{enabledKinds:string[];quiet:null|{start:number;end:number}}={enabledKinds:[],quiet:null};
 let response:'reject'|'lost'|'deny'='reject';
 await page.route('**/api/previews/party-inbox',r=>r.fulfill({json:{enabled:true}}));
 await page.route('**/api/parties/'+partyId+'/inbox',async r=>{
  if(r.request().method()==='POST'){
   const cmd=r.request().postDataJSON();commands.push(cmd);
   if(response==='deny')return r.fulfill({status:404});
   if(response==='lost')preferences={enabledKinds:cmd.enabledKinds,quiet:cmd.quiet};
   return r.fulfill({status:503});
  }
  return r.fulfill({json:{preferences,notices:[{id,kind:'turn',created:1800000000,read:false}]}});
 });
 await page.goto('/party-inbox/'+partyId);
 const turn=page.getByRole('checkbox',{name:'Your Mosaic turn'}),quiet=page.getByLabel(/Suppress new notices/);
 const refresh=page.getByRole('button',{name:'Refresh inbox'}),save=page.getByRole('button',{name:'Save preferences'});
 const status=page.getByRole('status');
 await turn.check();await quiet.check();
 await page.getByLabel('Start (UTC)').fill('21:15');
 await page.getByLabel('End (UTC)').fill('06:30');
 await save.press('Enter');
 await expect(refresh).toBeFocused();
 await expect(page.getByRole('button',{name:'Mark as read'})).toHaveCount(0);
 await refresh.press('Enter');
 await expect(status).toContainText('unsaved choices');
 await expect(turn).toBeChecked();
 await expect(page.getByLabel('Start (UTC)')).toHaveValue('21:15');
 await expect(page.getByLabel('End (UTC)')).toHaveValue('06:30');
 expect(commands).toHaveLength(1);
 response='lost';await save.press('Enter');
 await expect(refresh).toBeFocused();
 await refresh.press('Enter');
 await expect(status).toHaveText('Inbox updated.');
 await expect(turn).toBeChecked();
 expect(commands).toHaveLength(2);
 expect(commands[0]).toEqual(commands[1]);
 response='deny';await turn.uncheck();await save.press('Enter');
 await expect(refresh).toBeFocused();
 await expect(page.getByRole('button',{name:'Mark as read'})).toHaveCount(0);
 await refresh.press('Enter');
 await expect(status).toHaveText('Inbox updated.');
 await expect(turn).toBeChecked();
 expect(commands).toHaveLength(3);
});

test('ordinary builds keep the private inbox route and capability lookup off',async({page})=>{
 test.skip(process.env.VITE_PARTY_INBOX_PREVIEW==='1');
 const partyId='c'.repeat(48),requests:string[]=[];
 page.on('request',req=>{
  const path=new URL(req.url()).pathname;
  if(path==='/api/previews/party-inbox'||path.endsWith('/inbox'))requests.push(path);
 });
 await page.goto('/party-inbox/'+partyId);
 await expect(page.getByRole('button',{name:'Choose Hearthlands',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Party inbox',exact:true})).toHaveCount(0);
 expect(requests).toEqual([]);
});
