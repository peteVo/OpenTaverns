import { applyAction, project, type Game } from '@opentaverns/tidecall';
import { createScenario } from '@opentaverns/tidecall/scenarios';

const learner = 'learner';
const seats = [
  { id: 'lead', name: 'Lead navigator' },
  { id: learner, name: 'Learner' },
  { id: 'aft', name: 'Aft navigator' },
];
type Phase = 'playing' | 'complete' | 'skipped';
type Feedback = 'choose-card' | 'invalid-card' | 'follow-suit';
type TutorialState = {
  game: Game;
  attempt: number;
  draftVersion: number;
  phase: Phase;
  selectedCard: string | null;
  feedback: Feedback | null;
};

export type TidecallTutorialCommand =
  | { type: 'select-card'; card: string }
  | { type: 'confirm'; attempt: number; revision: number; draftVersion: number }
  | { type: 'retry' }
  | { type: 'skip' };

export function createTidecallTutorial(attempt = 0): TutorialState {
  // Pure, synthetic fixture builder; this does not use a room, development API
  // or a real player's deck. It gives the learner more than one suit to choose.
  const game = createScenario('FOLLOW_SUIT_TEST', seats, 42);
  const fixture = project(game, learner);
  if (fixture.phase !== 'TRICK_PLAY' || fixture.trick.current !== learner || fixture.trick.cards.length !== 1 ||
      !fixture.self?.legalCards.length || fixture.self.legalCards.length === fixture.self.hand.length) {
    throw new Error('The Tidecall lesson fixture must require following suit.');
  }
  return { game, attempt, draftVersion: 0, phase: 'playing', selectedCard: null, feedback: null };
}

export function tidecallTutorialView(state: TutorialState) {
  const view = project(state.game, learner);
  const lead = view.trick.cards[0]?.card;
  // Only cards already played publicly and the learner's own hand participate
  // in the readout. Project deliberately omits any private opponent hands.
  return {
    attempt: state.attempt,
    revision: view.revision,
    draftVersion: state.draftVersion,
    phase: state.phase,
    feedback: state.feedback,
    selectedCard: state.selectedCard,
    canConfirm: state.phase === 'playing' && state.selectedCard !== null,
    round: view.round,
    trick: view.trick.number,
    leadSuit: lead?.suit ?? null,
    trickCards: view.trick.cards.map(({ player, card }) => ({
      learner: player === learner, suit: card.suit, rank: card.rank,
    })),
    hand: (view.self?.hand ?? []).map(({ id, rank, suit }) => ({ id, rank, suit })),
  };
}

export function tidecallTutorialReducer(state: TutorialState, command: TidecallTutorialCommand): TutorialState {
  if (command.type === 'retry') return createTidecallTutorial(state.attempt + 1);
  if (state.phase !== 'playing') return state;
  if (command.type === 'skip') return { ...state, phase: 'skipped', selectedCard: null, feedback: null };

  const view = project(state.game, learner);
  if (command.type === 'select-card') {
    if (!view.self?.hand.some(card => card.id === command.card)) return { ...state, feedback: 'invalid-card' };
    if (command.card === state.selectedCard) return state;
    return { ...state, draftVersion: state.draftVersion + 1, selectedCard: command.card, feedback: null };
  }

  if (command.attempt !== state.attempt || command.revision !== view.revision || command.draftVersion !== state.draftVersion) return state;
  if (!state.selectedCard) return { ...state, feedback: 'choose-card' };
  if (!view.self?.legalCards.includes(state.selectedCard)) return { ...state, feedback: 'follow-suit' };

  const game = applyAction(state.game, learner, {
    type: 'PLAY_CARD', round: view.round, trick: view.trick.number, card: state.selectedCard,
  });
  const result = project(game, learner);
  const last = result.trick.cards.at(-1);
  if (result.trick.cards.length !== view.trick.cards.length + 1 || last?.player !== learner ||
      last.card.suit !== view.trick.cards[0]?.card.suit) {
    throw new Error('The Tidecall lesson did not record a card following the lead suit.');
  }
  return { ...state, game, phase: 'complete', selectedCard: null, feedback: null };
}
