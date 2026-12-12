import assert from 'node:assert/strict';
import {test} from 'vitest';
import {applyAction,canBuildLodge,createGame,project} from './index';
import {placeSetupLodge,placeSetupTrail,type LodgeSetup} from './setup';

const seats=['learner','guide','mate'].map(id=>({id,name:id}));
const makePublic=(game:ReturnType<typeof createGame>):LodgeSetup=>{
  const {active,phase,setupSite,players,sites,links}=project(game);
  return structuredClone({active,phase,setupSite,
    players:players.map(({id,lodgesLeft})=>({id,lodgesLeft})),sites,links});
};

test('shared browser-safe setup move exactly matches the authoritative forward and reverse lodge and trail placements',()=>{
  let game=createGame(seats,42);
  for (let turn=0;turn<6;turn++) {
    const choices=game.sites.filter(({id})=>canBuildLodge(game,game.active,id,true));
    assert.ok(choices.length>0);
    for(const choice of choices) {
      const session=makePublic(game);
      placeSetupLodge(session,game.active,choice.id);
      const full=applyAction(game,game.active,{type:'SETUP_LODGE',site:choice.id});
      assert.deepEqual(session,makePublic(full));
      assert.deepEqual(full.rng,game.rng);
      assert.equal(full.rngCounter,game.rngCounter);
      assert.equal(full.events.at(-1)?.text,`${game.active} placed a Lodge.`);
    }
    game=applyAction(game,game.active,{type:'SETUP_LODGE',site:choices[0]!.id});
    const trail=game.links.find(item=>!item.owner&&(item.a===game.setupSite||item.b===game.setupSite))!;
    const before=makePublic(game);
    const placement={...before,players:game.players.map(({id,trailsLeft})=>({id,trailsLeft}))};
    const invalid=placement.links.find(l=>l.a!==placement.setupSite&&l.b!==placement.setupSite)!;
    const unchanged=structuredClone(placement);
    assert.throws(()=>placeSetupTrail(placement,'outsider',trail.id),/not seated/);
    assert.throws(()=>placeSetupTrail(placement,game.active,invalid.id),/open Link connected/);
    assert.deepEqual(placement,unchanged);
    assert.equal(placeSetupTrail(placement,game.active,trail.id),game.setupSite);
    const full=applyAction(game,game.active,{type:'SETUP_TRAIL',link:trail.id});
    assert.deepEqual(placement.links,full.links);
    assert.deepEqual(placement.players,full.players.map(({id,trailsLeft})=>({id,trailsLeft})));
    assert.deepEqual(full.rng,game.rng);
    assert.equal(full.rngCounter,game.rngCounter);
    assert.equal(full.setupIndex,game.setupIndex+1);
    assert.deepEqual(full.actionHistory.at(-1),{actor:game.active,action:{type:'SETUP_TRAIL',link:trail.id}});
    assert.ok(full.events.some(e=>e.number>game.eventNumber&&e.text===`${game.active} placed a Trail.`));
    game=full;
  }
  assert.equal(game.phase,'PRODUCTION_REQUIRED');
});

test('rejects invalid attempts before modifying any browser-safe setup field',()=>{
  const game=createGame(seats,42);
  const model=makePublic(game);
  const expectUnchanged=(actor:string,site:number,message:RegExp)=>{
    const before=structuredClone(model);
    assert.throws(()=>placeSetupLodge(model,actor,site),message);
    assert.deepEqual(model,before);
  };
  expectUnchanged('outsider',0,/not seated/);
  expectUnchanged('guide',0,/Wait for your turn/);
  expectUnchanged('learner',-1,/open Site/);
  placeSetupLodge(model,'learner',0);
  expectUnchanged('learner',1,/connected Trail/);
  model.setupSite=null;
  expectUnchanged('learner',0,/open Site/);
  const adjacent=model.links.find(l=>l.a===0||l.b===0)!;
  expectUnchanged('learner',adjacent.a===0?adjacent.b:adjacent.a,/open Site/);
});
