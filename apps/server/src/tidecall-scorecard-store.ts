import { isDeepStrictEqual } from 'node:util';
import { applyAction,calculateScore,config,createGame,getWinners,tides,type Game,type Phase } from '@opentaverns/tidecall';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';

export const tidecallScorecardLifetimeMs=30*24*3600*1000;
const unavailable=()=>Error('Tidecall scorecard unavailable.');
const check=(condition:unknown)=>{if(!condition)throw unavailable();};
const partyKey=z.string().regex(/^[a-f0-9]{48}$/), matchKey=z.string().regex(/^[a-f0-9]{24}$/);
const opaque=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant=z.number().int().min(0).max(8.64e15);
const number=(min:number,max:number)=>z.number().int().min(min).max(max);
const score=z.strictObject({call:number(0,7),original:number(0,7),won:number(0,7),change:number(-28,33),total:number(-280,330)});
const reportSchema=z.strictObject({
  rounds:z.array(z.strictObject({tide:z.enum(tides.map(t=>t.id)), scores:z.array(score).min(3).max(6)})).length(10),
  winners:z.array(number(1,6)).min(1).max(6),
}).refine(value=>{
  const count=value.rounds[0]!.scores.length, totals=Array.from({length:count},()=>0),
    exact=Array.from({length:count},()=>0), used=Array.from({length:count},()=>false);
  for(const [index,round] of value.rounds.entries()){
    const size=config.handSizes[index]!;
    if(round.scores.length!==count||round.scores.reduce((n,s)=>n+s.won,0)!==size)return false;
    for(const [i,s] of round.scores.entries()){
      if(s.call>size||s.original>size||s.won>size||Math.abs(s.call-s.original)>1||
        (s.call!==s.original&&used[i])||s.change!==calculateScore(s.call,s.won)||s.total!==totals[i]!+s.change)return false;
      totals[i]=s.total;
      if(s.call!==s.original)used[i]=true;
      if(s.call===s.won)exact[i]=exact[i]!+1;
    }
  }
  const expected=getWinners(totals.map((score,i)=>({id:String(i+1),score,exactRounds:exact[i]!}))).map(Number);
  return isDeepStrictEqual(value.winners,expected);
});
export type TidecallScorecard=z.infer<typeof reportSchema>;
type Seat={seatId:string;memberId:string};
const savedSchema=z.strictObject({ kind:z.literal('saved'),partyId:partyKey,matchId:matchKey,completedAt:instant,
  members:z.array(opaque).min(3).max(6),report:reportSchema }).refine(r=>new Set(r.members).size===r.members.length&&
    r.members.length===r.report.rounds[0]!.scores.length);
const indexSchema=z.strictObject({version:z.literal(1),entries:z.array(z.union([
  savedSchema,z.strictObject({kind:z.literal('removed'),matchId:matchKey,completedAt:instant}),
])).max(64)});
type Index=z.infer<typeof indexSchema>;
const phases=['DEALING','TIDE_REVEAL','FORECAST_REVEAL','COMPASS_REVEAL','TRICK_RESOLUTION','ROUND_SCORING'] as const satisfies readonly Phase[];
const action=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('LOCK_FORECAST'),round:number(1,10),value:number(0,7)}),
  z.strictObject({type:z.literal('LOCK_COMPASS'),round:number(1,10),adjustment:z.union([z.literal(-1),z.literal(0),z.literal(1)])}),
  z.strictObject({type:z.literal('PLAY_CARD'),round:number(1,10),trick:number(1,7),card:z.string().regex(/^(WAVE|WIND|REEF|SUN)-(?:[1-9]|1[0-3])$/)}),
  z.strictObject({type:z.literal('ADVANCE'),round:number(1,10),phase:z.enum(phases)}),
  z.strictObject({type:z.literal('TIMEOUT')}),
]);
const log=z.array(z.strictObject({actor:z.union([opaque,z.literal('@system')]),action})).min(1).max(900);

function capture(terminal:Game,seats:readonly Seat[]){
  check(terminal?.phase==='MATCH_OVER'&&terminal.gameVersion===1&&number(0,0xffffffff).safeParse(terminal.startSeed).success&&
    ['RELAXED','STANDARD','FAST'].includes(terminal.pacing)&&Array.isArray(terminal.players)&&
    terminal.players.length>=3&&terminal.players.length<=6&&terminal.players.every(p=>opaque.safeParse(p.id).success&&
      typeof p.name==='string'&&p.name.length>=1&&p.name.length<=64)&&Array.isArray(terminal.actionLog)&&
    terminal.actionLog.length===terminal.revision&&seats.length===terminal.players.length&&
    new Set(seats.map(s=>s.seatId)).size===seats.length&&seats.every(s=>terminal.players.some(p=>p.id===s.seatId)));
  try{
    let game=createGame(terminal.players.map(({id,name})=>({id,name})),terminal.startSeed,terminal.pacing);
    for(const move of log.parse(terminal.actionLog))game=applyAction(game,move.actor,move.action);
    check(game.phase==='MATCH_OVER'&&isDeepStrictEqual(game,{
      ...terminal,players:terminal.players.map(p=>({...p,connected:true})),
    }));
    return {
      members:game.players.map(p=>seats.find(s=>s.seatId===p.id)!.memberId),
      report:reportSchema.parse({
        rounds:game.rounds.map(round=>({tide:round.tide.id,scores:game.players.map(p=>{
          const s=round.scores.find(item=>item.player===p.id)!;
          return {call:s.forecast,original:s.originalForecast,won:s.won,change:s.delta,total:s.total};
        })})),
        winners:game.players.flatMap((p,i)=>game.winners.includes(p.id)?[i+1]:[]),
      }),
    };
  }catch{throw unavailable();}
}

/** The caller holds the authoritative TableStore lock and must attest to the
 * committed match and original all-human launch roster. Only scored rounds
 * are retained; names, cards, seeds, and decisions in progress never leave
 * the source match. */
export class TidecallScorecardStore{
  readonly directory:string;
  private readonly snapshot:PrivateSignedSnapshot<Index>;
  constructor(root:string,key:Uint8Array,private hooks:{now?:()=>number;beforeRename?:()=>void}={}){
    this.snapshot=new PrivateSignedSnapshot(root,key,{
      directory:'tidecall-scorecards',file:'scorecards',domain:'OpenTaverns/TidecallScorecard/v1',
      limit:1024*1024,schema:indexSchema,empty:()=>({version:1,entries:[]}),
    },hooks.beforeRename);
    this.directory=this.snapshot.directory;
  }
  private now(){const n=(this.hooks.now??Date.now)();check(instant.safeParse(n).success);return n;}
  private read(){const value=this.snapshot.read();check(value.entries.every((e,i)=>!i||value.entries[i-1]!.matchId<e.matchId));return value;}
  private live(completedAt:number,now:number){return completedAt<=now&&now-completedAt<tidecallScorecardLifetimeMs;}
  save(partyId:string,matchId:string,completedAt:number,terminal:Game,seats:readonly Seat[]){
    const now=this.now();check(instant.safeParse(completedAt).success&&this.live(completedAt,now));
    const r=savedSchema.parse({kind:'saved',partyId,matchId,completedAt,...capture(terminal,seats)});
    const value=this.read(),previous=value.entries.find(e=>e.matchId===matchId);
    if(previous){check(isDeepStrictEqual(previous,r));return 'unchanged' as const;}
    value.entries=value.entries.filter(e=>now-e.completedAt<tidecallScorecardLifetimeMs);
    check(value.entries.length<64);value.entries.push(r);value.entries.sort((a,b)=>a.matchId<b.matchId?-1:1);
    this.snapshot.write(value);return 'saved' as const;
  }
  list(partyId:string,memberId:string){
    const now=this.now();
    return this.read().entries.flatMap(r=>r.kind==='saved'&&r.partyId===partyId&&this.live(r.completedAt,now)&&r.members.includes(memberId)
      ? [{matchId:r.matchId,completedAt:r.completedAt}] : [])
      .sort((a,b)=>b.completedAt-a.completedAt||a.matchId.localeCompare(b.matchId));
  }
  scorecard(partyId:string,matchId:string,memberId:string){
    const now=this.now(),r=this.read().entries.find(e=>e.matchId===matchId);
    if(r?.kind!=='saved'||r.partyId!==partyId||!this.live(r.completedAt,now))return null;
    const self=r.members.indexOf(memberId)+1;
    return self?{matchId:r.matchId,completedAt:r.completedAt,self,report:r.report}:null;
  }
  forget(matchId:string){
    const value=this.read(),index=value.entries.findIndex(e=>e.kind==='saved'&&e.matchId===matchId);
    if(index<0)return false;value.entries[index]={kind:'removed',matchId,completedAt:value.entries[index]!.completedAt};
    this.snapshot.write(value);return true;
  }
  prune(){
    const now=this.now(),value=this.read(),entries=value.entries.filter(r=>now-r.completedAt<tidecallScorecardLifetimeMs);
    const removed=value.entries.length-entries.length;
    if(removed)this.snapshot.write({version:1,entries});
    return removed;
  }
}
