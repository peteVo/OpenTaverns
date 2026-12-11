import {applyAction, createGame, project, type Action, type Game} from '@opentaverns/starloom';
import {nextBotAction} from '@opentaverns/starloom/simulate';

export const player='learner', opponent='opponent';
export type PracticeAction=Exclude<Action,{type:'TIMEOUT'}>;
function advance(game:Game){
 for(let steps=0;game.active===opponent&&steps<3;steps++){
  const move=nextBotAction(project(game),opponent);
  if(!move)throw Error('Missing bot move');
  game=applyAction(game,opponent,move);
 }
 if(game.active===opponent)throw Error('Bot step bound exceeded');
 return game;
}
export function startPractice(seed:number){
 return advance(createGame([{id:player,name:'Learner'},{id:opponent,name:'Opponent'}],seed));
}
export function playPractice(game:Game,move:PracticeAction){
 return advance(applyAction(game,player,move));
}
export function nextPracticeRound(game:Game,revision:number){
 if(game.phase!=='ROUND_RESULTS')throw Error('No round results');
 return advance(applyAction(game,'@system',{type:'TIMEOUT',phase:'ROUND_RESULTS',round:game.round,revision}));
}
