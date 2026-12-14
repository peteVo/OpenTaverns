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
  expect(Object.keys(view(end)).sort()).toEqual(['attempt','ballot','day','note','phase','publicNight','selected','survivors','targets','version'].sort());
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

test('dawn is a real public transition and does not reveal the private note', () => {
  const opening = create();
  const discovery = confirm(stage(opening, 'guide-2'));
  const dawn = {type:'dawn', attempt:discovery.attempt, version:discovery.version} as const;
  expect(view(discovery)).toMatchObject({phase:'discovery', publicNight:true, survivors:null});
  expect(act(opening, dawn)).toBe(opening);
  expect(act(discovery, {...dawn, attempt:1})).toBe(discovery);
  expect(act(discovery, {...dawn, version:0})).toBe(discovery);
  const completed = act(discovery, dawn);
  expect(completed.game.actionLog.slice(-2).map(entry => [entry.actor,entry.action.type])).toEqual([['@system','TIMEOUT'],['@system','TIMEOUT']]);
  expect(view(completed)).toMatchObject({phase:'complete', publicNight:false, survivors:8, day:1, note:view(discovery).note});
  const village = project(completed.game, null);
  expect(village.phase).toBe('DAWN');
  expect(village.players.every(p => p.role === null)).toBe(true);
  expect(village.self).toBeNull();
  expect(village.truth).toBeNull();
  expect(project(completed.game, 'guide-2').self?.knowledge).toEqual([]);
  expect(act(completed, dawn)).toBe(completed);
});

test('dawn opens a genuine ballot; the village only sees the count once the vote closes', () => {
  const opening=create(), discovered=confirm(stage(opening,'guide-2'));
  const step = (s:ReturnType<typeof create>, type:'dawn'|'openVote'|'sealVote'|'tally') =>
    act(s,{type,attempt:s.attempt,version:s.version});
  const voting=step(step(discovered,'dawn'),'openVote');
  expect(project(voting.game,null).phase).toBe('VILLAGE_VOTE');
  expect(step(voting,'sealVote')).toBe(voting);
  expect(act(voting,{type:'stageVote',target:'guide-5'})).toBe(voting);
  for(const [target,results,winner] of [
    ['guide-3',[{name:'Bela',votes:1},{name:'Cato',votes:2}],'Cato'],
    [null,[{name:'Bela',votes:1},{name:'Cato',votes:1}],null],
  ] as const){
    const drafted=act(voting,{type:'stageVote',target});
    expect(act(drafted,{type:'sealVote',attempt:0,version:voting.version})).toBe(drafted);
    const sealed=step(drafted,'sealVote');
    expect(project(sealed.game,'learner').self?.prompt?.locked).toBe(true);
    expect(project(sealed.game,null).voteResults).toEqual([]);
    expect(view(sealed).ballot?.results).toBeNull();
    expect(view(sealed).note).toEqual(view(discovered).note);
    const closed=step(sealed,'tally');
    expect(view(closed).ballot).toMatchObject({results,winner});
    expect(project(closed.game,null).voteResults.at(-1)?.result).toBe(winner?'guide-3':null);
    expect(project(closed.game,null).truth).toBeNull();
    expect(step(closed,'tally')).toBe(closed);
  }
});
