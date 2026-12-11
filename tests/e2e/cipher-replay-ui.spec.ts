import { expect, test } from '@playwright/test';
import type { View } from '@opentaverns/cipher/client';

const gamePreview=process.env.OPENTAVERNS_NEW_GAMES_PREVIEW==='1'&&process.env.VITE_NEW_GAMES_PREVIEW==='1';
const replayPreview=process.env.OPENTAVERNS_CIPHER_REPLAY_PREVIEW==='1'&&process.env.VITE_CIPHER_REPLAY_PREVIEW==='1';
test('Cipher replay opens on demand, follows the original seat, and disappears on rematch',async({browser,baseURL},info)=>{
 test.skip(!gamePreview,'Requires the isolated Cipher gameplay preview.');
 const contexts=await Promise.all(Array.from({length:5},()=>browser.newContext({baseURL,viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce'})));
 try{
  const owner=contexts[0]!,made=await owner.request.post('/api/tables',{data:{gameId:'cipher',name:'Host',cipherLocale:'de'}});
  expect(made.status()).toBe(201);
  const {code}=await made.json() as {code:string},url='/api/tables/'+code;
  for(let i=1;i<contexts.length;i++)expect((await contexts[i]!.request.post(url+'/join',{data:{name:'Guest '+i,spectator:i===4}})).ok()).toBe(true);
  const reads:string[]=[];
  for(const context of contexts)context.on('request',req=>{if(req.url().includes('/api/previews/cipher-replay/'))reads.push(req.url());});
  const pages=await Promise.all(contexts.map(c=>c.newPage()));
  await pages[0]!.goto('/t/'+code);
  await expect.poll(async()=>{const r=await(await owner.request.get(url)).json();return r.seats.some((s:{id:string;connected:boolean})=>s.id===r.self&&s.connected);}).toBe(true);
  await Promise.all(pages.slice(1).map(p=>p.goto('/t/'+code)));
  await pages[0]!.getByRole('button',{name:'Begin Cipher',exact:true}).click();
  for(const p of pages)await expect(p.locator('.cipher-sheet')).toBeVisible();
  const views=await Promise.all(contexts.map(async c=>(await(await c.request.get(url)).json()).game as View));
  const mi=views.findIndex(v=>v.self?.master&&v.self.team===v.active);
  const gi=views.findIndex(v=>v.self&&!v.self.master&&v.self.team===v.active);
  const master=pages[mi]!,guesser=pages[gi]!,watcher=pages[4]!;
  for(const p of pages)await expect(p.getByRole('button',{name:'Review this match'})).toHaveCount(0);
  await master.getByLabel('Clue',{exact:true}).fill('Xylophon');
  await master.getByRole('button',{name:'Transmit clue',exact:true}).click();
  await guesser.locator('.cipher-board button').nth(views[mi]!.self!.key!.indexOf('trap')).tap();
  await guesser.getByRole('button',{name:/Confirm guess/}).tap();
  await expect(watcher.getByRole('heading',{name:'Case closed',exact:true})).toBeVisible();
  await expect(watcher.getByRole('button',{name:'Review this match'})).toHaveCount(0);
  expect(reads).toEqual([]);
  if(!replayPreview){
   await expect(guesser.getByRole('button',{name:'Review this match'})).toHaveCount(0);
   await expect(master.getByRole('button',{name:'Review this match'})).toHaveCount(0);
   return;
  }
  const open=guesser.getByRole('button',{name:'Review this match'}),panel=guesser.getByRole('region',{name:'Match replay'});
  // A transient unavailability never renders a cached frame, and the same
  // explicit retry uses the real local service.
  await guesser.route('**/api/previews/cipher-replay/*/*/0',r=>r.fulfill({status:404,contentType:'application/json',body:'{}'}),{times:1});
  await open.press('Enter');
  await expect(panel.getByRole('status')).toHaveText('This replay is not available.');
  await expect(panel.locator('.cipher-board')).toHaveCount(0);
  await panel.getByRole('button',{name:'Try again'}).tap();
  await expect(panel.getByRole('status')).toContainText('Move 0 of 2');
  await expect(panel.getByText('Unrevealed',{exact:true})).toHaveCount(20);
  await expect(panel.locator('.cipher-key')).toHaveCount(0);
  const slider=panel.getByRole('slider',{name:'Move'});
  await slider.press('ArrowRight');
  await expect(panel).toContainText('Xylophon');
  await slider.press('End');
  await expect(panel.getByRole('status')).toContainText('Case closed');
  await expect(panel.locator('li[data-mark="trap"]')).toHaveCount(1);
  expect(await guesser.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await panel.screenshot({path:info.outputPath('reader-final-320.png')});
  // Delay a legitimate historical frame until after the panel has closed.
  // The pending request must not repopulate the board or key.
  let seen!:()=>void,release!:()=>void,done!:()=>void;
  const started=new Promise<void>(r=>{seen=r;}),hold=new Promise<void>(r=>{release=r;}),finished=new Promise<void>(r=>{done=r;});
  await guesser.route('**/api/previews/cipher-replay/*/*/1',async route=>{
   try {const response=await route.fetch();seen();await hold;await route.fulfill({response}).catch(()=>{});}
   finally{done();}
  },{times:1});
  await panel.getByRole('button',{name:'Previous move'}).tap();
  await started;
  await guesser.getByRole('button',{name:'Close replay',exact:true}).tap();
  release();await finished;
  await expect(panel).toHaveCount(0);
  await open.press('Enter');
  await expect(panel.getByRole('status')).toContainText('Move 0 of 2');
  await guesser.locator('.club-language').selectOption('de');
  await expect(guesser.getByRole('region',{name:'Partieverlauf'})).toBeVisible();
  await guesser.getByRole('button',{name:'Wiederholung schließen'}).press('Enter');
  await expect(guesser.getByRole('button',{name:'Partie nachspielen'})).toBeFocused();
  await master.locator('.club-language').selectOption('vi');
  await master.getByRole('button',{name:'Xem lại ván này'}).tap();
  const author=master.getByRole('region',{name:'Diễn biến ván chơi'});
  await expect(author.getByRole('status')).toContainText('Bước 0 trên 2');
  await author.getByText('Khóa giải mã riêng',{exact:true}).click();
  await expect(author.locator('.cipher-key ol li')).toHaveCount(20);
  expect(reads.every(url=>url.startsWith(baseURL+'/api/previews/cipher-replay/'+code+'/'))).toBe(true);
  const hostRematch=pages[0]!.getByRole('button',{name:/^(Play again|Noch einmal spielen|Chơi lại)$/});
  await hostRematch.click();
  await expect(author).toHaveCount(0);
  for(const p of pages)await expect(p.locator('.cipher-replay')).toHaveCount(0);
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
