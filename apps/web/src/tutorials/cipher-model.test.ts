import {expect,test} from 'vitest';
import {applyAction} from '@opentaverns/cipher';
import {cipherLesson} from './cipher-model';

test.each(['en','de','vi'] as const)('Cipher lesson %s projects clues and reveals with real role checks',locale=>{
 const m=cipherLesson(locale), g=m.opening;
 const hidden=m.publicView(g);
 expect(hidden.self).toBeNull();
 expect(hidden.cells.every(c=>c.mark===null)).toBe(true);
 expect(()=>m.dispatch(g.words[0]!)).toThrow();
 const opened=m.dispatch(m.clue);
 expect(m.publicView(opened).clue?.count).toBe(2);
 expect(m.publicView(opened,m.reader).self?.key??null).toBeNull();
 expect(m.publicView(opened,m.writer).self?.key).toHaveLength(20);
 const target=g.words.indexOf({en:'gust',de:'Böe',vi:'gió'}[locale]);
 expect(()=>applyAction(opened,m.writer,{type:'GUESS',cell:target,revision:opened.revision})).toThrow();
 const done=m.guess(opened,target);
 expect(m.publicView(done).cells[target]?.mark).toBe(g.active);
 expect(m.publicView(done).cells.filter(c=>c.mark!==null)).toHaveLength(1);
 expect(()=>applyAction(done,m.reader,{type:'GUESS',cell:target,revision:opened.revision})).toThrow();
 expect(m.publicView(m.opening)).toEqual(hidden);
});

test.each([
 ['en','gust','hail'],['de','Böe','Frost'],['vi','gió','chớp'],
] as const)('Cipher lesson %s completes both targets and passes through the real engine', (locale, firstWord, secondWord)=>{
 const m=cipherLesson(locale),opened=m.dispatch(m.clue);
 const first=opened.words.indexOf(firstWord),second=opened.words.indexOf(secondWord);
 expect(first).toBeGreaterThanOrEqual(0);expect(second).toBeGreaterThanOrEqual(0);
 expect(()=>m.pass(opened)).toThrow();
 const one=m.guess(opened,first);
 expect(m.publicView(one).clue?.used).toBe(1);
 expect(()=>m.guess(one,first)).toThrow();
 const two=m.guess(one,second);
 expect(m.publicView(two).clue?.used).toBe(2);
 expect(m.publicView(two).cells.filter(cell=>cell.mark===opened.active).map(cell=>cell.word).sort()).toEqual([firstWord,secondWord].sort());
 expect(m.publicView(two,m.reader).self?.key).toBeNull();
 for(const previous of [one,two]){
  const passed=m.pass(previous);
  expect(m.publicView(passed)).toMatchObject({phase:'CLUE',turn:opened.turn+1,clue:null,self:null});
  expect(passed.active).not.toBe(opened.active);
  expect(passed.log.at(-1)?.action.type).toBe('PASS');
  expect(passed.revealed).toEqual(previous.revealed);
 }
 const trap=m.guess(opened,opened.key.indexOf('trap'));
 expect(m.publicView(trap)).toMatchObject({phase:'GAME_OVER',reason:'trap',self:null});
 expect(m.publicView(trap).cells.filter(cell=>cell.mark!==null)).toHaveLength(1);
});
