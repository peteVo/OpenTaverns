import { applyAction, project, type Game } from '@opentaverns/werewolf';
import { createScenario } from '@opentaverns/werewolf/scenarios';

const learner = 'learner';
const seats = ['Ari', 'Bela', 'Cato', 'Dara', 'Emil', 'Fia', 'Gio', 'Hana'].map((name, i) => ({ id: i ? 'guide-' + (i + 1) : learner, name }));
type State = { game: Game; attempt: number; version: number; target: string | null; phase: 'playing' | 'complete' | 'skipped' };
type Command = { type: 'stage'; target: string } | { type: 'confirm'; attempt: number; version: number } | { type: 'skip' | 'retry' };
export function createWerewolfTutorial(attempt = 0): State {
  const game = createScenario('SEER_DISCOVERY', seats, 42);
  if (project(game, learner).self?.prompt?.kind !== 'SEER') throw new Error('Expected Seer fixture');
  return { game, attempt, version: 0, target: null, phase: 'playing' };
}
export function werewolfTutorialView(s: State) {
  const local = project(s.game, learner).self;
  const village = project(s.game, null);
  const note = s.phase === 'complete' ? local?.knowledge.find(k => k.player === s.target) : null;
  return { phase: s.phase, attempt: s.attempt, version: s.version, selected: s.target,
    publicNight: village.phase === 'NIGHT', day: village.day,
    targets: s.phase !== 'playing' ? [] : village.players.filter(p => local?.prompt?.targets.includes(p.id)).map(({ id, name }) => ({ id, name })),
    note: note ? { day: note.day, name: village.players.find(p => p.id === note.player)!.name, role: note.role } : null };
}
export function werewolfTutorialReducer(s: State, cmd: Command): State {
  if (cmd.type === 'retry') return createWerewolfTutorial(s.attempt + 1);
  if (s.phase !== 'playing') return s;
  if (cmd.type === 'skip') return { ...s, phase: 'skipped', target: null };
  const prompt = project(s.game, learner).self?.prompt;
  if (prompt?.kind !== 'SEER' || prompt.locked) return s;
  if (cmd.type === 'stage') return prompt.targets.includes(cmd.target) ? { ...s, target: s.target === cmd.target ? null : cmd.target, version: s.version + 1 } : s;
  if (cmd.type !== 'confirm' || cmd.attempt !== s.attempt || cmd.version !== s.version || !s.target || !prompt.targets.includes(s.target)) return s;
  const locked = applyAction(s.game, learner, { type: 'SEER_CHOICE', window: prompt.window, target: s.target });
  const game = applyAction(locked, '@system', { type: 'TIMEOUT' });
  if (!project(game, learner).self?.knowledge.some(k => k.player === s.target)) throw new Error('Expected learner discovery');
  return { ...s, phase: 'complete', game };
}
