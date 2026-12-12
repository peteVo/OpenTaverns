import { applyAction, project, type Game } from '@opentaverns/blackout';
import { createScenario } from '@opentaverns/blackout/scenarios';

const learner = 'learner';
type Choice = 'STABILIZE' | 'DIAGNOSE';
type State = { game: Game; attempt: number; version: number; choice: Choice | null; phase: 'playing' | 'sealed' | 'complete' | 'skipped'; hint: boolean };
type Command = { type: 'select'; choice: Choice } | { type: 'confirm' | 'resolve'; attempt: number; version: number; revision: number } | { type: 'skip' } | { type: 'retry' };
export function createBlackoutTutorial(attempt = 0): State {
  const seats = Array.from({length: 5}, (_, i) => ({id: i === 0 ? learner : 'guide-' + i, name: i === 0 ? 'Learner' : 'Guide ' + i}));
  const game = createScenario('SECRET_ACTION_OPERATOR', seats, 1);
  const own = project(game, learner);
  if (own.phase !== 'SECRET_ACTION' || own.self?.faction !== 'OPERATOR' || own.self.assignedOrder !== own.orders?.[0].id || own.self.lockedResponse !== null) throw Error('Unexpected Blackout lesson fixture.');
  return {game, attempt, version: 0, choice: null, phase: 'playing', hint: false};
}
export function blackoutTutorialView(s: State) {
  const own = project(s.game, learner), publicOrder = project(s.game).orders?.[0];
  if (!own.self || !publicOrder) throw Error('Missing learner or public order.');
  return { phase: s.phase, attempt: s.attempt, version: s.version, revision: own.revision, choice: s.choice, hint: s.hint,
    privateReceipt: own.self.lockedResponse, orderId: publicOrder.id, sealed: publicOrder.lockedPlayers.length, assigned: publicOrder.responders.length,
    outcome: publicOrder.progress === null || publicOrder.success === null ? null :
      {progress:publicOrder.progress, required:publicOrder.required, success:publicOrder.success} };
}
export function blackoutTutorialReducer(s: State, c: Command): State {
  if (c.type === 'retry') return createBlackoutTutorial(s.attempt + 1);
  if (c.type === 'resolve') {
    if (s.phase !== 'sealed' || c.attempt !== s.attempt || c.version !== s.version || c.revision !== s.game.revision) return s;
    const game = applyAction(s.game, '@system', {type:'TIMEOUT'});
    if (game.phase !== 'RESOLUTION') throw Error('Expected the practice order to resolve.');
    return {...s, game, phase:'complete'};
  }
  if (s.phase !== 'playing') return s;
  if (c.type === 'skip') return {...s, phase: 'skipped', choice: null, hint: false};
  if (c.type === 'select') {
    if (c.choice !== 'STABILIZE' && c.choice !== 'DIAGNOSE') return s;
    return {...s, choice: s.choice === c.choice ? null : c.choice, version: s.version + 1, hint: false};
  }
  if (c.attempt !== s.attempt || c.version !== s.version || c.revision !== s.game.revision || !s.choice) return s;
  if (s.choice !== 'STABILIZE') return {...s, hint: true}; // Legal in a match, but not the lesson's objective.
  const game = applyAction(s.game, learner, {type: 'LOCK_RESPONSE', response: s.choice});
  if (project(game, learner).self?.lockedResponse !== s.choice || game.phase !== 'SECRET_ACTION') throw Error('Missing private response receipt.');
  return {...s, game, phase: 'sealed', choice: null, hint: false};
}
