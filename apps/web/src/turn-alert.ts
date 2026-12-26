import type { GameId } from '@opentaverns/game-catalog';

/** Returns true when the given viewer currently owes an action in the live match. */
export function isViewerTurn(gameId: GameId, game: unknown, selfId: string | null): boolean {
  if (!selfId || !game || typeof game !== 'object') return false;
  const g = game as Record<string, unknown>;
  const phase = typeof g.phase === 'string' ? g.phase : '';
  if (!phase || phase === 'GAME_OVER' || phase === 'MATCH_OVER' || phase === 'LOBBY') return false;

  const players = Array.isArray(g.players) ? g.players as Record<string, unknown>[] : [];
  const me = players.find(p => p.id === selfId);

  switch (gameId) {
    case 'deepvault':
      return !!me && me.inCave === true && me.pending === null;
    case 'ink-and-ridge':
      return !!me && me.pending === null;
    case 'gilded-bid':
      return !!me && me.pendingBid === null;
    case 'marketbell':
      return !!me && me.pendingOrder === null;
    case 'blackout': {
      const self = g.self as Record<string, unknown> | undefined;
      if (phase === 'ROLE_REVEAL') return !!self && self.confirmed === false;
      if (phase === 'SECRET_ACTION') return Array.isArray(g.assigned) && g.assigned.includes(selfId) && !self?.locked;
      if (phase === 'AUDIT_VOTE') return !!self && !self.voted;
      return g.active === selfId || g.lead === selfId;
    }
    case 'tidecall': {
      const self = g.self as Record<string, unknown> | undefined;
      if (phase === 'FORECAST_REQUIRED') return !!self && self.forecast == null;
      if (phase === 'COMPASS_REQUIRED') return !!self && self.compassPending === true;
      return g.active === selfId || (g.trick as Record<string, unknown> | undefined)?.current === selfId;
    }
    case 'clockwork-couriers': {
      const self = g.self as Record<string, unknown> | undefined;
      return phase === 'PLANNING' && !!self && !self.locked;
    }
    case 'werewolf': {
      const self = g.self as Record<string, unknown> | undefined;
      if (!self || self.alive === false) return false;
      const prompt = self.prompt as Record<string, unknown> | null | undefined;
      return !!prompt && prompt.submitted !== true;
    }
    case 'beacon': {
      const self = g.self as Record<string, unknown> | undefined;
      if (!self) return false;
      if (phase === 'CLUE') return !self.isGuesser && !self.submitted;
      if (phase === 'GUESS') return self.isGuesser === true;
      return phase === 'REVEAL';
    }
    default:
      return g.active === selfId || g.currentPlayer === selfId || g.turn === selfId;
  }
}
