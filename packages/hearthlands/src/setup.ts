/** The public portion of Hearthlands needed for the real setup lodge move. */
export type SetupSite = {id:number; links:number[]; owner?:string; structure?:'Lodge'|'Hall'};
export type SetupLink = {id:number; a:number; b:number; owner?:string};
type MapState = {sites:SetupSite[]; links:SetupLink[]};
export type LodgeSetup = MapState & {
  phase:string;
  active:string;
  setupSite:number|null;
  players:{id:string; lodgesLeft:number}[];
};

export const site = <T extends SetupSite>(game:{sites:T[]}, id:number):T => {
  const value=game.sites[id];
  if (!value || value.id !== id) throw Error('That Site does not exist.');
  return value;
};
export const link = <T extends SetupLink>(game:{links:T[]}, id:number):T => {
  const value=game.links[id];
  if (!value || value.id !== id) throw Error('That Link does not exist.');
  return value;
};
export const neighbor = (value:SetupLink, id:number) => value.a === id ? value.b : value.a;

export function canBuildLodge(game: MapState, id: string, siteId: number, setup = false): boolean {
  const s = game.sites[siteId];
  if (!s || s.owner || s.structure || s.links.map(i=>site(game,neighbor(link(game,i),s.id))).some(n=>n.owner)) return false;
  if (setup) return true;
  return s.links.some(i => game.links[i]!.owner === id);
}

/** Shared with authoritative applyAction. Mutates only after all checks;
 * callers own the clone. Logs and other phases remain in the full engine. */
export function placeSetupLodge(game: LodgeSetup, actor: string, siteId: number): void {
  if (game.phase === 'GAME_OVER') throw Error('The match has ended.');
  const p = game.players.find(member=>member.id===actor);
  if (!p) throw Error('You are not seated at this table.');
  if (game.phase !== 'SETUP_FORWARD' && game.phase !== 'SETUP_REVERSE') throw Error('That action is unavailable in the current phase.');
  if (game.active !== actor) throw Error('Wait for your turn.');
  if (game.setupSite !== null) throw Error('Place your connected Trail next.');
  if (!p.lodgesLeft || !canBuildLodge(game,actor,siteId,true)) throw Error('Choose an open Site with no neighboring Lodge.');
  const s = site(game,siteId);
  s.owner = actor;
  s.structure = 'Lodge';
  p.lodgesLeft--;
  game.setupSite = s.id;
}


export type TrailSetup = MapState & Pick<LodgeSetup,'phase'|'active'|'setupSite'> & {players:{id:string;trailsLeft:number}[]};

export function canBuildTrail(game: MapState, id: string, linkId: number, setupSite?: number): boolean {
  const l = game.links[linkId]; if (!l || l.owner) return false;
  if (setupSite !== undefined) return l.a === setupSite || l.b === setupSite;
  return [l.a, l.b].some(sid => { const s = game.sites[sid]!; return s.owner === id || (!s.owner && s.links.some(i => game.links[i]!.owner === id)); });
}

/** Place the connected piece. The full engine owns events, setup turn order,
 * reverse-placement resource grants, achievements and the action log. */
export function placeSetupTrail(game: TrailSetup, actor: string, linkId: number): number {
  if (game.phase === 'GAME_OVER') throw Error('The match has ended.');
  const p = game.players.find(member=>member.id===actor);
  if (!p) throw Error('You are not seated at this table.');
  if (game.phase !== 'SETUP_FORWARD' && game.phase !== 'SETUP_REVERSE') throw Error('That action is unavailable in the current phase.');
  if (game.active !== actor) throw Error('Wait for your turn.');
  if (game.setupSite === null) throw Error('Place your Lodge first.');
  if (!p.trailsLeft || !canBuildTrail(game,actor,linkId,game.setupSite)) throw Error('Choose an open Link connected to your new Lodge.');
  link(game,linkId).owner=actor;
  p.trailsLeft--;
  return game.setupSite;
}
