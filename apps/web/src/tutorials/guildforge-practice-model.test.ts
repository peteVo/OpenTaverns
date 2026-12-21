import {expect, test} from 'vitest';
import {nextBotAction, validateGame} from '@opentaverns/guildforge';
import {createGuildforgePractice, guildforgePracticeView, learner, playGuildforgePractice} from './guildforge-practice-model';

test.each([0,1,42,103,0xffffffff])('seed %i finishes 12 real turns per side',seed=>{
  let game=createGuildforgePractice(seed);
  let turns=0;
  for(let steps=0;steps<200&&game.phase!=='GAME_OVER';steps++){
    const v=guildforgePracticeView(game);
    expect(v.active).toBe(learner);
    expect(v.self?.id).toBe(learner);
    expect(v.players.every(p=>!('hand' in p||'deck' in p||'discard' in p))).toBe(true);
    const action=nextBotAction(v,'economy')!;
    if(action.type==='END')turns++;
    const next=playGuildforgePractice(game,action);
    expect(next).not.toBe(game);
    expect(playGuildforgePractice(next,action)).toBe(next);
    validateGame(next);
    game=next;
  }
  expect(turns).toBe(12);
  expect(game).toMatchObject({phase:'GAME_OVER',turn:24,active:null});
  const result=guildforgePracticeView(game);
  expect(result.winners).not.toHaveLength(0);
  expect(result.players.every(p=>Number.isSafeInteger(p.score)&&p.score!>=3)).toBe(true);
});

test('reject invalid phases, stale revisions and extra card intent',()=>{
  const game=createGuildforgePractice(42);
  expect(playGuildforgePractice(game,{type:'MARKET',revision:game.revision+1})).toBe(game);
  expect(playGuildforgePractice(game,{type:'END',revision:game.revision})).toBe(game);
  expect(playGuildforgePractice(game,{type:'PLAY',card:'beacon',revision:game.revision})).toBe(game);
  expect(playGuildforgePractice(game,{...{card:'rivet'},type:'MARKET',revision:game.revision})).toBe(game);
});

test('casual bot finishes twelve legal rounds cleanly',()=>{
  let game=createGuildforgePractice(42,'casual');
  for(let steps=0;steps<200&&game.phase!=='GAME_OVER';steps++){
    const v=guildforgePracticeView(game);
    const action=nextBotAction(v,'economy')!;
    game=playGuildforgePractice(game,action,'casual');
    validateGame(game);
  }
  expect(game).toMatchObject({phase:'GAME_OVER',turn:24,active:null});
});
