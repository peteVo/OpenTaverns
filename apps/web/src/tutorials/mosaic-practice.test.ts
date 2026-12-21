import assert from 'node:assert/strict';
import {test} from 'vitest';
import {calculateStandings, validateGame} from '@opentaverns/mosaic';
import {createMosaicTutorial,mosaicTutorialReducer as act,mosaicTutorialView as view} from './mosaic-model';

test('practice accepts all legal placements, keeps rotated initiative, and uses actual final scores',()=>{
  let state=createMosaicTutorial(0,'practice');
  const botMoves:number[]=[];
  for(let turn=0;turn<10;turn++){
    const before=view(state);
    assert.equal(state.game.active,'learner');
    assert.equal(before.round,turn+1);
    const offer=before.market.find(p=>p&&p.tiles[0].family!==p.tiles[1].family)??before.market.find(Boolean);
    assert.ok(offer);
    state=act(state,{type:'select',offerId:offer.id});
    for(let i=0;i<2;i++)state=act(state,{type:'place',cell:view(state).legalCells[0]!});
    const {attempt,revision,draftVersion}=view(state);
    const commit={type:'confirm',attempt,revision,draftVersion} as const;
    state=act(state,commit);
    assert.equal(act(state,commit),state);
    botMoves.push(view(state).guideTurns-before.guideTurns);
    validateGame(state.game);
  }
  assert.ok(botMoves.includes(0));assert.ok(botMoves.includes(2));
  assert.equal(state.phase,'complete');assert.equal(state.game.phase,'GAME_OVER');
  assert.equal(view(state).revision,20);assert.equal(view(state).guideTurns,10);
  assert.deepEqual(view(state).standings,calculateStandings(state.game.players,state.game.commissions).map(({player,total,winner})=>({player,total,winner})));
  for(const field of ['bag','seed','rng','actionLog','history'])assert.ok(!(field in view(state)));
  const again=act(state,{type:'retry'});
  assert.deepEqual(view(again),{...view(createMosaicTutorial(0,'practice')),attempt:1});
  assert.equal(again.mode,'practice');
});

test('early end grants no result and rejects staged confirmation even after restarting',()=>{
  const start=createMosaicTutorial(0,'practice');
  let draft=act(start,{type:'select',offerId:view(start).market[0]!.id});
  draft=act(act(draft,{type:'place',cell:12}),{type:'place',cell:13});
  const old={type:'confirm',attempt:0,revision:0,draftVersion:view(draft).draftVersion} as const;
  const ended=act(draft,{type:'skip'}), restarted=act(ended,{type:'retry'});
  assert.deepEqual(view(ended).standings,[]);assert.equal(view(ended).revision,0);
  assert.equal(act(ended,old),ended);
  assert.equal(act(restarted,old),restarted);
});

test('casual and standard bot difficulties both finish legal ten-round games',()=>{
  for(const difficulty of ['casual','standard'] as const){
    let state=createMosaicTutorial(0,'practice',difficulty);
    for(let turn=0;turn<10;turn++){
      const before=view(state);
      const offer=before.market.find(Boolean)!;
      state=act(state,{type:'select',offerId:offer.id});
      for(let i=0;i<2;i++)state=act(state,{type:'place',cell:view(state).legalCells[0]!});
      const {attempt,revision,draftVersion}=view(state);
      state=act(state,{type:'confirm',attempt,revision,draftVersion});
      validateGame(state.game);
    }
    assert.equal(state.phase,'complete');
    assert.equal(state.game.phase,'GAME_OVER');
  }
});
