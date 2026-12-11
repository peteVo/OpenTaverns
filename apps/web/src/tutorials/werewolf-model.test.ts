import { expect, test } from 'vitest';
import { project } from '@opentaverns/werewolf';
import { createWerewolfTutorial as create, werewolfTutorialReducer as act, werewolfTutorialView as view } from './werewolf-model';
const stage = (s: ReturnType<typeof create>, target: string) => act(s, { type: 'stage', target });
const confirm = (s: ReturnType<typeof create>) => act(s, { type: 'confirm', attempt: s.attempt, version: s.version });

test('only the local Seer sees the genuine inspection; public night reveals no role or target', () => {
  const s = create(), initialPublic = project(s.game, null);
  expect(view(s).targets).toHaveLength(7);
  expect(view(s).note).toBeNull();
  const staged = stage(s,'guide-2');
  expect(staged.game).toBe(s.game);
  const end = confirm(staged);
  expect(end.game.step).toBe('WOLVES');
  expect(end.game.actionLog.map(a => [a.actor,a.action.type])).toEqual([['learner','SEER_CHOICE'],['@system','TIMEOUT']]);
  expect(view(end).note).toEqual({day:1,name:'Bela',role:'Werewolf'});
  expect(project(end.game, 'guide-2').self?.knowledge).toEqual([]);
  const publicView = project(end.game, null);
  expect(publicView.self).toBeNull(); expect(publicView.players.every(p => p.role === null)).toBe(true);
  expect(publicView.history).toEqual(initialPublic.history);
  expect(Object.keys(view(end)).sort()).toEqual(['attempt','day','note','phase','publicNight','selected','targets','version'].sort());
  expect(confirm(end)).toBe(end);
});
test('alternate legal target resolves their own role; rejecting stale and invalid actions never advances time', () => {
  const s = create(), a = stage(s,'guide-2'), b = stage(a,'guide-4');
  expect(stage(s,'learner')).toBe(s); expect(stage(s,'stranger')).toBe(s); expect(confirm(s)).toBe(s);
  expect(act(b,{type:'confirm',attempt:a.attempt,version:a.version})).toBe(b);
  expect(view(confirm(b)).note).toEqual({day:1,name:'Dara',role:'Witch'});
  const c = stage(a,'guide-2'); expect(view(c).selected).toBeNull(); expect(confirm(c)).toBe(c);
  const skip = act(a,{type:'skip'}); expect(skip.game).toBe(s.game); expect(view(skip).note).toBeNull();
  const retry = stage(act(skip,{type:'retry'}),'guide-2');
  expect(act(retry,{type:'confirm',attempt:a.attempt,version:a.version})).toBe(retry);
  expect(retry.game).toEqual(s.game);
});
