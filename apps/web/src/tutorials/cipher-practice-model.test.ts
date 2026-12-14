import { expect,test } from 'vitest';
import { nextBotAction, validateGame, type Locale } from '@opentaverns/cipher';
import { cipherPracticeReducer as reduce, cipherPracticeView, startCipherPractice, type Practice } from './cipher-practice-model';

const ticket=(s:Practice)=>({attempt:s.attempt,revision:s.game.revision});
for(const locale of ['en','de','vi'] as const) {
  test('full projected-reader matches reach actual outcomes in '+locale,()=>{
    const winners=new Set<string>();
    for(const key of [1,2,3,7,11,88,123,999]){
      let s=startCipherPractice(locale,{board:42,key});
      for(let i=0;i<360&&s.game.phase!=='GAME_OVER';i++){
        const {view,own,left}=cipherPracticeView(s),before=s.game.revision;
        expect(view.self?.key).toBeNull();
        expect(view.cells.every(c=>c.revealed?c.mark!==null:c.mark===null)).toBe(true);
        for(const t of ['amber','indigo'] as const)expect(left(t)).toBe(s.game.key.filter((m,j)=>m===t&&!s.game.revealed[j]).length);
        if(own){
          expect(reduce(s,{...ticket(s),type:'advance'})).toBe(s);
          const action=nextBotAction(view)!;
          if(action.type==='GUESS')s=reduce(s,{...ticket(s),type:'read',cell:action.cell});
          else if(action.type==='PASS')s=reduce(s,{...ticket(s),type:'pass'});
          else throw Error('A reader cannot write a clue');
        }else s=reduce(s,{...ticket(s),type:'advance'});
        expect(s.error).toBe(false);
        expect(s.game.revision).toBe(before+1);
      }
      validateGame(s.game);
      expect(s.game.phase).toBe('GAME_OVER');
      expect(cipherPracticeView(s).view.self?.key).toBeNull();
      winners.add(s.game.winner??'draw');
    }
    expect(winners.size).toBeGreaterThan(1);
  });
}

test('wrong roles, stale selections and duplicate confirmations cannot change the board',()=>{
  let s=startCipherPractice('en' as Locale,{board:42,key:11});
  expect(reduce(s,{...ticket(s),type:'read',cell:0})).toBe(s);
  while(!cipherPracticeView(s).own) s=reduce(s,{...ticket(s),type:'advance'});
  const invalid=reduce(s,{...ticket(s),type:'pass'});
  expect(invalid.error).toBe(true);
  expect(invalid.game).toBe(s.game);
  const cell=cipherPracticeView(s).view.cells.findIndex(c=>!c.revealed);
  const command={...ticket(s),type:'read',cell} as const;
  const after=reduce(s,command);
  expect(after.game.revision).toBe(s.game.revision+1);
  expect(reduce(after,command)).toBe(after);
  const restart=reduce(s,{type:'restart',locale:'de',board:4});
  expect(restart.game.locale).toBe('de');
  expect(restart.game.revision).toBe(0);
  expect(reduce(restart,command)).toBe(restart);
});
