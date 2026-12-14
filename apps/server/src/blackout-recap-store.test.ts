import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect,test } from 'vitest';
import { applyAction, createGame, project, type Game } from '@opentaverns/blackout';
import { nextBotAction } from '@opentaverns/blackout/simulate';
import { BlackoutRecapStore, blackoutRecapLifetimeMs } from './blackout-recap-store';
import { TableStore } from './storage';

const key=Buffer.alloc(32,32), start=1_000_000, party='a'.repeat(48);
function match(count:number,seed:number){
  const players=Array.from({length:count},(_,i)=>({id:'seatKey'+i,name:'Synthetic Name '+i}));
  let g=createGame(players,seed);
  for(let turn=0;turn<600&&g.phase!=='GAME_OVER';turn++){
    const current=g;
    const projected=current.players.map(p=>project(current,p.id));
    const next=current.players.map((p,i)=>({actor:p.id,action:nextBotAction(projected[i]!,p.id)})).find(q=>q.action);
    if(!next?.action)throw Error('Missing deterministic bot move');
    if(next.action.type==='CAST_AUDIT_VOTE')g=applyAction(current,next.actor,{type:'CAST_AUDIT_VOTE',choice:projected[0]!.auditChoices[0]?.id??null});
    else if(next.action.type==='LOCK_RESPONSE'&&current.round===1)g=applyAction(current,next.actor,{type:'LOCK_RESPONSE',response:'DIAGNOSE'});
    else g=applyAction(current,next.actor,next.action);
  }
  expect(g.phase).toBe('GAME_OVER');
  return {game:g,players,members:players.map((p,i)=>({seatId:p.id,memberId:'memberKey'+i}))};
}

function directory(run:(path:string)=>void){
  const root=mkdtempSync(join(tmpdir(),'ot-blackout-recap-'));
  try{run(root);}finally{rmSync(root,{recursive:true,force:true});}
}

test('replays exact five- and ten-seat terminals but retains only aggregate reports for original players',()=>directory(root=>{
  let lock=new TableStore(root);
  try{
    const before=new BlackoutRecapStore(root,key,{now:()=>start});
    for(const n of [5,10]){
      const {game,players,members}=match(n,n+12);
      game.players[0]!.connected=false;
      expect(before.save(party,'match-'+n,start,game,members)).toBe('saved');
      expect(before.save(party,'match-'+n,start,game,[...members].reverse())).toBe('unchanged');
      const list=before.list(party,members[0]!.memberId);
      const meta=list.find(row=>row.matchId==='match-'+n)!;
      const boards=Array.from({length:meta.count},(_,i)=>before.frame(party,meta.matchId,members[0]!.memberId,i)!.board);
      const last=boards.at(-1)!;
      expect(last).toMatchObject({stage:'finished',winner:game.winner,round:game.round,stability:game.stability,crisis:game.crisis});
      expect(last.orders).toEqual(game.orders.map(({system,required,progress,success})=>({system,required,progress,success})));
      expect(boards.some(board=>board.stage==='audited'&&board.audits.length>0)).toBe(true);
      expect(before.frame(party,meta.matchId,'uninvited',0)).toBeNull();
      expect(before.frame('b'.repeat(48),meta.matchId,members[0]!.memberId,0)).toBeNull();
      expect(before.frame(party,meta.matchId,members[0]!.memberId,meta.count)).toBeNull();
      expect(before.frame(party,meta.matchId,members.at(-1)!.memberId,0)).toEqual(before.frame(party,meta.matchId,members[0]!.memberId,0));
      lock.close();lock=new TableStore(root);
      const reopened=new BlackoutRecapStore(root,key,{now:()=>start});
      expect(reopened.frame(party,meta.matchId,members[0]!.memberId,meta.count-1)?.board).toEqual(last);
      const read=readFileSync(join(before.directory,'recaps.json'),'utf8');
      for(const secret of ['"actionLog"','"rng"','"random"','"incidentDeck"','"startSeed"','"faction"','"profession"','"responders"','"votes"','"truth"','"locked"','"STABILIZE"','"INTERFERE"',
          ...players.flatMap(p=>[p.id,p.name])])expect(read).not.toContain(secret);
    }
  }finally{lock.close();}
}));

test('rejects unfinished, incorrect terminal, invalid hidden action, and replaced roster',()=>directory(root=>{
  const lock=new TableStore(root);
  try{
    const store=new BlackoutRecapStore(root,key,{now:()=>start});
    const {game,players,members}=match(5,1);
    expect(()=>store.save(party,'unfinished',start,createGame(players,1),members)).toThrow();
    expect(()=>store.save(party,'forged',start,{...game,insight:game.insight+1},members)).toThrow('Blackout recap unavailable');
    const changed=structuredClone(game);
    changed.actionLog.splice(0,0,{actor:players[0]!.id,action:{type:'NOT_A_MOVE'}} as unknown as Game['actionLog'][number]);
    changed.revision++;
    expect(()=>store.save(party,'invalid-log',start,changed,members)).toThrow('Blackout recap unavailable');
    expect(()=>store.save(party,'foreign',start,game,[...members.slice(0,-1),{seatId:'replacement',memberId:'extra'}])).toThrow();
    expect(store.list(party,members[0]!.memberId)).toEqual([]);
  }finally{lock.close();}
}));

test('wrong keys, interrupted writes, and tampering fail closed; expiry and operator forgetting remove access',()=>directory(root=>{
  const lock=new TableStore(root);
  try{
    let now=start;
    const {game,members}=match(5,12), member=members[0]!.memberId;
    const store=new BlackoutRecapStore(root,key,{now:()=>now});
    store.save(party,'one',now,game,members);
    const file=join(store.directory,'recaps.json');
    const baseline=readFileSync(file);
    const brokenWrite=new BlackoutRecapStore(root,key,{now:()=>now,beforeRename:()=>{throw Error('interrupted');}});
    expect(()=>brokenWrite.save(party,'other',now,game,members)).toThrow('interrupted');
    expect(readFileSync(file)).toEqual(baseline);
    expect(()=>new BlackoutRecapStore(root,Buffer.alloc(32,1),{now:()=>now}).list(party,member)).toThrow();
    writeFileSync(file,baseline.toString().replace('"matchId":"one"','"matchId":"altered"'));
    expect(()=>store.frame(party,'altered',member,0)).toThrow();
    writeFileSync(file,baseline);
    expect(store.forget('one')).toBe(true);
    expect(store.frame(party,'one',member,0)).toBeNull();
    expect(()=>store.save(party,'one',now,game,members)).toThrow();
    store.save(party,'two',now,game,members);
    now=start+blackoutRecapLifetimeMs-1;
    expect(store.frame(party,'two',member,0)).not.toBeNull();
    now++;
    expect(store.frame(party,'two',member,0)).toBeNull();
    expect(store.prune()).toBe(2);
    expect(()=>store.save(party,'two',start,game,members)).toThrow();
    expect(store.list(party,member)).toEqual([]);
    expect(readFileSync(file,'utf8')).not.toContain(member);
    expect(lock.load()).toEqual([]);
  }finally{lock.close();}
}));
