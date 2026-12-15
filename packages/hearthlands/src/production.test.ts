import {expect, test} from 'vitest';
import {emptyInventory} from './client.js';
import {distributeProduction} from './production.js';

test('production honors the drawn value, Rover, Hall quantity, and remaining supply',()=>{
 const state={
  regions:[
   {id:0,value:5,terrain:'Woodlands' as const,sites:[0,1]},
   {id:1,value:5,terrain:'Highlands' as const,sites:[1]},
   {id:2,value:2,terrain:'Farmland' as const,sites:[0]},
   {id:3,value:5,terrain:'Meadows' as const,sites:[2]},
  ],
  sites:[{owner:'a',structure:'Hall' as const},{owner:'b',structure:'Lodge' as const},{}],
  players:[{id:'a',inventory:emptyInventory()},{id:'b',inventory:emptyInventory()}],
  rover:1,
  supply:{Timber:2,Stone:24,Provisions:24,Textiles:24,Metal:24},
 };
 expect(()=>distributeProduction(state,10)).toThrow();
 distributeProduction(state,5);
 expect(state.players[0]!.inventory).toEqual({...emptyInventory(),Timber:2});
 expect(state.players[1]!.inventory).toEqual(emptyInventory());
 expect(state.supply).toEqual({Timber:0,Stone:24,Provisions:24,Textiles:24,Metal:24});
});
