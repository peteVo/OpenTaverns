import { describe, expect, it } from 'vitest';
import { isViewerTurn } from './turn-alert';

describe('isViewerTurn', () => {
  it('handles turn-based games and ignores finished matches or spectators', () => {
    expect(isViewerTurn('hearthlands', { phase: 'MAIN_ACTION', active: 'a' }, 'a')).toBe(true);
    expect(isViewerTurn('hearthlands', { phase: 'MAIN_ACTION', active: 'b' }, 'a')).toBe(false);
    expect(isViewerTurn('lanterns', { phase: 'GAME_OVER', active: 'a' }, 'a')).toBe(false);
    expect(isViewerTurn('lanterns', { phase: 'PLAY', active: 'a' }, null)).toBe(false);
    expect(isViewerTurn('saigon-grid', { phase: 'TURN', currentPlayer: 'p1' }, 'p1')).toBe(true);
  });

  it('handles simultaneous pending states accurately', () => {
    expect(isViewerTurn('deepvault', { phase: 'DELVE', players: [{ id: 'a', inCave: true, pending: null }] }, 'a')).toBe(true);
    expect(isViewerTurn('deepvault', { phase: 'DELVE', players: [{ id: 'a', inCave: true, pending: 'PRESS' }] }, 'a')).toBe(false);
    expect(isViewerTurn('gilded-bid', { phase: 'BID', players: [{ id: 'a', pendingBid: null }] }, 'a')).toBe(true);
    expect(isViewerTurn('marketbell', { phase: 'TRADE', players: [{ id: 'a', pendingOrder: { side: 'HOLD' } }] }, 'a')).toBe(false);
    expect(isViewerTurn('ink-and-ridge', { phase: 'MARK', players: [{ id: 'a', pending: null }] }, 'a')).toBe(true);
    expect(isViewerTurn('werewolf', { phase: 'NIGHT', self: { alive: true, prompt: { submitted: false } } }, 'a')).toBe(true);
    expect(isViewerTurn('werewolf', { phase: 'NIGHT', self: { alive: true, prompt: { submitted: true } } }, 'a')).toBe(false);
  });
});
