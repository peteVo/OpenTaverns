export const commands = ['NORTH', 'EAST', 'SOUTH', 'WEST', 'WAIT'] as const;
export type Command = typeof commands[number];
export type Coord = { x: number; y: number };
export type StreetEdge = { id: string; a: number; b: number };
export type Depot = Coord & { id: string; name: string; icon: number };
export type City = { edges: StreetEdge[]; closed: StreetEdge[]; depots: Depot[]; garages: Coord[] };
export type Program = { commands: [Command, Command, Command]; priority: 0 | 1 | 2 | null };
export type Phase = 'PLANNING' | 'PROGRAM_REVEAL' | 'TICK_RESOLUTION' | 'ROUND_RESULTS' | 'MATCH_OVER';
export type Pacing = 'RELAXED' | 'STANDARD' | 'FAST';
export type Player = {
  id: string; name: string; connected: boolean; robot: string; seat: number; position: Coord;
  cargo: string | null; score: number; deliveries: number; scoredDistance: number; passes: number;
};
export type Contract = {
  id: string; pickup: string; destination: string; distance: number; value: number;
  status: 'AVAILABLE' | 'CARRIED' | 'DELIVERED'; carrier: string | null;
  createdTick: number; collectedTick: number | null; deliveredTick: number | null;
};
export type BlockReason = 'WAIT' | 'BOUNDARY' | 'CLOSED_ROAD' | 'ROADWORKS' | 'CONTEST' | 'PRIORITY_TIE' | 'SWAP' | 'OCCUPIED';
export type Movement = {
  player: string; from: Coord; intended: Coord; to: Coord; command: Command; moved: boolean;
  reason: BlockReason | null; priority: 'NONE' | 'SPENT' | 'WON' | 'TIED'; cycle: boolean;
};
export type ParcelEvent = { type: 'PICKUP' | 'DELIVERY'; player: string; contract: string; points: number };
export type TickRecord = {
  id: string; round: number; tick: number; roadworks: StreetEdge | null;
  movements: Movement[]; parcels: ParcelEvent[]; scores: Record<string, number>;
};
export type RoundRecord = { round: number; roadworks: StreetEdge | null; programs: Record<string, Program> };
export type LockAction = { type: 'LOCK_PROGRAM'; round: number; program: Program };
export type TimeoutAction = { type: 'TIMEOUT'; round: number; phase: Phase; tick: number };
export type Action = LockAction | TimeoutAction;
export type Game = {
  gameVersion: 1; seed: number; rng: number; serial: number; revision: number; planningRevision: number;
  pacing: Pacing; phase: Phase; round: number; tick: number; city: City; roadworks: StreetEdge | null;
  players: Player[]; contracts: Contract[]; programs: Record<string, Program>;
  rounds: RoundRecord[]; history: TickRecord[]; winners: string[];
  actionLog: { actor: string; action: Action }[];
};
export type View = Pick<Game, 'gameVersion' | 'revision' | 'planningRevision' | 'pacing' | 'phase' | 'round' | 'tick' | 'city' | 'roadworks' | 'players' | 'contracts' | 'rounds' | 'history' | 'winners'> & {
  maxRounds: number; locked: string[]; revealed: Record<string, Program> | null;
  self: { program: Program | null } | null;
};
