import {
  applyAction, city, createGame, legalShadowMoves, project, type Transport, type View,
} from '@opentaverns/night-transit';

const learner = 'learner';
const guides = ['guide-one', 'guide-two'] as const;
const createLessonGame = () => createGame([
  { id: learner, name: 'Learner' },
  { id: guides[0], name: 'Guide 1' },
  { id: guides[1], name: 'Guide 2' },
], 42);

type Station = { id: number; name: string };
type Route = { to: number; name: string; transport: Transport };
type PublicClue = { step: number; transport: Transport | 'Unknown'; sighting: number | null };
type Feedback = 'invalid-route' | 'choose-route';
type State = {
  attempt: number;
  revision: number;
  draftVersion: number;
  phase: 'playing' | 'complete' | 'skipped';
  stagedRoute: Route | null;
  feedback: Feedback | null;
  actor: { station: Station; veilRemaining: number; doublesRemaining: number };
  publicClue: PublicClue | null;
};

export type NightTransitTutorialCommand =
  | { type: 'stage'; to: number; transport: Transport }
  | { type: 'undo' }
  | { type: 'confirm'; attempt: number; revision: number; draftVersion: number }
  | { type: 'retry' }
  | { type: 'skip' };

function stationDetails(id: number): Station {
  const match = city.stations.find(station => station.id === id);
  if (!match) throw new Error('Unknown lesson station.');
  return { id: match.id, name: match.name };
}

function shadowProjection(view: View): State['actor'] {
  if (view.self?.role !== 'SHADOW' || view.self.station === null) throw new Error('The learner must be the Shadow.');
  return { station: stationDetails(view.self.station), veilRemaining: view.resources.veil, doublesRemaining: view.resources.double };
}

function lessonRoutes(view: View): Route[] {
  return legalShadowMoves(shadowProjection(view).station.id, view.agents).map(({ to, transport }) => ({ to, transport, name: stationDetails(to).name }));
}

export function createNightTransitTutorial(attempt = 0): State {
  const view = project(createLessonGame(), learner);
  return {
    attempt, revision: view.revision, draftVersion: 0, phase: 'playing', stagedRoute: null, feedback: null,
    actor: shadowProjection(view), publicClue: null,
  };
}

export function nightTransitTutorialView(state: State) {
  const { actor, ...status } = state;
  const routes = state.phase === 'playing' ? lessonRoutes(project(createLessonGame(), learner)) : [];
  return {
    ...status, ...actor, routes,
    guidedRoute: routes.find(route => route.to === 44 && route.transport === 'Street') ?? null,
    canConfirm: state.phase === 'playing' && state.stagedRoute !== null,
  };
}

export function nightTransitTutorialReducer(state: State, command: NightTransitTutorialCommand): State {
  if (command.type === 'retry') return createNightTransitTutorial(state.attempt + 1);
  if (state.phase !== 'playing') return state;
  if (command.type === 'skip') return { ...state, phase: 'skipped', stagedRoute: null, feedback: null };
  if (command.type === 'undo') {
    if (!state.stagedRoute && state.feedback === null) return state;
    return { ...state, stagedRoute: null, draftVersion: state.draftVersion + 1, feedback: null };
  }
  if (command.type === 'stage') {
    const route = lessonRoutes(project(createLessonGame(), learner)).find(item => item.to === command.to && item.transport === command.transport);
    if (!route) {
      return { ...state, stagedRoute: null, feedback: 'invalid-route', draftVersion: state.draftVersion + (state.stagedRoute === null ? 0 : 1) };
    }
    if (state.stagedRoute?.to === route.to && state.stagedRoute.transport === route.transport) return state;
    return { ...state, stagedRoute: route, draftVersion: state.draftVersion + 1, feedback: null };
  }
  if (command.type !== 'confirm' || command.attempt !== state.attempt || command.revision !== state.revision || command.draftVersion !== state.draftVersion) return state;
  if (!state.stagedRoute) return { ...state, feedback: 'choose-route' };

  const initial = createLessonGame();
  if (state.revision !== initial.revision) return state;
  const { to, transport } = state.stagedRoute;
  const moved = applyAction(initial, learner, { type: 'SHADOW_MOVE', revision: initial.revision, move: { to, transport, veil: false } });
  // Trace only the public transport/sighting, not the Detective's full projection
  // or the learner's hidden destination. Their own position is shown separately.
  const event = project(moved, guides[0]).events.at(-1);
  const publicClue = event?.type === 'SHADOW' ? { step: event.step, transport: event.clue, sighting: event.sighting } : null;
  const actor = project(moved, learner);
  return { ...state, revision: actor.revision, phase: 'complete', actor: shadowProjection(actor), feedback: null, publicClue };
}
