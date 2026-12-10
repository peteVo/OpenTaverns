import {
  applyAction, commands, createGame, project, timeoutAction, waitProgram,
  type Command, type Program, type View,
} from '@opentaverns/clockwork-couriers';

const learner = 'learner';
const guide = 'guide';
const lessonSeed = 7301;
const createLessonGame = () => createGame([{id:learner,name:'Learner'}, {id:guide,name:'Guide'}], lessonSeed);

type Phase = 'playing' | 'complete' | 'needs-retry' | 'skipped';
type Feedback = 'fill-slots' | 'plan-another-route';
type SlotIndex = 0 | 1 | 2;
type Slots = [Command | null, Command | null, Command | null];

function lessonProjection(view: View) {
  const courier = view.players.find(player => player.id === learner)!;
  return {
    city: {edges:view.city.edges, closed:view.city.closed, depots:view.city.depots},
    roadworks: view.roadworks,
    courier: {position:courier.position, cargo:courier.cargo},
    contracts: view.contracts.filter(contract => contract.status === 'AVAILABLE' || contract.carrier === learner),
    ticks: view.history.map(tick => ({
      tick:tick.tick,
      movement:tick.movements.find(movement => movement.player === learner) ?? null,
      pickup:tick.parcels.find(event => event.type === 'PICKUP' && event.player === learner) ?? null,
    })),
  };
}

type State = {
  attempt: number;
  revision: number;
  draftVersion: number;
  phase: Phase;
  slots: Slots;
  feedback: Feedback | null;
  lesson: ReturnType<typeof lessonProjection>;
};

export type ClockworkTutorialCommand =
  | { type: 'set-slot'; slot: SlotIndex; command: Command | null }
  | { type: 'confirm'; attempt: number; revision: number; draftVersion: number }
  | { type: 'retry' }
  | { type: 'skip' };

export function createClockworkTutorial(attempt = 0): State {
  const view = project(createLessonGame(), learner);
  return {attempt,revision:view.revision,draftVersion:0,phase:'playing',slots:[null,null,null],feedback:null,lesson:lessonProjection(view)};
}

export function clockworkTutorialView(state: State) {
  const {lesson,...status} = state;
  return {
    ...status,...lesson,
    commands,
    canConfirm:state.phase === 'playing' && state.slots.every(command => command !== null),
    pickup:lesson.ticks.find(tick => tick.pickup !== null)?.pickup ?? null,
  };
}

export function clockworkTutorialReducer(state: State, command: ClockworkTutorialCommand): State {
  if (command.type === 'retry') return createClockworkTutorial(state.attempt + 1);
  if (state.phase !== 'playing') return state;
  if (command.type === 'skip') return { ...state, phase:'skipped', slots:[null,null,null], feedback:null };
  if (command.type === 'set-slot') {
    if (![0,1,2].includes(command.slot) || command.command !== null && !commands.includes(command.command)) return state;
    if (state.slots[command.slot] === command.command) return state;
    const slots:Slots = [...state.slots];
    slots[command.slot] = command.command;
    return {...state,slots,draftVersion:state.draftVersion+1,feedback:null};
  }
  if (command.type !== 'confirm' || command.attempt !== state.attempt || command.revision !== state.revision || command.draftVersion !== state.draftVersion) return state;
  const [first,second,third] = state.slots;
  if (!first || !second || !third) return {...state,feedback:'fill-slots'};

  // The lesson plays one engine round in-process with synthetic seats. The public
  // UI accepts only draft commands, never a privileged match or clock action.
  const initial = createLessonGame();
  const program:Program = {commands:[first,second,third],priority:null};
  const locked = applyAction(initial,learner,{type:'LOCK_PROGRAM',round:initial.round,program});
  let game = applyAction(locked,guide,{type:'LOCK_PROGRAM',round:locked.round,program:waitProgram()});
  for (let step=0; step<3 && (game.phase === 'PROGRAM_REVEAL' || game.phase === 'TICK_RESOLUTION'); step++) {
    game = applyAction(game,'@system',timeoutAction(game));
  }
  const view = project(game, learner);
  const lesson = lessonProjection(view);
  const collected = lesson.ticks.some(tick => tick.pickup !== null);
  return {...state,revision:view.revision,phase:collected?'complete':'needs-retry',feedback:collected?null:'plan-another-route',lesson};
}
