import {materialFor,type Inventory,type Terrain} from './client.js';
import {grantFromSupply} from './setup.js';

type ProductionState = {
  regions:readonly {id:number;value:number|null;terrain:Terrain;sites:readonly number[]}[];
  sites:readonly {owner?:string;structure?:'Lodge'|'Hall'}[];
  players:readonly {id:string;inventory:Inventory}[];
  rover:number;
  supply:Inventory;
};

/** Distribute a previously drawn number. The live engine retains ownership of
 * randomness, valid turn/phase checks, the Rover draw and public events. */
export function distributeProduction(state:ProductionState,value:number):void {
  if(!Number.isInteger(value)||value<1||value>9)throw Error('Invalid production number.');
  for(const region of state.regions){
    if(region.id===state.rover||region.value!==value)continue;
    const material=materialFor(region.terrain);
    if(!material)continue;
    for(const id of region.sites){
      const site=state.sites[id]!;
      if(!site.owner)continue;
      const owner=state.players.find(p=>p.id===site.owner);
      if(!owner)throw Error('You are not seated at this table.');
      grantFromSupply(state,owner,material,site.structure==='Hall'?2:1);
    }
  }
}
