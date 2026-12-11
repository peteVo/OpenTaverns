import { isDeepStrictEqual } from 'node:util';
import { applyAction, createGame, maxReplaySteps, project, validateGame, type Action, type Game } from '@opentaverns/guildforge';

type Seat = { seatId: string; name: string; memberId: string | null };
type Binding = Readonly<{ matchId: string }>;
export type GuildforgeArchive = Readonly<{ matchId: string; completedAt: number; frames: number }>;
type Opening = { seed: number; seats: Seat[] };
const starts = new WeakMap<Binding, Opening>();
const archives = new WeakMap<GuildforgeArchive, Opening & { steps: Action[] }>();
const id = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
function need(ok:unknown): asserts ok { if (!ok) throw Error('Guildforge replay unavailable.'); }
const engineSeats = (seats: Seat[]) => seats.map(s => ({ id: s.seatId, name: s.name }));

/** Trusted room creation only. Freeze authorized original human members before the
 * first turn. A null (bot) seat can be replayed but grants nobody a private view.
 * Both handles are process-local. Do not supply membership from a later request. */
export function beginGuildforgeReplay(matchId: string, seats: readonly Seat[], seed: number) {
  need(id(matchId) && Array.isArray(seats) && seats.length>=2 && seats.length<=4);
  const humans = seats.filter(s => s.memberId!==null).map(s => s.memberId);
  need(humans.length>0 && new Set(humans).size===humans.length && seats.every(s =>
    id(s.seatId) && (s.memberId===null || id(s.memberId)) &&
    typeof s.name==='string' && s.name.length>=1 && s.name.length<=64));
  const copy = seats.map(({seatId,name,memberId})=>({seatId,name,memberId}));
  const game = createGame(engineSeats(copy),seed,{matchId});
  const binding: Binding = Object.freeze({matchId});
  starts.set(binding,{seed,seats:copy});
  return {game,binding};
}

function replay(opening: Opening, steps: Action[], frame: number) {
  let game=createGame(engineSeats(opening.seats),opening.seed);
  for(let i=0;i<frame;i++){
    const step=steps[i]!;
    need(game.active && step?.revision===game.revision);
    // Compare against a canonical *engine* intention, not a shape-asserted copy of
    // untrusted input. Hidden fields or extra client metadata never enter a frame.
    const action=project(game,game.active).self!.legal.find(a=>isDeepStrictEqual(a,step));
    need(action);game=applyAction(game,game.active,action);
  }
  return game;
}

export function captureGuildforgeArchive(binding: Binding, completedAt: number, terminal: Game): GuildforgeArchive {
  try {
    const opening=starts.get(binding),trace=terminal.replay;
    need(opening && Number.isSafeInteger(completedAt) && completedAt>=0 && terminal.phase==='GAME_OVER' &&
      trace?.version===1 && trace.matchId===binding.matchId && Array.isArray(trace.steps) &&
      trace.steps.length===terminal.revision && trace.steps.length>0 && trace.steps.length<=maxReplaySteps);
    validateGame(terminal);
    const steps=structuredClone(trace.steps);
    const final=replay(opening,steps,steps.length);
    // Historical presence cannot be reconstructed; every game-specific field,
    // including the *private* shuffled zones and generator state, must match.
    const compare=structuredClone(terminal);delete compare.replay;
    for(const p of compare.players)p.connected=true;
    need(isDeepStrictEqual(final,compare));
    const handle=Object.freeze({matchId:binding.matchId,completedAt,frames:steps.length});
    archives.set(handle,{...opening,steps});
    return handle;
  } catch {throw Error('Guildforge replay unavailable.');}
}

export function readGuildforgeArchive(h: GuildforgeArchive, memberId: string, frame: number, mode: 'public'|'viewer'='public') {
  const r=archives.get(h);
  if(!r||!id(memberId)||!Number.isInteger(frame)||frame<0||frame>r.steps.length||
      (mode!=='public'&&mode!=='viewer'))return null;
  const seat=r.seats.findIndex(s=>s.memberId===memberId);
  if(seat<0)return null;
  const game=replay(r,r.steps,frame),v=project(game,mode==='viewer'?r.seats[seat]!.seatId:null);
  const ordinal=(player:string)=>r.seats.findIndex(s=>s.seatId===player);
  return {matchId:h.matchId,completedAt:h.completedAt,frames:h.frames,frame,version:v.gameVersion,
    phase:v.phase,round:v.round,activeSeat:v.active===null?null:ordinal(v.active),winners:v.winners.map(ordinal),
    market:v.market,actions:v.actions,buys:v.buys,coins:v.coins,pending:v.pending,
    players:v.players.map(({name,handCount,deckCount,discardCount,played,score},i)=>({seat:i,name,handCount,deckCount,discardCount,played,score})),
    self:v.self?{seat,hand:v.self.hand}:null};
}
