import { expect, test } from 'vitest';
import { project } from '@opentaverns/blackout';
import { createBlackoutTutorial as start, blackoutTutorialReducer as act, blackoutTutorialView as view } from './blackout-model';
const confirm = (s: ReturnType<typeof start>) => ({type:'confirm' as const, attempt:s.attempt, version:s.version, revision:s.game.revision});
test('private practice response uses the engine; public board shows only sealed headcount', () => {
  const initial = start(), draft = act(initial,{type:'select',choice:'STABILIZE'}), done = act(draft,confirm(draft));
  expect(draft.game).toBe(initial.game);
  expect(done.game.revision).toBe(initial.game.revision + 1);
  expect(done.game.actionLog.at(-1)).toEqual({actor:'learner',action:{type:'LOCK_RESPONSE',response:'STABILIZE'}});
  expect(project(done.game).self).toBeNull();
  expect(project(done.game,'guide-1').self?.lockedResponse).toBeNull();
  expect(view(done)).toMatchObject({phase:'sealed', outcome:null, privateReceipt:'STABILIZE', orderId:'R1A', sealed:1, assigned:2});
  expect(Object.keys(view(done)).sort()).toEqual(['phase','attempt','version','revision','choice','hint','privateReceipt','orderId','sealed','assigned','outcome'].sort());
  expect(act(done, confirm(done))).toBe(done);
});
test('diagnosis is explained without secretly submitting; stale or cleared draft cannot lock', () => {
  const a = act(start(),{type:'select',choice:'DIAGNOSE'}), b = act(a,confirm(a));
  expect(b.hint).toBe(true); expect(b.game).toBe(a.game);
  const c = act(b,{type:'select',choice:'STABILIZE'}); expect(act(c,confirm(a))).toBe(c);
  const d = act(c,{type:'select',choice:'STABILIZE'}); expect(act(d,confirm(d))).toBe(d);
});
test('skip, retry, and delayed confirmations never affect a new attempt', () => {
  const a = act(start(),{type:'select',choice:'STABILIZE'}), skipped = act(a,{type:'skip'}), b = act(skipped,{type:'retry'});
  expect(view(skipped)).toMatchObject({phase:'skipped',sealed:0,privateReceipt:null});
  const c = act(b,{type:'select',choice:'STABILIZE'}); expect(act(c,confirm(a))).toBe(c);
  expect(b.game).toEqual(start().game);
});

test('resolves a sealed dispatch to public aggregate progress without individual choices', () => {
  const opening = start(), draft = act(opening,{type:'select',choice:'STABILIZE'});
  const sealed = act(draft,confirm(draft));
  const resolve = {...confirm(sealed), type:'resolve' as const};
  expect(act(draft, resolve)).toBe(draft);
  expect(act(sealed, {...resolve, revision:opening.game.revision})).toBe(sealed);
  const completed = act(sealed, resolve);
  expect(completed.game.actionLog.at(-1)).toEqual({actor:'@system',action:{type:'TIMEOUT'}});
  expect(project(completed.game).phase).toBe('RESOLUTION');
  expect(project(completed.game).self).toBeNull();
  expect(project(completed.game).truth).toBeNull();
  expect(project(completed.game).orders?.[0]).not.toHaveProperty('locked');
  expect(view(completed)).toMatchObject({phase:'complete', privateReceipt:'STABILIZE', sealed:2,
    outcome:{progress:2, required:1, success:true}});
  expect(act(completed, resolve)).toBe(completed);
});
