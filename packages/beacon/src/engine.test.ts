import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project } from './index';
import { beaconPacks } from './packs';
import { simulateMatch } from './simulate';

const seats = [
  { id: 'a', name: 'Ada' },
  { id: 'b', name: 'Ben' },
  { id: 'c', name: 'Cora' },
  { id: 'd', name: 'Dan' },
];

describe('Beacon engine', () => {
  it('hides secret word from guesser/spectator and hides pending clues between clue-givers', () => {
    let g = createGame(seats, 1);
    const guesserView = project(g, 'a');
    expect(guesserView.secretWord).toBeNull();
    expect(project(g, null).secretWord).toBeNull();
    expect(project(g, 'b').secretWord).toBe(g.current.word);

    g = applyAction(g, 'b', { type: 'SUBMIT_CLUE', revision: g.revision, clue: 'alpha' });
    // Negative hidden-info check: other clue-givers, guesser, and spectators cannot see Ben's pending clue!
    expect(project(g, 'c').visibleClues).toEqual([]);
    expect(project(g, 'c').self?.ownClue).toBeNull();
    expect(project(g, 'a').visibleClues).toEqual([]);
    expect(project(g, null).visibleClues).toEqual([]);
    expect(project(g, 'b').self?.ownClue).toBe('alpha');
    expect(() => applyAction(g, 'b', { type: 'SUBMIT_CLUE', revision: g.revision, clue: 'second' })).toThrow();
    expect(() => applyAction(g, 'c', { type: 'SUBMIT_CLUE', revision: g.revision, clue: g.current.word })).toThrow();

    g = applyAction(g, 'c', { type: 'SUBMIT_CLUE', revision: g.revision, clue: 'Alphas' }); // duplicate stem!
    g = applyAction(g, 'd', { type: 'SUBMIT_CLUE', revision: g.revision, clue: 'unique' });
    expect(g.phase).toBe('GUESS');
    expect(project(g, 'a').visibleClues).toEqual(['unique']);
  });

  it('ships valid native word packs across en/de/vi/fr/es', () => {
    const wordRx = /^\p{L}[\p{L}\p{M}-]*$/u;
    for (const locale of ['en', 'de', 'vi', 'fr', 'es'] as const) {
      const pack = beaconPacks[locale];
      expect(pack.length).toBeGreaterThanOrEqual(40);
      for (const entry of pack) {
        expect(entry.word).toMatch(wordRx);
        expect(entry.clues.length).toBeGreaterThanOrEqual(4);
        for (const c of entry.clues) expect(c).toMatch(wordRx);
      }
    }
  });

  it('completes 1,000 bot matches across 3–8 players with zero errors', () => {
    let done = 0;
    for (let i = 0; i < 1000; i++) {
      const players = 3 + (i % 6);
      const res = simulateMatch(players, i + 1, i % 2 === 0 ? 'standard' : 'casual');
      if (res.result === 'win' || res.result === 'loss') done++;
    }
    expect(done).toBe(1000);
  });
});
