import { describe, expect, it } from 'vitest';
import {
  createNightTransitTutorial, nightTransitTutorialReducer as update, nightTransitTutorialView as view,
  type NightTransitTutorialCommand,
} from './night-transit-model';

const street = { type: 'stage', to: 44, transport: 'Street' } as const;
function confirm(state: ReturnType<typeof createNightTransitTutorial>): NightTransitTutorialCommand {
  return { type: 'confirm', attempt: state.attempt, revision: state.revision, draftVersion: state.draftVersion };
}

describe('Night Transit tutorial', () => {
  it('previews the real seed-42 54 → 44 Street edge before committing one Shadow step', () => {
    const initial = createNightTransitTutorial();
    expect(view(initial)).toMatchObject({ station: { id: 54 }, guidedRoute: { to: 44, transport: 'Street' }, canConfirm: false, publicClue: null });
    const staged = update(initial, street);
    expect(view(staged)).toMatchObject({ revision: 0, draftVersion: 1, stagedRoute: { to: 44, transport: 'Street' }, station: { id: 54 }, canConfirm: true, publicClue: null });

    const finished = update(staged, confirm(staged));
    expect(view(finished)).toMatchObject({
      phase: 'complete', revision: 1, station: { id: 44 }, publicClue: { step: 1, transport: 'Street', sighting: null },
      veilRemaining: 4, doublesRemaining: 2, canConfirm: false,
    });
    expect(Object.keys(view(finished).publicClue!).sort()).toEqual(['sighting', 'step', 'transport']);
    expect(Object.keys(view(finished)).sort()).toEqual([
      'attempt', 'canConfirm', 'doublesRemaining', 'draftVersion', 'feedback', 'guidedRoute', 'phase',
      'publicClue', 'revision', 'routes', 'stagedRoute', 'station', 'veilRemaining',
    ]);
    expect(update(finished, confirm(staged))).toBe(finished);
  });

  it('rejects a wrong transport and stale or missing confirmation without committing', () => {
    const initial = createNightTransitTutorial();
    expect(view(update(initial, confirm(initial))).feedback).toBe('choose-route');
    const staged = update(initial, street);
    for (const command of [
      { type: 'confirm', attempt: 9, revision: 0, draftVersion: 1 },
      { type: 'confirm', attempt: 0, revision: 1, draftVersion: 1 },
      { type: 'confirm', attempt: 0, revision: 0, draftVersion: 0 },
    ] as const) expect(update(staged, command)).toBe(staged);
    const wrongTicket = (['Tram', 'Metro'] as const).find(transport => !view(staged).routes.some(route => route.to === 44 && route.transport === transport));
    expect(wrongTicket).toBeDefined();
    const invalid = update(staged, { type: 'stage', to: 44, transport: wrongTicket! });
    expect(view(update(initial, { type: 'stage', to: 999, transport: 'Street' })).feedback).toBe('invalid-route');
    expect(view(invalid)).toMatchObject({ phase: 'playing', revision: 0, feedback: 'invalid-route', canConfirm: false, stagedRoute: null, station: { id: 54 }, publicClue: null });
    expect(update(invalid, confirm(staged))).toBe(invalid);
    const unstaged = update(staged, { type: 'undo' });
    expect(view(unstaged)).toMatchObject({ stagedRoute: null, canConfirm: false, draftVersion: 2 });
    expect(update(unstaged, confirm(staged))).toBe(unstaged);
  });

  it('skips without moving or emitting a clue and retry invalidates a prior attempt', () => {
    const staged = update(createNightTransitTutorial(), street);
    const skipped = update(staged, { type: 'skip' });
    expect(view(skipped)).toMatchObject({ phase: 'skipped', revision: 0, stagedRoute: null, station: { id: 54 }, routes: [], publicClue: null });
    expect(update(skipped, confirm(staged))).toBe(skipped);
    const retried = update(skipped, { type: 'retry' });
    const restaged = update(retried, street);
    expect(view(restaged)).toMatchObject({ phase: 'playing', attempt: 1, revision: 0, draftVersion: 1 });
    expect(update(restaged, confirm(staged))).toBe(restaged);
    expect(view(update(restaged, confirm(restaged))).station.id).toBe(44);
  });
});
