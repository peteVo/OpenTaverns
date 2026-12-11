export type Effect={draw?:number;actions?:number;coins?:number;buys?:number;choice?:'barter'|'grant'};
type Spec={name:string;cost:number;kind:'currency'|'commission'|'guild';value?:number;renown?:number;effect?:Effect};
export const cards={
  rivet:{name:'Rivet',cost:0,kind:'currency',value:1}, ribbon:{name:'Trade Ribbon',cost:3,kind:'currency',value:2}, prism:{name:'Mint Prism',cost:6,kind:'currency',value:3},
  seal:{name:'Bench Seal',cost:2,kind:'commission',renown:1}, charter:{name:'Quay Charter',cost:5,kind:'commission',renown:3}, beacon:{name:'Beacon Commission',cost:8,kind:'commission',renown:6},
  shuttle:{name:'Lantern Shuttle',cost:3,kind:'guild',effect:{draw:1,actions:1,coins:1}},
  kiln:{name:'Cloud Kiln',cost:4,kind:'guild',effect:{coins:3}},
  ledger:{name:'Saffron Ledger',cost:4,kind:'guild',effect:{draw:3}},
  pulley:{name:'Pearl Pulley',cost:3,kind:'guild',effect:{actions:2,coins:1}},
  tray:{name:'Courier Tray',cost:3,kind:'guild',effect:{buys:1,coins:2}},
  bobbin:{name:'Gleam Bobbin',cost:4,kind:'guild',effect:{draw:2,actions:1}},
  stencil:{name:'Parcel Stencil',cost:4,kind:'guild',effect:{draw:1,choice:'grant'}},
  arch:{name:'Bourse Arch',cost:5,kind:'guild',effect:{actions:1,buys:1,coins:2}},
  clasp:{name:'Copper Clasp',cost:2,kind:'guild',effect:{actions:1,choice:'barter'}},
  vat:{name:'Violet Vat',cost:4,kind:'guild',effect:{draw:2,choice:'barter'}},
  sail:{name:'Folded Sail',cost:5,kind:'guild',effect:{draw:2,actions:2}},
  dial:{name:'Harbor Dial',cost:5,kind:'guild',renown:1,effect:{draw:1,coins:2}},
} as const satisfies Record<string,Spec>;
export type Card=keyof typeof cards;
export const cardIds=Object.keys(cards) as Card[];
export const spec=(card:Card):Spec=>cards[card];
export const initialStock=(card:Card,n:number)=>spec(card).kind==='currency'?40:spec(card).kind==='commission'?4*n:10;
