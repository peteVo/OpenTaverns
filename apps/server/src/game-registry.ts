import { gameCatalog, type GameId } from '@opentaverns/game-catalog';
import { createGame as createHearthlands, project as projectHearthlands, validateGame as validateHearthlands, type Game as HearthlandsGame, type RandomState } from '@opentaverns/hearthlands';
import * as grid from '@opentaverns/saigon-grid';
import * as blackout from '@opentaverns/blackout';
import * as tidecall from '@opentaverns/tidecall';
import * as werewolf from '@opentaverns/werewolf';
import * as mosaic from '@opentaverns/mosaic';
import * as wildways from '@opentaverns/wildways';
import * as clockwork from '@opentaverns/clockwork-couriers';
import * as starloom from '@opentaverns/starloom';
import * as night from '@opentaverns/night-transit';
import * as cipher from '@opentaverns/cipher';
import * as guild from '@opentaverns/guildforge';
import * as collector from '@opentaverns/collector';
import * as labyrinth from '@opentaverns/labyrinth';
import * as deepvault from '@opentaverns/deepvault';
import * as watchtower from '@opentaverns/watchtower';
import * as inkRidge from '@opentaverns/ink-and-ridge';
import * as gildedBid from '@opentaverns/gilded-bid';
import * as crownlands from '@opentaverns/crownlands';
import * as telegraph from '@opentaverns/telegraph';
import * as railwright from '@opentaverns/railwright';
import * as millbrook from '@opentaverns/millbrook';
import * as marketbell from '@opentaverns/marketbell';
import * as ironbridge from '@opentaverns/ironbridge';
import * as lanterns from '@opentaverns/lanterns';
import { parseCollectorAction, parseCrownlandsAction, parseDeepvaultAction, parseGildedBidAction, parseInkRidgeAction, parseIronbridgeAction, parseLabyrinthAction, parseLanternsAction, parseMarketbellAction, parseMillbrookAction, parseRailwrightAction, parseTelegraphAction, parseWatchtowerAction } from './new-game-actions';

export type AnyGame =
  | HearthlandsGame | grid.Game | blackout.Game | tidecall.Game | werewolf.Game
  | mosaic.Game | wildways.Game | clockwork.Game | starloom.Game | night.Game
  | cipher.Game | guild.Game | collector.Game | labyrinth.Game | deepvault.Game | watchtower.Game | inkRidge.Game | gildedBid.Game | crownlands.Game | telegraph.Game | railwright.Game | millbrook.Game | marketbell.Game | ironbridge.Game | lanterns.Game;

export type AnyView =
  | ReturnType<typeof projectHearthlands> | grid.View | blackout.View | tidecall.View | werewolf.View
  | mosaic.View | wildways.View | clockwork.View | starloom.View | night.View
  | cipher.View | guild.View | collector.View | labyrinth.View | deepvault.View | watchtower.View | inkRidge.View | gildedBid.View | crownlands.View | telegraph.View | railwright.View | millbrook.View | marketbell.View | ironbridge.View | lanterns.View;

export type AdapterSeat = { id: string; name: string };
export type BotSeat = { id: string; bot: boolean };
export type CreateContext = {
  seats: AdapterSeat[];
  seed: number;
  pacing: blackout.Pacing;
  cipherLocale?: cipher.Locale;
  werewolfSettings?: werewolf.Settings;
  nightTransitSettings?: night.Settings;
  hearthlandsRandom?: RandomState;
};

export type BotDifficulty = 'casual' | 'standard';
export type GameAdapter = {
  botPrefix: string;
  create: (ctx: CreateContext) => AnyGame;
  validate: (game: AnyGame) => void;
  project: (game: AnyGame, viewerId: string | null) => AnyView;
  deadlineSeconds: (game: AnyGame, pacing: blackout.Pacing) => number | null;
  apply?: (game: AnyGame, actorId: string, rawAction: unknown, expectedRevision: number | undefined) => AnyGame;
  botStep?: (game: AnyGame, seats: readonly BotSeat[], difficulty?: BotDifficulty) => { game: AnyGame; delayMs: number } | null;
};

function assertExactRevision(expected: number | undefined, current: number, msg: string) {
  if (expected !== current) throw Error(msg);
}
function assertStepRevision(expected: number | undefined, stepRev: number, current: number, msg: string) {
  if (expected === undefined || expected < stepRev || expected > current) throw Error(msg);
}

const blackoutPhaseSeconds: Record<blackout.Pacing, number[]> = {
  RELAXED: [240, 240, 480, 240, 180, 180, 120, 180],
  STANDARD: [120, 120, 240, 120, 90, 90, 60, 90],
  FAST: [60, 60, 90, 60, 45, 45, 35, 45],
};
const blackoutTimedPhases: blackout.Phase[] = [
  'ROLE_REVEAL', 'INCIDENT_REVEAL', 'BRIEFING', 'ASSIGNMENT',
  'SECRET_ACTION', 'RESOLUTION', 'AUDIT_VOTE', 'ROUND_END',
];
const seatsOnly = (seats: AdapterSeat[]) => seats.map(({ id, name }) => ({ id, name }));

export const gameAdapters: Record<GameId, GameAdapter> = {
  hearthlands: {
    botPrefix: 'Wayfarer',
    create: c => createHearthlands(seatsOnly(c.seats), c.seed, c.hearthlandsRandom),
    validate: g => validateHearthlands(g as HearthlandsGame),
    project: (g, v) => projectHearthlands(g as HearthlandsGame, v ?? undefined),
    deadlineSeconds: () => null,
  },
  'saigon-grid': {
    botPrefix: 'Courier',
    create: c => grid.createGame(seatsOnly(c.seats), c.seed),
    validate: g => grid.validateGame(g as grid.Game),
    project: g => grid.project(g as grid.Game),
    deadlineSeconds: () => null,
  },
  blackout: {
    botPrefix: 'Relief',
    create: c => blackout.createGame(seatsOnly(c.seats), c.seed, c.pacing),
    validate: g => blackout.validateGame(g as blackout.Game),
    project: (g, v) => blackout.project(g as blackout.Game, v),
    deadlineSeconds: (g, pacing) => {
      const idx = blackoutTimedPhases.indexOf((g as blackout.Game).phase);
      return idx < 0 ? null : blackoutPhaseSeconds[pacing][idx]!;
    },
  },
  tidecall: {
    botPrefix: 'Wayfarer',
    create: c => tidecall.createGame(seatsOnly(c.seats), c.seed, c.pacing),
    validate: g => tidecall.validateGame(g as tidecall.Game),
    project: (g, v) => tidecall.project(g as tidecall.Game, v),
    deadlineSeconds: (g, pacing) => {
      const phase = (g as tidecall.Game).phase;
      const d = pacing === 'RELAXED' ? [180, 120, 90] : pacing === 'STANDARD' ? [90, 60, 45] : [45, 30, 20];
      return phase === 'MATCH_OVER' ? null : phase === 'FORECAST_REQUIRED' ? d[0]! : phase === 'COMPASS_REQUIRED' ? d[1]! : phase === 'TRICK_PLAY' ? d[2]! : phase === 'ROUND_SCORING' ? 25 : 2;
    },
  },
  werewolf: {
    botPrefix: 'Villager',
    create: c => werewolf.createGame(seatsOnly(c.seats), c.seed, c.werewolfSettings),
    validate: g => werewolf.validateGame(g as werewolf.Game),
    project: (g, v) => werewolf.project(g as werewolf.Game, v),
    deadlineSeconds: g => {
      const ww = g as werewolf.Game;
      return ww.phase === 'GAME_OVER' ? null : ww.phase === 'NIGHT' ? ww.settings.nightSeconds : ww.phase === 'DAY_DISCUSSION' ? (ww.settings.discussionSeconds || null) : ['DAWN', 'VOTE_RESULT'].includes(ww.phase) ? 8 : ({ RELAXED: 180, STANDARD: 90, FAST: 30 }[ww.settings.pacing]);
    },
  },
  mosaic: {
    botPrefix: 'Ceramist',
    create: c => mosaic.createGame(seatsOnly(c.seats), c.seed),
    validate: g => mosaic.validateGame(g as mosaic.Game),
    project: g => mosaic.project(g as mosaic.Game),
    deadlineSeconds: (g, pacing) => g.phase === 'GAME_OVER' ? null : ({ RELAXED: 300, STANDARD: 180, FAST: 60 }[pacing]),
  },
  wildways: {
    botPrefix: 'Wayfinder',
    create: c => wildways.createGame(seatsOnly(c.seats), c.seed),
    validate: g => wildways.validateGame(g as wildways.Game),
    project: g => wildways.project(g as wildways.Game),
    deadlineSeconds: (g, pacing) => g.phase === 'GAME_OVER' ? null : ({ RELAXED: 300, STANDARD: 180, FAST: 60 }[pacing]),
  },
  'clockwork-couriers': {
    botPrefix: 'Courier',
    create: c => clockwork.createGame(seatsOnly(c.seats), c.seed, c.pacing),
    validate: g => clockwork.validateGame(g as clockwork.Game),
    project: (g, v) => clockwork.project(g as clockwork.Game, v),
    deadlineSeconds: (g, pacing) => g.phase === 'MATCH_OVER' ? null : g.phase === 'PLANNING' ? ({ RELAXED: 180, STANDARD: 90, FAST: 45 }[pacing]) : g.phase === 'ROUND_RESULTS' ? 4 : 2,
  },
  starloom: {
    botPrefix: 'Astronomer',
    create: c => starloom.createGame(seatsOnly(c.seats), c.seed),
    validate: g => starloom.validateGame(g as starloom.Game),
    project: g => starloom.project(g as starloom.Game),
    deadlineSeconds: (g, pacing) => g.phase === 'GAME_OVER' ? null : g.phase === 'ROUND_RESULTS' ? 3 : ({ RELAXED: 180, STANDARD: 90, FAST: 45 }[pacing]),
  },
  'night-transit': {
    botPrefix: 'Investigator',
    create: c => night.createGame(seatsOnly(c.seats), c.seed, c.nightTransitSettings),
    validate: g => night.validateGame(g as night.Game),
    project: (g, v) => night.project(g as night.Game, v),
    deadlineSeconds: (g, pacing) => g.phase === 'GAME_OVER' ? null : ({ RELAXED: 180, STANDARD: 90, FAST: 45 }[pacing]),
  },
  cipher: {
    botPrefix: 'Agent',
    create: c => cipher.createGame(c.seats, c.seed, c.cipherLocale),
    validate: g => cipher.validateGame(g as cipher.Game),
    project: (g, v) => cipher.project(g as cipher.Game, v),
    deadlineSeconds: (g, pacing) => g.phase === 'GAME_OVER' ? null : ({ RELAXED: 180, STANDARD: 90, FAST: 45 }[pacing]),
  },
  guildforge: {
    botPrefix: 'Artisan',
    create: c => guild.createGame(c.seats, c.seed),
    validate: g => guild.validateGame(g as guild.Game),
    project: (g, v) => guild.project(g as guild.Game, v),
    deadlineSeconds: () => null,
  },
  collector: {
    botPrefix: 'Curator',
    create: c => collector.createGame(seatsOnly(c.seats), c.seed),
    validate: g => collector.validateGame(g as collector.Game),
    project: (g, v) => collector.project(g as collector.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as collector.Game;
      assertExactRevision(rev, state.revision, 'The gallery changed. Review the latest state.');
      return collector.applyAction(state, actorId, parseCollectorAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as collector.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = collector.nextBotAction(collector.project(state, seat.id), difficulty);
      return action ? { game: collector.applyAction(state, seat.id, action), delayMs: 120 } : null;
    },
  },
  labyrinth: {
    botPrefix: 'Pathfinder',
    create: c => labyrinth.createGame(seatsOnly(c.seats), c.seed),
    validate: g => labyrinth.validateGame(g as labyrinth.Game),
    project: (g, v) => labyrinth.project(g as labyrinth.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as labyrinth.Game;
      assertExactRevision(rev, state.revision, 'The labyrinth shifted. Review the latest state.');
      return labyrinth.applyAction(state, actorId, parseLabyrinthAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as labyrinth.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = labyrinth.nextBotAction(labyrinth.project(state, seat.id), difficulty);
      return action ? { game: labyrinth.applyAction(state, seat.id, action), delayMs: 120 } : null;
    },
  },
  deepvault: {
    botPrefix: 'Delver',
    create: c => deepvault.createGame(seatsOnly(c.seats), c.seed),
    validate: g => deepvault.validateGame(g as deepvault.Game),
    project: (g, v) => deepvault.project(g as deepvault.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as deepvault.Game;
      assertStepRevision(rev, state.stepRevision, state.revision, 'The expedition moved on. Review the latest state.');
      return deepvault.applyAction(state, actorId, parseDeepvaultAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as deepvault.Game;
      const bot = seats.find(s => s.bot && state.players.some(p => p.id === s.id && p.inCave && p.pending === null));
      if (!bot) return null;
      const action = deepvault.nextBotAction(deepvault.project(state, bot.id), difficulty);
      return action ? { game: deepvault.applyAction(state, bot.id, action), delayMs: 120 } : null;
    },
  },
  watchtower: {
    botPrefix: 'Warden',
    create: c => watchtower.createGame(seatsOnly(c.seats), c.seed),
    validate: g => watchtower.validateGame(g as watchtower.Game),
    project: (g, v) => watchtower.project(g as watchtower.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as watchtower.Game;
      assertExactRevision(rev, state.revision, 'The watch changed. Review the latest state.');
      return watchtower.applyAction(state, actorId, parseWatchtowerAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as watchtower.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = watchtower.nextBotAction(watchtower.project(state, seat.id), difficulty);
      return action ? { game: watchtower.applyAction(state, seat.id, action), delayMs: 120 } : null;
    },
  },
  'ink-and-ridge': {
    botPrefix: 'Surveyor',
    create: c => inkRidge.createGame(seatsOnly(c.seats), c.seed),
    validate: g => inkRidge.validateGame(g as inkRidge.Game),
    project: (g, v) => inkRidge.project(g as inkRidge.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as inkRidge.Game;
      assertStepRevision(rev, state.stepRevision, state.revision, 'The survey round moved on. Review the latest state.');
      return inkRidge.applyAction(state, actorId, parseInkRidgeAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as inkRidge.Game;
      const bot = seats.find(s => s.bot && state.players.some(p => p.id === s.id && p.pending === null));
      if (!bot) return null;
      const action = inkRidge.nextBotAction(inkRidge.project(state, bot.id), difficulty);
      return action ? { game: inkRidge.applyAction(state, bot.id, action), delayMs: 120 } : null;
    },
  },
  'gilded-bid': {
    botPrefix: 'Patron',
    create: c => gildedBid.createGame(seatsOnly(c.seats), c.seed),
    validate: g => gildedBid.validateGame(g as gildedBid.Game),
    project: (g, v) => gildedBid.project(g as gildedBid.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as gildedBid.Game;
      assertStepRevision(rev, state.stepRevision, state.revision, 'The auction moved on. Review the latest state.');
      return gildedBid.applyAction(state, actorId, parseGildedBidAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as gildedBid.Game;
      const bot = seats.find(s => s.bot && state.players.some(p => p.id === s.id && p.pendingBid === null));
      if (!bot) return null;
      const action = gildedBid.nextBotAction(gildedBid.project(state, bot.id), difficulty);
      return action ? { game: gildedBid.applyAction(state, bot.id, action), delayMs: 120 } : null;
    },
  },
  crownlands: {
    botPrefix: 'Ruler',
    create: c => crownlands.createGame(seatsOnly(c.seats), c.seed),
    validate: g => crownlands.validateGame(g as crownlands.Game),
    project: (g, v) => crownlands.project(g as crownlands.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as crownlands.Game;
      assertExactRevision(rev, state.revision, 'The realm moved on. Review the latest state.');
      return crownlands.applyAction(state, actorId, parseCrownlandsAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as crownlands.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = crownlands.nextBotAction(crownlands.project(state, seat.id), difficulty);
      return action ? { game: crownlands.applyAction(state, seat.id, action), delayMs: 140 } : null;
    },
  },
  telegraph: {
    botPrefix: 'Operator',
    create: c => telegraph.createGame(seatsOnly(c.seats), c.seed),
    validate: g => telegraph.validateGame(g as telegraph.Game),
    project: (g, v) => telegraph.project(g as telegraph.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as telegraph.Game;
      assertExactRevision(rev, state.revision, 'The relay board moved on. Review the latest state.');
      return telegraph.applyAction(state, actorId, parseTelegraphAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as telegraph.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = telegraph.nextBotAction(telegraph.project(state, seat.id), difficulty);
      return action ? { game: telegraph.applyAction(state, seat.id, action), delayMs: 140 } : null;
    },
  },
  railwright: {
    botPrefix: 'Engineer',
    create: c => railwright.createGame(seatsOnly(c.seats), c.seed),
    validate: g => railwright.validateGame(g as railwright.Game),
    project: (g, v) => railwright.project(g as railwright.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as railwright.Game;
      assertExactRevision(rev, state.revision, 'The rail line moved on. Review the latest state.');
      return railwright.applyAction(state, actorId, parseRailwrightAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as railwright.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = railwright.nextBotAction(railwright.project(state, seat.id), difficulty);
      return action ? { game: railwright.applyAction(state, seat.id, action), delayMs: 140 } : null;
    },
  },
  millbrook: {
    botPrefix: 'Miller',
    create: c => millbrook.createGame(seatsOnly(c.seats), c.seed),
    validate: g => millbrook.validateGame(g as millbrook.Game),
    project: (g, v) => millbrook.project(g as millbrook.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as millbrook.Game;
      assertExactRevision(rev, state.revision, 'The village moved on. Review the latest state.');
      return millbrook.applyAction(state, actorId, parseMillbrookAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as millbrook.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = millbrook.nextBotAction(millbrook.project(state, seat.id), difficulty);
      return action ? { game: millbrook.applyAction(state, seat.id, action), delayMs: 140 } : null;
    },
  },
  marketbell: {
    botPrefix: 'Trader',
    create: c => marketbell.createGame(seatsOnly(c.seats), c.seed),
    validate: g => marketbell.validateGame(g as marketbell.Game),
    project: (g, v) => marketbell.project(g as marketbell.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as marketbell.Game;
      assertStepRevision(rev, state.stepRevision, state.revision, 'The exchange round moved on. Review the latest state.');
      return marketbell.applyAction(state, actorId, parseMarketbellAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as marketbell.Game;
      const bot = seats.find(s => s.bot && state.players.some(p => p.id === s.id && p.pendingOrder === null));
      if (!bot) return null;
      const action = marketbell.nextBotAction(marketbell.project(state, bot.id), difficulty);
      return action ? { game: marketbell.applyAction(state, bot.id, action), delayMs: 120 } : null;
    },
  },
  ironbridge: {
    botPrefix: 'Commander',
    create: c => ironbridge.createGame(seatsOnly(c.seats), c.seed),
    validate: g => ironbridge.validateGame(g as ironbridge.Game),
    project: (g, v) => ironbridge.project(g as ironbridge.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as ironbridge.Game;
      assertExactRevision(rev, state.revision, 'The bridge clash moved on. Review the latest state.');
      return ironbridge.applyAction(state, actorId, parseIronbridgeAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as ironbridge.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = ironbridge.nextBotAction(ironbridge.project(state, seat.id), difficulty);
      return action ? { game: ironbridge.applyAction(state, seat.id, action), delayMs: 140 } : null;
    },
  },
  lanterns: {
    botPrefix: 'Keeper',
    create: c => lanterns.createGame(seatsOnly(c.seats), c.seed),
    validate: g => lanterns.validateGame(g as lanterns.Game),
    project: (g, v) => lanterns.project(g as lanterns.Game, v),
    deadlineSeconds: () => null,
    apply: (g, actorId, raw, rev) => {
      const state = g as lanterns.Game;
      assertExactRevision(rev, state.revision, 'The lantern trick moved on. Review the latest state.');
      return lanterns.applyAction(state, actorId, parseLanternsAction(raw));
    },
    botStep: (g, seats, difficulty = 'standard') => {
      const state = g as lanterns.Game;
      const seat = seats.find(s => s.id === state.active);
      if (!seat?.bot) return null;
      const action = lanterns.nextBotAction(lanterns.project(state, seat.id), difficulty);
      return action ? { game: lanterns.applyAction(state, seat.id, action), delayMs: 140 } : null;
    },
  },
};

export function botSeatName(gameId: GameId, existingBots: number): string {
  return `${gameAdapters[gameId].botPrefix} ${existingBots + 1}`;
}

export const registeredGameIds = Object.keys(gameCatalog) as GameId[];
