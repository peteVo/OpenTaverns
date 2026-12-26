import { describe, expect, it } from 'vitest';
import { createFixture, normalizeCustomWords, project } from './index';

const sampleWords = Array.from({ length: 30 }, (_, i) => `Lantern${i + 1}`);
const seats = [
  { id: 'a', name: 'Ada' },
  { id: 'b', name: 'Ben' },
  { id: 'c', name: 'Cora' },
  { id: 'd', name: 'Dan' },
];

describe('Cipher custom word packs', () => {
  it('normalizes, trims, and deduplicates case/accent-folded words', () => {
    const raw = [' Café ', 'cafe', ...sampleWords];
    const clean = normalizeCustomWords(raw);
    expect(clean.length).toBe(31);
    expect(clean[0]).toBe('Café');
  });

  it('rejects too few unique words or overly short/long entries', () => {
    expect(() => normalizeCustomWords(sampleWords.slice(0, 20))).toThrow();
    expect(() => normalizeCustomWords(['a', ...sampleWords])).toThrow();
    expect(() => normalizeCustomWords(['x'.repeat(25), ...sampleWords])).toThrow();
  });

  it('builds a valid game exclusively from custom words without leaking keys', () => {
    const game = createFixture(seats, 42, 99, 'en', sampleWords);
    expect(game.words).toHaveLength(20);
    expect(game.words.every(w => sampleWords.includes(w))).toBe(true);
    const guesserView = project(game, 'c');
    expect(guesserView.self?.key).toBeNull();
    const masterView = project(game, 'a');
    expect(masterView.self?.key).toHaveLength(20);
  });
});
