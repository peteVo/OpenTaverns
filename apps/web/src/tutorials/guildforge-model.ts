import {applyAction,createGame,project,spec,type Game} from '@opentaverns/guildforge';

const learner='learner';
type State={game:Game;attempt:number;status:'playing'|'done'|'skipped';renown:number};
type Intent={type:'retry'|'skip'}|{type:'market'|'buy';attempt:number;revision:number};
export function createGuildforgeTutorial(attempt=0):State{
  return {game:createGame([{id:learner,name:'Learner'},{id:'guide',name:'Guide'}],2),attempt,status:'playing',renown:0};
}
export function guildforgeTutorialReducer(state:State,intent:Intent):State{
  if(intent.type==='retry')return createGuildforgeTutorial(state.attempt+1);
  if(state.status!=='playing')return state;
  if(intent.type==='skip')return {...state,status:'skipped'};
  if(!('attempt' in intent)||state.attempt!==intent.attempt||state.game.revision!==intent.revision)return state;
  const before=state.game,view=project(before,learner);
  const action=view.self?.legal.find(action=>intent.type==='market'?action.type==='MARKET':action.type==='BUY'&&action.card==='seal');
  if(!action)return state;
  const game=applyAction(before,learner,action);
  if(action.type!=='BUY')return {...state,game};
  const owned=(g:Game)=>g.players.find(p=>p.id===learner)!.discard;
  const points=(g:Game)=>owned(g).reduce((sum,card)=>sum+(spec(card).renown??0),0);
  const renown=points(game)-points(before);
  const done=renown===spec('seal').renown&&owned(game).at(-1)==='seal'&&game.market.seal===before.market.seal!-1&&game.coins===before.coins-spec('seal').cost&&game.buys===before.buys-1;
  return {...state,game,status:done?'done':'playing',renown};
}
export function guildforgeTutorialView({game,attempt,status,renown}:State){
  const view=project(game,learner),self=view.self!;
  return {attempt,status,renown,revision:view.revision,hand:self.hand,coins:view.coins,buys:view.buys,stock:view.market.seal!,cost:spec('seal').cost,points:spec('seal').renown!,canMarket:self.legal.some(a=>a.type==='MARKET'),canBuy:self.legal.some(a=>a.type==='BUY'&&a.card==='seal')};
}
