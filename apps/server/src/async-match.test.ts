import {expect,test} from 'vitest';
import {createGame,fallbackAction,project,replayGame} from '@opentaverns/mosaic';
import {applyAsyncMosaicMove,asyncDeadline,expireAsyncMosaicTurn,startAsyncMosaic,validateAsyncMosaic,type AsyncMosaic} from './async-match';
const seats=['red','blue','green','white'].map(id=>({id,name:id}));
const fresh=()=>startAsyncMosaic('table-match-1',createGame(seats,37),1_000,1);
const token=(s:AsyncMosaic)=>({matchId:s.metadata.matchId,expectedRevision:s.game.revision});
const intent=(s:AsyncMosaic)=>({...token(s),actionId:'turn-'+s.game.revision,action:fallbackAction(s.game)});

test('one committed move wins before the boundary; stale timeout and exact retries preserve reference',()=>{
 const s=fresh(),q=intent(s),actor=s.game.active!,due=asyncDeadline(s)!;
 const next=applyAsyncMosaicMove(s,actor,q,due-1);
 expect(next.game.revision).toBe(1);expect(s.game.revision).toBe(0);
 expect(expireAsyncMosaicTurn(next,token(s),due)).toBe(next);
 expect(applyAsyncMosaicMove(next,actor,q,due+100)).toBe(next);
 expect(()=>applyAsyncMosaicMove(next,actor,{...q,action:{...q.action,offer:'other'}},due)).toThrow(/Conflicting/);
 expect(()=>applyAsyncMosaicMove(next,actor,{...q,matchId:'previous-match'},due)).toThrow(/Unknown/);
 expect(()=>applyAsyncMosaicMove(s,'outsider',q,due-1)).toThrow(/Unknown/);
 expect(()=>applyAsyncMosaicMove(s,actor,q,999)).toThrow(/window/);
});
test('timeout wins exactly at expiry or during downtime and does not cascade',()=>{
 const s=fresh(),q=intent(s),actor=s.game.active!,due=asyncDeadline(s)!;
 expect(expireAsyncMosaicTurn(s,token(s),due-1)).toBe(s);
 expect(()=>applyAsyncMosaicMove(s,actor,q,due)).toThrow(/window/);
 expect(expireAsyncMosaicTurn(s,{...token(s),matchId:'old'},due)).toBe(s);
 const n=expireAsyncMosaicTurn(s,token(s),due);
 expect(n.game.revision).toBe(1);expect(n.game.actionLog[0]?.actor).toBe('@system');
 const daysLater=due+10*86_400_000;
 const delayed=expireAsyncMosaicTurn(s,token(s),daysLater);
 expect(asyncDeadline(delayed)).toBe(daysLater+3_600_000);
 expect(expireAsyncMosaicTurn(delayed,token(delayed),daysLater)).toBe(delayed);
 expect(()=>applyAsyncMosaicMove(delayed,actor,q,daysLater)).toThrow(/Stale/);
});
test('40-turn real match reopens at every revision with bounded receipts, stable replay and no postgame timeout',()=>{
 let s=fresh();
 for(let i=0;i<40;i++){
  const due=asyncDeadline(s)!;
  s=i%3===0?expireAsyncMosaicTurn(s,token(s),due):applyAsyncMosaicMove(s,s.game.active!,intent(s),due-100);
  s=JSON.parse(JSON.stringify(s)) as AsyncMosaic;validateAsyncMosaic(s);
 }
 expect(s.game.phase).toBe('GAME_OVER');expect(asyncDeadline(s)).toBeNull();expect(s.metadata.receipts).toHaveLength(40);
 expect(project(replayGame(seats,37,s.game.actionLog))).toEqual(project(s.game));expect(expireAsyncMosaicTurn(s,token(s),2_000_000_000)).toBe(s);
 const broken=structuredClone(s);broken.metadata.receipts[0]!.at=1_001;expect(()=>validateAsyncMosaic(broken)).toThrow(/timeout/);
});
