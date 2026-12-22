import { afterEach, describe, expect, it } from 'vitest';
import { isSoundEnabled, playCue, setSoundEnabled } from '../sound';

describe('synthesized tactile audio', () => {
  afterEach(() => {
    setSoundEnabled(false);
  });

  it('starts muted by default and is a safe no-op without AudioContext', () => {
    expect(isSoundEnabled()).toBe(false);
    expect(playCue('card')).toBe(false);
    setSoundEnabled(true);
    expect(isSoundEnabled()).toBe(true);
    // In Node without window.AudioContext, playCue returns false cleanly instead of throwing.
    expect(playCue('turn')).toBe(false);
  });
});
