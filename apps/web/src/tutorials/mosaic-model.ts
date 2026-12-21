import {
  applyAction, calculateScore, createGame, fallbackAction, getLegalPlacementCells,
  previewPlacement, project, type Game, type Placement,
} from '@opentaverns/mosaic';
import { nextBotAction } from '@opentaverns/mosaic/simulate';
import type { BotDifficulty } from './PracticeDifficultyBar';

const learner = 'learner';
const guide = 'guide';
const lessonSeed = 5;

type Feedback = 'choose-palette' | 'invalid-cell' | 'place-two' | 'match-families';
type Phase = 'playing' | 'complete' | 'skipped';
type TutorialState = {
  mode: 'lesson' | 'practice';
  difficulty: BotDifficulty;
  game: Game;
  attempt: number;
  draftVersion: number;
  phase: Phase;
  offerId: string | null;
  placements: Placement[];
  feedback: Feedback | null;
};

export type MosaicTutorialCommand =
  | { type: 'select'; offerId: string }
  | { type: 'place'; cell: number }
  | { type: 'undo' }
  | { type: 'difficulty'; difficulty: BotDifficulty }
  | { type: 'confirm'; attempt: number; revision: number; draftVersion: number }
  | { type: 'retry' }
  | { type: 'skip' };

export function createMosaicTutorial(attempt = 0, mode: TutorialState['mode'] = 'lesson', difficulty: BotDifficulty = 'standard'): TutorialState {
  const game = createGame([{ id: learner, name: 'Learner' }, { id: guide, name: 'Guide' }], lessonSeed);
  return { game, mode, difficulty, attempt, draftVersion: 0, phase: 'playing', offerId: null, placements: [], feedback: null };
}

export function mosaicTutorialView(state: TutorialState) {
  const game = project(state.game);
  const learnerView = game.players[0]!;
  const guideView = game.players[1]!;
  const offer = game.market.find(p => p?.id === state.offerId);
  const preview = offer ? previewPlacement(learnerView.board, offer, state.placements) : learnerView.board;
  const score = calculateScore(preview, game.commissions);
  const canPlace = state.phase === 'playing' && offer && state.placements.length < 2;
  return {
    attempt: state.attempt,
    revision: game.revision,
    draftVersion: state.draftVersion,
    phase: state.phase,
    feedback: state.feedback,
    market: game.market,
    selectedOfferId: state.offerId,
    board: learnerView.board,
    preview,
    placements: state.placements,
    legalCells: canPlace ? getLegalPlacementCells(preview) : [],
    canConfirm: state.phase === 'playing' && state.placements.length === 2,
    connectionPoints: score.connections,
    guideBoard: guideView.board,
    round: game.round, total: score.total, guideTotal: guideView.score.total,
    commissions: game.commissions,
    standings: game.standings.map(({player,total,winner}) => ({player,total,winner})),
    guideTurns: guideView.turns,
  };
}

export function mosaicTutorialReducer(state: TutorialState, command: MosaicTutorialCommand): TutorialState {
  if (command.type === 'difficulty') return { ...state, difficulty: command.difficulty };
  if (command.type === 'retry') return createMosaicTutorial(state.attempt + 1, state.mode, state.difficulty);
  if (state.phase !== 'playing') return state;
  if (command.type === 'skip') return { ...state, phase: 'skipped', offerId: null, placements: [], feedback: null };
  if (command.type === 'select') {
    if (!state.game.market.some(p => p?.id === command.offerId)) return state;
    if (state.offerId === command.offerId) return state;
    return { ...state, draftVersion: state.draftVersion + 1, offerId: command.offerId, placements: [], feedback: null };
  }
  if (command.type === 'undo') {
    if (!state.placements.length) return state;
    return { ...state, draftVersion: state.draftVersion + 1, placements: state.placements.slice(0, -1), feedback: null };
  }

  const offer = state.game.market.find(p => p?.id === state.offerId);
  const board = state.game.players[0]!.board;

  if (command.type === 'place') {
    if (!offer) return { ...state, feedback: 'choose-palette' };
    if (state.placements.length >= 2) return state;
    if (!Number.isInteger(command.cell) || command.cell < 0 || command.cell >= board.length) {
      return { ...state, feedback: 'invalid-cell' };
    }
    const tile = offer.tiles[state.placements.length]!;
    const placements = [...state.placements, {
      tile: tile.id, row: Math.floor(command.cell / 5), col: command.cell % 5,
    }];
    const staged = previewPlacement(board, offer, state.placements);
    if (!getLegalPlacementCells(staged).includes(command.cell)) return { ...state, feedback: 'invalid-cell' };
    return { ...state, draftVersion: state.draftVersion + 1, placements, feedback: null };
  }

  if (command.attempt !== state.attempt || command.revision !== state.game.revision || command.draftVersion !== state.draftVersion) return state;
  const [first, second] = state.placements;
  if (!offer || !first || !second) return { ...state, feedback: 'place-two' };
  const draft = applyAction(state.game, learner, {
    type: 'DRAFT_AND_PLACE',
    round: state.game.round, turn: state.game.turn, revision: state.game.revision,
    offer: offer.id, placements: [first, second],
  });
  if (state.mode === 'practice') {
    // At a two-seat round boundary the opponent can legitimately act twice.
    let game = draft;
    for (let i = 0; i < 2 && game.active === guide; i++) {
      const botAction = state.difficulty === 'casual'
        ? fallbackAction(game)
        : nextBotAction(project(game), guide) ?? fallbackAction(game);
      game = applyAction(game, guide, botAction);
    }
    if (game.phase !== 'GAME_OVER' && game.active !== learner) throw Error('Unexpected two-seat Mosaic turn order.');
    return { ...state, game, phase: game.phase === 'GAME_OVER' ? 'complete' : 'playing',
      offerId: null, placements: [], draftVersion: state.draftVersion + 1, feedback: null };
  }
  const before = calculateScore(board, state.game.commissions).connections;
  const after = calculateScore(draft.players[0]!.board, draft.commissions).connections;
  if (after <= before) return { ...state, feedback: 'match-families' };

  // A single real guide action illustrates an opponent's move. The short lesson
  // ends here rather than changing the normal initiative or inventing a winner.
  const game = draft.active === guide ? applyAction(draft, guide, fallbackAction(draft)) : draft;
  return { ...state, game, phase: 'complete', offerId: null, placements: [], feedback: null };
}
