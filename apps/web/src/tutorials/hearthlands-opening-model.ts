import { emptyInventory,materialFor,startingSupply,materials,type Terrain } from '@opentaverns/hearthlands/client';
import { canBuildLodge,canBuildTrail,completeSetupTrail,openingOrder,placeSetupLodge,type OpeningState } from '@opentaverns/hearthlands/setup';
import { distributeProduction } from '@opentaverns/hearthlands/production';
import { atlasCompletedTrail,createAtlas,type Atlas } from './hearthlands-model';

export const learner='learner';
export type Opening=Omit<OpeningState,'players'|'sites'|'regions'>&{
  players:(OpeningState['players'][number]&{lodgesLeft:number})[];
  sites:(OpeningState['sites'][number]&{x:number;y:number})[];
  regions:(OpeningState['regions'][number]&{sites:number[];value:number|null})[];
  rover:number;
};
export const createOpening=():Opening=>{
  const atlas=createAtlas();
  return {...atlas,
    sites:atlas.sites.map(s=>({...s,regions:atlas.regions.filter(r=>r.sites.includes(s.id)).map(r=>r.id)})),
    regions:atlas.regions.map(r=>({...r,terrain:r.terrain as Terrain})),
    players:atlas.players.map(p=>({...p,inventory:emptyInventory()})),
    rover:atlas.regions.find(r=>r.terrain==='Badlands')!.id,
    supply:startingSupply(atlas.players.length),setupIndex:0,setupOrder:openingOrder(atlas.players),turn:0,
  };
};
export const yieldsAt=(world:Opening,id:number)=>world.sites[id]!.regions.flatMap(r=>{
  const material=materialFor(world.regions[r]!.terrain);
  return material?[material]:[];
});
const score=(world:Opening,id:number)=>new Set(yieldsAt(world,id)).size*10+yieldsAt(world,id).length;
const orderedSites=(world:Opening)=>world.sites.filter(s=>canBuildLodge(world,world.active,s.id,true)&&
  s.links.some(id=>!world.links[id]!.owner)).map(s=>s.id).sort((a,b)=>score(world,b)-score(world,a)||a-b);

export function secondSites(world:Opening){
  if(world.phase!=='SETUP_REVERSE'||world.active!==learner||world.setupSite!==null)return [];
  // Prefer geographically distinct resource combinations for the lesson.
  const seen=new Set<string>(), choices:number[]=[];
  for(const id of orderedSites(world)){
    const label=yieldsAt(world,id).sort().join(' ');
    if(!seen.has(label)){seen.add(label);choices.push(id);}
    if(choices.length===5)break;
  }
  return choices;
}
export function guideSetupChoice(world:Opening){
  const site=orderedSites(world)[0];
  if(site===undefined)throw Error('No guide Site.');
  const trail=world.sites[site]!.links.find(id=>canBuildTrail(world,world.active,id,site));
  if(trail===undefined)throw Error('No guide Link.');
  return {site,trail};
}

export function beginSecondPlacement(previous:Atlas):Opening{
  const firstSite=previous.setupSite, firstTrail=atlasCompletedTrail(previous);
  if(firstSite===null||firstTrail===null)throw Error('Finish the first Trail before continuing.');
  const world=createOpening();
  placeSetupLodge(world,learner,firstSite);
  completeSetupTrail(world,learner,firstTrail);
  // Four legal guide placements teach the three-seat snake order. Their
  // choices are based solely on public geography and the visible pieces.
  for(let n=0;n<4&&world.active!==learner;n++){
    const actor=world.active, {site,trail}=guideSetupChoice(world);
    placeSetupLodge(world,actor,site);
    completeSetupTrail(world,actor,trail);
  }
  if(world.phase!=='SETUP_REVERSE'||world.active!==learner)throw Error('Opening sequence mismatch.');
  return world;
}
export function secondLodge(world:Opening,id:number):Opening{
  if(!secondSites(world).includes(id))throw Error('Choose a marked Site.');
  const next=structuredClone(world);
  placeSetupLodge(next,learner,id);
  return next;
}
export const secondTrails=(world:Opening)=>world.setupSite===null?[]:
  world.sites[world.setupSite]!.links.filter(id=>canBuildTrail(world,learner,id,world.setupSite!));
export function secondTrail(world:Opening,id:number):Opening{
  if(!secondTrails(world).includes(id))throw Error('Choose a connected Link.');
  const next=structuredClone(world);
  completeSetupTrail(next,learner,id);
  return next;
}

// This is a declared, deterministic teaching draw, not the live random stream.
export function practiceProduction(world:Opening){
  if(world.phase!=='PRODUCTION_REQUIRED'||world.active!==learner)throw Error('Finish setup before drawing production.');
  const value=world.regions.find(r=>r.value!==null&&r.id!==world.rover&&r.sites.some(id=>world.sites[id]!.owner===learner))?.value;
  if(value==null)throw Error('No practice production region.');
  const next=structuredClone(world);
  const own=(state:Opening)=>state.players.find(p=>p.id===learner)!.inventory;
  distributeProduction(next,value);
  next.phase='MAIN_ACTION';
  const gained=emptyInventory();
  for(const material of materials)gained[material]=own(next)[material]-own(world)[material];
  return {world:next,value,gained};
}
