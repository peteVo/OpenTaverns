import {expect,test,type Page} from '@playwright/test';

const preview=process.env.OPENTAVERNS_PARTY_LOCAL_PREVIEW==='1';
const endpoint='/api/parties';
const call=(page:Page,path:string,body?:object)=>page.evaluate(async({path,body})=>{
  const response=await fetch(path,body===undefined?undefined:{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),
  });
  return {status:response.status,data:response.status===204?null:await response.json()};
},{path,body});

test('ordinary browsers cannot create a Game Night party',async({page,context})=>{
  test.skip(preview);
  await page.goto('/');
  const initial=await context.cookies();
  expect((await call(page,endpoint,{name:'Host',role:'player'})).status).toBe(404);
  expect(await context.cookies()).toEqual(initial);
});

test('three independent browser guests share a private local party without opening a game room',async({browser,baseURL})=>{
  test.skip(!preview,'Requires local development preview and a synthetic identity key.');
  const contexts=await Promise.all([0,1,2].map(()=>browser.newContext({baseURL})));
  try {
    const [host,friend,observer]=await Promise.all(contexts.map(async context=>{
      const page=await context.newPage(); await page.goto('/'); return page;
    })) as [Page,Page,Page];
    const party=await call(host,endpoint,{name:'Host',role:'player'});
    expect(party.status).toBe(201);
    const path=endpoint+'/'+party.data.id;
    expect((await contexts[0]!.cookies()).find(cookie=>cookie.name==='ot_session')?.httpOnly).toBe(true);
    expect((await call(observer,path)).status).toBe(404);
    const {status,data}=await call(host,path+'/invite',{});
    expect(status).toBe(201);
    const secret=data.invite;
    const joined=await call(friend,path+'/join',{invite:secret,name:'Friend',role:'player'});
    expect(joined.status).toBe(200);
    expect(joined.data.members).toHaveLength(2);
    expect((await call(observer,path+'/invite',{})).status).toBe(404);
    const epoch=joined.data.epoch;
    const vote=await call(friend,path+'/command',{type:'vote',epoch,version:0,gameId:'mosaic'});
    expect(vote.status).toBe(200);
    expect(vote.data.self.vote).toBe('mosaic');
    const hostView=await call(host,path);
    expect(hostView.data.self.vote).toBeNull();
    expect(hostView.data.tally).toContainEqual({gameId:'mosaic',votes:1});
    expect(hostView.data.members[1]).not.toHaveProperty('vote');
    const transfer=await call(host,path+'/command',{type:'transfer-host',epoch,memberId:joined.data.self.id});
    expect(transfer.status).toBe(200);
    expect((await call(observer,path+'/join',{invite:secret,name:'Observer',role:'spectator'})).status).toBe(404);
    expect((await contexts[2]!.cookies()).some(cookie=>cookie.name==='ot_session')).toBe(false);
    expect((await call(friend,path+'/launch',{})).status).toBe(404);
    expect(new URL(friend.url()).pathname).toBe('/');
  }finally{await Promise.all(contexts.map(context=>context.close()));}
});
