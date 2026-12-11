import {describe,expect,it} from 'vitest';
import {createGuildforgeTutorial,guildforgeTutorialReducer as reduce,guildforgeTutorialView as project} from './guildforge-model';

describe('Guildforge starter lesson',()=>{
 it('mints real coins and buys one real commission for the discard pile',()=>{
   const initial=createGuildforgeTutorial(),opening=project(initial);
   expect(opening).toMatchObject({attempt:0,coins:0,buys:1,canMarket:true,canBuy:false,points:1,cost:2});
   expect(initial.game.players[0]!.hand.filter(c=>c==='rivet')).toHaveLength(2);
   const market=reduce(initial,{type:'market',attempt:0,revision:0});
   expect(project(market)).toMatchObject({revision:1,coins:2,canBuy:true});
   const purchase=reduce(market,{type:'buy',attempt:0,revision:1});
   expect(project(purchase)).toMatchObject({status:'done',revision:2,coins:0,buys:0,stock:opening.stock-1,renown:1});
   expect(purchase.game.players[0]!.discard).toEqual(['seal']);
   expect(purchase.game.players[1]).toEqual(initial.game.players[1]);
   for(const forbidden of ['active','seed','rng','deck','self','players','discard']) expect(project(purchase)).not.toHaveProperty(forbidden);
   expect(reduce(purchase,{type:'buy',attempt:0,revision:1})).toBe(purchase);
 });
 it('rejects stale intent and preserves an isolated reset, including after skipping',()=>{
   const initial=createGuildforgeTutorial();
   expect(reduce(initial,{type:'buy',attempt:0,revision:0})).toBe(initial);
   const skip=reduce(initial,{type:'skip'}),retry=reduce(skip,{type:'retry'});
   expect(reduce(skip,{type:'market',attempt:0,revision:0})).toBe(skip);
   expect(reduce(retry,{type:'market',attempt:0,revision:0})).toBe(retry);
   expect(reduce(retry,{type:'market',attempt:1,revision:1})).toBe(retry);
   expect(project(retry)).toEqual({...project(initial),attempt:1});
 });
});
