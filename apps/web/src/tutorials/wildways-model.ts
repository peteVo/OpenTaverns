import {
  applyAction, createGame, getLegalPlacements, portsOf, previewTurn, project, rotateTile,
  type Coord, type Offer, type Orientation, type PlaceAction, type PlacedTile,
} from '@opentaverns/wildways';

const learner = 'learner';
const seats = [{id:learner,name:'Learner'}, {id:'guide',name:'Guide'}];
const createLessonGame = () => createGame(seats,11);
const initialView = () => project(createLessonGame(),learner);

type Phase = 'playing' | 'complete' | 'skipped';
type Feedback = 'choose-offer' | 'invalid-offer' | 'invalid-cell' | 'choose-edge';
type State = {
  attempt: number;
  revision: number;
  draftVersion: number;
  phase: Phase;
  selectedOfferId: string | null;
  orientation: Orientation;
  target: Coord | null;
  feedback: Feedback | null;
  placed: PlacedTile | null;
};

export type WildwaysTutorialCommand =
  | {type:'select'; offerId:string}
  | {type:'rotate'; direction?:'clockwise'|'counterclockwise'}
  | ({type:'place'} & Coord)
  | {type:'undo'}
  | {type:'confirm'; attempt:number; revision:number; draftVersion:number}
  | {type:'retry'}
  | {type:'skip'};

export function createWildwaysTutorial(attempt=0): State {
  return {attempt,revision:0,draftVersion:0,phase:'playing',selectedOfferId:null,orientation:0,target:null,feedback:null,placed:null};
}

function placement(state:State, view:ReturnType<typeof initialView>): PlaceAction | null {
  const offer = view.market.find(item => item?.id === state.selectedOfferId);
  if (!offer || !state.target || state.revision !== view.revision) return null;
  return {type:'PLACE_LANDSCAPE_TILE',round:view.round,turn:view.turn,revision:view.revision,offer:offer.id,tile:offer.tile.id,
    ...state.target,orientation:state.orientation,marker:null};
}

export function wildwaysTutorialView(state:State) {
  const view = initialView();
  const board = state.placed ? [...view.board,state.placed] : view.board;
  const offer = view.market.find(item => item?.id === state.selectedOfferId);
  const action = state.phase === 'playing' ? placement(state,view) : null;
  const preview = action ? previewTurn(view,learner,action).board : board;
  return {
    ...state, board, preview,
    market:view.market.filter((item): item is Offer => item !== null && (state.phase !== 'complete' || item.id !== state.selectedOfferId)),
    selectedPorts: offer ? portsOf(offer.tile,state.orientation) : [],
    legalCells: state.phase === 'playing' && offer ? getLegalPlacements(view.board) : [],
    canConfirm: action !== null,
  };
}

export function wildwaysTutorialReducer(state:State, command:WildwaysTutorialCommand): State {
  if (command.type === 'retry') return createWildwaysTutorial(state.attempt+1);
  if (state.phase !== 'playing') return state;
  if (command.type === 'skip') return {...state,phase:'skipped',selectedOfferId:null,orientation:0,target:null,feedback:null};
  const view = initialView();
  if (command.type === 'select') {
    if (!view.market.some(item=>item?.id===command.offerId)) return {...state,feedback:'invalid-offer'};
    if (command.offerId === state.selectedOfferId) return state;
    return {...state,selectedOfferId:command.offerId,orientation:0,target:null,feedback:null,draftVersion:state.draftVersion+1};
  }
  if (command.type === 'rotate') {
    if (!state.selectedOfferId) return {...state,feedback:'choose-offer'};
    if (command.direction !== undefined && command.direction !== 'clockwise' && command.direction !== 'counterclockwise') return state;
    return {...state,orientation:rotateTile(state.orientation,command.direction === 'counterclockwise' ? -1 : 1),feedback:null,draftVersion:state.draftVersion+1};
  }
  if (command.type === 'undo') {
    if (!state.target) return state;
    return {...state,target:null,feedback:null,draftVersion:state.draftVersion+1};
  }
  if (command.type === 'place') {
    if (!state.selectedOfferId) return {...state,feedback:'choose-offer'};
    if (!Number.isSafeInteger(command.x) || !Number.isSafeInteger(command.y) || !getLegalPlacements(view.board).some(cell=>cell.x===command.x&&cell.y===command.y)) return {...state,feedback:'invalid-cell'};
    if (state.target?.x===command.x && state.target.y===command.y) return state;
    return {...state,target:{x:command.x,y:command.y},feedback:null,draftVersion:state.draftVersion+1};
  }
  if (command.type !== 'confirm' || command.attempt!==state.attempt || command.revision!==state.revision || command.draftVersion!==state.draftVersion) return state;
  if (!state.selectedOfferId) return {...state,feedback:'choose-offer'};
  const action = placement(state,view);
  if (!action) return {...state,feedback:'choose-edge'};

  // Commit one legal engine turn. The engine refills the offer as normal, but
  // this one-move lesson does not display a new draft or play the guide's turn.
  // Neither the private bag nor the raw game are retained in lesson state.
  const game = project(applyAction(createLessonGame(),learner,action),learner);
  return {...state,revision:game.revision,placed:game.board.at(-1)!,phase:'complete',feedback:null};
}
