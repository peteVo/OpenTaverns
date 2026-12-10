import {describe,expect,it} from 'vitest';
import {applyAction, createGame, project, timeoutAction, waitProgram, type Command} from '@opentaverns/clockwork-couriers';
import {clockworkTutorialReducer as reduce, clockworkTutorialView as view, createClockworkTutorial as create, type ClockworkTutorialCommand} from './clockwork-model';

type State = ReturnType<typeof create>;
const draft = (state:State, commands:[Command,Command,Command]) => commands.reduce((next,command,slot) => reduce(next,{type:'set-slot',slot:slot as 0|1|2,command}),state);
const confirm = (state:State):ClockworkTutorialCommand => ({type:'confirm',attempt:state.attempt,revision:state.revision,draftVersion:state.draftVersion});

describe('Clockwork lesson', () => {
  it('starts on the genuine seeded map and uses the learner projection without revealing engine internals', () => {
    const initial = create();
    const value = view(initial);
    expect(value.courier).toEqual({position:{x:0,y:6},cargo:null});
    expect(value.roadworks).toMatchObject({a:42,b:43});
    expect(value.slots).toEqual([null,null,null]);
    expect(value.ticks).toEqual([]);
    expect(value.pickup).toBeNull();
    expect(value.canConfirm).toBe(false);
    const encoded = JSON.stringify(initial);
    for (const internal of ['programs','actionLog','rng','seed','guide']) expect(encoded).not.toContain(`"${internal}"`);
    expect(view(create())).toEqual(value);
  });

  it('reports the very same learner pickup and movements as one real engine round', () => {
    const drafted = draft(create(),['NORTH','NORTH','NORTH']);
    expect(view(drafted).canConfirm).toBe(true);
    const complete = reduce(drafted,confirm(drafted));
    expect(complete.phase).toBe('complete');
    expect(view(complete).ticks).toHaveLength(3);
    expect(view(complete).ticks[1]?.pickup).toMatchObject({type:'PICKUP',player:'learner'});
    let game=createGame([{id:'learner',name:'Learner'},{id:'guide',name:'Guide'}],7301);
    game=applyAction(game,'learner',{type:'LOCK_PROGRAM',round:1,program:{commands:['NORTH','NORTH','NORTH'],priority:null}});
    expect(project(game,'learner').revealed).toBeNull();
    game=applyAction(game,'guide',{type:'LOCK_PROGRAM',round:1,program:waitProgram()});
    for(let i=0;i<3;i++) game=applyAction(game,'@system',timeoutAction(game));
    expect(view(complete).revision).toBe(game.revision);
    expect(view(complete).ticks.map(tick=>tick.movement)).toEqual(game.history.map(tick=>tick.movements.find(movement=>movement.player==='learner')));
    expect(view(complete).pickup).toEqual(game.history[1]?.parcels[0]);
    expect(reduce(complete,confirm(drafted))).toBe(complete);
    expect(reduce(complete,{type:'skip'})).toBe(complete);
  });

  it('shows real roadworks failures without completing and restores the fixture on retry', () => {
    const drafted = draft(create(),['EAST','WAIT','WAIT']);
    const failed = reduce(drafted,confirm(drafted));
    expect(failed.phase).toBe('needs-retry');
    expect(view(failed).ticks[0]?.movement?.reason).toBe('ROADWORKS');
    expect(view(failed).pickup).toBeNull();
    const retried = reduce(failed,{type:'retry'});
    expect(view(retried)).toEqual(view(create(1)));
    expect(reduce(retried,confirm(drafted))).toBe(retried);
  });

  it('fails closed on invalid edits, empty, stale and unknown confirmations, and skip', () => {
    const initial=create();
    expect(reduce(initial, {type:'set-slot',slot:3,command:'NORTH'} as never)).toBe(initial);
    expect(reduce(initial, {type:'set-slot',slot:1,command:'TELEPORT'} as never)).toBe(initial);
    expect(reduce(initial, {type:'TIMEOUT'} as never)).toBe(initial);
    const empty=reduce(initial,confirm(initial));
    expect(empty.feedback).toBe('fill-slots');
    expect(empty.revision).toBe(initial.revision);
    const drafted=draft(initial,['NORTH','NORTH','NORTH']);
    const edited=reduce(drafted,{type:'set-slot',slot:2,command:null});
    expect(view(edited).canConfirm).toBe(false);
    expect(reduce(edited,confirm(drafted))).toBe(edited);
    expect(reduce(drafted,{...confirm(drafted),revision:-1} as ClockworkTutorialCommand)).toBe(drafted);
    const skipped=reduce(edited,{type:'skip'});
    expect(view(skipped)).toMatchObject({phase:'skipped',slots:[null,null,null],ticks:[],pickup:null});
    expect(reduce(skipped,confirm(skipped))).toBe(skipped);
  });
});
