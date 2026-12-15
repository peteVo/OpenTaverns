import { expect,test } from 'vitest';
import { applyAction,createGame,materialFor,validateGame } from '@opentaverns/hearthlands';
import { emptyInventory,materials } from '@opentaverns/hearthlands/client';
import { atlasSites,atlasTrailChoices,buildAtlasLodge,buildAtlasTrail,createAtlas } from './hearthlands-model';
import { beginSecondPlacement,guideSetupChoice,learner,practiceProduction,secondLodge,secondSites,secondTrail,secondTrails } from './hearthlands-opening-model';

test.each(atlasSites)('remaining real setup turns match the engine after opening on Site %i',site=>{
  let actual=createGame([learner,'guide','friend'].map(id=>({id,name:id})),42);
  const old=buildAtlasLodge(createAtlas(),site);
  const link=atlasTrailChoices(old)[0]!;
  const atlas=buildAtlasTrail(old,link);
  const world=beginSecondPlacement(atlas);
  actual=applyAction(actual,learner,{type:'SETUP_LODGE',site});
  actual=applyAction(actual,learner,{type:'SETUP_TRAIL',link});
  expect(actual.players[0]!.inventory).toEqual(emptyInventory());
  const actors:string[]=[];
  while(actual.active!==learner){
    const who=actual.active,{site,trail}=guideSetupChoice(actual);
    actors.push(who);
    actual=applyAction(actual,who,{type:'SETUP_LODGE',site});
    actual=applyAction(actual,who,{type:'SETUP_TRAIL',link:trail});
  }
  expect(actors).toEqual(['guide','friend','friend','guide']);
  expect(world.setupIndex).toBe(5);
  expect(world.links).toEqual(actual.links);
  expect(world.regions.map(({id,value,terrain,sites})=>({id,value,terrain,sites}))).toEqual(actual.regions.map(({id,value,terrain,sites})=>({id,value,terrain,sites})));
  expect(world.sites).toEqual(actual.sites);
  for(const candidate of secondSites(world)){
    const built=secondLodge(world,candidate);
    const authoritative=applyAction(actual,learner,{type:'SETUP_LODGE',site:candidate});
    const expected=emptyInventory();
    for(const id of authoritative.sites[candidate]!.regions){
      const m=materialFor(authoritative.regions[id]!.terrain);
      if(m)expected[m]++;
    }
    for(const trail of secondTrails(built)){
      const completed=secondTrail(built,trail), result=applyAction(authoritative,learner,{type:'SETUP_TRAIL',link:trail});
      validateGame(result);
      expect(completed.phase).toBe('PRODUCTION_REQUIRED');
      expect(completed.turn).toBe(1);
      expect(completed.setupSite).toBeNull();
      expect(completed.sites).toEqual(result.sites);
      expect(completed.links).toEqual(result.links);
      expect(completed.supply).toEqual(result.supply);
      expect(completed.players.find(p=>p.id===learner)!.inventory).toEqual(expected);
      expect(completed.players.map(p=>p.inventory)).toEqual(result.players.map(p=>p.inventory));
      expect(()=>secondTrail(completed,trail)).toThrow();
      const before=structuredClone(completed);
      const draw=practiceProduction(completed);
      expect(draw.world.phase).toBe('MAIN_ACTION');
      expect(draw.world.turn).toBe(1);
      expect(completed).toEqual(before);
      const expectedGain=emptyInventory();
      for(const r of result.regions){
        const material=materialFor(r.terrain);
        if(material&&r.value===draw.value&&r.id!==result.rover){
          expectedGain[material]+=r.sites.filter(id=>result.sites[id]!.owner===learner).length;
        }
      }
      expect(draw.gained).toEqual(expectedGain);
      expect(Object.values(expectedGain).some(n=>n>0)).toBe(true);
      for(const m of materials){
        expect(draw.world.players[0]!.inventory[m]).toBe(expected[m]+expectedGain[m]);
        expect(draw.world.supply[m]+draw.world.players.reduce((sum,p)=>sum+p.inventory[m],0)).toBe(24);
      }
      expect(()=>practiceProduction(draw.world)).toThrow();
    }
  }
  expect(world.active).toBe(learner);
  expect(world.phase).toBe('SETUP_REVERSE');
  expect(()=>practiceProduction(world)).toThrow();
  expect(world.players[0]!.inventory).toEqual(emptyInventory());
});
