import {canBuildLodge, canBuildTrail, placeSetupLodge, placeSetupTrail, type LodgeSetup, type TrailSetup, type SetupSite} from '@opentaverns/hearthlands/setup';
import fixture from './hearthlands-fixture.json';

export type Atlas = Omit<LodgeSetup & TrailSetup,'sites'|'players'> & {players:(LodgeSetup['players'][number]&TrailSetup['players'][number])[]} & {sites:(SetupSite & {x:number;y:number})[];regions:{id:number;terrain:string;sites:number[];value:number|null}[]};
const actor='learner';
export const atlasSites=[0,14,24,39,50] as const;
export const createAtlas=():Atlas=>structuredClone(fixture);
export function buildAtlasLodge(world:Atlas,id:number):Atlas {
  if (!atlasSites.some(site=>site===id) || !canBuildLodge(world,actor,id,true)) throw Error('Unavailable lesson site.');
  const next=structuredClone(world);
  placeSetupLodge(next,actor,id);
  return next;
}


export const atlasTrailChoices=(world:Atlas)=>{
  const lodge=world.setupSite;
  if(lodge===null)return [];
  return world.sites[lodge]!.links.filter(id=>canBuildTrail(world,actor,id,lodge));
};
export const atlasCompletedTrail=(world:Atlas)=>world.links.find(link=>link.owner===actor)?.id??null;
export function buildAtlasTrail(world:Atlas,id:number):Atlas {
  if(atlasCompletedTrail(world)!==null||!atlasTrailChoices(world).includes(id))throw Error('Unavailable lesson trail.');
  const next=structuredClone(world);
  placeSetupTrail(next,actor,id);
  return next;
}
