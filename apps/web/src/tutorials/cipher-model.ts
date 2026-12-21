import {applyAction, createFixture, project, type Locale} from '@opentaverns/cipher';

const weather = {en:'weather',de:'Wetter',vi:'trời'};
export function cipherLesson(locale: Locale) {
  const opening = createFixture(Array.from({length:4}, (_,i)=>({id:'s'+i,name:'Seat '+(i+1)})),147,11,locale);
  const writer = opening.players.find(p=>p.team===opening.active&&p.master)!.id;
  const reader = opening.players.find(p=>p.team===opening.active&&!p.master)!.id;
  const clue = weather[locale];
  const dispatch = (word:string) => applyAction(opening,writer,{type:'CLUE',word,count:2,revision:opening.revision});
  const guess = (game:ReturnType<typeof dispatch>, cell:number) => applyAction(game,reader,{type:'GUESS',cell,revision:game.revision});
  const pass = (game:ReturnType<typeof dispatch>) => applyAction(game,reader,{type:'PASS',revision:game.revision});
  return {opening,writer,reader,clue,dispatch,guess,pass,publicView:project};
}
