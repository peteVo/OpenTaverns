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
