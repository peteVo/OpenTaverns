import { once } from 'node:events';
import { existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs';
import { createServer,request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyAction,createGame,nextBotAction,project,restoreGame,serializeGame,type Game } from '@opentaverns/guildforge';
import { afterEach,expect,test } from 'vitest';
import { guildforgeHistoryLifetimeMs } from './guildforge-archive-store';
import { createGuildforgeReplayPreview,guildforgeReplayPrefix,guildforgeReplaySeal,handleGuildforgeReplayPreview } from './guildforge-replay-preview';

const paths:string[]=[];
const root=()=>{const r=mkdtempSync(join(tmpdir(),'ot-guild-preview-'));paths.push(r);return r;};
afterEach(()=>{for(const r of paths.splice(0))rmSync(r,{recursive:true,force:true});});
const token=(n:number)=>Buffer.alloc(32,n).toString('base64url');
const settings={development:true,enabled:'1',keyInput:token(222),otherKeys:[token(223),token(224)]};
const code='GUIL31',matchId='a'.repeat(24);
function fresh(match=matchId){
  const seats=[
    {id:'1'.repeat(24),name:'Anne',token:token(45),bot:false},
    {id:'2'.repeat(24),name:'Châu étienne',token:token(46),bot:false},
    {id:'3'.repeat(24),name:'Lauren',token:token(47),bot:false},
  ];
  return {code,matchId:match,gameId:'guildforge',seats,game:createGame(seats,42),guildforgeReplay:undefined as
    ReturnType<NonNullable<ReturnType<typeof createGuildforgeReplayPreview>>['stampTerminal']>};
}
function play(game:Game,until=Infinity){
  while(game.phase!=='GAME_OVER'&&game.revision<until){
    const actor=game.active!;
    const action=nextBotAction(project(game,actor),game.turn%2?'economy':'renown')!;
    game=applyAction(game,actor,action);
    expect(game.revision).toBeLessThan(600);
  }
  return game;
}

test('disabled and invalid keys do not touch the disk or arm ordinary/foreign rooms',()=>{
  const r=root(),dir=join(r,'guildforge-history');
  for(const config of [{...settings,development:false},{...settings,enabled:'true'},
    {...settings,keyInput:undefined},{...settings,keyInput:token(223)},{...settings,keyInput:settings.keyInput+'='}]){
    expect(createGuildforgeReplayPreview(r,config)).toBeUndefined();expect(existsSync(dir)).toBe(false);
  }
  const enabled=createGuildforgeReplayPreview(r,settings)!;
  const room=fresh();
  const pre=structuredClone(room);room.game.players[0]!.hand.reverse();
  if(JSON.stringify(room.game)===JSON.stringify(pre.game))room.game.rng++;
  const wrong=[
    room,{...pre,partyLink:{}},{...pre,gameId:'cipher'}, {...pre,code:'badBAD'},
    {...pre,seats:[pre.seats[0]!,{...pre.seats[1]!,token:pre.seats[0]!.token},pre.seats[2]!]},
    {...pre,seats:[pre.seats[0]!,pre.seats[1]!,{...pre.seats[2]!,bot:true}]},
    {...pre,game:play(pre.game,1)},
  ];
  for(const candidate of wrong)expect(enabled.prepare(candidate)).toBeUndefined();
  expect(existsSync(join(dir,'history.json'))).toBe(false);
  pre.game.players[0]!.connected=false;
  const opening=enabled.prepare(pre)!;
  expect(guildforgeReplaySeal.safeParse(opening.seal).success).toBe(true);
  expect(opening.game.players[0]!.connected).toBe(false);
  expect(pre.game.replay).toBeUndefined();expect(pre.guildforgeReplay).toBeUndefined();
  expect(enabled.prepare(pre)).toBeUndefined();
  expect(readFileSync(join(dir,'history.json'),'utf8')).not.toContain(pre.seats[0]!.token);
});

test('real loopback HTTP permits only original-seat frames after authoritative commit and restart',async()=>{
  const r=root();let t=100;
  const opts={...settings,clock:()=>t};
  let preview:ReturnType<typeof createGuildforgeReplayPreview>=createGuildforgeReplayPreview(r,opts)!;
  let room=fresh();
  const open=preview.prepare(room)!;room={...room,game:open.game,guildforgeReplay:open.seal};
  const server=createServer((req,res)=>{
    if(!handleGuildforgeReplayPreview(preview,req,res,id=>id===code?room:undefined)){res.writeHead(404);res.end('ordinary');}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const address=server.address();if(!address||typeof address==='string')throw Error('Missing test address');
    const host='127.0.0.1:'+address.port,origin='http://'+host;
    const url=(match=room.matchId,frame='0',table=code)=>guildforgeReplayPrefix+'/'+table+'/'+match+'/'+frame;
    const cookie=(value:string)=>'ot_session='+value,original=room.seats.map(s=>s.token);
    const get=(path:string,member=original[0]!,headers:Record<string,string>={},method='GET')=>fetch(origin+path,{
      redirect:'error',method,headers:{origin,cookie:cookie(member),...headers},
    });
    const deny=async(response:Response)=>{
      expect(response.status).toBe(404);expect(await response.json()).toEqual({error:'Not found.'});
      expect(response.headers.get('cache-control')).toBe('no-store');
    };
    await deny(await get(url()));
    const middle=play(room.game,22);
    preview=createGuildforgeReplayPreview(r,opts)!;
    t++;
    const played=play(restoreGame(serializeGame(middle)));
    room={...room,game:played};
    expect(preview.archiveCommitted(room)).toBe(false);
    await deny(await get(url()));
    const stamp=preview.stampTerminal(room)!;
    expect(stamp.completedAt).toBe(t);expect(room.guildforgeReplay!.completedAt).toBeUndefined();
    room={...room,guildforgeReplay:stamp};
    await deny(await get(url()));
    expect(preview.archiveCommitted(room)).toBe(true);
    expect(preview.available(room,original[0]!)).toBe(true);
    expect(preview.archiveCommitted(room)).toBe(true);
    const completed=structuredClone(room);

    const full=(await get(url())).headers;
    expect(full.get('cache-control')).toBe('no-store');
    expect(full.get('cross-origin-resource-policy')).toBe('same-origin');
    expect(full.get('x-content-type-options')).toBe('nosniff');
    for(const [i,s] of room.seats.entries()){
      for(const [revision,reference] of [[0,open.game],[22,middle],[room.game.revision,room.game]] as const){
        const result=await get(url(matchId,String(revision)),s.token);
        expect(result.status).toBe(200);const f=await result.json();
        expect(f).toMatchObject({matchId,frame:revision,self:{seat:i,hand:project(reference,s.id).self!.hand}});
        for(const row of f.players)expect(Object.keys(row).sort()).toEqual(['deckCount','discardCount','handCount','name','played','score','seat']);
        const text=JSON.stringify(f);
        for(const privateValue of [...original,...room.seats.map(s=>s.id),room.guildforgeReplay!.binding])expect(text).not.toContain(privateValue);
        expect(text).not.toMatch(/"(?:seed|rng|steps|replay|deck|discard|legal|connected)":/);
      }
    }
    await deny(await get(url(),token(190)));
    await deny(await get(url(),original[0],{cookie:cookie(original[0]!)+'; '+cookie(original[0]!)}));
    await deny(await get(url(),original[0],{cookie:'ot_session ='+original[0]}));
    await deny(await get(url(),original[0],{origin:'https://example.invalid'}));
    await deny(await get(url(),original[0],{'x-forwarded-host':host}));
    await deny(await get(url(),original[0],{forwarded:'host='+host}));
    const raw=async(headers:string[])=>new Promise<number|null>((resolve,reject)=>{
      const req=request(origin+url(),{headers},res=>{res.resume();resolve(res.statusCode??null);});
      req.once('error',reject);req.end();
    });
    expect(await raw(['Host','localhost:'+address.port,'Origin',origin,'Cookie',cookie(original[0]!)])).toBe(404);
    await deny(await get(url(),original[0],{'sec-fetch-site':'cross-site'}));
    await deny(await get(url(),original[0],{},'POST'));
    await deny(await get(url()+'?private=true'));
    await deny(await get(url(matchId,'00')));await deny(await get(url(matchId,'%30')));
    await deny(await get(url(matchId,'4096')));
    await deny(await get(url(matchId,'0','GUIL32')));
    await deny(await get(url('b'.repeat(24))));
    await deny(await fetch(origin+url(),{headers:{cookie:cookie(original[0]!)}}));
    expect((await fetch(origin+url(),{headers:{cookie:cookie(original[0]!),'sec-fetch-site':'same-origin'}})).status).toBe(200);
    expect(await raw(['Host',host,'Origin',origin,'Cookie',cookie(original[0]!),'Cookie',cookie(original[0]!)])).toBe(404);

    room.seats[0]!.token=token(51);
    await deny(await get(url(),original[0]));await deny(await get(url(),room.seats[0]!.token));
    expect(preview.archiveCommitted(room)).toBe(false);
    room=completed;
    preview=createGuildforgeReplayPreview(r,opts)!;
    await deny(await get(url()));
    expect(preview.archiveCommitted(room)).toBe(true);expect((await get(url())).status).toBe(200);
    preview=createGuildforgeReplayPreview(r,{...opts,keyInput:token(225)})!;
    expect(preview.archiveCommitted(room)).toBe(false);await deny(await get(url()));
    preview=createGuildforgeReplayPreview(r,opts)!;expect(preview.archiveCommitted(room)).toBe(true);
    // Disk errors never fall through or expose a distinct error or attachment.
    const file=join(r,'guildforge-history','history.json'),bytes=readFileSync(file,'utf8');
    writeFileSync(file,bytes+' ');await deny(await get(url()));writeFileSync(file,bytes);
    t+=guildforgeHistoryLifetimeMs;
    await deny(await get(url()));
    // Rollback disables the helper rather than falling back to guest history.
    preview=createGuildforgeReplayPreview(r,{...opts,enabled:'0'})!;
    await deny(await get(url()));
    expect(await (await get('/ordinary')).text()).toBe('ordinary');

    const oldRoom=room;
    room=fresh('c'.repeat(24));preview=createGuildforgeReplayPreview(r,opts)!;
    const newMatch=preview.prepare(room)!;room={...room,game:newMatch.game,guildforgeReplay:newMatch.seal};
    await deny(await get(url(oldRoom.matchId)));await deny(await get(url()));
  }finally{await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});}
});
