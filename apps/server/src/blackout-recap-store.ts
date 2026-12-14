import { isDeepStrictEqual } from 'node:util';
import { applyAction, config, createGame, factions, incidents, project, systems, type Game } from '@opentaverns/blackout';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';

export const blackoutRecapLifetimeMs = 30 * 24 * 3600 * 1000;
const unavailable = () => Error('Blackout recap unavailable.');
const check = (condition:unknown) => { if (!condition) throw unavailable(); };
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const partyKey=z.string().regex(/^[a-f0-9]{48}$/);
const instant = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const orderId = z.string().regex(/^R[1-8][AB]$/);
const stability = z.number().int().min(0).max(config.maxStability);
const track = z.enum(systems);
const actionSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.enum(['CONFIRM_ROLE','ACK_INCIDENT','START_ASSIGNMENT','LOCK_ASSIGNMENT',
    'ADVANCE_RESOLUTION','END_ROUND','TIMEOUT'])}),
  z.strictObject({type:z.literal('SET_TEAMS'),teams:z.tuple([z.array(id).max(5),z.array(id).max(5)])}),
  z.strictObject({type:z.literal('LOCK_RESPONSE'),response:z.enum(['STABILIZE','DIAGNOSE','INTERFERE'])}),
  z.strictObject({type:z.literal('USE_ABILITY'),order:z.union([z.literal(0),z.literal(1)]).optional()}),
  z.strictObject({type:z.literal('CAST_AUDIT_VOTE'),choice:orderId.nullable()}),
]);
const logSchema=z.array(z.strictObject({actor:z.union([id,z.literal('@system')]),action:actionSchema})).max(2048);

const frameSchema = z.strictObject({
  round: z.number().int().min(1).max(config.rounds),
  stage: z.enum(['resolved', 'audited', 'finished']),
  incident: z.enum(incidents.map(item=>item.id)),
  orders: z.tuple([
    z.strictObject({ system:track, required:z.number().int().min(0).max(5), progress:z.number().int().min(-10).max(20), success:z.boolean() }),
    z.strictObject({ system:track, required:z.number().int().min(0).max(5), progress:z.number().int().min(-10).max(20), success:z.boolean() }),
  ]),
  stability:z.strictObject({ POWER:stability, WATER:stability, TRANSIT:stability, COMMS:stability }),
  crisis:z.number().int().min(0).max(config.maxCrisis),
  insight:z.number().int().min(0).max(80),
  audits:z.array(z.strictObject({ order:orderId, interference:z.number().int().min(0).max(5) })).max(config.rounds),
  winner:z.enum(factions).nullable(),
}).refine(f=>f.orders.every(o=>o.success===(o.progress>=o.required)) && (f.stage==='finished')===!!f.winner);
export type BlackoutRecapFrame = z.infer<typeof frameSchema>;
type Frame = BlackoutRecapFrame;
const stageOrder = { resolved:0, audited:1, finished:2 };
const savedSchema = z.strictObject({
  kind:z.literal('saved'),partyId:partyKey,matchId:id,completedAt:instant,
  members:z.array(id).min(5).max(10),
  frames:z.array(frameSchema).min(1).max(2*config.rounds+1),
}).refine(r=>{
  if(new Set(r.members).size!==r.members.length||r.frames.at(-1)?.stage!=='finished')return false;
  return r.frames.every((f,i)=>{
    const prior=r.frames[i-1];
    return (!prior||prior.stage!=='finished'&&(
      f.round>prior.round||f.round===prior.round&&stageOrder[f.stage]>stageOrder[prior.stage]
    ));
  });
});
const indexSchema = z.strictObject({ version:z.literal(1),entries:z.array(z.union([
  savedSchema,z.strictObject({kind:z.literal('removed'),matchId:id,completedAt:instant}),
])).max(64) });
type Index = z.infer<typeof indexSchema>;
type OriginalSeat = { seatId:string; memberId:string };

function frame(game:Game, stage:Frame['stage']):Frame {
  const view=project(game);
  // Only public aggregate outcomes; deliberately omit the terminal truth
  // reveal too. Never retain player IDs, nominations, votes, or action logs.
  return frameSchema.parse({
    stage,round:view.round,incident:view.incident?.id,stability:view.stability,
    crisis:view.crisis,insight:view.insight,audits:view.auditResults,winner:view.winner,
    orders:view.orders?.map(({system,required,progress,success})=>({system,required,progress,success})),
  });
}

/** Private single writer. Call only with a committed authoritative terminal
 * snapshot and verified original human membership, under the TableStore lock.
 * A caller may not infer original players from the current connected viewers. */
export class BlackoutRecapStore {
  readonly directory:string;
  private readonly snapshot:PrivateSignedSnapshot<Index>;
  constructor(root:string,key:Uint8Array,private hooks:{now?:()=>number;beforeRename?:()=>void}={}) {
    this.snapshot=new PrivateSignedSnapshot(root,key,{
      directory:'blackout-recaps',file:'recaps',domain:'OpenTaverns/BlackoutRecap/v1',
      limit:1024*1024,schema:indexSchema,empty:()=>({version:1,entries:[]}),
    },hooks.beforeRename);
    this.directory=this.snapshot.directory;
  }
  private now(){const n=(this.hooks.now??Date.now)();check(instant.safeParse(n).success);return n;}
  private read(){
    const snapshot=this.snapshot.read();
    check(snapshot.entries.every((e,i)=>!i||snapshot.entries[i-1]!.matchId<e.matchId));
    return snapshot;
  }
  private live(completedAt:number,now:number){return completedAt<=now&&now-completedAt<blackoutRecapLifetimeMs;}
  save(partyId:string,matchId:string,completedAt:number,terminal:Game,seats:readonly OriginalSeat[]){
    const now=this.now();
    check(partyKey.safeParse(partyId).success&&id.safeParse(matchId).success&&instant.safeParse(completedAt).success&&this.live(completedAt,now));
    check(terminal?.phase==='GAME_OVER'&&terminal.gameVersion===1&&Number.isInteger(terminal.startSeed)&&
      terminal.startSeed>=0&&terminal.startSeed<=0xffffffff&&['RELAXED','STANDARD','FAST'].includes(terminal.pacing)&&
      Array.isArray(terminal.players)&&terminal.players.length>=5&&terminal.players.length<=10&&
      terminal.players.every(p=>id.safeParse(p.id).success&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=64)&&
      Array.isArray(terminal.actionLog)&&terminal.actionLog.length<=2048&&terminal.actionLog.length===terminal.revision);
    check(Array.isArray(seats)&&seats.length===terminal.players.length&&new Set(seats.map(s=>s.seatId)).size===seats.length&&
      seats.every(s=>id.safeParse(s.memberId).success&&terminal.players.some(p=>p.id===s.seatId)));
    const frames:Frame[]=[];
    try {
      let game=createGame(terminal.players.map(({id,name})=>({id,name})),terminal.startSeed,terminal.pacing);
      for(const {actor,action} of logSchema.parse(terminal.actionLog)){
        const prior=game.phase;
        game=applyAction(game,actor,action);
        if(game.phase==='GAME_OVER') frames.push(frame(game,'finished'));
        else if(prior==='SECRET_ACTION'&&game.phase==='RESOLUTION')frames.push(frame(game,'resolved'));
        else if(prior==='AUDIT_VOTE'&&game.phase==='ROUND_END')frames.push(frame(game,'audited'));
      }
      check(game.phase==='GAME_OVER'&&isDeepStrictEqual(game,{
        ...terminal,players:terminal.players.map(p=>({...p,connected:true})),
      }));
    }catch{throw unavailable();}
    const row=savedSchema.parse({kind:'saved',partyId,matchId,completedAt,members:seats.map(s=>s.memberId).sort(),frames});
    const snapshot=this.read();
    const previous=snapshot.entries.find(e=>e.matchId===matchId);
    if(previous){check(isDeepStrictEqual(previous,row));return 'unchanged' as const;}
    snapshot.entries=snapshot.entries.filter(e=>now-e.completedAt<blackoutRecapLifetimeMs);
    check(snapshot.entries.length<64);
    snapshot.entries.push(row);
    snapshot.entries.sort((a,b)=>a.matchId<b.matchId?-1:1);
    this.snapshot.write(snapshot);
    return 'saved' as const;
  }
  frame(partyId:string,matchId:string,memberId:string,index:number){
    const now=this.now(), row=this.read().entries.find(e=>e.matchId===matchId);
    if(row?.kind!=='saved'||row.partyId!==partyId||!this.live(row.completedAt,now)||!row.members.includes(memberId)||
      !Number.isSafeInteger(index)||index<0||index>=row.frames.length)return null;
    return {matchId:row.matchId,completedAt:row.completedAt,count:row.frames.length,frame:index,board:row.frames[index]!};
  }
  list(partyId:string,memberId:string){
    const now=this.now();
    return this.read().entries.flatMap(r=>r.kind==='saved'&&r.partyId===partyId&&this.live(r.completedAt,now)&&r.members.includes(memberId)
      ? [{matchId:r.matchId,completedAt:r.completedAt,count:r.frames.length}] : [])
      .sort((a,b)=>b.completedAt-a.completedAt||a.matchId.localeCompare(b.matchId));
  }
  forget(matchId:string){
    const snapshot=this.read(), index=snapshot.entries.findIndex(e=>e.kind==='saved'&&e.matchId===matchId);
    if(index<0)return false;
    snapshot.entries[index]={kind:'removed',matchId,completedAt:snapshot.entries[index]!.completedAt};
    this.snapshot.write(snapshot);
    return true;
  }
  prune(){
    const now=this.now(), snapshot=this.read(), entries=snapshot.entries.filter(e=>now-e.completedAt<blackoutRecapLifetimeMs);
    const removed=snapshot.entries.length-entries.length;
    if(removed)this.snapshot.write({version:1,entries});
    return removed;
  }
}
