import { applyAction, createGame, createFixture, nextBotAction, project, type Action, type Game, type Locale, type Mark, type Team } from '@opentaverns/cipher';

export const reader = 'field-reader';
const seats = ['amber-writer','indigo-writer',reader,'indigo-reader'].map(id=>({id,name:id}));
type Seeds = { board:number; key?:number };
type Result = { word:string; mark:Mark; team:Team } | { team:Team };
export type Practice = { game:Game;attempt:number;last:Result|null;error:boolean };
type Command = {type:'restart';locale:Locale;board:number} |
  ({attempt:number;revision:number}&({type:'read';cell:number}|{type:'pass'}|{type:'advance'}));

export function startCipherPractice(locale:Locale, seeds:Seeds, attempt=0):Practice{
  const game=seeds.key===undefined?createGame(seats,seeds.board,locale):createFixture(seats,seeds.board,seeds.key,locale);
  return {game,attempt,last:null,error:false};
}
export function cipherPracticeView(state:Practice){
  const view=project(state.game,reader);
  const own=view.phase==='GUESS'&&view.active===view.self?.team;
  const left=(team:Team)=>(team===view.first?7:6)-view.cells.filter(cell=>cell.mark===team).length;
  return {view,own,left,attempt:state.attempt,last:state.last,error:state.error};
}

export function cipherPracticeReducer(state:Practice, command:Command):Practice{
  if(command.type==='restart')return startCipherPractice(command.locale,{board:command.board},state.attempt+1);
  const {game}=state;
  if(command.attempt!==state.attempt||command.revision!==game.revision||game.phase==='GAME_OVER')return state;
  const {own}=cipherPracticeView(state);
  if((command.type==='advance')===own)return state;
  try{
    let actor=reader, action:Action;
    if(command.type==='advance'){
      const bot=game.players.find(p=>p.id!==reader&&p.team===game.active&&p.master===(game.phase==='CLUE'))!;
      actor=bot.id;
      // The writer is entitled to its key; the other field reader is not.
      // No policy function receives the engine state or a different actor's view.
      const move=nextBotAction(project(game,actor));
      if(!move)throw Error('Missing local move');
      action=move;
    }else if(command.type==='read') action={type:'GUESS',cell:command.cell,revision:game.revision};
    else action={type:'PASS',revision:game.revision};
    const next=applyAction(game,actor,action);
    const revealed=action.type==='GUESS'?project(next,reader).cells[action.cell]:null;
    const last=action.type==='GUESS'&&revealed?.mark
      ? {word:revealed.word,mark:revealed.mark,team:game.active}
      : action.type==='PASS'?{team:game.active}:state.last;
    return {...state,game:next,last,error:false};
  }catch{return {...state,error:true};}
}
