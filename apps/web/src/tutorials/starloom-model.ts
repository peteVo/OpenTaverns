import { applyAction, createGame, previewDraft, project, tracks, type Game, type Track } from '@opentaverns/starloom';

const learner = 'learner';
const seats = [{ id: learner, name: 'Learner' }, { id: 'guide', name: 'Guide' }];
type Focus = -1 | 0 | 1;
type Phase = 'playing' | 'complete' | 'skipped';
type Feedback = 'choose-die' | 'invalid-die' | 'invalid-track' | 'invalid-focus' | 'earn-two-insight';
type TutorialState = {
  game: Game;
  attempt: number;
  draftVersion: number;
  phase: Phase;
  die: string | null;
  track: Track;
  focus: Focus;
  feedback: Feedback | null;
  earnedInsight: number;
};

export type StarloomTutorialCommand =
  | { type: 'select-die'; die: string }
  | { type: 'select-track'; track: Track }
  | { type: 'select-focus'; focus: Focus }
  | { type: 'confirm'; attempt: number; revision: number; draftVersion: number }
  | { type: 'retry' }
  | { type: 'skip' };

export function createStarloomTutorial(attempt = 0): TutorialState {
  // Seed 7 naturally opens the learner's round-one DICE_MARKET situation, with
  // a value-4 opening die. No server development fixture or live room is used.
  return {
    game: createGame(seats, 7), attempt, draftVersion: 0, phase: 'playing',
    die: null, track: 'Observation', focus: 0, feedback: null, earnedInsight: 0,
  };
}

function draftPreview(state: TutorialState) {
  return state.phase === 'playing' && state.die
    ? previewDraft(project(state.game), learner, state.die, state.track, state.focus)
    : null;
}

function validFocus(state: TutorialState, focus: Focus) {
  const die = state.game.dice.find(d => d.id === state.die && d.status === 'AVAILABLE');
  if (!die) return focus === 0;
  const value = die.value + focus;
  return [-1, 0, 1].includes(focus) && value >= 1 && value <= 6 && (focus === 0 || state.game.players[0]!.focus > 0);
}

export function starloomTutorialView(state: TutorialState) {
  const game = project(state.game);
  const own = game.players[0]!;
  const preview = draftPreview(state);
  return {
    attempt: state.attempt, revision: game.revision, draftVersion: state.draftVersion,
    phase: state.phase, feedback: state.feedback,
    dice: game.dice.map(({ id, color, value, status }) => ({ id, color, value, available: status === 'AVAILABLE' })),
    selectedDie: state.die, selectedTrack: state.track, selectedFocus: state.focus,
    focusRemaining: own.focus, resources: own.resources, earnedInsight: state.earnedInsight,
    legalFocus: ([-1, 0, 1] as const).filter(n => state.phase === 'playing' && validFocus(state, n)),
    preview: preview ? { adjustedValue: preview.value, output: preview.total } : null,
    canConfirm: preview !== null,
  };
}

export function starloomTutorialReducer(state: TutorialState, command: StarloomTutorialCommand): TutorialState {
  if (command.type === 'retry') return createStarloomTutorial(state.attempt + 1);
  if (state.phase !== 'playing') return state;
  if (command.type === 'skip') return { ...state, phase: 'skipped', die: null, focus: 0, feedback: null };

  if (command.type === 'select-die') {
    if (!state.game.dice.some(d => d.id === command.die && d.status === 'AVAILABLE')) return { ...state, feedback: 'invalid-die' };
    if (command.die === state.die) return state;
    return { ...state, die: command.die, focus: 0, draftVersion: state.draftVersion + 1, feedback: null };
  }
  if (command.type === 'select-track') {
    if (!tracks.includes(command.track)) return { ...state, feedback: 'invalid-track' };
    if (command.track === state.track) return state;
    return { ...state, track: command.track, draftVersion: state.draftVersion + 1, feedback: null };
  }
  if (command.type === 'select-focus') {
    if (!validFocus(state, command.focus)) return { ...state, feedback: 'invalid-focus' };
    if (command.focus === state.focus) return state;
    return { ...state, focus: command.focus, draftVersion: state.draftVersion + 1, feedback: null };
  }

  if (command.attempt !== state.attempt || command.revision !== state.game.revision || command.draftVersion !== state.draftVersion) return state;
  if (!state.die) return { ...state, feedback: 'choose-die' };
  const draft = applyAction(state.game, learner, {
    type: 'DRAFT_DIE', round: state.game.round, revision: state.game.revision,
    die: state.die, track: state.track, focus: state.focus,
  });
  const earnedInsight = draft.players[0]!.resources.insight - state.game.players[0]!.resources.insight;
  if (earnedInsight < 2) return { ...state, feedback: 'earn-two-insight' };
  return { ...state, game: draft, phase: 'complete', feedback: null, earnedInsight };
}
