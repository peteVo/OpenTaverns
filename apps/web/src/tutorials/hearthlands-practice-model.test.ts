import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, validateGame } from '@opentaverns/hearthlands/browser';
import { hearthlandsPracticeReducer, learner, practiceBotActor, startHearthlandsPractice } from './hearthlands-practice-model';

describe('Hearthlands browser engine & practice model', () => {
  it('completes deterministic 3-seat browser matches with conserved invariants', () => {
    for (const seed of [11, 27, 42]) {
      let game = createGame(
        [{ id: 'p0', name: 'One' }, { id: 'p1', name: 'Two' }, { id: 'p2', name: 'Three' }],
        seed,
      );
      let actions = 0, actionsThisTurn = 0, lastTurn = -1, lastActive = '';
      while (game.phase !== 'GAME_OVER' && actions < 12000) {
        if (game.turn !== lastTurn || game.active !== lastActive) {
          actionsThisTurn = 0; lastTurn = game.turn; lastActive = game.active;
        }
        const actor = game.phase === 'DISCARD_REQUIRED' ? game.discards[0]! : game.active;
        const view = project(game, actor);
        expect(JSON.stringify(view)).not.toContain('"deck"');
        const action = nextBotAction(view, actionsThisTurn);
        game = applyAction(game, actor, action);
        validateGame(game);
        if (['BUILD_TRAIL', 'BUILD_LODGE', 'UPGRADE_HALL', 'SUPPLY_EXCHANGE', 'BUY_CHRONICLE', 'PLAY_CHRONICLE'].includes(action.type)) {
          actionsThisTurn++;
        }
        actions++;
      }
      expect(game.phase).toBe('GAME_OVER');
      expect(game.winner).toBeTruthy();
    }
  });

  it('keeps bots isolated to their own projections and ignores stale steps', () => {
    let state = startHearthlandsPractice(482913);
    expect(practiceBotActor(state.game)).toBeNull();
    const firstSite = state.game.sites.find(s => !s.owner)!;
    state = hearthlandsPracticeReducer(state, { type: 'move', action: { type: 'SETUP_LODGE', site: firstSite.id }, step: 0 });
    expect(state.step).toBe(1);
    const stale = hearthlandsPracticeReducer(state, { type: 'move', action: { type: 'SETUP_TRAIL', link: firstSite.links[0]! }, step: 0 });
    expect(stale.step).toBe(1);

    state = hearthlandsPracticeReducer(state, { type: 'move', action: { type: 'SETUP_TRAIL', link: firstSite.links[0]! }, step: 1 });
    expect(practiceBotActor(state.game)).toBe('practice-bot-1');
    while (practiceBotActor(state.game)) {
      const actor = practiceBotActor(state.game)!;
      const botView = project(state.game, actor);
      expect(botView.players.find(p => p.id === learner)?.revealedCards).toBeUndefined();
      state = hearthlandsPracticeReducer(state, { type: 'bot', step: state.step });
    }
    expect(state.game.active).toBe(learner);
    expect(state.game.phase).toBe('SETUP_REVERSE');

    const restarted = hearthlandsPracticeReducer(state, { type: 'restart', seed: 99, names: ['Du', 'Wren', 'Alder'] });
    expect(restarted.match).toBe(2);
    expect(restarted.step).toBe(0);
    expect(restarted.game.players[0]!.name).toBe('Du');
  });
});
