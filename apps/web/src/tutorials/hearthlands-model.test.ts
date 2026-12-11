import {describe,expect,it} from 'vitest';
import {applyAction, createGame, project} from '@opentaverns/hearthlands';
import {atlasSites,buildAtlasLodge,createAtlas} from './hearthlands-model';

const initial=()=>createGame(['learner','guide','friend'].map(id=>({id,name:id})),42);
describe('Hearthlands opening lesson',()=>{
  it('ships only the selected public setup inputs from the genuine synthetic board',()=>{
    const v=project(initial());
    expect(createAtlas()).toEqual({phase:v.phase,active:v.active,setupSite:v.setupSite,
      players:v.players.map(({id,lodgesLeft})=>({id,lodgesLeft})),
      sites:v.sites.map(({id,x,y,links})=>({id,x,y,links})),
      links:v.links.map(({id,a,b})=>({id,a,b})),regions:v.regions.map(({id,terrain,sites})=>({id,terrain,sites}))});
  });
  it.each(atlasSites)('matches the authoritative lodge move at site %i',site=>{
    const world=createAtlas();
    const actual=buildAtlasLodge(world,site);
    const expected=project(applyAction(initial(),'learner',{type:'SETUP_LODGE',site}));
    expect(actual.setupSite).toBe(expected.setupSite);
    expect(actual.sites).toEqual(expected.sites.map(({id,x,y,links,owner,structure})=>({id,x,y,links,owner,structure})));
    expect(actual.players).toEqual(expected.players.map(({id,lodgesLeft})=>({id,lodgesLeft})));
    expect(world).toEqual(createAtlas());
  });
  it('rejects unknown lesson sites and a second placement',()=>{
    const world=createAtlas();
    for(const id of [Infinity,-1,65,Number.NaN]) expect(()=>buildAtlasLodge(world,id)).toThrow();
    expect(()=>buildAtlasLodge(buildAtlasLodge(world,0),14)).toThrow();
    expect(world.setupSite).toBeNull();
  });
});
