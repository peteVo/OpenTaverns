import {applyAction,createGame,project,type Action,type Game,type View} from '@opentaverns/tidecall';
import {nextBotAction} from '@opentaverns/tidecall/simulate';

export const learner='learner';
const bots=['bot-a','bot-b'];
const presentation=new Set(['TIDE_REVEAL','FORECAST_REVEAL','COMPASS_REVEAL','TRICK_RESOLUTION','ROUND_SCORING']);
function advance(view:View):Action{return {type:'ADVANCE',round:view.round,phase:view.phase};}
function settle(game:Game,difficulty:'casual'|'standard'='standard'):Game{
 for(let i=0;i<8;i++){
  const view=project(game,learner);
  if(presentation.has(view.phase)||view.phase==='MATCH_OVER')return game;
  if(view.phase==='DEALING'){game=applyAction(game,view.dealer,advance(view));continue;}
  let moved=false;
  for(const bot of bots){
   const bv=project(game,bot);
   let action=nextBotAction(bv,bot);
   if(action&&difficulty==='casual'&&action.type==='PLAY_CARD'&&bv.self?.legalCards[0]){
    action={...action,card:bv.self.legalCards[0]};
   }
   if(action){game=applyAction(game,bot,action);moved=true;break;}
  }
  if(!moved)return game;
 }
 throw Error('Tidecall practice exceeded its turn bound.');
}
export function createTidecallPractice(seed:number){return settle(createGame([learner,...bots].map(id=>({id,name:id})),seed));}
export const tidecallPracticeView=(game:Game)=>project(game,learner);
type Input={type:'continue'}|{type:'forecast';value:number}|{type:'compass';value:-1|0|1}|{type:'card';id:string};
export function playTidecallPractice(game:Game,revision:number,input:Input,difficulty:'casual'|'standard'='standard'):Game{
 const v=tidecallPracticeView(game),self=v.self!;
 if(revision!==v.revision)return game;
 if(input.type==='continue'&&presentation.has(v.phase))return settle(applyAction(game,v.dealer,advance(v)),difficulty);
 let a:Action|undefined;
 if(input.type==='forecast'&&v.phase==='FORECAST_REQUIRED'&&self.forecast===null&&Number.isInteger(input.value)&&input.value>=0&&input.value<=v.handSize)
  a={type:'LOCK_FORECAST',round:v.round,value:input.value};
 if(input.type==='compass'&&v.phase==='COMPASS_REQUIRED'&&!v.players.find(p=>p.id===learner)!.compassUsed&&self.compassDecision===null&&[-1,0,1].includes(input.value)&&self.forecast!+input.value>=0&&self.forecast!+input.value<=v.handSize)
  a={type:'LOCK_COMPASS',round:v.round,adjustment:input.value};
 if(input.type==='card'&&self.legalCards.includes(input.id))a={type:'PLAY_CARD',round:v.round,trick:v.trick.number,card:input.id};
 return a?settle(applyAction(game,learner,a),difficulty):game;
}
