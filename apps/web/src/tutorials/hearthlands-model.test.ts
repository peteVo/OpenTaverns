import {describe,expect,it} from 'vitest';
import {applyAction, canBuildTrail, createGame, project} from '@opentaverns/hearthlands';
import {atlasCompletedTrail,atlasSites,atlasTrailChoices,buildAtlasLodge,buildAtlasTrail,createAtlas} from './hearthlands-model';

const initial=()=>createGame(['learner','guide','friend'].map(id=>({id,name:id})),42);
describe('Hearthlands opening lesson',()=>{
  it('ships only the selected public setup inputs from the genuine synthetic board',()=>{
    const v=project(initial());
    expect(createAtlas()).toEqual({phase:v.phase,active:v.active,setupSite:v.setupSite,
      players:v.players.map(({id,lodgesLeft,trailsLeft})=>({id,lodgesLeft,trailsLeft})),
      sites:v.sites.map(({id,x,y,links})=>({id,x,y,links})),
      links:v.links.map(({id,a,b})=>({id,a,b})),regions:v.regions.map(({id,terrain,sites,value})=>({id,terrain,sites,value}))});
  });
  it.each(atlasSites)('matches the authoritative lodge move at site %i',site=>{
    const world=createAtlas();
    const actual=buildAtlasLodge(world,site);
    const expected=project(applyAction(initial(),'learner',{type:'SETUP_LODGE',site}));
    expect(actual.setupSite).toBe(expected.setupSite);
    expect(actual.sites).toEqual(expected.sites.map(({id,x,y,links,owner,structure})=>({id,x,y,links,owner,structure})));
    expect(actual.players).toEqual(expected.players.map(({id,lodgesLeft,trailsLeft})=>({id,lodgesLeft,trailsLeft})));
    expect(world).toEqual(createAtlas());
  });
  it.each(atlasSites)('matches each authoritative connected trail from site %i',site=>{
    const model=buildAtlasLodge(createAtlas(),site);
    const game=applyAction(initial(),'learner',{type:'SETUP_LODGE',site});
    const snapshot=structuredClone(model);
    const choices=atlasTrailChoices(model);
    expect(choices).toHaveLength(game.sites[site]!.links.length);
    expect(choices).toEqual(game.sites[site]!.links.filter(id=>canBuildTrail(game,'learner',id,site)));
    expect(()=>buildAtlasTrail(model,game.links.find(l=>l.a!==site&&l.b!==site)!.id)).toThrow();
    for(const id of choices){
      const built=buildAtlasTrail(model,id),full=project(applyAction(game,'learner',{type:'SETUP_TRAIL',link:id}));
      expect(atlasCompletedTrail(built)).toBe(id);
      expect(built.links).toEqual(full.links.map(({id,a,b,owner})=>({id,a,b,owner})));
      expect(built.players).toEqual(full.players.map(({id,lodgesLeft,trailsLeft})=>({id,lodgesLeft,trailsLeft})));
      expect(full.active).toBe('guide');
      expect(()=>buildAtlasTrail(built,id)).toThrow();
    }
    expect(model).toEqual(snapshot);
  });
  it('rejects unknown lesson sites and a second placement',()=>{
    const world=createAtlas();
    for(const id of [Infinity,-1,65,Number.NaN]) expect(()=>buildAtlasLodge(world,id)).toThrow();
    expect(()=>buildAtlasLodge(buildAtlasLodge(world,0),14)).toThrow();
    expect(()=>buildAtlasTrail(world,0)).toThrow();
    expect(world.setupSite).toBeNull();
  });
});
