import {canBuildLodge, placeSetupLodge, type LodgeSetup, type SetupSite} from '@opentaverns/hearthlands/setup';
import fixture from './hearthlands-fixture.json';

export type Atlas = Omit<LodgeSetup,'sites'> & {sites:(SetupSite & {x:number;y:number})[];regions:{id:number;terrain:string;sites:number[]}[]};
const actor='learner';
export const atlasSites=[0,14,24,39,50] as const;
export const createAtlas=():Atlas=>structuredClone(fixture);
export function buildAtlasLodge(world:Atlas,id:number):Atlas {
  if (!atlasSites.some(site=>site===id) || !canBuildLodge(world,actor,id,true)) throw Error('Unavailable lesson site.');
  const next=structuredClone(world);
  placeSetupLodge(next,actor,id);
  return next;
}
