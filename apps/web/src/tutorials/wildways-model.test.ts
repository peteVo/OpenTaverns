import {describe,expect,it} from 'vitest';
import {applyAction, createGame, fallbackAction, portsOf, previewTurn, project} from '@opentaverns/wildways';
import {createWildwaysTutorial as create, wildwaysTutorialReducer as reduce, wildwaysTutorialView as view, type WildwaysTutorialCommand} from './wildways-model';

type State = ReturnType<typeof create>;
const initial = () => createGame([{id:'learner',name:'Learner'},{id:'guide',name:'Guide'}],11);
const select = (state:State,offerId='offering-1') => reduce(state,{type:'select',offerId});
const stage = (state:State,x=0,y=-1) => reduce(state,{type:'place',x,y});
const confirm = (state:State) => ({type:'confirm',attempt:state.attempt,revision:state.revision,draftVersion:state.draftVersion} as const);

describe('Wildways tutorial',()=>{
  it('uses the seed’s true public market and origin; offers no hidden supply or log',()=>{
    const state=create(), projection=view(state), game=project(initial(),'learner');
    expect(projection.board).toEqual(game.board);
    expect(projection.market).toEqual(game.market);
    expect(projection.market[0]).toMatchObject({id:'offering-1',tile:{id:'meadow-trail-5'}});
    expect(projection.legalCells).toEqual([]);
    expect(projection.canConfirm).toBe(false);
    expect(game.active).toBe('learner');
    for (const field of ['game','seed','rng','bag','actionLog','guide']) expect(JSON.stringify({state,projection})).not.toContain(`"${field}"`);
    expect(view(create())).toEqual(projection);
  });

  it('stages an engine preview without committing and confirms exactly one real turn',()=>{
    const game=initial(), action=fallbackAction(game);
    const selected=select(create()), staged=stage(selected);
    expect({x:action.x,y:action.y,orientation:action.orientation}).toEqual({x:0,y:-1,orientation:0});
    expect(view(selected).legalCells).toHaveLength(4);
    expect(view(staged).board).toEqual(game.board);
    expect(view(staged).preview).toEqual(previewTurn(game,'learner',action).board);
    expect(view(staged).canConfirm).toBe(true);
    const complete=reduce(staged,confirm(staged));
    const played=applyAction(game,'learner',action);
    expect(view(complete)).toMatchObject({phase:'complete',revision:played.revision,board:played.board,placed:played.board[1],canConfirm:false});
    expect(view(complete).market.map(offer=>offer.id)).not.toContain(action.offer);
    expect(reduce(complete,confirm(staged))).toBe(complete);
    expect(reduce(complete,{type:'skip'})).toBe(complete);
  });

  it('rotates ports through genuine topology, keeps its edge, and aborts stale drafts',()=>{
    const game=initial(), action=fallbackAction(game), staged=stage(select(create()));
    const rotated=reduce(staged,{type:'rotate'});
    expect(view(rotated)).toMatchObject({orientation:1,target:{x:0,y:-1},selectedPorts:portsOf(game.market[0]!.tile,1)});
    expect(view(rotated).preview).toEqual(previewTurn(game,'learner',{...action,orientation:1}).board);
    expect(reduce(rotated,confirm(staged))).toBe(rotated);
    expect(view(reduce(rotated,{type:'rotate',direction:'counterclockwise'})).orientation).toBe(0);
    expect(view(reduce(staged,{type:'rotate',direction:'counterclockwise'})).orientation).toBe(3);
    const undone=reduce(rotated,{type:'undo'});
    expect(view(undone)).toMatchObject({orientation:1,target:null,preview:game.board,canConfirm:false});
    const retried=reduce(rotated,{type:'retry'});
    expect(retried).toEqual(create(1));
    expect(reduce(retried,confirm(rotated))).toBe(retried);
    expect(reduce(rotated,{...confirm(rotated),revision:-1})).toBe(rotated);
    expect(view(select(rotated,'offering-2'))).toMatchObject({selectedOfferId:'offering-2',orientation:0,target:null});
  });

  it('rejects unknown offers, occupied, diagonal and noninteger cells, and abandons a staged turn on skip',()=>{
    const state=create();
    expect(stage(state).feedback).toBe('choose-offer');
    expect(select(state,'bogus').feedback).toBe('invalid-offer');
    const selected=select(state);
    expect(reduce(selected,confirm(selected)).feedback).toBe('choose-edge');
    for (const [x,y] of [[0,0],[1,1],[1,.5],[999999,0]]) {
      const invalid=stage(selected,x,y);
      expect(view(invalid)).toMatchObject({feedback:'invalid-cell',target:null,revision:0,canConfirm:false});
      expect(view(invalid).board).toHaveLength(1);
    }
    expect(reduce(selected,{type:'TIMEOUT'} as unknown as WildwaysTutorialCommand)).toBe(selected);
    const staged=stage(selected), skipped=reduce(staged,{type:'skip'});
    expect(view(skipped)).toMatchObject({phase:'skipped',target:null,selectedOfferId:null,placed:null,canConfirm:false});
    expect(view(skipped).board).toHaveLength(1);
    expect(reduce(skipped,confirm(staged))).toBe(skipped);
  });
});
