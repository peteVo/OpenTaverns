export const colors = ['Azure','Violet','Amber','Teal'] as const;
export const tracks = ['Observation','Research','Transmission'] as const;
export type Color = typeof colors[number];
export type Track = typeof tracks[number];
export type Resources = { insight:number; energy:number; prestige:number };
export type Trigger = 'HIGH'|'LOW'|'ODD'|'EVEN'|'Azure'|'Violet'|'Amber'|'Teal'|'OBS_INSIGHT'|'RES_ENERGY';
export type InstrumentDefinition = { name:string; home:Track; cost:{energy:number;insight:number}; trigger:Trigger; effect:Resources; linked:boolean };
export type InstrumentType = 'prism-array'|'azure-filter'|'spectral-ledger'|'comet-lens'|'dynamo-coil'|'amber-capacitor'|'midnight-reactor'|'orbit-mill'|'signal-booster'|'violet-relay'|'pulse-router'|'longwave-beacon'|'echo-chamber'|'orbit-clock'|'broadcast-lattice'|'meridian-beacon';
export type Instrument = { id:string; type:InstrumentType; order:number };
export type Die = { id:string; color:Color; value:number; round:number; status:'AVAILABLE'|'CLAIMED'|'DISCARDED'; owner:string|null };
export type Player = { id:string; name:string; seat:number; connected:boolean; resources:Resources; focus:number; instruments:Instrument[] };
export type Activation = { die:Die; value:number; track:Track; focus:-1|0|1; primary:Resources; linked:Resources; total:Resources; steps:{ stage:'BASE'|'PRIMARY'|'LINKED'; instrument:Instrument|null; output:Resources }[]; triggered:string[] };
export type DiscoveryType = 'threefold'|'balanced'|'twin-lenses'|'deep-scan'|'power-surge'|'clear-signal'|'spectrum'|'resonance'|'grand';
export type Discovery = { type:DiscoveryType; claimant:string|null; revision:number|null };
export type Phase = 'DICE_DRAFT'|'INSTRUMENT_PURCHASE'|'ROUND_RESULTS'|'GAME_OVER';
export type DraftAction = { type:'DRAFT_DIE'; round:number; revision:number; die:string; track:Track; focus:-1|0|1 };
export type BuyAction = { type:'BUY_INSTRUMENT'; round:number; revision:number; instrument:string };
export type PassAction = { type:'PASS_PURCHASE'; round:number; revision:number };
export type TimeoutAction = { type:'TIMEOUT'; round:number; revision:number; phase:Phase };
export type Action = DraftAction|BuyAction|PassAction|TimeoutAction;
export type Event = { revision:number; round:number; actor:string; automatic:boolean; claims:DiscoveryType[] } & (
  { type:'ROUND_START'; dice:Die[]; draftOrder:string[]; purchaseOrder:string[] } |
  { type:'DRAFT'; activation:Activation } |
  { type:'BUY'; instrument:Instrument } |
  { type:'PASS' }
);
export type RoundRecord = { round:number; dice:Die[]; scores:Record<string,number> };
export type Game = { gameVersion:1; seed:number; rng:number; revision:number; phase:Phase; round:number; startingSeat:number; active:string|null; draftOrder:string[]; draftIndex:number; purchaseOrder:string[]; purchaseIndex:number; dice:Die[]; market:Instrument[]; deck:Instrument[]; players:Player[]; discoveries:Discovery[]; history:Event[]; rounds:RoundRecord[]; winners:string[]; actionLog:{actor:string;action:Action}[] };
export type View = Omit<Game,'seed'|'rng'|'deck'|'actionLog'> & { remainingDeck:number; maxRounds:number };
