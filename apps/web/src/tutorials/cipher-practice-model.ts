import { applyAction, authoredClues, createGame, createFixture, nextBotAction, project, type Action, type Game, type Locale, type Mark, type Team } from '@opentaverns/cipher';

export const reader = 'field-reader';
export const writer = 'amber-writer';
export type PracticeRole = 'reader'|'writer';
const seats = [writer,'indigo-writer',reader,'indigo-reader'].map(id=>({id,name:id}));
type Seeds = { board:number; key?:number };
type Result = { word:string; mark:Mark; team:Team } | { team:Team };
export type Practice = { game:Game;attempt:number;role:PracticeRole;last:Result|null;error:boolean };
type Command = {type:'restart';locale:Locale;board:number;role?:PracticeRole} |
  ({attempt:number;revision:number}&({type:'read';cell:number}|{type:'write';word:string;count:number}|{type:'pass'}|{type:'advance';difficulty?:'casual'|'standard'}));

export function startCipherPractice(locale:Locale, seeds:Seeds, attempt=0, role:PracticeRole='reader'):Practice{
  const game=seeds.key===undefined?createGame(seats,seeds.board,locale):createFixture(seats,seeds.board,seeds.key,locale);
  return {game,attempt,role,last:null,error:false};
}
export function cipherPracticeView(state:Practice){
  const actor=state.role==='writer'?writer:reader;
  const view=project(state.game,actor);
  const own=view.phase===(state.role==='writer'?'CLUE':'GUESS')&&view.active===view.self?.team;
  const left=(team:Team)=>(team===view.first?7:6)-view.cells.filter(cell=>cell.mark===team).length;
  return {view,own,left,actor,role:state.role,attempt:state.attempt,last:state.last,error:state.error};
}

export function cipherPracticeReducer(state:Practice, command:Command):Practice{
  if(command.type==='restart')return startCipherPractice(command.locale,{board:command.board},state.attempt+1,command.role??state.role);
  const {game}=state;
  if(command.attempt!==state.attempt||command.revision!==game.revision||game.phase==='GAME_OVER')return state;
  const {own,actor:human,role,view}=cipherPracticeView(state);
  if((command.type==='advance')===own)return state;
  if(command.type!=='advance'&&(command.type==='write')!==(role==='writer'))return state;
  try{
    let actor=human, action:Action;
    if(command.type==='advance'){
      const bot=game.players.find(p=>p.id!==human&&p.team===game.active&&p.master===(game.phase==='CLUE'))!;
      actor=bot.id;
      // The writer is entitled to its key; the other field reader is not.
      // No policy function receives the engine state or a different actor's view.
      const move=nextBotAction(project(game,actor));
      if(!move)throw Error('Missing local move');
      action=command.difficulty==='casual'&&move.type==='CLUE'?{...move,count:1}:move;
    }else if(command.type==='write'){
      if(!authoredClues(view).some(clue=>clue.word===command.word))throw Error('Choose an authored clue');
      action={type:'CLUE',word:command.word,count:command.count,revision:game.revision};
    }else if(command.type==='read') action={type:'GUESS',cell:command.cell,revision:game.revision};
    else action={type:'PASS',revision:game.revision};
    const next=applyAction(game,actor,action);
    const revealed=action.type==='GUESS'?project(next,human).cells[action.cell]:null;
    const last=action.type==='GUESS'&&revealed?.mark
      ? {word:revealed.word,mark:revealed.mark,team:game.active}
      : action.type==='PASS'?{team:game.active}:state.last;
    return {...state,game:next,last,error:false};
  }catch{return {...state,error:true};}
}
