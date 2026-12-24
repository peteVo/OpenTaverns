import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect,test } from 'vitest';
import { applyAction,createGame,project,type Game } from '@opentaverns/tidecall';
import { nextBotAction } from '@opentaverns/tidecall/simulate';
import { TidecallScorecardStore,tidecallScorecardLifetimeMs } from './tidecall-scorecard-store';
import { TableStore } from './storage';

const time=1_000_000,party='a'.repeat(48),key=Buffer.alloc(32,64);
function makeMatch(n:number,seed:number){
  const players=Array.from({length:n},(_,i)=>({id:'sailorKey'+i,name:'Synthetic Sailor '+i}));
  let game=createGame(players,seed);
  for(let n=0;n<800&&game.phase!=='MATCH_OVER';n++){
    const current=game;
    const next=players.map(p=>({p,move:nextBotAction(project(current,p.id),p.id)})).find(q=>q.move);
    if(!next?.move)throw Error('Missing deterministic move');
    game=applyAction(current,next.p.id,next.move);
  }
  expect(game.phase).toBe('MATCH_OVER');
  return {game,players,members:players.map((p,i)=>({seatId:p.id,memberId:'memberKey'+i}))};
}
function workspace(run:(root:string)=>void){
  const root=mkdtempSync(join(tmpdir(),'ot-tide-score-'));
  try{run(root);}finally{rmSync(root,{recursive:true,force:true});}
}

test('scorecards verify complete three- and six-seat results, survive reopen, and expose only round arithmetic',()=>workspace(root=>{
  let lock=new TableStore(root);
  try{
    for(const n of [3,6]){
      const {game,players,members}=makeMatch(n,n+12),id=String(n).repeat(24);
      game.players[0]!.connected=false;
      const store=new TidecallScorecardStore(root,key,{now:()=>time});
      expect(store.save(party,id,time,game,members)).toBe('saved');
      expect(store.save(party,id,time,game,[...members].reverse())).toBe('unchanged');
      const first=store.scorecard(party,id,members[0]!.memberId)!;
      expect(first.self).toBe(1);
      expect(first.report.rounds).toHaveLength(10);
      expect(first.report.winners).toEqual(game.winners.map(id=>players.findIndex(p=>p.id===id)+1));
      expect(first.report.rounds[9]!.scores.map(s=>s.total)).toEqual(game.players.map(p=>p.score));
      expect(first.report.rounds[0]!.scores.map(s=>[s.call,s.won,s.change])).toEqual(game.rounds[0]!.scores.map(s=>[s.forecast,s.won,s.delta]));
      expect(store.scorecard('b'.repeat(48),id,members[0]!.memberId)).toBeNull();
      expect(store.scorecard(party,id,'uninvited')).toBeNull();
      const last=store.scorecard(party,id,members.at(-1)!.memberId)!;
      expect(last.self).toBe(n);expect(last.report).toEqual(first.report);
      lock.close();lock=new TableStore(root);
      expect(new TidecallScorecardStore(root,key,{now:()=>time}).scorecard(party,id,members[0]!.memberId)).toEqual(first);
      for(const report of [JSON.stringify(first),readFileSync(join(store.directory,'scorecards.json'),'utf8')]){
        for(const secret of ['"actionLog"','"random"','"startSeed"','"hands"','"deck"','"tricks"','"tideOrder"',...players.flatMap(p=>[p.id,p.name])])
          expect(report).not.toContain(secret);
      }
    }
  }finally{lock.close();}
}), 15_000);

test('unfinished, forged or incorrect terminal data and replacement rosters cannot be recorded',()=>workspace(root=>{
  const lock=new TableStore(root);
  try{
    const store=new TidecallScorecardStore(root,key,{now:()=>time});
    const {game,players,members}=makeMatch(3,19),id='c'.repeat(24);
    expect(()=>store.save(party,id,time,createGame(players,19),members)).toThrow();
    const forged=structuredClone(game);
    forged.rounds[0]!.scores[0]!.delta++;
    expect(()=>store.save(party,id,time,forged,members)).toThrow();
    const replay=structuredClone(game);
    replay.actionLog.splice(0,0,{actor:players[0]!.id,action:{type:'NOT_A_MOVE'}} as unknown as Game['actionLog'][number]);
    replay.revision++;
    expect(()=>store.save(party,id,time,replay,members)).toThrow();
    expect(()=>store.save(party,id,time,game,[...members.slice(0,-1),{seatId:'replacement',memberId:'new'}])).toThrow();
    expect(store.list(party,members[0]!.memberId)).toEqual([]);
  }finally{lock.close();}
}), 15_000);

test('wrong keys and damaged writes fail closed; forgetting and exact expiry remove scorecard access',()=>workspace(root=>{
  const lock=new TableStore(root);
  try{
    let now=time;
    const store=new TidecallScorecardStore(root,key,{now:()=>now});
    const {game,members}=makeMatch(3,27), first='d'.repeat(24), second='e'.repeat(24), member=members[0]!.memberId;
    store.save(party,first,now,game,members);
    const file=join(store.directory,'scorecards.json'), baseline=readFileSync(file);
    const broken=new TidecallScorecardStore(root,key,{now:()=>now,beforeRename:()=>{throw Error('interrupted');}});
    expect(()=>broken.save(party,second,now,game,members)).toThrow('interrupted');
    expect(readFileSync(file)).toEqual(baseline);
    expect(()=>new TidecallScorecardStore(root,Buffer.alloc(32,1),{now:()=>now}).list(party,member)).toThrow();
    writeFileSync(file,baseline.toString().replace(first,second));
    expect(()=>store.scorecard(party,second,member)).toThrow();
    writeFileSync(file,baseline);
    expect(store.forget(first)).toBe(true);
    expect(store.scorecard(party,first,member)).toBeNull();
    expect(()=>store.save(party,first,now,game,members)).toThrow();
    store.save(party,second,now,game,members);
    now=time+tidecallScorecardLifetimeMs-1;
    expect(store.scorecard(party,second,member)).not.toBeNull();
    now++;
    expect(store.scorecard(party,second,member)).toBeNull();
    expect(store.prune()).toBe(2);
    expect(store.list(party,member)).toEqual([]);
    expect(readFileSync(file,'utf8')).not.toContain(member);
    expect(lock.load()).toEqual([]);
  }finally{lock.close();}
}), 15_000);
