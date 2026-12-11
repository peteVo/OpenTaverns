import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {applyAction,validateGame,type Game,type DraftAction} from '@opentaverns/mosaic';

const id=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant=z.number().int().min(0).max(8_640_000_000_000_000);
const revision=z.number().int().min(0).max(40);
const hours=z.union([z.literal(1),z.literal(24),z.literal(72)]);
const receipt=z.object({actionId:id.nullable(),at:instant}).strict();
const metaSchema=z.object({
  version:z.literal(1),gameId:z.literal('mosaic'),matchId:id,startedAt:instant,
  turnHours:hours,receipts:z.array(receipt).max(40),
}).strict();
const tile=z.object({tile:id,row:z.number().int().min(0).max(4),col:z.number().int().min(0).max(4)}).strict();
const actionSchema=z.object({type:z.literal('DRAFT_AND_PLACE'),round:z.number().int().min(1).max(10),
  turn:z.number().int().min(1).max(40),revision,offer:id,placements:z.tuple([tile,tile])}).strict();
const fence=z.object({matchId:id,expectedRevision:revision}).strict();
const intention=fence.extend({actionId:id,action:actionSchema}).strict();
type Meta=z.infer<typeof metaSchema>;
export type AsyncMosaic={metadata:Meta; game:Game};
export type AsyncTurnFence=z.infer<typeof fence>;
export type AsyncMove=AsyncTurnFence & {actionId:string;action:DraftAction};
function need(condition:unknown,message:string):asserts condition {if(!condition)throw Error(message);}
const lastTime=(s:AsyncMosaic)=>s.metadata.receipts.at(-1)?.at??s.metadata.startedAt;
const endTime=(start:number,turnHours:Meta['turnHours'])=>instant.parse(start+turnHours*3_600_000);
export function asyncDeadline(s:AsyncMosaic):number|null {
  return s.game.phase==='GAME_OVER'?null:endTime(lastTime(s),s.metadata.turnHours);
}

/** For trusted server-owned storage only, never raw request state. */
export function validateAsyncMosaic(s:AsyncMosaic):void {
  const m=metaSchema.parse(s.metadata);
  validateGame(s.game);
  need(s.game.players.every(p=>id.safeParse(p.id).success),'Invalid async seat.');
  need(s.game.revision===m.receipts.length,'Mismatched async revision.');
  let at=m.startedAt;
  const seen=new Set<string>();
  for(const [i,r] of m.receipts.entries()){
    const entry=s.game.actionLog[i]!, due=endTime(at,m.turnHours);
    if(r.actionId===null)need(entry.actor==='@system'&&entry.action.type==='TIMEOUT'&&r.at>=due,'Invalid timeout receipt.');
    else{
      const k=JSON.stringify([entry.actor,r.actionId]);
      need(s.game.players.some(p=>p.id===entry.actor)&&entry.actor===s.game.history[i]?.player&&
        entry.action.type==='DRAFT_AND_PLACE'&&entry.action.revision===i&&!seen.has(k)&&r.at>=at&&r.at<due,'Invalid action receipt.');
      seen.add(k);
    }
    at=r.at;
  }
  asyncDeadline(s);
}

export function startAsyncMosaic(matchId:string,game:Game,nowMs:number,turnHours:Meta['turnHours']=24):AsyncMosaic {
  need(game.phase==='DRAFTING'&&game.revision===0,'Start with a fresh Mosaic match.');
  const s:AsyncMosaic={metadata:{version:1,gameId:'mosaic',matchId,startedAt:nowMs,turnHours,receipts:[]},game:structuredClone(game)};
  validateAsyncMosaic(s);return s;
}
function advance(s:AsyncMosaic,game:Game,actionId:string|null,at:number):AsyncMosaic {
  const next={metadata:{...s.metadata,receipts:[...s.metadata.receipts,{actionId,at}]},game};
  validateAsyncMosaic(next);return next;
}

export function applyAsyncMosaicMove(s:AsyncMosaic,actor:string,input:AsyncMove,nowMs:number):AsyncMosaic {
  const q=intention.parse(input);
  instant.parse(nowMs);
  need(s.metadata.matchId===q.matchId&&s.game.players.some(p=>p.id===actor),'Unknown match or seat.');
  const found=s.metadata.receipts.findIndex((r,i)=>r.actionId===q.actionId&&s.game.actionLog[i]?.actor===actor);
  if(found>=0){
    need(q.expectedRevision===found&&isDeepStrictEqual(s.game.actionLog[found]?.action,q.action),'Conflicting action ID.');
    return s;
  }
  need(q.expectedRevision===s.game.revision&&q.action.revision===s.game.revision,'Stale async turn.');
  const due=asyncDeadline(s);
  need(due!==null&&nowMs>=lastTime(s)&&nowMs<due,'Outside async turn window.');
  return advance(s,applyAction(s.game,actor,q.action),q.actionId,nowMs);
}

/** A trusted scheduler may submit this fence repeatedly. Never skip a turn to
 * catch up after downtime: the next player gets their full window from now. */
export function expireAsyncMosaicTurn(s:AsyncMosaic,input:AsyncTurnFence,nowMs:number):AsyncMosaic {
  const q=fence.parse(input);
  instant.parse(nowMs);
  if(q.matchId!==s.metadata.matchId||q.expectedRevision!==s.game.revision)return s;
  const due=asyncDeadline(s);
  if(due===null||nowMs<due)return s;
  return advance(s,applyAction(s.game,'@system',{type:'TIMEOUT'}),null,nowMs);
}
