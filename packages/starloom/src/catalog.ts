import type { DiscoveryType, Instrument, InstrumentDefinition, InstrumentType, Resources, Track, Trigger } from './types.js';
export const output = (insight=0,energy=0,prestige=0):Resources => ({insight,energy,prestige});
const instrument = (name:string,home:Track,energy:number,insight:number,trigger:Trigger,effect:Resources,linked=false):InstrumentDefinition => ({name,home,cost:{energy,insight},trigger,effect,linked});
export const instruments:Record<InstrumentType,InstrumentDefinition> = {
 'prism-array':instrument('Prism Array','Observation',2,0,'HIGH',output(2)),
 'azure-filter':instrument('Azure Filter','Observation',1,1,'Azure',output(1,0,1)),
 'spectral-ledger':instrument('Spectral Ledger','Observation',0,3,'ODD',output(0,0,2)),
 'comet-lens':instrument('Comet Lens','Observation',2,1,'Teal',output(1,1)),
 'dynamo-coil':instrument('Dynamo Coil','Research',0,2,'HIGH',output(0,2)),
 'amber-capacitor':instrument('Amber Capacitor','Research',1,1,'Amber',output(0,1,1)),
 'midnight-reactor':instrument('Midnight Reactor','Research',1,2,'EVEN',output(0,0,2)),
 'orbit-mill':instrument('Orbit Mill','Research',2,1,'Teal',output(1,1)),
 'signal-booster':instrument('Signal Booster','Transmission',2,1,'HIGH',output(0,0,2)),
 'violet-relay':instrument('Violet Relay','Transmission',2,0,'Violet',output(1,0,1)),
 'pulse-router':instrument('Pulse Router','Transmission',1,2,'ODD',output(0,1,1)),
 'longwave-beacon':instrument('Longwave Beacon','Transmission',1,2,'LOW',output(0,0,2)),
 'echo-chamber':instrument('Echo Chamber','Observation',2,2,'RES_ENERGY',output(1),true),
 'orbit-clock':instrument('Orbit Clock','Research',2,2,'OBS_INSIGHT',output(0,1),true),
 'broadcast-lattice':instrument('Broadcast Lattice','Transmission',3,1,'OBS_INSIGHT',output(0,0,1),true),
 'meridian-beacon':instrument('Meridian Beacon','Transmission',2,2,'RES_ENERGY',output(0,0,1),true)
};
export const instrumentTypes = Object.keys(instruments) as InstrumentType[];
export const createDeck = ():Instrument[] => instrumentTypes.flatMap((type,i)=>Array.from({length:3},(_,copy)=>({id:`${type}-${copy+1}`,type,order:i*3+copy+1})));
export const discoveries:Record<DiscoveryType,{name:string;points:number;target:number;description:string}> = {
 threefold:{name:'Threefold Observatory',points:5,target:3,description:'Activate all three tracks.'},
 balanced:{name:'Balanced Array',points:7,target:3,description:'Install an instrument in each track.'},
 'twin-lenses':{name:'Twin Lenses',points:5,target:2,description:'Install two Observation instruments.'},
 'deep-scan':{name:'Deep Scan',points:8,target:5,description:'Generate 5 Insight in one activation.'},
 'power-surge':{name:'Power Surge',points:8,target:5,description:'Generate 5 Energy in one activation.'},
 'clear-signal':{name:'Clear Signal',points:8,target:5,description:'Generate 5 Prestige in one activation.'},
 spectrum:{name:'Spectrum Atlas',points:6,target:4,description:'Draft all four colors.'},
 resonance:{name:'Resonance',points:7,target:3,description:'Trigger three distinct instrument instances in one round.'},
 grand:{name:'Grand Observatory',points:7,target:4,description:'Install four instruments.'}
};
export const discoveryTypes = Object.keys(discoveries) as DiscoveryType[];
