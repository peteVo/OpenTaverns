import { expect,test } from 'vitest';
import { project, validateGame, type Action } from '@opentaverns/blackout';
import { nextBotAction } from '@opentaverns/blackout/simulate';
import { blackoutPracticeReducer as reduce, blackoutPracticeView, learner, learnerDecision, startBlackoutPractice, type Practice } from './blackout-practice-model';

const ticket = (s: Practice) => ({ attempt:s.attempt, revision:s.game.revision });
const play = (s: Practice, action: Action) => reduce(s, { ...ticket(s), type:'play', action });
const crew = (s: Practice) => reduce(s, { ...ticket(s), type:'crew' });

test('six seeded full shifts cover both factions and outcomes and preserve role projections', () => {
  const winners = new Set<string>(), roles = new Set<string>(), finalRounds = new Set<number>();
  for (const seed of [1, 7, 42, 88, 123, 12345]) {
    let s = startBlackoutPractice(seed);
    roles.add(project(s.game,learner).self!.faction);
    const phases = new Set<string>();
    for (let i=0; i<150 && s.game.phase!=='GAME_OVER'; i++) {
      const current=s.game, data=blackoutPracticeView(s), {view}=data;
      phases.add(view.phase);
      expect(view.truth).toBeNull();
      expect(view).not.toHaveProperty('incidentDeck');
      expect(view).not.toHaveProperty('actionLog');
      expect(project(current).self).toBeNull();
      expect(view.orders?.every(order => !Object.hasOwn(order, 'locked')) ?? true).toBe(true);
      if (data.decision) {
        expect(crew(s)).toBe(s);
        const action=nextBotAction(view, learner)!;
        expect(action).toBeTruthy();
        s=play(s, action);
      } else s=crew(s);
      expect(s.error).toBe(false);
      expect(s.game.revision).toBeGreaterThan(current.revision);
      validateGame(s.game);
    }
    expect(phases.has('SECRET_ACTION')).toBe(true);
    expect(s.game.phase).toBe('GAME_OVER');
    expect(project(s.game,learner).truth?.players).toHaveLength(5);
    winners.add(s.game.winner!);finalRounds.add(s.game.round);
  }
  expect(roles.size).toBe(2);
  expect(winners.size).toBe(2);
  expect(finalRounds.has(8)).toBe(true);
});

test('team assignment uses all real pairs, and duplicate or previous-game commands are ignored', () => {
  let s=startBlackoutPractice(42);
  const confirm={...ticket(s),type:'play',action:{type:'CONFIRM_ROLE'}} as const;
  s=reduce(s,confirm);
  expect(reduce(s,confirm)).toBe(s);
  s=crew(s);
  s=play(s,{type:'ACK_INCIDENT'});
  s=play(s,{type:'START_ASSIGNMENT'});
  expect(learnerDecision(project(s.game,learner))).toBe('lead');
  const sets=blackoutPracticeView(s).teams;
  expect(sets).toHaveLength(30);
  expect(new Set(sets.map(teams=>JSON.stringify(teams))).size).toBe(30);
  for(const teams of sets){
    const changed=play(s,{type:'SET_TEAMS',teams});
    expect(changed.error).toBe(false);
    expect(changed.game.orders.map(order=>order.responders)).toEqual(teams);
  }
  const fresh=reduce(s,{type:'restart',seed:42});
  expect(reduce(fresh,confirm)).toBe(fresh);
});
