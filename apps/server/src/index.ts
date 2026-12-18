import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { parse, serialize } from 'cookie';
import { z } from 'zod';
import { gameCatalog, gameIds, isNewGame, type GameId } from '@opentaverns/game-catalog';
import { applyAction, createGame, project, validateGame, type Action, type Game, type RandomState, type View } from '@opentaverns/hearthlands';
import { TableStore } from './storage';
import { readTailnetPilot } from './tailnet-pilot';
import { AsyncMatchStore } from './async-match-store';
import { asyncMosaicHandler } from './async-mosaic-http';
import type { AsyncMosaic } from './async-match';
import { PartyInboxStore, partyInboxHandler } from './party-inbox';
import { captureMosaicArchive } from './mosaic-archive';
import { MosaicArchiveStore, mosaicHistoryLifetimeMs } from './mosaic-archive-store';
import { TidecallScorecardStore,tidecallScorecardLifetimeMs } from './tidecall-scorecard-store';
import { BlackoutRecapStore, blackoutRecapLifetimeMs } from './blackout-recap-store';
import { StarloomArchiveStore } from './starloom-archive-store';
import { starloomHistoryLifetimeMs } from './starloom-archive';
import { WildwaysArchiveStore } from './wildways-archive-store';
import { wildwaysHistoryLifetimeMs } from './wildways-archive';
import { ClockworkArchiveStore } from './clockwork-archive-store';
import { clockworkHistoryLifetimeMs } from './clockwork-archive';
import { NightTransitArchiveStore, nightHistoryLifetimeMs, nightHistorySeal } from './night-transit-archive-store';
import { HearthlandsReviewStore, hearthlandsReviewLifetimeMs } from './hearthlands-review-store';
import { SaigonGridReviewStore, saigonGridReviewLifetimeMs } from './saigon-grid-review-store';
import { WerewolfReviewStore, werewolfReviewLifetimeMs } from './werewolf-review-store';
import { resolveHistoryKey } from './history-keys';
import { extractPlayerOutcomes, LocalHistoryStore, localHistoryLifetimeMs, maxEntriesPerOwner, summarizeLocalHistory } from './local-history-store';
import { linkedRoomActor, localPartyHandler, privatePartyOrigin, resolvePartyIdentityKey, type PartyRoomBridge } from './party-http';
import { matchesCompletedPartyRoom, matchesPartyRoom, partyLinkSchema, partyRosterDigest, partySeatId, type PartyLink } from './party-room';
import { getPartyResult } from './party-result';
import { nextBotAction } from '@opentaverns/hearthlands/simulate';
import { createScenario as createHearthlandsScenario, scenarioNames as hearthlandsScenarioNames } from '@opentaverns/hearthlands/scenarios';
import * as grid from '@opentaverns/saigon-grid';
import { nextBotAction as nextGridBotAction } from '@opentaverns/saigon-grid/simulate';
import { createScenario, scenarioNames } from '@opentaverns/saigon-grid/scenarios';
import * as blackout from '@opentaverns/blackout';
import { nextBotAction as nextBlackoutBotAction } from '@opentaverns/blackout/simulate';
import { createScenario as createBlackoutScenario, scenarioNames as blackoutScenarioNames } from '@opentaverns/blackout/scenarios';
import * as tidecall from '@opentaverns/tidecall';
import * as werewolf from '@opentaverns/werewolf';
import * as mosaic from '@opentaverns/mosaic';
import * as wildways from '@opentaverns/wildways';
import * as cipher from '@opentaverns/cipher';
import { cipherReplaySeal, createCipherReplayPreview } from './cipher-replay-preview';
import * as guild from '@opentaverns/guildforge';
import { createGuildforgeReplayPreview, guildforgeReplaySeal, handleGuildforgeReplayPreview } from './guildforge-replay-preview';
import {parseCipherAction,parseGuildAction} from './new-game-actions';
import * as night from '@opentaverns/night-transit';
import { nextBotAction as nextNightBotAction } from '@opentaverns/night-transit/simulate';
import { createScenario as createNightScenario, scenarioNames as nightScenarioNames } from '@opentaverns/night-transit/scenarios';
import * as starloom from '@opentaverns/starloom';
import { nextBotAction as nextStarloomBotAction } from '@opentaverns/starloom/simulate';
import { createScenario as createStarloomScenario, scenarioNames as starloomScenarioNames } from '@opentaverns/starloom/scenarios';
import * as clockwork from '@opentaverns/clockwork-couriers';
import { nextBotAction as nextClockworkBotAction } from '@opentaverns/clockwork-couriers/simulate';
import { createScenario as createClockworkScenario, scenarioNames as clockworkScenarioNames } from '@opentaverns/clockwork-couriers/scenarios';
import { nextBotAction as nextMosaicBotAction } from '@opentaverns/mosaic/simulate';
import { createScenario as createMosaicScenario, scenarioNames as mosaicScenarioNames } from '@opentaverns/mosaic/scenarios';
import { nextBotAction as nextWildwaysBotAction } from '@opentaverns/wildways/simulate';
import { createScenario as createWildwaysScenario, scenarioNames as wildwaysScenarioNames } from '@opentaverns/wildways/scenarios';
import { nextBotAction as nextWerewolfBotAction } from '@opentaverns/werewolf/simulate';
import { createScenario as createWerewolfScenario, scenarioNames as werewolfScenarioNames } from '@opentaverns/werewolf/scenarios';
import { nextBotAction as nextTidecallBotAction } from '@opentaverns/tidecall/simulate';
import { createScenario as createTidecallScenario, scenarioNames as tidecallScenarioNames } from '@opentaverns/tidecall/scenarios';

const linkedNightHistorySeal=z.strictObject({opening:nightHistorySeal,terminal:z.literal(true).optional()});
type Seat = { id: string; name: string; token?: string; connected: boolean; bot: boolean };
type Room = { matchId: string; code: string; inviteUrl: string; gameId: GameId; cipherLocale?: cipher.Locale; cipherReplay?: z.infer<typeof cipherReplaySeal>; guildforgeReplay?: z.infer<typeof guildforgeReplaySeal>; nightHistory?: z.infer<typeof linkedNightHistorySeal>; partyLink?: PartyLink; host: string; hostOnly?: { id: string; name: string; token: string }; seats: Seat[]; spectators: Map<string, string>; game: Game | grid.Game | blackout.Game | tidecall.Game | werewolf.Game | mosaic.Game | wildways.Game | clockwork.Game | starloom.Game | night.Game | cipher.Game | guild.Game | null; sockets: Map<string, Set<WebSocket>>; controllers: Map<string, WebSocket>; seenActions: Set<string>; created: number; seed: number; debugSeed: boolean; botTurn: string; botActionsThisTurn: number; botsRunning: boolean; deadlineAt: number | null; graceUsed: boolean; pacing: blackout.Pacing; werewolfSettings?: werewolf.Settings; nightTransitSettings?:night.Settings; paused: boolean; resumeMs: number | null };
type SavedRoom = Omit<Room, 'sockets' | 'controllers' | 'botsRunning' | 'spectators' | 'seenActions' | 'paused' | 'resumeMs'> & { spectators: [string, string][]; seenActions: string[]; savedAt: number };
const rooms = new Map<string, Room>();
const admittedPartyRooms = new WeakSet<Room>();
const finishedPartyRooms = new WeakSet<Room>();
const development = process.argv.includes('--development');
if (process.argv.includes('--check-tailnet-pilot')) {
  try {
    if (!readTailnetPilot(process.env, development, 'check')) throw Error('Set OPENTAVERNS_TAILNET_PILOT=1 for the check.');
    console.log('Pilot configuration and directories passed. Nothing was started or written. Tailnet policy, HTTPS and device access were not checked.');
    process.exit(0);
  } catch (error) {
    // Config validation errors are static. Hide path-bearing filesystem diagnostics here.
    const reason = error instanceof Error && !('code' in error) ? error.message : 'Pilot storage could not be inspected.';
    console.error('Pilot setup check failed: ' + reason);
    process.exit(1);
  }
}
const tailnetPilot = readTailnetPilot(process.env, development);
const pilotOrigin = tailnetPilot ? (req: IncomingMessage) =>
  tailnetPilot.accepts(req, req.headers.upgrade !== undefined) ? tailnetPilot.origin : undefined : undefined;
const partyOrigin = pilotOrigin ?? privatePartyOrigin(development);
const loopbackOnly = process.argv.includes('--loopback');
const newGamesAllowed = process.env.OPENTAVERNS_DISABLE_NEW_GAMES !== '1';
const newGamesEnabled = development && process.env.OPENTAVERNS_NEW_GAMES_PREVIEW === '1';
const sealedPreviewCodes = new Set<string>();
const port = Number(process.argv.find(arg => arg.startsWith('--port='))?.slice(7) || process.env.PORT || 3000);
const gameNightDisabled = !tailnetPilot && process.env.OPENTAVERNS_DISABLE_GAME_NIGHT === '1';
const store = new TableStore<SavedRoom>(resolve(tailnetPilot?.dataPath || process.env.OPENTAVERNS_DATA_DIR || fileURLToPath(new URL('../../../data', import.meta.url))), process.env.OPENTAVERNS_ADMIN_KEY);
process.once('exit', () => store.close());
const partyPreviewKey = resolvePartyIdentityKey(store.directory, store.adminKey, {
  disabled: gameNightDisabled,
  configuredKey: process.env.OPENTAVERNS_PARTY_IDENTITY_KEY,
  requireConfigured: !!tailnetPilot,
});
const partyKeyRaw = partyPreviewKey?.toString('base64url') ?? process.env.OPENTAVERNS_PARTY_IDENTITY_KEY ?? '';
const historyDisabled = !!tailnetPilot || process.env.OPENTAVERNS_DISABLE_HISTORY === '1';
const localArchiveDisabled = historyDisabled || process.env.OPENTAVERNS_DISABLE_ARCHIVE === '1';
const archiveOn = (flag: string | undefined) => !historyDisabled && flag !== '0';
const otherConfiguredKeys = [
  store.adminKey,
  partyKeyRaw,
  process.env.OPENTAVERNS_NIGHT_HISTORY_KEY ?? '',
  process.env.OPENTAVERNS_STARLOOM_HISTORY_KEY ?? '',
  process.env.OPENTAVERNS_WILDWAYS_HISTORY_KEY ?? '',
  process.env.OPENTAVERNS_CLOCKWORK_HISTORY_KEY ?? '',
  process.env.OPENTAVERNS_BLACKOUT_RECAP_KEY ?? '',
  process.env.OPENTAVERNS_TIDECALL_SCORECARD_KEY ?? '',
  process.env.OPENTAVERNS_CIPHER_REPLAY_KEY ?? '',
  process.env.OPENTAVERNS_GUILDFORGE_REPLAY_KEY ?? '',
  process.env.OPENTAVERNS_LOCAL_HISTORY_KEY ?? '',
];
function otherKeysExcept(ownEnv: string | undefined) {
  return otherConfiguredKeys.filter(k => k && k !== ownEnv);
}
const mosaicArchive=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_MOSAIC_REPLAY_PREVIEW))return null;
  try {
    const archive=new MosaicArchiveStore(store.directory);
    archive.prune();
    return archive;
  }catch{console.error('Local Mosaic replay storage is unavailable.');return null;}
})();
const starloomArchive=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_STARLOOM_HISTORY_PREVIEW))return null;
  try{
    const raw=process.env.OPENTAVERNS_STARLOOM_HISTORY_KEY;
    const key=resolveHistoryKey(store.directory,'starloom-history',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    const archive=new StarloomArchiveStore(store.directory,key);
    archive.prune();
    return archive;
  }catch{console.error('Local Starloom history storage is unavailable.');return null;}
})();
const wildwaysArchive=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_WILDWAYS_HISTORY_PREVIEW))return null;
  try{
    const raw=process.env.OPENTAVERNS_WILDWAYS_HISTORY_KEY;
    const key=resolveHistoryKey(store.directory,'wildways-history',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    const archive=new WildwaysArchiveStore(store.directory,key);
    archive.prune();
    return archive;
  }catch{console.error('Local Wildways history storage is unavailable.');return null;}
})();
const clockworkArchive=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_CLOCKWORK_HISTORY_PREVIEW))return null;
  try{
    const raw=process.env.OPENTAVERNS_CLOCKWORK_HISTORY_KEY;
    const key=resolveHistoryKey(store.directory,'clockwork-history',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    const archive=new ClockworkArchiveStore(store.directory,key);
    archive.prune();
    return archive;
  }catch{console.error('Local Clockwork Couriers history storage is unavailable.');return null;}
})();
const blackoutRecap=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_BLACKOUT_RECAP_PREVIEW))return null;
  try{
    const raw=process.env.OPENTAVERNS_BLACKOUT_RECAP_KEY;
    const key=resolveHistoryKey(store.directory,'blackout-recap',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    const recap=new BlackoutRecapStore(store.directory,key);
    recap.prune();
    return recap;
  }catch{console.error('Local Blackout recap storage is unavailable.');return null;}
})();
const tidecallScorecards=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_TIDECALL_SCORECARD_PREVIEW))return null;
  try{
    const raw=process.env.OPENTAVERNS_TIDECALL_SCORECARD_KEY;
    const key=resolveHistoryKey(store.directory,'tidecall-scorecard',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    const cards=new TidecallScorecardStore(store.directory,key);
    cards.prune();
    return cards;
  }catch{console.error('Local Tidecall scorecard storage is unavailable.');return null;}
})();
const nightArchive=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_NIGHT_HISTORY_PREVIEW))return null;
  try {
    const raw=process.env.OPENTAVERNS_NIGHT_HISTORY_KEY;
    const key=resolveHistoryKey(store.directory,'night-transit-history',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    // Party completion receipts use this same seconds-resolution clock.
    const archive=new NightTransitArchiveStore(store.directory,key,{now:()=>Math.floor(Date.now()/1000)*1000});
    archive.prune();
    return archive;
  }catch{console.error('Local Night Transit history storage is unavailable.');return null;}
})();
const hearthlandsReviews=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_HEARTHLANDS_REVIEW_PREVIEW))return null;
  try{
    const key=resolveHistoryKey(store.directory,'hearthlands-review',{disabled:false,forbiddenKeys:otherConfiguredKeys});
    if(!key)return null;
    const reviews=new HearthlandsReviewStore(store.directory,key);
    reviews.prune();
    return reviews;
  }catch{console.error('Local Hearthlands review storage is unavailable.');return null;}
})();
const saigonGridReviews=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_SAIGON_GRID_REVIEW_PREVIEW))return null;
  try{
    const key=resolveHistoryKey(store.directory,'saigon-grid-review',{disabled:false,forbiddenKeys:otherConfiguredKeys});
    if(!key)return null;
    const reviews=new SaigonGridReviewStore(store.directory,key);
    reviews.prune();
    return reviews;
  }catch{console.error('Local Saigon Grid review storage is unavailable.');return null;}
})();
const werewolfReviews=(()=>{
  if(!partyPreviewKey||!archiveOn(process.env.OPENTAVERNS_WEREWOLF_REVIEW_PREVIEW))return null;
  try{
    const key=resolveHistoryKey(store.directory,'werewolf-review',{disabled:false,forbiddenKeys:otherConfiguredKeys});
    if(!key)return null;
    const reviews=new WerewolfReviewStore(store.directory,key);
    reviews.prune();
    return reviews;
  }catch{console.error('Local Werewolf review storage is unavailable.');return null;}
})();
const localHistory=(()=>{
  if(localArchiveDisabled)return null;
  try{
    const raw=process.env.OPENTAVERNS_LOCAL_HISTORY_KEY;
    const key=resolveHistoryKey(store.directory,'local-history',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    const history=new LocalHistoryStore(store.directory,key);
    history.prune();
    return history;
  }catch{console.error('Local archive storage is unavailable.');return null;}
})();
const cipherReplayPreview=(()=>{
  if(!newGamesAllowed||!archiveOn(process.env.OPENTAVERNS_CIPHER_REPLAY_PREVIEW))return null;
  try {
    const raw=process.env.OPENTAVERNS_CIPHER_REPLAY_KEY;
    const key=resolveHistoryKey(store.directory,'cipher-replay',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
    if(!key)return null;
    return createCipherReplayPreview(store.directory,key,otherKeysExcept(raw),partyOrigin);
  }catch{console.error('Local Cipher replay storage is unavailable.');return null;}
})();
const cipherReplayRoom=(room:Room)=>room.gameId==='cipher'&&room.game ? room as Room & {game:cipher.Game} : undefined;
function archiveCipher(room:Room){
  const candidate=cipherReplayRoom(room);
  if(!candidate)return;
  try{cipherReplayPreview?.archive(candidate);}catch{/* A private archive failure must not undo the committed game. */}
}
const guildforgeReplayKey=(()=>{
  if(!newGamesAllowed||!archiveOn(process.env.OPENTAVERNS_GUILDFORGE_REPLAY_PREVIEW))return null;
  try{
    const raw=process.env.OPENTAVERNS_GUILDFORGE_REPLAY_KEY;
    return resolveHistoryKey(store.directory,'guildforge-replay',{disabled:false,configuredKey:raw,forbiddenKeys:otherKeysExcept(raw)});
  }catch{return null;}
})();
const guildforgeReplayPreview=createGuildforgeReplayPreview(store.directory,{
  development:!!guildforgeReplayKey,
  enabled:'1',
  keyInput:process.env.OPENTAVERNS_GUILDFORGE_REPLAY_KEY,
  key:guildforgeReplayKey,
  otherKeys:otherKeysExcept(process.env.OPENTAVERNS_GUILDFORGE_REPLAY_KEY),
  requestOrigin:partyOrigin,
});
const guildforgeReplayRoom=(room:Room)=>room.gameId==='guildforge'&&room.game ? room as Room & {game:guild.Game} : undefined;
function prepareGuildforgeReplay(room:Room){
  const candidate=guildforgeReplayRoom(room);
  if(!candidate)return;
  delete candidate.guildforgeReplay; // A rematch never inherits the previous binding.
  const recorded=guildforgeReplayPreview?.prepare(candidate);
  if(recorded){
    candidate.game=recorded.game;
    candidate.guildforgeReplay=recorded.seal;
  }
}
function archiveGuildforge(room:Room){
  const candidate=guildforgeReplayRoom(room);
  if(candidate)guildforgeReplayPreview?.archiveCommitted(candidate);
}
const nightHistoryPath=/^\/api\/parties\/([a-f0-9]{48})\/night-transit-history(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]{0,2}))?$/;
const nightHistoryPrefix=/^\/api\/parties\/[a-f0-9]{48}\/night-transit-history(?:[/?]|$)/;
const replayPath=/^\/api\/parties\/([a-f0-9]{48})\/mosaic-history(?:\/([a-f0-9]{24})\/(0|[1-9]|[1-3][0-9]|40))?$/;

for (const saved of store.load()) {
  if (isNewGame(saved.gameId)) {
    if (!newGamesAllowed) { sealedPreviewCodes.add(saved.code); continue; }
    if (saved.gameId === 'cipher' && (!['en','de','vi'].includes(saved.cipherLocale ?? '') || (saved.game && (saved.game as cipher.Game).locale !== saved.cipherLocale))) throw Error('Invalid saved Cipher language.');
  }
  if (saved.partyLink) partyLinkSchema.parse(saved.partyLink);
  // Optional replay metadata must not prevent reopening the underlying table.
  if(saved.nightHistory&&(!saved.partyLink||saved.gameId!=='night-transit'||!saved.game||
      !linkedNightHistorySeal.safeParse(saved.nightHistory).success||(saved.nightHistory.terminal&&saved.game.phase!=='GAME_OVER')))delete saved.nightHistory;
  if(saved.cipherReplay&&(saved.gameId!=='cipher'||!cipherReplaySeal.safeParse(saved.cipherReplay).success||
     (saved.cipherReplay.completedAt!==undefined&&saved.game?.phase!=='GAME_OVER'))) throw Error('Invalid saved Cipher replay seal.');
  if(saved.guildforgeReplay&&(saved.gameId!=='guildforge'||!guildforgeReplaySeal.safeParse(saved.guildforgeReplay).success||
     (saved.guildforgeReplay.completedAt!==undefined&&saved.game?.phase!=='GAME_OVER'))) throw Error('Invalid saved Guildforge replay seal.');
  if (!Object.hasOwn(gameCatalog, saved.gameId) || !(saved.hostOnly ? saved.hostOnly.id === saved.host && typeof saved.hostOnly.name === 'string' && typeof saved.hostOnly.token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(saved.hostOnly.token) && !saved.seats.some(s => s.id === saved.host || s.token === saved.hostOnly!.token) : saved.seats.some(s => s.id === saved.host)) || !Number.isFinite(saved.savedAt)) throw Error(`Invalid saved table ${saved.code}.`);
  if (saved.game) {
    if (saved.gameId === 'cipher') cipher.validateGame(saved.game as cipher.Game);
    else if (saved.gameId === 'guildforge') guild.validateGame(saved.game as guild.Game);
    else if (saved.gameId === 'night-transit') night.validateGame(saved.game as night.Game);
    else if (saved.gameId === 'starloom') starloom.validateGame(saved.game as starloom.Game);
    else if (saved.gameId === 'clockwork-couriers') clockwork.validateGame(saved.game as clockwork.Game);
    else if (saved.gameId === 'mosaic') mosaic.validateGame(saved.game as mosaic.Game);
    else if (saved.gameId === 'wildways') wildways.validateGame(saved.game as wildways.Game);
    else if (saved.gameId === 'werewolf') werewolf.validateGame(saved.game as werewolf.Game);
    else if (saved.gameId === 'tidecall') tidecall.validateGame(saved.game as tidecall.Game);
    else if (saved.gameId === 'blackout') blackout.validateGame(saved.game as blackout.Game);
    else if (saved.gameId === 'saigon-grid') grid.validateGame(saved.game as grid.Game);
    else validateGame(saved.game as Game);
    if (saved.partyLink || isNewGame(saved.gameId)) {
      const seatIds = new Set(saved.seats.map(seat => seat.id));
      if (saved.game.players.length !== seatIds.size || saved.game.players.some(player => !seatIds.has(player.id))) {
        throw Error(`Invalid linked table lineup ${saved.code}.`);
      }
    }
  }
  const seats = saved.seats.map(s => ({ ...s, connected: s.bot }));
  if (saved.game) for (const player of saved.game.players) player.connected = seats.find(s => s.id === player.id)?.bot ?? false;
  rooms.set(saved.code, { ...saved, seats, spectators: new Map(saved.spectators), seenActions: new Set(saved.seenActions), sockets: new Map(), controllers: new Map(), botsRunning: false, paused: !!saved.game, resumeMs: saved.deadlineAt ? Math.max(30000, saved.deadlineAt - saved.savedAt) : null, deadlineAt: null });
  archiveCipher(rooms.get(saved.code)!);
  archiveGuildforge(rooms.get(saved.code)!);
}
function persist(room: Room) {
  if(room.nightHistory&&!room.nightHistory.terminal){
    if(!nightArchive)delete room.nightHistory;
    else if(room.game?.phase==='GAME_OVER')room.nightHistory={...room.nightHistory,terminal:true};
  }
  const cipherRoom=cipherReplayRoom(room);
  if(cipherRoom){
    if(cipherReplayPreview)cipherReplayPreview.beforeSave(cipherRoom);
    else if(cipherRoom.cipherReplay?.completedAt===undefined)delete cipherRoom.cipherReplay;
  }
  const guildRoom=guildforgeReplayRoom(room);
  if(guildRoom){
    const stamped=guildforgeReplayPreview?.stampTerminal(guildRoom);
    if(stamped)guildRoom.guildforgeReplay=stamped;
    if(!guildforgeReplayPreview&&guildRoom.guildforgeReplay?.completedAt===undefined){
      delete guildRoom.guildforgeReplay;
      delete guildRoom.game.replay;
    }
  }
  try { store.save({ matchId: room.matchId, code: room.code, inviteUrl: room.inviteUrl, gameId: room.gameId, partyLink: room.partyLink, cipherLocale: room.cipherLocale, cipherReplay: room.cipherReplay, guildforgeReplay: room.guildforgeReplay, nightHistory:room.nightHistory, host: room.host, hostOnly: room.hostOnly, seats: room.seats, game: room.game,
    spectators: [...room.spectators], seenActions: [...room.seenActions], created: room.created, seed: room.seed, debugSeed: room.debugSeed,
    botTurn: room.botTurn, botActionsThisTurn: room.botActionsThisTurn, deadlineAt: room.paused && room.resumeMs ? Date.now() + room.resumeMs : room.deadlineAt,
    graceUsed: room.graceUsed, pacing: room.pacing, werewolfSettings: room.werewolfSettings, nightTransitSettings:room.nightTransitSettings, savedAt: Date.now() }); }
  catch (error) { console.error('Table storage failed; stopping before acknowledging unsaved state.', error); process.exit(1); }
  archiveCipher(room);
  archiveGuildforge(room);
}
function validAdminKey(value: string) { const candidate = Buffer.from(value); const expected = Buffer.from(store.adminKey); return candidate.length === expected.length && timingSafeEqual(candidate, expected); }
function isAdmin(req: IncomingMessage) { return validAdminKey(parse(req.headers.cookie || '').ot_admin || ''); }
const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const token = () => randomBytes(32).toString('base64url');
const id = () => randomBytes(12).toString('hex');
const privateRandom = (): RandomState => { const bytes = randomBytes(16); return [0, 4, 8, 12].map(i => bytes.readUInt32LE(i)) as RandomState; };
const code = () => Array.from({ length: 6 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('');
const safeName = (value: unknown) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 24) : '';
const inventorySchema = z.object({ Timber: z.number().int().nonnegative(), Stone: z.number().int().nonnegative(), Provisions: z.number().int().nonnegative(), Textiles: z.number().int().nonnegative(), Metal: z.number().int().nonnegative() }).strict();
const materialSchema = z.enum(['Timber', 'Stone', 'Provisions', 'Textiles', 'Metal']);
const numberSchema = z.number().int().nonnegative();
const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SETUP_LODGE'), site: numberSchema }), z.object({ type: z.literal('SETUP_TRAIL'), link: numberSchema }),
  z.object({ type: z.literal('ROLL') }), z.object({ type: z.literal('DISCARD'), materials: inventorySchema }),
  z.object({ type: z.literal('MOVE_ROVER'), region: numberSchema }), z.object({ type: z.literal('TARGET_ROVER'), player: z.string().nullable() }),
  z.object({ type: z.literal('BUILD_TRAIL'), link: numberSchema }), z.object({ type: z.literal('BUILD_LODGE'), site: numberSchema }),
  z.object({ type: z.literal('UPGRADE_HALL'), site: numberSchema }), z.object({ type: z.literal('BUY_CHRONICLE') }),
  z.object({ type: z.literal('PLAY_CHRONICLE'), card: numberSchema, material: materialSchema.optional(), region: numberSchema.optional(), links: z.array(numberSchema).optional() }),
  z.object({ type: z.literal('OFFER'), to: z.string(), offered: inventorySchema, requested: inventorySchema }),
  z.object({ type: z.literal('ACCEPT_OFFER'), offer: numberSchema }), z.object({ type: z.literal('REJECT_OFFER'), offer: numberSchema }), z.object({ type: z.literal('CANCEL_OFFER'), offer: numberSchema }),
  z.object({ type: z.literal('SUPPLY_EXCHANGE'), give: materialSchema, receive: materialSchema }), z.object({ type: z.literal('END_TURN') }), z.object({ type: z.literal('END_WAYFARE') }),
]);
const gridSideSchema = z.object({ credits: z.number().int().nonnegative(), assets: z.array(numberSchema).max(28) }).strict();
const gridActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ROLL') }), z.object({ type: z.literal('PURCHASE') }), z.object({ type: z.literal('DECLINE') }),
  z.object({ type: z.literal('BID'), amount: z.number().int().positive(), revision: numberSchema }), z.object({ type: z.literal('WITHDRAW'), revision: numberSchema }),
  z.object({ type: z.literal('END_TURN') }), z.object({ type: z.literal('DEVELOP'), asset: numberSchema }), z.object({ type: z.literal('SELL_DEVELOPMENT'), asset: numberSchema }),
  z.object({ type: z.literal('TAKE_LOAN'), asset: numberSchema }), z.object({ type: z.literal('REPAY_LOAN'), asset: numberSchema }),
  z.object({ type: z.literal('PROPOSE_TRADE'), to: z.string(), give: gridSideSchema, receive: gridSideSchema }),
  z.object({ type: z.literal('COUNTER_TRADE'), trade: numberSchema, give: gridSideSchema, receive: gridSideSchema }),
  z.object({ type: z.literal('ACCEPT_TRADE'), trade: numberSchema, revision: numberSchema }), z.object({ type: z.literal('REJECT_TRADE'), trade: numberSchema }), z.object({ type: z.literal('CANCEL_TRADE'), trade: numberSchema }),
  z.object({ type: z.literal('PAY_REVIEW') }), z.object({ type: z.literal('USE_REVIEW_PASS') }), z.object({ type: z.literal('DECLARE_INSOLVENT') }),
]);
const blackoutActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('CONFIRM_ROLE') }), z.object({ type: z.literal('ACK_INCIDENT') }), z.object({ type: z.literal('START_ASSIGNMENT') }),
  z.object({ type: z.literal('SET_TEAMS'), teams: z.tuple([z.array(z.string()).max(10), z.array(z.string()).max(10)]) }), z.object({ type: z.literal('LOCK_ASSIGNMENT') }),
  z.object({ type: z.literal('LOCK_RESPONSE'), response: z.enum(['STABILIZE','DIAGNOSE','INTERFERE']) }),
  z.object({ type: z.literal('USE_ABILITY'), order: z.union([z.literal(0),z.literal(1)]).optional() }),
  z.object({ type: z.literal('ADVANCE_RESOLUTION') }), z.object({ type: z.literal('CAST_AUDIT_VOTE'), choice: z.string().regex(/^R[1-8][AB]$/).nullable() }),
  z.object({ type: z.literal('END_ROUND') }),
]);
const messageSchema = z.object({ type: z.literal('GAME_ACTION'), id: z.uuid(), expectedRevision: numberSchema.optional(), matchId: z.string().optional(), action: z.unknown() }).strict();
const tidecallActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('LOCK_FORECAST'), round: numberSchema, value: numberSchema }).strict(),
  z.object({ type: z.literal('LOCK_COMPASS'), round: numberSchema, adjustment: z.union([z.literal(-1),z.literal(0),z.literal(1)]) }).strict(),
  z.object({ type: z.literal('PLAY_CARD'), round: numberSchema, trick: numberSchema, card: z.string().regex(/^(WAVE|WIND|REEF|SUN)-(1[0-3]|[1-9])$/) }).strict(),
  z.object({ type: z.literal('ADVANCE'), round: numberSchema, phase: z.enum(['DEALING','TIDE_REVEAL','FORECAST_REVEAL','COMPASS_REVEAL','TRICK_RESOLUTION','ROUND_SCORING']) }).strict(),
]);
const mosaicPlacementSchema=z.object({tile:z.string().max(40),row:z.number().int().min(0).max(4),col:z.number().int().min(0).max(4)}).strict();
const mosaicActionSchema=z.object({type:z.literal('DRAFT_AND_PLACE'),round:z.number().int().min(1).max(10),turn:z.number().int().min(1).max(40),revision:numberSchema,offer:z.string().max(40),placements:z.tuple([mosaicPlacementSchema,mosaicPlacementSchema])}).strict();
const wildwaysActionSchema=z.discriminatedUnion('type',[
  z.object({type:z.literal('PLACE_LANDSCAPE_TILE'),round:z.number().int().positive(),turn:z.number().int().positive(),revision:numberSchema,offer:z.string().max(40),tile:z.string().max(40),x:z.number().int(),y:z.number().int(),orientation:z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)]),marker:z.enum(['habitat','route']).nullable()}).strict(),
  z.object({type:z.literal('TIMEOUT')}).strict()
]);
const nightSettingsSchema=z.object({shadowSeat:z.number().int().min(0).max(5),assistance:z.boolean()}).strict();
const nightMoveSchema=z.object({to:z.number().int().min(1).max(100),transport:z.enum(night.transports),veil:z.boolean()}).strict();
const nightRevision={revision:z.number().int().nonnegative()};
const nightActionSchema=z.discriminatedUnion('type',[
 z.object({type:z.literal('SHADOW_MOVE'),...nightRevision,move:nightMoveSchema}).strict(),
 z.object({type:z.literal('SHADOW_DOUBLE_MOVE'),...nightRevision,moves:z.tuple([nightMoveSchema,nightMoveSchema])}).strict(),
 z.object({type:z.literal('DETECTIVE_MOVE'),...nightRevision,agent:z.enum(['D1','D2','D3','D4','D5']),to:z.number().int().min(1).max(100),transport:z.enum(night.transports)}).strict(),
 z.object({type:z.literal('DETECTIVE_WAIT'),...nightRevision,agent:z.enum(['D1','D2','D3','D4','D5'])}).strict(),
 z.object({type:z.literal('TEAM_PING'),...nightRevision,station:z.number().int().min(1).max(100).nullable(),kind:z.enum(night.pingKinds)}).strict(),
 z.object({type:z.literal('UPDATE_NOTES'),...nightRevision,text:z.string().max(2000)}).strict(),
 z.object({type:z.literal('TEAM_NOTE'),...nightRevision,text:z.string().max(280)}).strict()
]);
const starloomTurn={round:z.number().int().min(1).max(6),revision:z.number().int().nonnegative()};
const starloomActionSchema=z.discriminatedUnion('type',[
 z.object({type:z.literal('DRAFT_DIE'),...starloomTurn,die:z.string().max(32),track:z.enum(starloom.tracks),focus:z.union([z.literal(-1),z.literal(0),z.literal(1)])}).strict(),
 z.object({type:z.literal('BUY_INSTRUMENT'),...starloomTurn,instrument:z.string().max(64)}).strict(),
 z.object({type:z.literal('PASS_PURCHASE'),...starloomTurn}).strict()
]);
const clockworkActionSchema = z.object({ type:z.literal('LOCK_PROGRAM'), round:z.number().int().min(1).max(8), program:z.object({ commands:z.tuple([z.enum(clockwork.commands),z.enum(clockwork.commands),z.enum(clockwork.commands)]), priority:z.union([z.literal(0),z.literal(1),z.literal(2)]).nullable() }).strict() }).strict();
const werewolfSettingsSchema=z.object({ruleset:z.enum(['CLASSIC','CLASSIC_PLUS','CUSTOM']),preset:z.enum(['BASIC','POWERS']),roles:z.array(z.enum(werewolf.roles)).max(18).optional(),sheriff:z.boolean(),pacing:z.enum(['RELAXED','STANDARD','FAST']),nightSeconds:z.number().int().min(10).max(600),discussionSeconds:z.number().int().min(0).max(3600),revealDeaths:z.boolean()}).strict();
const werewolfActionSchema=z.discriminatedUnion('type',[
  z.object({type:z.literal('CONFIRM_ROLE'),window:numberSchema}).strict(),
  ...(['ACK_LOVERS','READY','ADVANCE','WOLF_LOCK'] as const).map(type=>z.object({type:z.literal(type),window:numberSchema}).strict()),
  ...(['DEFENDER_CHOICE','SEER_CHOICE','WOLF_CHOICE','VOTE','REACTION_CHOICE','SHERIFF_DECISION'] as const).map(type=>z.object({type:z.literal(type),window:numberSchema,target:z.string().nullable()}).strict()),
  z.object({type:z.literal('THIEF_CHOICE'),window:numberSchema,choice:z.union([z.literal(0),z.literal(1)]).nullable()}).strict(),
  z.object({type:z.literal('CUPID_CHOICE'),window:numberSchema,players:z.tuple([z.string(),z.string()])}).strict(),
  z.object({type:z.literal('WITCH_CHOICE'),window:numberSchema,heal:z.boolean(),poison:z.string().nullable()}).strict(),
  z.object({type:z.literal('PEEK'),window:numberSchema,peek:z.boolean()}).strict()
]);
const send = (res: ServerResponse, status: number, data: unknown) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
function sameOrigin(req: IncomingMessage) {
  if (tailnetPilot) return tailnetPilot.accepts(req, req.headers.upgrade !== undefined);
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const remote = req.socket.remoteAddress;
    const devProxy = development && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote || '');
    const proxyHost = devProxy ? req.headers['x-forwarded-host'] : undefined;
    const forwardedHost = (Array.isArray(proxyHost) ? proxyHost[0] : proxyHost)?.split(',')[0]?.trim();
    return new URL(origin).host.toLowerCase() === (forwardedHost || req.headers.host || '').toLowerCase();
  } catch { return false; }
}
function session(req: IncomingMessage, res?: ServerResponse) {
  const existing = parse(req.headers.cookie || '').ot_session;
  if (existing && /^[A-Za-z0-9_-]{43}$/.test(existing)) return existing;
  const fresh = token();
  if (res) res.setHeader('set-cookie', serialize('ot_session', fresh, { httpOnly: true, sameSite: 'lax', path: '/', secure: req.headers['x-forwarded-proto'] === 'https', maxAge: 60 * 60 * 24 * 90 }));
  return fresh;
}
async function body(req: IncomingMessage) {
  let input = '';
  for await (const chunk of req) { input += chunk; if (input.length > 16000) throw Error('Request is too large.'); }
  try { return JSON.parse(input) as unknown; } catch { throw Error('Invalid request.'); }
}
function roomFor(codeValue: string) { const room = rooms.get(codeValue.toUpperCase()); if (!room) throw Error('No table has that code.'); return room; }
function viewer(room: Room, sessionToken: string) { return room.seats.find(s => !s.bot && s.token === sessionToken) ?? null; }
function isHost(room: Room, sessionToken: string) { return room.hostOnly ? room.hostOnly.token === sessionToken : viewer(room, sessionToken)?.id === room.host; }
function partyRoomSession(req: IncomingMessage, room: Room) {
  if (!room.partyLink || !admittedPartyRooms.has(room)) return;
  const actor = linkedRoomActor(req, partyPreviewKey, room.partyLink.partyId, partyOrigin);
  if (actor && (viewer(room, actor) || room.spectators.has(actor))) return actor;
}
function makeRoom(config: Pick<Room, 'code' | 'inviteUrl' | 'gameId' | 'host' | 'seats' | 'spectators' | 'seed' | 'debugSeed' | 'pacing'> &
  Pick<Partial<Room>, 'partyLink' | 'hostOnly' | 'cipherLocale' | 'nightTransitSettings' | 'werewolfSettings'>): Room {
  return { ...config, matchId: id(), game: null, sockets: new Map(), controllers: new Map(), seenActions: new Set(), created: Date.now(),
    botTurn: '', botActionsThisTurn: 0, botsRunning: false, deadlineAt: null, graceUsed: false, paused: false, resumeMs: null };
}
function nightHistorySeats(room:Room) {
  const link=room.partyLink;
  if(!link||room.gameId!=='night-transit'||room.debugSeed||!room.game||room.seats.some(seat=>
    seat.bot||!seat.token||!/^[-_A-Za-z0-9]{43}$/.test(seat.token)||
    Buffer.from(seat.token,'base64url').toString('base64url')!==seat.token||partySeatId(link.launchId,seat.token)!==seat.id))return;
  return room.seats.map(seat=>({seatId:seat.id,memberId:seat.token!}));
}
function armNightHistory(room:Room) {
  if(!nightArchive||!admittedPartyRooms.has(room)||room.nightHistory)return;
  const seats=nightHistorySeats(room);
  if(!seats)return;
  try{room.nightHistory={opening:nightArchive.arm(room.matchId,room.game as night.Game,seats)};}
  catch{/* An ineligible opening simply plays without retained history. */}
}
const partyRooms: PartyRoomBridge = {
  allowLaunch: !!tailnetPilot || (!gameNightDisabled && process.env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW !== '0'),
  allocateCode(reserved) {
    let roomCode = code();
    while (sealedPreviewCodes.has(roomCode) || rooms.has(roomCode) || reserved.has(roomCode)) roomCode = code();
    return roomCode;
  },
  ensurePendingRoom(snapshot, origin) {
    const {party, reservation} = snapshot;
    const launch = party.launch;
    if (!launch || (isNewGame(launch.gameId) && !newGamesAllowed) || (reservation && sealedPreviewCodes.has(reservation.roomCode)) || reservation?.status !== 'pending' || rooms.has(reservation.roomCode)) return;
    const partyLink = partyLinkSchema.parse({partyId:party.id,launchId:reservation.launchId,epoch:launch.epoch});
    const seats = launch.lineup.filter(member => member.role === 'player').map(member => ({
      id:partySeatId(partyLink.launchId,member.id),name:member.name,token:member.id,connected:false,bot:false,
    }));
    const spectators = new Map(launch.lineup.filter(member => member.role === 'spectator').map(member => [member.id,member.name]));
    const captain = launch.lineup.find(member => member.id === launch.hostId)!;
    const host = partySeatId(partyLink.launchId,captain.id);
    const room = makeRoom({code:reservation.roomCode,inviteUrl:`${origin ?? tailnetPilot?.origin ?? `http://127.0.0.1:${port}`}/t/${reservation.roomCode}`,gameId:launch.gameId,
      cipherLocale:launch.gameId==='cipher'?'en':undefined,partyLink,host,seats,spectators,hostOnly:captain.role==='spectator'?{id:host,name:captain.name,token:captain.id}:undefined,
      seed:randomInt(0,0x100000000),debugSeed:false,pacing:'RELAXED',
      nightTransitSettings:launch.gameId==='night-transit'?{...night.defaultSettings}:undefined,
      werewolfSettings:launch.gameId==='werewolf'?{...werewolf.defaultSettings,nightSeconds:60,pacing:'RELAXED'}:undefined});
    if (!matchesPartyRoom(snapshot,room)) throw Error('Linked table does not match the reserved lineup.');
    persist(room);
    rooms.set(room.code,room);
  },
  findMatch(snapshot) {
    const room = snapshot.reservation && rooms.get(snapshot.reservation.roomCode);
    if (room && matchesPartyRoom(snapshot,room)) return room.matchId;
  },
  allowAdmission(roomCode) {
    const room = rooms.get(roomCode);
    if (room?.partyLink) admittedPartyRooms.add(room);
  },
  hasCompletedRoom(partyId, entry) {
    const room=rooms.get(entry.roomCode);
    return !!room?.game && (room.game.phase==='GAME_OVER'||room.game.phase==='MATCH_OVER') && matchesCompletedPartyRoom(partyId,entry,room);
  },
  archiveCompleted(partyId,entry) {
    if(entry.gameId==='tidecall'){
      if(!tidecallScorecards||Date.now()-entry.completedAt>=tidecallScorecardLifetimeMs)return;
      const room=rooms.get(entry.roomCode),game=room?.game as tidecall.Game|null|undefined;
      if(!room?.partyLink||room.debugSeed||game?.phase!=='MATCH_OVER'||!matchesCompletedPartyRoom(partyId,entry,room))return;
      const {launchId}=room.partyLink;
      if(room.seats.some(s=>s.bot||!s.token||!/^[-_A-Za-z0-9]{43}$/.test(s.token)||
        Buffer.from(s.token,'base64url').toString('base64url')!==s.token||partySeatId(launchId,s.token)!==s.id))return;
      try{
        if(JSON.stringify(getPartyResult('tidecall',game))!==JSON.stringify(entry.result))return;
        tidecallScorecards.save(partyId,entry.matchId,entry.completedAt,game,room.seats.map(s=>({seatId:s.id,memberId:s.token!})));
      }catch{/* Scorecards never interrupt a finished party or startup. */}
      return;
    }

    if(entry.gameId==='blackout'){
      if(!blackoutRecap||Date.now()-entry.completedAt>=blackoutRecapLifetimeMs)return;
      const room=rooms.get(entry.roomCode),game=room?.game as blackout.Game|null|undefined;
      if(!room?.partyLink||room.debugSeed||game?.phase!=='GAME_OVER'||!matchesCompletedPartyRoom(partyId,entry,room)||
        entry.result.type!=='team'||entry.result.winner!==game.winner)return;
      const {launchId}=room.partyLink;
      if(room.seats.some(s=>s.bot||!s.token||!/^[-_A-Za-z0-9]{43}$/.test(s.token)||
        Buffer.from(s.token,'base64url').toString('base64url')!==s.token||partySeatId(launchId,s.token)!==s.id))return;
      try{blackoutRecap.save(partyId,entry.matchId,entry.completedAt,game,room.seats.map(s=>({seatId:s.id,memberId:s.token!})));}
      catch{/* Recaps never block a completed party or startup. */}
      return;
    }

    if(entry.gameId==='hearthlands'||entry.gameId==='saigon-grid'||entry.gameId==='werewolf'){
      const reviewStore=entry.gameId==='hearthlands'?hearthlandsReviews:entry.gameId==='saigon-grid'?saigonGridReviews:werewolfReviews;
      const lifetime=entry.gameId==='hearthlands'?hearthlandsReviewLifetimeMs:entry.gameId==='saigon-grid'?saigonGridReviewLifetimeMs:werewolfReviewLifetimeMs;
      if(!reviewStore||Date.now()-entry.completedAt>=lifetime)return;
      const room=rooms.get(entry.roomCode),game=room?.game;
      if(!room?.partyLink||room.debugSeed||game?.phase!=='GAME_OVER'||!matchesCompletedPartyRoom(partyId,entry,room))return;
      const {launchId}=room.partyLink;
      try{
        if(JSON.stringify(getPartyResult(entry.gameId,game as never))!==JSON.stringify(entry.result)||room.seats.some(s=>s.bot||
          !s.token||!/^[-_A-Za-z0-9]{43}$/.test(s.token)||Buffer.from(s.token,'base64url').toString('base64url')!==s.token||
          partySeatId(launchId,s.token)!==s.id))return;
        const seats=room.seats.map(s=>({seatId:s.id,memberId:s.token!}));
        if(entry.gameId==='hearthlands')hearthlandsReviews!.save(partyId,entry.matchId,entry.completedAt,game as Game,seats);
        else if(entry.gameId==='saigon-grid')saigonGridReviews!.save(partyId,entry.matchId,entry.completedAt,game as grid.Game,seats);
        else werewolfReviews!.save(partyId,entry.matchId,entry.completedAt,game as werewolf.Game,seats);
      }catch{/* Recap failure never interrupts gameplay or the saved party result. */}
      return;
    }

    if(entry.gameId==='starloom'||entry.gameId==='wildways'||entry.gameId==='clockwork-couriers'){
      const archive=entry.gameId==='starloom'?starloomArchive:entry.gameId==='wildways'?wildwaysArchive:clockworkArchive;
      const lifetime=entry.gameId==='starloom'?starloomHistoryLifetimeMs:entry.gameId==='wildways'?wildwaysHistoryLifetimeMs:clockworkHistoryLifetimeMs;
      const endPhase=entry.gameId==='clockwork-couriers'?'MATCH_OVER':'GAME_OVER';
      if(!archive||Date.now()-entry.completedAt>=lifetime)return;
      const room=rooms.get(entry.roomCode),game=room?.game;
      if(!room?.partyLink||room.debugSeed||game?.phase!==endPhase||!matchesCompletedPartyRoom(partyId,entry,room))return;
      const {launchId}=room.partyLink;
      try{
        if(JSON.stringify(getPartyResult(entry.gameId,game as never))!==JSON.stringify(entry.result)||room.seats.some(s=>s.bot||
          !s.token||!/^[-_A-Za-z0-9]{43}$/.test(s.token)||Buffer.from(s.token,'base64url').toString('base64url')!==s.token||
          partySeatId(launchId,s.token)!==s.id))return;
        const seats=room.seats.map(s=>({seatId:s.id,memberId:s.token!}));
        if(entry.gameId==='starloom')starloomArchive!.save(entry.matchId,entry.completedAt,game as starloom.Game,seats);
        else if(entry.gameId==='wildways')wildwaysArchive!.save(entry.matchId,entry.completedAt,game as wildways.Game,seats);
        else clockworkArchive!.save(entry.matchId,entry.completedAt,game as clockwork.Game,seats);
      }catch{/* Replay failure never interrupts gameplay or the saved party result. */}
      return;
    }

    if(entry.gameId==='night-transit'){
      if(!nightArchive||Date.now()-entry.completedAt>=nightHistoryLifetimeMs)return;
      const room=rooms.get(entry.roomCode),game=room?.game as night.Game|null|undefined;
      if(!room?.nightHistory?.terminal||game?.phase!=='GAME_OVER'||!matchesCompletedPartyRoom(partyId,entry,room)||
        entry.result.type!=='team'||entry.result.winner!==game.winner)return;
      const seats=nightHistorySeats(room);
      if(!seats)return;
      try{nightArchive.save(entry.matchId,entry.completedAt,game,seats,room.nightHistory.opening);}
      catch{/* Archival must never undo a saved party result or interrupt startup. */}
      return;
    }
    if(!mosaicArchive||entry.gameId!=='mosaic'||Date.now()-entry.completedAt>=mosaicHistoryLifetimeMs)return;
    const room=rooms.get(entry.roomCode);
    if(!room?.game||room.game.phase!=='GAME_OVER'||!matchesCompletedPartyRoom(partyId,entry,room))return;
    const link=room.partyLink!;
    const seats=room.seats.map(seat=>({seatId:seat.id,memberId:seat.token??''}));
    if(room.seats.some(seat=>seat.bot)||seats.some(s=>!/^[-_A-Za-z0-9]{43}$/.test(s.memberId)||partySeatId(link.launchId,s.memberId)!==s.seatId))return;
    try{mosaicArchive.save(captureMosaicArchive(entry.matchId,entry.completedAt,room.game as mosaic.Game,seats));}
    catch{console.error('A local Mosaic replay could not be saved.');}
  },
  completedResult(roomCode) {
    const room=rooms.get(roomCode);
    if(!room?.game)return;
    const result=getPartyResult(room.gameId,room.game);
    if(result)return {result,rosterDigest:partyRosterDigest(room)};
  },
  hasStarted(snapshot) {
    const room=snapshot.reservation&&rooms.get(snapshot.reservation.roomCode);
    return !!room?.game&&matchesPartyRoom(snapshot,room);
  },
  removeUnstartedRoom(snapshot) {
    const room=snapshot.reservation&&rooms.get(snapshot.reservation.roomCode);
    if(!room||room.game||!matchesPartyRoom(snapshot,room))return;
    admittedPartyRooms.delete(room);
    try { store.delete(room.code,true); rooms.delete(room.code); }
    catch(error) { console.error(`Could not remove canceled table ${room.code}.`,error); }
    closeTableSockets(room, true);
  },
};
function closeTableSockets(room:Room, canceled=false) {
  const message=canceled&&room.partyLink?{type:'PARTY_TABLE_CANCELED',partyId:room.partyLink.partyId}:{type:'TABLE_DELETED',code:room.code};
  for(const sockets of room.sockets.values())for(const socket of sockets){
    socket.send(JSON.stringify(message));
    socket.close(1000,'Table closed');
  }
}
function inviteUrl(req: IncomingMessage, codeValue: string) {
  const origin = req.headers.origin || `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers['x-forwarded-host'] || req.headers.host || 'localhost'}`;
  const url = new URL(origin);
  if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname)) {
    const addresses = Object.entries(networkInterfaces()).flatMap(([name, entries]) => /wsl|hyper-v|virtual|vmware|virtualbox|docker|loopback/i.test(name) ? [] : entries ?? []);
    const lanAddress = addresses.find(info => info.family === 'IPv4' && !info.internal && (/^(10|192\.168)\./.test(info.address) || /^172\.(1[6-9]|2\d|3[01])\./.test(info.address)));
    if (lanAddress) url.hostname = lanAddress.address;
  }
  url.pathname = `/t/${codeValue}`;
  url.search = '';
  url.hash = '';
  return url.toString();
}
function roomView(room: Room, sessionToken: string): { matchId: string; partyId?: string; code: string; inviteUrl: string; gameId: string; cipherReplayAvailable?: true; guildforgeReplayAvailable?: true; host: string; hostName: string; hostOnly: boolean; isHost: boolean; self: string | null; spectator: boolean; seats: { id: string; name: string; connected: boolean; bot: boolean }[]; game: View | grid.View | blackout.View | tidecall.View | werewolf.View | mosaic.View | wildways.View | clockwork.View | starloom.View | night.View | cipher.View | guild.View | null; deadlineAt: number | null; werewolfSettings?: werewolf.Settings; nightTransitSettings?:night.Settings } {
  if (rooms.get(room.code) !== room) throw Error('The host deleted this table.');
  const seat = viewer(room, sessionToken);
  const eliminated = room.gameId === 'saigon-grid' && (room.game as grid.Game | null)?.players.find(p => p.id === seat?.id)?.eliminated;
  const cipherRoom=cipherReplayRoom(room);
  const cipherReplayAvailable=!!(seat&&cipherRoom&&cipherReplayPreview?.available(cipherRoom,sessionToken));
  const guildRoom=guildforgeReplayRoom(room);
  const guildforgeReplayAvailable=!!(seat&&guildRoom&&guildforgeReplayPreview?.available(guildRoom,sessionToken));
  return { ...(cipherReplayAvailable?{cipherReplayAvailable:true as const}:{}), ...(guildforgeReplayAvailable?{guildforgeReplayAvailable:true as const}:{}), nightTransitSettings:room.nightTransitSettings, werewolfSettings:room.werewolfSettings, matchId: room.matchId, partyId: room.partyLink?.partyId, code: room.code, inviteUrl: room.inviteUrl, gameId: room.gameId, host: room.host, hostName: room.hostOnly?.name ?? room.seats.find(s => s.id === room.host)?.name ?? '', hostOnly: !!room.hostOnly, isHost: isHost(room, sessionToken), self: eliminated ? null : seat?.id ?? null, spectator: !seat || !!eliminated, seats: room.seats.map(({ id, name, connected, bot }) => ({ id, name, connected, bot })), game: room.game ? room.gameId === 'cipher' ? cipher.project(room.game as cipher.Game,seat?.id??null) : room.gameId === 'guildforge' ? guild.project(room.game as guild.Game,seat?.id??null) : room.gameId === 'night-transit' ? night.project(room.game as night.Game,seat?.id??null) : room.gameId === 'starloom' ? starloom.project(room.game as starloom.Game) : room.gameId === 'clockwork-couriers' ? clockwork.project(room.game as clockwork.Game,seat?.id ?? null) : room.gameId === 'wildways' ? wildways.project(room.game as wildways.Game) : room.gameId === 'mosaic' ? mosaic.project(room.game as mosaic.Game) : room.gameId === 'werewolf' ? werewolf.project(room.game as werewolf.Game, seat?.id ?? null) : room.gameId === 'tidecall' ? tidecall.project(room.game as tidecall.Game, seat?.id ?? null) : room.gameId === 'saigon-grid' ? grid.project(room.game as grid.Game) : room.gameId === 'blackout' ? blackout.project(room.game as blackout.Game, seat?.id ?? null) : project(room.game as Game, seat?.id) : null, deadlineAt: room.deadlineAt };
}
const phaseSeconds: Record<blackout.Pacing, number[]> = { RELAXED: [240,240,480,240,180,180,120,180], STANDARD: [120,120,240,120,90,90,60,90], FAST: [60,60,90,60,45,45,35,45] };
const timedPhases: blackout.Phase[] = ['ROLE_REVEAL','INCIDENT_REVEAL','BRIEFING','ASSIGNMENT','SECRET_ACTION','RESOLUTION','AUDIT_VOTE','ROUND_END'];
function setDeadline(room: Room) { if (!room.game) return; if (room.gameId === 'guildforge') {room.deadlineAt=null;return;} if (room.gameId === 'cipher' || room.gameId === 'night-transit') {const seconds=room.game.phase==='GAME_OVER'?null:({RELAXED:180,STANDARD:90,FAST:45}[room.pacing]);room.deadlineAt=seconds===null?null:Date.now()+seconds*1000;room.graceUsed=false;return;} if (room.gameId === 'starloom') { const seconds=room.game.phase==='GAME_OVER'?null:room.game.phase==='ROUND_RESULTS'?3:({RELAXED:180,STANDARD:90,FAST:45}[room.pacing]);room.deadlineAt=seconds===null?null:Date.now()+seconds*1000;room.graceUsed=false;return; } if (room.gameId === 'clockwork-couriers') { const phase=room.game.phase; const seconds=phase==='MATCH_OVER'?null:phase==='PLANNING'?({RELAXED:180,STANDARD:90,FAST:45}[room.pacing]):phase==='ROUND_RESULTS'?4:2; room.deadlineAt=seconds===null?null:Date.now()+seconds*1000;room.graceUsed=false;return; } if (room.gameId === 'wildways' || room.gameId === 'mosaic') { room.deadlineAt=room.game.phase==='GAME_OVER'?null:Date.now()+({RELAXED:300,STANDARD:180,FAST:60}[room.pacing])*1000;room.graceUsed=false;return; } if (room.gameId === 'werewolf') { const g=room.game as werewolf.Game; const seconds=g.phase==='GAME_OVER'?null:g.phase==='NIGHT'?g.settings.nightSeconds:g.phase==='DAY_DISCUSSION'?(g.settings.discussionSeconds||null):['DAWN','VOTE_RESULT'].includes(g.phase)?8:({RELAXED:180,STANDARD:90,FAST:30}[g.settings.pacing]); room.deadlineAt=seconds===null?null:Date.now()+seconds*1000;room.graceUsed=false;return; } if (room.gameId === 'tidecall') { const phase = room.game.phase; const decisions = room.pacing === 'RELAXED' ? [180,120,90] : room.pacing === 'STANDARD' ? [90,60,45] : [45,30,20]; const seconds = phase === 'MATCH_OVER' ? null : phase === 'FORECAST_REQUIRED' ? decisions[0]! : phase === 'COMPASS_REQUIRED' ? decisions[1]! : phase === 'TRICK_PLAY' ? decisions[2]! : phase === 'ROUND_SCORING' ? 25 : 2; room.deadlineAt = seconds === null ? null : Date.now()+seconds*1000; room.graceUsed = false; return; } if (room.gameId !== 'blackout') return; const index = timedPhases.indexOf(room.game.phase as blackout.Phase); room.deadlineAt = index < 0 ? null : Date.now() + phaseSeconds[room.pacing][index]! * 1000; room.graceUsed = false; }
const recordedHistoryMatch = new WeakMap<Room, string>();
function recordLocalHistory(room: Room, completedAt = Date.now()) {
  if (!localHistory || !room.game || room.debugSeed || recordedHistoryMatch.get(room) === room.matchId) return;
  if (room.game.phase !== 'GAME_OVER' && room.game.phase !== 'MATCH_OVER') return;
  if (room.partyLink && !admittedPartyRooms.has(room)) return;
  const outcomes = extractPlayerOutcomes(room.gameId, room.game, room.seats);
  if (!outcomes) return;
  recordedHistoryMatch.set(room, room.matchId);
  const playerCount = room.seats.length;
  const botCount = room.seats.filter(s => s.bot).length;
  const source = room.partyLink ? 'game-night' as const : 'table' as const;
  const partyId = room.partyLink?.partyId;
  try {
    localHistory.recordMatch(outcomes.map(item => ({
      ownerKey: partyId ? localHistory.ownerForPartyMember(partyId, item.seatToken) : localHistory.ownerForGuest(item.seatToken),
      entry: {
        matchId: room.matchId,
        gameId: room.gameId,
        completedAt,
        source,
        ...(partyId ? { partyId } : {}),
        playerCount,
        botCount,
        outcome: item.outcome,
        ...(item.winningTeam ? { winningTeam: item.winningTeam } : {}),
      },
    })));
  } catch { /* Local archive persistence must not interrupt gameplay or room updates. */ }
}
function broadcast(room: Room) {
  if (rooms.get(room.code) !== room) return;
  persist(room);
  if(room.partyLink&&room.game&&(room.game.phase==='GAME_OVER'||room.game.phase==='MATCH_OVER')&&!finishedPartyRooms.has(room)) {
    try{
      partyApi.recordCompleted(room.partyLink.partyId,room.matchId);
      finishedPartyRooms.add(room);
    }catch(error){console.error(`Could not record the result for table ${room.code}.`,error);}
  }
  recordLocalHistory(room);
  for (const [sessionToken, sockets] of room.sockets) {
    const message = JSON.stringify({ type: 'STATE', state: roomView(room, sessionToken) });
    for (const ws of sockets) if (ws.readyState === WebSocket.OPEN) ws.send(message);
  }
}
function reconnect(room: Room, sessionToken: string, connected: boolean) {
  if (rooms.get(room.code) !== room || (room.partyLink && !admittedPartyRooms.has(room))) return;
  const seat = viewer(room, sessionToken); if (!seat && room.hostOnly?.token !== sessionToken) return;
  if (connected && room.paused) { room.paused = false; if (room.resumeMs) room.deadlineAt = Date.now() + room.resumeMs; room.resumeMs = null; }
  if (!seat) { broadcast(room); return; }
  seat.connected = connected;
  if (!connected && (room.gameId === 'cipher' || room.gameId === 'blackout' || room.gameId === 'tidecall' || room.gameId === 'werewolf' || room.gameId === 'mosaic' || room.gameId === 'wildways' || room.gameId === 'clockwork-couriers' || room.gameId === 'starloom' || room.gameId === 'night-transit') && room.deadlineAt && !room.graceUsed) { room.deadlineAt += 30000; room.graceUsed = true; }
  if (room.game) { const p = room.game.players.find(p => p.id === seat.id); if (p) p.connected = connected; }
  if (!room.partyLink && !room.hostOnly && connected && !room.seats.find(s => s.id === room.host)?.connected) room.host = seat.id;
  if (!room.partyLink && !room.hostOnly && !connected && room.host === seat.id) { const next = room.seats.find(s => !s.bot && s.connected && s.id !== seat.id); if (next) room.host = next.id; }
  broadcast(room);
}
async function runBotTurns(room: Room) {
  if (room.botsRunning || room.paused || rooms.get(room.code) !== room) return;
  room.botsRunning = true;
  let actor = '';
  let actions = 0;
  try {
    while (rooms.get(room.code) === room && !room.paused && room.game && room.game.phase !== 'GAME_OVER' && actions < 100) {
      actions++;
      if (isNewGame(room.gameId)) {
        let moved=false;
        for (const seat of room.seats.filter(s=>s.bot)) {
          if(room.gameId==='cipher') {
            const g=room.game as cipher.Game, action=cipher.nextBotAction(cipher.project(g,seat.id));
            if(!action) continue;
            room.game=cipher.applyAction(g,seat.id,action);
          } else {
            const g=room.game as guild.Game, action=guild.nextBotAction(guild.project(g,seat.id));
            if(!action) continue;
            room.game=guild.applyAction(g,seat.id,action);
          }
          moved=true;break;
        }
        if(!moved)return;
        setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,80));continue;
      }
      if (room.gameId === 'night-transit') {const g=room.game as night.Game,seat=room.seats.find(s=>s.id===g.active);if(!seat?.bot)return;const action=nextNightBotAction(night.project(g,seat.id),seat.id);if(!action)return;actor=seat.id;room.game=night.applyAction(g,actor,action);setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,140));continue;}
      if (room.gameId === 'starloom') {
        const g=room.game as starloom.Game;const seat=room.seats.find(s=>s.id===g.active);if(!seat?.bot)return;const action=nextStarloomBotAction(starloom.project(g),seat.id);if(!action)return;actor=seat.id;room.game=starloom.applyAction(g,actor,action);setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,140));continue;
      }
      if (room.gameId === 'clockwork-couriers') {
        const g=room.game as clockwork.Game; if(g.phase!=='PLANNING')return;
        const choice=room.seats.filter(s=>s.bot).map(s=>({actor:s.id,action:nextClockworkBotAction(clockwork.project(g,s.id),s.id)})).find(c=>c.action);
        if(!choice?.action)return;actor=choice.actor;room.game=clockwork.applyAction(g,actor,choice.action);if(room.game.phase!==g.phase)setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,140));continue;
      }
      if (room.gameId === 'mosaic') {
        const g=room.game as mosaic.Game;const seat=room.seats.find(s=>s.id===g.active);if(!seat?.bot)return;const action=nextMosaicBotAction(mosaic.project(g),seat.id);if(!action)return;actor=seat.id;room.game=mosaic.applyAction(g,actor,action);setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,140));continue;
      }
      if (room.gameId === 'wildways') {
        const g=room.game as wildways.Game;const seat=room.seats.find(s=>s.id===g.active);if(!seat?.bot)return;const action=nextWildwaysBotAction(wildways.project(g),seat.id);if(!action)return;actor=seat.id;room.game=wildways.applyAction(g,actor,action);setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,140));continue;
      }
      if (room.gameId === 'werewolf') {
        const g=room.game as werewolf.Game;const choice=room.seats.filter(s=>s.bot).map(s=>({actor:s.id,action:nextWerewolfBotAction(werewolf.project(g,s.id),s.id)})).find(c=>c.action);if(!choice?.action)return;actor=choice.actor;room.game=werewolf.applyAction(g,actor,choice.action);if((room.game as werewolf.Game).window!==g.window)setDeadline(room);broadcast(room);await new Promise(resolve=>setTimeout(resolve,30));continue;
      }
      if (room.gameId === 'tidecall') {
        const game = room.game as tidecall.Game;
        if (!['FORECAST_REQUIRED','COMPASS_REQUIRED','TRICK_PLAY'].includes(game.phase)) return;
        const choice = room.seats.filter(s => s.bot).map(s => ({ actor: s.id, action: nextTidecallBotAction(tidecall.project(game,s.id),s.id) })).find(c => c.action);
        if (!choice?.action) return;
        actor = choice.actor; room.game = tidecall.applyAction(game,actor,choice.action);
        if (room.game.phase !== game.phase || (room.game as tidecall.Game).trick.current !== game.trick.current) setDeadline(room);
        broadcast(room); await new Promise(resolve => setTimeout(resolve, 220)); continue;
      }
      if (room.gameId === 'blackout') {
        const game = room.game as blackout.Game;
        const choice = room.seats.filter(seat => seat.bot).map(seat => ({ actor: seat.id, action: nextBlackoutBotAction(blackout.project(game, seat.id), seat.id) })).find(item => item.action);
        if (!choice?.action) return;
        actor = choice.actor;
        room.game = blackout.applyAction(game, actor, choice.action);
        if (room.game.phase !== game.phase) setDeadline(room);
        broadcast(room);
        await new Promise(resolve => setTimeout(resolve, 20));
        continue;
      }
      if (room.gameId === 'saigon-grid') {
        const game = room.game as grid.Game;
        actor = game.trade && game.phase !== 'AUCTION' && room.seats.find(s => s.id === game.trade?.to)?.bot ? game.trade.to : game.phase === 'AUCTION' ? game.auction!.active.find(id => id !== game.auction!.leader && room.seats.find(s => s.id === id)?.bot) || '' : game.active;
        if (!room.seats.find(s => s.id === actor)?.bot) return;
        const turn = `${game.turn}:${game.active}`;
        if (room.botTurn !== turn) { room.botTurn = turn; room.botActionsThisTurn = 0; }
        const action = nextGridBotAction(grid.project(game), actor, room.botActionsThisTurn);
        if (!action) return;
        room.game = grid.applyAction(game, actor, action);
        if (['DEVELOP', 'PROPOSE_TRADE'].includes(action.type)) room.botActionsThisTurn++;
        broadcast(room);
        await new Promise(resolve => setTimeout(resolve, 80));
        continue;
      }
      const game = room.game as Game;
      actor = game.phase === 'DISCARD_REQUIRED' ? game.discards[0]! : game.active;
      if (!room.seats.find(s => s.id === actor)?.bot) return;
      const turn = `${game.turn}:${game.active}`;
      if (room.botTurn !== turn) { room.botTurn = turn; room.botActionsThisTurn = 0; }
      const action = nextBotAction(project(game, actor), room.botActionsThisTurn);
      room.game = applyAction(game, actor, action);
      if (['BUILD_TRAIL', 'BUILD_LODGE', 'UPGRADE_HALL', 'SUPPLY_EXCHANGE', 'BUY_CHRONICLE', 'PLAY_CHRONICLE'].includes(action.type)) room.botActionsThisTurn++;
      broadcast(room);
      await new Promise(resolve => setTimeout(resolve, 80));
    }
    // Continue long bot-only games in bounded batches rather than stalling after 100 actions.
    if (actions >= 100 && room.game?.phase !== 'GAME_OVER') setTimeout(() => void runBotTurns(room), 0);
  } catch (error) { console.error(`Bot ${actor} failed at table ${room.code}:`, error); }
  finally { room.botsRunning = false; }
}
async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  try {
    if (['POST','DELETE'].includes(req.method || '') && !sameOrigin(req)) { send(res, 403, { error: 'This request came from another site.' }); return; }
    if (url.pathname.startsWith('/api/admin/')) {
      if (url.pathname === '/api/admin/login' && req.method === 'POST') {
        const input = z.object({ key: z.string().max(200) }).strict().parse(await body(req));
        if (!validAdminKey(input.key)) { send(res, 403, { error: 'The host management key is incorrect.' }); return; }
        res.setHeader('set-cookie', serialize('ot_admin', store.adminKey, { httpOnly: true, sameSite: 'strict', path: '/api/admin', secure: req.headers['x-forwarded-proto'] === 'https', maxAge: 60 * 60 * 24 * 30 }));
        send(res, 200, { ok: true }); return;
      }
      if (!isAdmin(req)) { send(res, 403, { error: 'Open the private management link printed by the server, or enter its management key.' }); return; }
      if (url.pathname === '/api/admin/logout' && req.method === 'POST') { res.setHeader('set-cookie', serialize('ot_admin', '', { httpOnly: true, sameSite: 'strict', path: '/api/admin', maxAge: 0 })); send(res, 200, { ok: true }); return; }
      if (url.pathname === '/api/admin/tables' && req.method === 'GET') {
        send(res, 200, { tables: [...rooms.values()].sort((a,b) => b.created-a.created).map(r => ({ code: r.code, gameId: r.gameId, host: r.hostOnly?.name ?? r.seats.find(s => s.id === r.host)?.name, seats: r.seats.length, connected: r.seats.filter(s => s.connected && !s.bot).length, bots: r.seats.filter(s => s.bot).length, spectators: r.spectators.size, phase: r.game?.phase || 'LOBBY', created: r.created, paused: r.paused })) }); return;
      }
      const deletion = url.pathname.match(/^\/api\/admin\/tables\/([A-Z0-9]{6})$/i);
      if (deletion && req.method === 'DELETE') {
        const room = roomFor(deletion[1]!); store.delete(room.code, !!room.partyLink); rooms.delete(room.code);
        closeTableSockets(room);
        send(res, 200, { ok: true }); return;
      }
      send(res, 404, { error: 'Management request not found.' }); return;
    }
    const roomCodeFromPath = /^\/api\/tables\/([A-Z0-9]{6})(?:\/|$)/i.exec(url.pathname)?.[1];
    const requestedRoom = roomCodeFromPath && rooms.get(roomCodeFromPath.toUpperCase());
    const sessionToken = requestedRoom && requestedRoom.partyLink ? partyRoomSession(req, requestedRoom) : session(req, res);
    if (!sessionToken) { send(res, 404, { error: 'Table not found.' }); return; }
    if (req.method === 'POST' && url.pathname === '/api/tables') {
      const input = z.object({ name: z.string(), gameId: z.enum(gameIds), cipherLocale:z.enum(['en','de','vi']).optional(), seed: z.number().int().min(0).max(0xffffffff).optional(), scenario: z.string().optional(), pacing: z.enum(['RELAXED','STANDARD','FAST']).optional(), hostOnly: z.boolean().optional(), werewolfSettings: werewolfSettingsSchema.optional(),nightTransitSettings:nightSettingsSchema.optional() }).parse(await body(req));
      const name = safeName(input.name); if (!name) throw Error('Enter a display name.');
      if (isNewGame(input.gameId) && !newGamesAllowed) { send(res,404,{error:'Game is unavailable.'}); return; }
      if (isNewGame(input.gameId) && input.scenario!==undefined) throw Error('Custom scenarios are unavailable for this game.');
      if (input.cipherLocale!==undefined && input.gameId!=='cipher') throw Error('A clue language is only used for Cipher.');
      if (input.seed !== undefined && !development) throw Error('A custom seed is available only in development.');
      if (input.scenario && (!development || input.gameId === 'hearthlands' && !hearthlandsScenarioNames.includes(input.scenario as typeof hearthlandsScenarioNames[number]) || input.gameId === 'night-transit' && !nightScenarioNames.includes(input.scenario as typeof nightScenarioNames[number]) || input.gameId === 'starloom' && !starloomScenarioNames.includes(input.scenario as typeof starloomScenarioNames[number]) || input.gameId === 'clockwork-couriers' && !clockworkScenarioNames.includes(input.scenario as typeof clockworkScenarioNames[number]) || input.gameId === 'mosaic' && !mosaicScenarioNames.includes(input.scenario as typeof mosaicScenarioNames[number]) || input.gameId === 'wildways' && !wildwaysScenarioNames.includes(input.scenario as typeof wildwaysScenarioNames[number]) || input.gameId === 'werewolf' && !werewolfScenarioNames.includes(input.scenario as typeof werewolfScenarioNames[number]) || input.gameId === 'saigon-grid' && !scenarioNames.includes(input.scenario as typeof scenarioNames[number]) || input.gameId === 'blackout' && !blackoutScenarioNames.includes(input.scenario as typeof blackoutScenarioNames[number]) || input.gameId === 'tidecall' && !tidecallScenarioNames.includes(input.scenario as typeof tidecallScenarioNames[number]))) throw Error('That scenario is available only for its game in development.');
      if (input.hostOnly && input.scenario) throw Error('Host-only tables use normal game setup, not development scenarios.');
      let roomCode = code(); while (sealedPreviewCodes.has(roomCode) || rooms.has(roomCode)) roomCode = code();
      const seat = { id: id(), name, token: sessionToken, connected: false, bot: false };
      const room = makeRoom({ code: roomCode, inviteUrl: inviteUrl(req, roomCode), gameId: input.gameId, cipherLocale:input.gameId==='cipher'?(input.cipherLocale??'en'):undefined, host: seat.id, hostOnly: input.hostOnly ? { id: seat.id, name, token: sessionToken } : undefined, seats: input.hostOnly ? [] : [seat], spectators: new Map(input.hostOnly ? [[sessionToken, name]] : []), seed: input.seed ?? randomInt(0, 0x100000000), debugSeed: input.seed !== undefined, pacing: input.pacing ?? 'RELAXED', nightTransitSettings:input.gameId==='night-transit'?(input.nightTransitSettings??{...night.defaultSettings}):undefined, werewolfSettings: input.gameId==='werewolf' ? {...werewolf.defaultSettings,nightSeconds:input.pacing==='FAST'?15:input.pacing==='STANDARD'?30:60,...input.werewolfSettings,pacing:input.pacing??input.werewolfSettings?.pacing??'RELAXED'} : undefined });
      if (input.scenario) {
        const botCount = input.gameId === 'hearthlands' ? 2 : input.gameId === 'night-transit' ? 3 : input.gameId === 'starloom' ? 3 : input.gameId === 'clockwork-couriers' ? 3 : input.gameId === 'wildways' || input.gameId === 'mosaic' ? 3 : input.gameId === 'werewolf' ? input.scenario==='EIGHTEEN_PLAYERS'?17:7 : input.gameId === 'blackout' ? 4 : input.gameId === 'tidecall' ? input.scenario === 'SIX_PLAYER_TRICK' ? 5 : 3 : 1;
        for (let index = 0; index < botCount; index++) room.seats.push({ id: id(), name: input.gameId==='hearthlands'?['Aya','Theo'][index]! : input.gameId==='night-transit'?['Mara','Ivo','Linh'][index]! : input.gameId==='starloom'?['Mira','Kepler','Linh'][index]! : input.gameId==='clockwork-couriers'?['Pip','Mina','Otto'][index]! : input.gameId==='wildways'?['Mira','Rowan','Ash','Sage'][index]! : input.gameId==='mosaic'?['Aya','Linh','Theo'][index]! : input.gameId==='werewolf'?['Aya','Theo','Jun','Rae','Ivo','Len','Nia','Bo','Eli','Noa','Sora','Mina','Kai','Sol','Tao','Em','Zia'][index]! : input.gameId === 'tidecall' ? `Navigator ${index+1}` : input.gameId === 'blackout' ? `Relief ${index + 1}` : 'Courier 1', connected: true, bot: true });
        room.game = input.gameId === 'hearthlands' ? createHearthlandsScenario(input.scenario as typeof hearthlandsScenarioNames[number], room.seats.map(({ id, name }) => ({ id, name })), room.seed) : input.gameId === 'night-transit' ? createNightScenario(input.scenario as typeof nightScenarioNames[number],room.seats.map(({id,name})=>({id,name})),room.seed,room.nightTransitSettings) : input.gameId === 'starloom' ? createStarloomScenario(input.scenario as typeof starloomScenarioNames[number],room.seats.map(({id,name})=>({id,name})),room.seed) : input.gameId === 'clockwork-couriers' ? createClockworkScenario(input.scenario as typeof clockworkScenarioNames[number],room.seats.map(({id,name})=>({id,name})),room.seed) : input.gameId === 'wildways' ? createWildwaysScenario(input.scenario as typeof wildwaysScenarioNames[number],room.seats.map(({id,name})=>({id,name})),room.seed) : input.gameId === 'mosaic' ? createMosaicScenario(input.scenario as typeof mosaicScenarioNames[number],room.seats.map(({id,name})=>({id,name}))) : input.gameId === 'werewolf' ? createWerewolfScenario(input.scenario as typeof werewolfScenarioNames[number],room.seats.map(({id,name})=>({id,name})),room.seed) : input.gameId === 'tidecall' ? createTidecallScenario(input.scenario as typeof tidecallScenarioNames[number], room.seats.map(({id,name}) => ({id,name})), room.seed) : input.gameId === 'blackout' ? createBlackoutScenario(input.scenario as typeof blackoutScenarioNames[number], room.seats.map(({ id, name }) => ({ id, name })), room.seed) : createScenario(input.scenario as typeof scenarioNames[number], room.seats.map(({ id, name }) => ({ id, name })), room.seed);
        room.game.players[0]!.connected = false; setDeadline(room);
        if (input.gameId === 'hearthlands' || input.gameId === 'tidecall' || input.gameId==='werewolf' || input.gameId==='mosaic' || input.gameId==='wildways' || input.gameId==='clockwork-couriers' || input.gameId==='starloom' || input.gameId==='night-transit') room.deadlineAt = null; // Development snapshots stay still until an action.
      }
      rooms.set(roomCode, room); persist(room); send(res, 201, roomView(room, sessionToken)); return;
    }
    if(req.method==='POST' && /^\/api\/tables\/[A-Z0-9]{6}\/setup$/i.test(url.pathname)){const room=roomFor(url.pathname.split('/')[3]!);if(room.gameId==='night-transit'){if(room.game||!isHost(room,sessionToken))throw Error('Only the host can configure an unstarted table.');const settings=nightSettingsSchema.parse(await body(req));if(settings.shadowSeat>=room.seats.length)throw Error('Choose a seated Shadow.');room.nightTransitSettings=settings;broadcast(room);send(res,200,roomView(room,sessionToken));return;}if(room.gameId!=='werewolf'||room.game||!isHost(room,sessionToken))throw Error('Only the host can configure an unstarted Werewolf table.');room.werewolfSettings=werewolfSettingsSchema.parse(await body(req));room.pacing=room.werewolfSettings.pacing;broadcast(room);send(res,200,roomView(room,sessionToken));return;}
    const match = url.pathname.match(/^\/api\/tables\/([A-Z0-9]{6})(?:\/(join|start|bots|rematch))?$/i);
    if (!match) { send(res, 404, { error: 'Table not found.' }); return; }
    const room = roomFor(match[1]!);
    if (req.method === 'GET' && !match[2]) { if (!viewer(room, sessionToken) && !room.spectators.has(sessionToken)) throw Error('Join this table first.'); send(res, 200, roomView(room, sessionToken)); return; }
    if (req.method === 'POST' && match[2] === 'join') {
      if (room.partyLink) { send(res, 200, roomView(room, sessionToken)); return; }
      const input = z.object({ name: z.string(), spectator: z.boolean().optional() }).parse(await body(req));
      const name = safeName(input.name); if (!name) throw Error('Enter a display name.');
      let seat = viewer(room, sessionToken);
      if (!seat && room.hostOnly?.token !== sessionToken && !room.game && !input.spectator && room.seats.length < gameCatalog[room.gameId].maxPlayers) { seat = { id: id(), name, token: sessionToken, connected: false, bot: false }; room.seats.push(seat); }
      else if (!seat) room.spectators.set(sessionToken, name);
      if (seat && room.sockets.get(sessionToken)?.size) reconnect(room, sessionToken, true);
      broadcast(room); send(res, 200, roomView(room, sessionToken)); return;
    }
    if (req.method === 'POST' && match[2] === 'bots') {
      if (room.partyLink) throw Error('Game Night tables use the reserved lineup.');
      if (!isHost(room, sessionToken)) throw Error('Only the host can manage bot players.');
      const input = z.object({ replaceSeatId: z.string().optional() }).strict().parse(await body(req));
      if (room.game && !gameCatalog[room.gameId].botTakeover) throw Error(`${gameCatalog[room.gameId].name} supports bot replacement in the lobby.`);
      if (room.game && !input.replaceSeatId) throw Error('Choose an Away player to replace during a match.');
      if (input.replaceSeatId) {
        const index = room.seats.findIndex(s => s.id === input.replaceSeatId);
        const away = room.seats[index];
        if (!away || away.bot || away.connected || away.id === room.host) throw Error('Choose an Away player to replace.');
        if (away.token) { room.sockets.delete(away.token); room.controllers.delete(away.token); }
        room.seats[index] = { id: room.game ? away.id : id(), name: room.game ? away.name : room.gameId==='cipher'?`Agent ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='guildforge'?`Artisan ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='night-transit'?`Investigator ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='starloom'?`Astronomer ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='clockwork-couriers'?`Courier ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='wildways'?`Wayfinder ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='mosaic'?`Ceramist ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='werewolf'?`Villager ${room.seats.filter(s=>s.bot).length+1}`:room.gameId === 'blackout' ? `Relief ${room.seats.filter(s => s.bot).length + 1}` : room.gameId === 'saigon-grid' ? `Courier ${room.seats.filter(s => s.bot).length + 1}` : `Wayfarer ${room.seats.filter(s => s.bot).length + 1}`, connected: true, bot: true };
        if (room.game) { const player = room.game.players.find(p => p.id === away.id); if (player) player.connected = true; }
      } else {
        if (room.seats.length >= gameCatalog[room.gameId].maxPlayers) throw Error('The table is full.');
        room.seats.push({ id: id(), name: room.gameId==='cipher'?`Agent ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='guildforge'?`Artisan ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='night-transit'?`Investigator ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='starloom'?`Astronomer ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='clockwork-couriers'?`Courier ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='wildways'?`Wayfinder ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='mosaic'?`Ceramist ${room.seats.filter(s=>s.bot).length+1}`:room.gameId==='werewolf'?`Villager ${room.seats.filter(s=>s.bot).length+1}`:room.gameId === 'blackout' ? `Relief ${room.seats.filter(s => s.bot).length + 1}` : room.gameId === 'saigon-grid' ? `Courier ${room.seats.filter(s => s.bot).length + 1}` : `Wayfarer ${room.seats.filter(s => s.bot).length + 1}`, connected: true, bot: true });
      }
      broadcast(room); send(res, 200, roomView(room, sessionToken)); if (room.game) void runBotTurns(room); return;
    }
    if (req.method === 'POST' && match[2] === 'start') {
      if (!isHost(room, sessionToken)) throw Error('Only the host can start.');
      if (room.game) throw Error('This match has already started.');
      const { name, minPlayers, maxPlayers } = gameCatalog[room.gameId];
      if (room.seats.length < minPlayers || room.seats.length > maxPlayers) throw Error(`${name} needs ${minPlayers}–${maxPlayers} players.`);
      if (room.seats.some(s => !s.bot && !s.connected)) throw Error('Wait for every player to connect or replace an Away player with a bot.');
      room.game = room.gameId==='cipher'?cipher.createGame(room.seats,room.seed,room.cipherLocale):room.gameId==='guildforge'?guild.createGame(room.seats,room.seed):room.gameId==='night-transit'?night.createGame(room.seats.map(({id,name})=>({id,name})),room.seed,room.nightTransitSettings):room.gameId==='starloom'?starloom.createGame(room.seats.map(({id,name})=>({id,name})),room.seed):room.gameId==='clockwork-couriers' ? clockwork.createGame(room.seats.map(({id,name})=>({id,name})),room.seed,room.pacing) : room.gameId==='wildways' ? wildways.createGame(room.seats.map(({id,name})=>({id,name})),room.seed) : room.gameId==='mosaic' ? mosaic.createGame(room.seats.map(({id,name})=>({id,name})),room.seed) : room.gameId==='werewolf' ? werewolf.createGame(room.seats.map(({id,name})=>({id,name})),room.seed,room.werewolfSettings) : room.gameId === 'tidecall' ? tidecall.createGame(room.seats.map(({id,name}) => ({id,name})),room.seed,room.pacing) : room.gameId === 'blackout' ? blackout.createGame(room.seats.map(({ id, name }) => ({ id, name })), room.seed, room.pacing) : room.gameId === 'saigon-grid' ? grid.createGame(room.seats.map(({ id, name }) => ({ id, name })), room.seed) : createGame(room.seats.map(({ id, name }) => ({ id, name })), room.seed, room.debugSeed ? undefined : privateRandom());
      for (const p of room.game.players) p.connected = room.seats.find(s => s.id === p.id)!.connected;
      const cipherRoom=cipherReplayRoom(room);
      if(cipherRoom)cipherRoom.cipherReplay=cipherReplayPreview?.arm(cipherRoom);
      prepareGuildforgeReplay(room);
      armNightHistory(room);
      setDeadline(room);
      broadcast(room); send(res, 200, roomView(room, sessionToken)); void runBotTurns(room); return;
    }
    if (req.method === 'POST' && match[2] === 'rematch') {
      if (room.partyLink) throw Error('Game Night tables have one match.');
      if (!isHost(room, sessionToken)) throw Error('Only the host can begin a rematch.');
      if (!gameCatalog[room.gameId].rematch || (room.game?.phase !== 'GAME_OVER' && room.game?.phase !== 'MATCH_OVER')) throw Error('Finish this match first.');
      if (room.seats.some(s => !s.bot && !s.connected)) throw Error('Reconnect every Away player or explicitly replace their seat with a bot.');
      room.seed = room.gameId === 'clockwork-couriers' || room.gameId === 'starloom' || room.gameId === 'night-transit' ? ((room.gameId==='night-transit'?(room.game as night.Game).seed:room.seed) + (room.debugSeed ? 1 : randomInt(1,0x100000000)))>>>0 : room.debugSeed ? room.seed : randomInt(0,0x100000000);
      room.matchId = id();
      room.game = room.gameId==='cipher'?cipher.createGame(room.seats,room.seed,room.cipherLocale):room.gameId==='guildforge'?guild.createGame(room.seats,room.seed):room.gameId==='night-transit'?night.createGame(room.seats.map(({id,name})=>({id,name})),room.seed,room.nightTransitSettings):room.gameId==='starloom'?starloom.createGame(room.seats.map(({id,name})=>({id,name})),room.seed):room.gameId==='clockwork-couriers'?clockwork.createGame(room.seats.map(({id,name})=>({id,name})),room.seed,room.pacing):room.gameId==='wildways'?wildways.createGame(room.seats.map(({id,name})=>({id,name})),room.seed):room.gameId==='mosaic'?mosaic.createGame(room.seats.map(({id,name})=>({id,name})),room.seed):room.gameId==='werewolf'?werewolf.createGame(room.seats.map(({id,name})=>({id,name})),room.seed,room.werewolfSettings):tidecall.createGame(room.seats.map(({id,name}) => ({id,name})),room.seed,room.pacing);
      const cipherRoom=cipherReplayRoom(room);
      if(cipherRoom)cipherRoom.cipherReplay=cipherReplayPreview?.arm(cipherRoom);
      prepareGuildforgeReplay(room);
      // Retain action IDs across matches so a retry from the previous match stays a duplicate.
      setDeadline(room); broadcast(room); send(res,200,roomView(room,sessionToken)); void runBotTurns(room); return;
    }
    send(res, 405, { error: 'That request is unavailable.' });
  } catch (error) { send(res, 400, { error: error instanceof z.ZodError ? 'Check the details you entered.' : error instanceof Error ? error.message : 'Request failed.' }); }
}
const dist = resolve(fileURLToPath(new URL('../../web/dist', import.meta.url)));
const partyApi = localPartyHandler(store.directory, partyPreviewKey, store.adminKey, undefined, partyRooms, partyOrigin);
if (localHistory) {
  for (const room of rooms.values()) recordLocalHistory(room);
}
const asyncStore=(()=>{
  if(!partyPreviewKey||process.env.OPENTAVERNS_ASYNC_MOSAIC_PREVIEW!=='1')return null;
  try{return new AsyncMatchStore(store.directory);}catch{console.error('Local async Mosaic storage is unavailable.');return null;}
})();
const partyInbox=(()=>{
  if(!partyPreviewKey||process.env.OPENTAVERNS_PARTY_INBOX_PREVIEW!=='1')return null;
  try{return new PartyInboxStore(store.directory);}catch{console.error('Local party inbox storage is unavailable.');return null;}
})();
function reconcileAsyncInbox(s:AsyncMosaic){
  if(!partyInbox)return;
  const partyId=s.metadata.matchId,revision=s.game.revision;
  const eventMs=s.metadata.receipts.at(-1)?.at??s.metadata.startedAt,now=Date.now();
  const finished=s.game.phase==='GAME_OVER';
  const recipients=finished?s.game.players.map(p=>p.id):s.game.active?[s.game.active]:[];
  for(const actor of recipients){
    if(!partyApi.asyncParty(partyId,actor)?.member)continue;
    try{partyInbox.notify(partyId,actor,finished?'match':'turn',`async-mosaic:${partyId}:${revision}`,eventMs,now);}
    catch{/* No notification failure may interrupt a committed game. */}
  }
}
const inboxApi=partyInbox&&partyInboxHandler(partyInbox,(req,partyId)=>{
  const actor=linkedRoomActor(req,partyPreviewKey,partyId);
  if(!actor||!partyApi.asyncParty(partyId,actor)?.member)return;
  return actor;
});
const asyncApprovals=new Map<string,{epoch:number;expiresAt:number;players:Map<string,1|24|72>}>();
function scopedAsyncApprovals(partyId:string,epoch:number) {
  const now=Date.now();
  for(const [id,value] of asyncApprovals)if(value.expiresAt<=now||(id===partyId&&value.epoch!==epoch))asyncApprovals.delete(id);
  return asyncApprovals.get(partyId);
}
const asyncApi=asyncStore&&asyncMosaicHandler(asyncStore,(req,partyId)=>{
  const actor=linkedRoomActor(req,partyPreviewKey,partyId);
  const scope=actor?partyApi.asyncParty(partyId,actor):undefined;
  if(!scope)return;
  const approvals=scopedAsyncApprovals(partyId,scope.epoch);
  const agreedHours=approvals?.players.get(scope.players[0]?.id??'');
  return {...scope,agreedHours,players:scope.players.map(player=>({...player,
    ready:player.ready&&agreedHours!==undefined&&approvals?.players.get(player.id)===agreedHours}))};
},Date.now,reconcileAsyncInbox);
const asyncConsentPath=/^\/api\/parties\/([a-f0-9]{48})\/async-mosaic\/consent$/;
const asyncConsentInput=z.discriminatedUnion('enabled',[
  z.object({enabled:z.literal(true),epoch:z.number().int().nonnegative(),turnHours:z.union([z.literal(1),z.literal(24),z.literal(72)])}).strict(),
  z.object({enabled:z.literal(false),epoch:z.number().int().nonnegative()}).strict(),
]);

const mime: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
function serveNightHistory(req:IncomingMessage,res:ServerResponse) {
  const raw=req.url??'';
  if(!nightHistoryPrefix.test(raw))return false;
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  const absent=()=>{send(res,404,{error:'Replay not found.'});return true;};
  const match=nightHistoryPath.exec(raw),names=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  const site=req.headers['sec-fetch-site'], origin=req.headers.origin;
  if(!match||!nightArchive||req.method!=='GET'||req.headers.upgrade||
    (site!==undefined&&site!=='same-origin')||(origin===undefined&&site!=='same-origin')||
    ['host','origin','cookie','sec-fetch-site'].some(n=>names.filter(k=>k===n).length>1))return absent();
  const [,partyId,matchId,frame]=match;
  const actor=linkedRoomActor(req,partyPreviewKey,partyId!,partyOrigin);
  if(!actor)return absent();
  try{
    if(!partyApi.asyncParty(partyId!,actor)?.member)return absent();
    if(!matchId){send(res,200,{matches:nightArchive.list(actor)});return true;}
    const i=Number(frame),view=i<=120?nightArchive.getFrame(matchId,actor,i):null;
    if(!view)return absent();
    send(res,200,view);return true;
  }catch{return absent();}
}
type HistoryArchiveView = { list(actor: string): unknown; getFrame(matchId: string, actor: string, frame: number): unknown };
function serveHistoryEndpoint(req:IncomingMessage,res:ServerResponse,archive:HistoryArchiveView|null,prefix:RegExp,pathPattern:RegExp) {
  const raw=req.url??'';
  if(!prefix.test(raw))return false;
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  const absent=()=>{send(res,404,{error:'Replay not found.'});return true;};
  const match=pathPattern.exec(raw),names=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  const site=req.headers['sec-fetch-site'], origin=req.headers.origin;
  if(!match||!archive||req.method!=='GET'||req.headers.upgrade||
    (site!==undefined&&site!=='same-origin')||(origin===undefined&&site!=='same-origin')||
    ['host','origin','cookie','sec-fetch-site'].some(n=>names.filter(k=>k===n).length>1))return absent();
  const [,partyId,matchId,frame]=match;
  const actor=linkedRoomActor(req,partyPreviewKey,partyId!,partyOrigin);
  if(!actor)return absent();
  try{
    if(!partyApi.asyncParty(partyId!,actor)?.member)return absent();
    if(!matchId){send(res,200,{matches:archive.list(actor)});return true;}
    const view=archive.getFrame(matchId,actor,Number(frame));
    if(!view)return absent();
    send(res,200,view);return true;
  }catch{return absent();}
}
const starloomHistoryPrefix=/^\/api\/parties\/[a-f0-9]{48}\/starloom-history(?:[/?]|$)/;
const starloomHistoryPath=/^\/api\/parties\/([a-f0-9]{48})\/starloom-history(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]?))?$/;
const serveStarloomHistory=(req:IncomingMessage,res:ServerResponse)=>serveHistoryEndpoint(req,res,starloomArchive,starloomHistoryPrefix,starloomHistoryPath);
const wildwaysHistoryPrefix=/^\/api\/parties\/[a-f0-9]{48}\/wildways-history(?:[/?]|$)/;
const wildwaysHistoryPath=/^\/api\/parties\/([a-f0-9]{48})\/wildways-history(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]?))?$/;
const serveWildwaysHistory=(req:IncomingMessage,res:ServerResponse)=>serveHistoryEndpoint(req,res,wildwaysArchive,wildwaysHistoryPrefix,wildwaysHistoryPath);
const clockworkHistoryPrefix=/^\/api\/parties\/[a-f0-9]{48}\/clockwork-history(?:[/?]|$)/;
const clockworkHistoryPath=/^\/api\/parties\/([a-f0-9]{48})\/clockwork-history(?:\/([a-f0-9]{24})\/(0|[1-2][0-9]|3[0-2]|[1-9]))?$/;
const serveClockworkHistory=(req:IncomingMessage,res:ServerResponse)=>serveHistoryEndpoint(req,res,clockworkArchive,clockworkHistoryPrefix,clockworkHistoryPath);
const blackoutRecapPath=/^\/api\/parties\/([a-f0-9]{48})\/blackout-recap(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]?))?$/;
function serveBlackoutRecap(req:IncomingMessage,res:ServerResponse){
  const raw=req.url??'';
  if(!/^\/api\/parties\/[a-f0-9]{48}\/blackout-recap(?:[/?]|$)/.test(raw))return false;
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  const absent=()=>{send(res,404,{error:'Recap not found.'});return true;};
  const match=blackoutRecapPath.exec(raw),names=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  const site=req.headers['sec-fetch-site'], origin=req.headers.origin;
  if(!match||!blackoutRecap||req.method!=='GET'||req.headers.upgrade||
    (site!==undefined&&site!=='same-origin')||(origin===undefined&&site!=='same-origin')||
    ['host','origin','cookie','sec-fetch-site'].some(n=>names.filter(k=>k===n).length>1))return absent();
  const [,partyId,matchId,step]=match;
  const actor=linkedRoomActor(req,partyPreviewKey,partyId!,partyOrigin);
  if(!actor)return absent();
  try{
    const party=partyApi.asyncParty(partyId!,actor);
    if(!party?.member||!party.players.some(p=>p.id===actor))return absent();
    const result=matchId?blackoutRecap.frame(partyId!,matchId,actor,Number(step)):{matches:blackoutRecap.list(partyId!,actor)};
    if(!result)return absent();
    send(res,200,result);return true;
  }catch{return absent();}
}
const tidecallScorecardPath=/^\/api\/parties\/([a-f0-9]{48})\/tidecall-scorecard(?:\/([a-f0-9]{24}))?$/;
function serveTidecallScorecard(req:IncomingMessage,res:ServerResponse){
  const raw=req.url??'';
  if(!/^\/api\/parties\/[a-f0-9]{48}\/tidecall-scorecard(?:[/?]|$)/.test(raw))return false;
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  const absent=()=>{send(res,404,{error:'Scorecard not found.'});return true;};
  const match=tidecallScorecardPath.exec(raw),names=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  const site=req.headers['sec-fetch-site'], origin=req.headers.origin;
  if(!match||!tidecallScorecards||req.method!=='GET'||req.headers.upgrade||
    (site!==undefined&&site!=='same-origin')||(origin===undefined&&site!=='same-origin')||
    ['host','origin','cookie','sec-fetch-site'].some(n=>names.filter(k=>k===n).length>1))return absent();
  const [,partyId,matchId]=match;
  const actor=linkedRoomActor(req,partyPreviewKey,partyId!,partyOrigin);
  if(!actor)return absent();
  try{
    const party=partyApi.asyncParty(partyId!,actor);
    if(!party?.member||!party.players.some(p=>p.id===actor))return absent();
    const result=matchId?tidecallScorecards.scorecard(partyId!,matchId,actor):{matches:tidecallScorecards.list(partyId!,actor)};
    if(!result)return absent();
    send(res,200,result);return true;
  }catch{return absent();}
}
type PartyReviewView = { list(partyId: string, memberId: string): unknown; review(partyId: string, matchId: string, memberId: string): unknown };
const partyReviewPath=/^\/api\/parties\/([a-f0-9]{48})\/(hearthlands|saigon-grid|werewolf)-review(?:\/([a-f0-9]{24}))?$/;
function servePartyReview(req:IncomingMessage,res:ServerResponse){
  const raw=req.url??'';
  if(!/^\/api\/parties\/[a-f0-9]{48}\/(?:hearthlands|saigon-grid|werewolf)-review(?:[/?]|$)/.test(raw))return false;
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  const absent=()=>{send(res,404,{error:'Recap not found.'});return true;};
  const match=partyReviewPath.exec(raw),names=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  const site=req.headers['sec-fetch-site'], origin=req.headers.origin;
  if(!match||req.method!=='GET'||req.headers.upgrade||
    (site!==undefined&&site!=='same-origin')||(origin===undefined&&site!=='same-origin')||
    ['host','origin','cookie','sec-fetch-site'].some(n=>names.filter(k=>k===n).length>1))return absent();
  const [,partyId,slug,matchId]=match;
  const storeForSlug:PartyReviewView|null=slug==='hearthlands'?hearthlandsReviews:slug==='saigon-grid'?saigonGridReviews:werewolfReviews;
  if(!storeForSlug)return absent();
  const actor=linkedRoomActor(req,partyPreviewKey,partyId!,partyOrigin);
  if(!actor)return absent();
  try{
    const party=partyApi.asyncParty(partyId!,actor);
    if(!party?.member||!party.players.some(p=>p.id===actor))return absent();
    const result=matchId?storeForSlug.review(partyId!,matchId,actor):{matches:storeForSlug.list(partyId!,actor)};
    if(!result)return absent();
    send(res,200,result);return true;
  }catch{return absent();}
}
function readStrictGuestCookie(req: IncomingMessage): { ok: boolean; token?: string } {
  const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
  if (['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return { ok: false };
  const values = (req.headers.cookie ?? '').split(';').map(p => p.trim()).filter(p => p.split('=', 1)[0]?.trim() === 'ot_session');
  if (!values.length) return { ok: true };
  const raw = values[0]!.slice('ot_session='.length);
  if (values.length !== 1 || !values[0]!.startsWith('ot_session=') || !/^[A-Za-z0-9_-]{43}$/.test(raw) ||
    Buffer.from(raw, 'base64url').toString('base64url') !== raw) {
    return { ok: false };
  }
  return { ok: true, token: raw };
}
async function serveLocalArchive(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  if (url.pathname === '/api/previews/local-archive') {
    if (req.url !== url.pathname) { send(res, 404, { error: 'Archive not found.' }); return true; }
    send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!localHistory } : { error: 'Method not allowed.' });
    return true;
  }
  if (!['/api/archive', '/api/archive/export', '/api/archive/clear'].includes(url.pathname)) return false;
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!localHistory || url.search || req.url !== url.pathname || req.headers.upgrade) {
    send(res, 404, { error: 'Archive not found.' });
    return true;
  }
  const clearing = url.pathname === '/api/archive/clear';
  if (req.method !== (clearing ? 'POST' : 'GET')) {
    send(res, 405, { error: 'Method not allowed.' });
    return true;
  }
  const site = req.headers['sec-fetch-site'];
  if ((site !== undefined && site !== 'same-origin') ||
    (clearing ? (!req.headers.origin || !sameOrigin(req)) : (req.headers.origin !== undefined && !sameOrigin(req)))) {
    send(res, 403, { error: 'This request came from another site.' });
    return true;
  }
  if (clearing && !/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) {
    send(res, 415, { error: 'Use JSON.' });
    return true;
  }
  const cookieCheck = readStrictGuestCookie(req);
  if (!cookieCheck.ok) {
    send(res, 400, { error: 'Invalid guest session.' });
    return true;
  }
  if (clearing) {
    try { z.object({}).strict().parse(await body(req)); }
    catch { send(res, 400, { error: 'Invalid request.' }); return true; }
    if (!cookieCheck.token) { send(res, 200, { cleared: 0 }); return true; }
    const parties = partyApi.listForGuest(req);
    const ownerKeys = [localHistory.ownerForGuest(cookieCheck.token), ...parties.map(p => localHistory.ownerForPartyMember(p.partyId, p.memberId))];
    send(res, 200, { cleared: localHistory.clearOwners(ownerKeys) });
    return true;
  }
  const retentionDays = Math.round(localHistoryLifetimeMs / (24 * 60 * 60 * 1000));
  if (!cookieCheck.token) {
    const empty = {
      version: 1 as const,
      hasSession: false,
      retentionDays,
      maxEntries: maxEntriesPerOwner,
      entries: [],
      stats: summarizeLocalHistory([]),
      parties: [],
    };
    if (url.pathname === '/api/archive/export') {
      res.setHeader('Content-Disposition', 'attachment; filename="opentaverns-local-archive.json"');
      send(res, 200, { version: 1 as const, scope: 'browser-session-local' as const, exportedAt: Date.now(), retentionDays, maxEntries: maxEntriesPerOwner, entries: [], stats: empty.stats });
      return true;
    }
    send(res, 200, empty);
    return true;
  }
  const parties = partyApi.listForGuest(req);
  const ownerKeys = [localHistory.ownerForGuest(cookieCheck.token), ...parties.map(p => localHistory.ownerForPartyMember(p.partyId, p.memberId))];
  const entries = localHistory.readForOwners(ownerKeys);
  const stats = summarizeLocalHistory(entries);
  if (url.pathname === '/api/archive/export') {
    res.setHeader('Content-Disposition', 'attachment; filename="opentaverns-local-archive.json"');
    send(res, 200, { version: 1 as const, scope: 'browser-session-local' as const, exportedAt: Date.now(), retentionDays, maxEntries: maxEntriesPerOwner, entries, stats });
    return true;
  }
  send(res, 200, {
    version: 1 as const,
    hasSession: true,
    retentionDays,
    maxEntries: maxEntriesPerOwner,
    entries,
    stats,
    parties: parties.map(({ partyId, role, resultCount, lastResultAt }) => ({ partyId, role, resultCount, lastResultAt })),
  });
  return true;
}

const server = createServer(async (req, res) => {
  if (tailnetPilot) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (!tailnetPilot.accepts(req)) return send(res, 404, { error: 'Not found.' });
    const path = req.url!.split('?', 1)[0]!;
    const table = /^\/api\/tables\/([A-Z0-9]{6})(?:\/(?:start|setup))?$/.exec(path);
    const isParty = path === '/api/parties' || path.startsWith('/api/parties/');
    const isPage = req.method !== 'POST' && /^(?:\/|\/game-night(?:\/[a-f0-9]{48})?|\/t\/[A-Z0-9]{6}|\/assets\/[A-Za-z0-9_.-]+|\/favicon\.svg)$/.test(path);
    if (!isPage && !isParty && !(table && rooms.get(table[1]!)?.partyLink)) {
      return send(res, 404, { error: 'Not found.' });
    }
  }
  if(serveNightHistory(req,res)||serveStarloomHistory(req,res)||serveWildwaysHistory(req,res)||serveClockworkHistory(req,res)||serveBlackoutRecap(req,res)||serveTidecallScorecard(req,res)||servePartyReview(req,res))return;
  if(handleGuildforgeReplayPreview(guildforgeReplayPreview,req,res,code=>{const room=rooms.get(code);return room&&guildforgeReplayRoom(room);}))return;
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (await serveLocalArchive(req, res, url)) return;
  if (url.pathname === '/api/capabilities') {
    const games = newGamesAllowed ? gameIds : gameIds.filter(id => !isNewGame(id));
    send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { games } : { error: 'Method not allowed.' });
    return;
  }
  if (url.pathname === '/api/previews/new-games') { send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:newGamesEnabled}:{error:'Method not allowed.'}); return; }
  if(url.pathname==='/api/previews/cipher-replay'||url.pathname.startsWith('/api/previews/cipher-replay/')){
    try{
      if(cipherReplayPreview?.frame(req,res,url,code=>{const room=rooms.get(code);return room&&cipherReplayRoom(room);}))return;
    }catch{/* Same unavailable response for absent, corrupt, or unauthorized frames. */}
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    return send(res,404,{error:'Replay not found.'});
  }
  if(url.pathname==='/api/previews/tidecall-scorecard'){
    if(req.url!==url.pathname)return send(res,404,{error:'Scorecard not found.'});
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!tidecallScorecards}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/blackout-recap'){
    if(req.url!==url.pathname)return send(res,404,{error:'Recap not found.'});
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!blackoutRecap}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/starloom-history'){
    if(req.url!==url.pathname)return send(res,404,{error:'Replay not found.'});
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!starloomArchive}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/wildways-history'){
    if(req.url!==url.pathname)return send(res,404,{error:'Replay not found.'});
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!wildwaysArchive}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/clockwork-history'){
    if(req.url!==url.pathname)return send(res,404,{error:'Replay not found.'});
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!clockworkArchive}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/night-transit-history'){
    if(req.url!==url.pathname)return send(res,404,{error:'Replay not found.'});
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!nightArchive}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/hearthlands-review'||url.pathname==='/api/previews/saigon-grid-review'||url.pathname==='/api/previews/werewolf-review'){
    if(req.url!==url.pathname)return send(res,404,{error:'Recap not found.'});
    const enabled=url.pathname.endsWith('hearthlands-review')?!!hearthlandsReviews:url.pathname.endsWith('saigon-grid-review')?!!saigonGridReviews:!!werewolfReviews;
    return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled}:{error:'Method not allowed.'});
  }
  if(url.pathname==='/api/previews/mosaic-replay') {send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!mosaicArchive}:{error:'Method not allowed.'});return;}
  const replay=replayPath.exec(url.pathname);
  const statsParty=url.pathname.match(/^\/api\/parties\/([a-f0-9]{48})\/mosaic-history\/stats$/)?.[1];
  if(replay||/^\/api\/parties\/[a-f0-9]{48}\/mosaic-history(?:\/|$)/.test(url.pathname)) {
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    const hidden={error:'Replay not found.'};
    const partyId=statsParty??replay?.[1];
    if(!partyId||!mosaicArchive||req.method!=='GET'||req.url!==url.pathname)return send(res,404,hidden);
    const actor=linkedRoomActor(req,partyPreviewKey,partyId,partyOrigin);
    if(!actor)return send(res,404,hidden);
    try {
      if(statsParty)return send(res,200,mosaicArchive.stats(actor));
      if(!replay?.[2])return send(res,200,{matches:mosaicArchive.list(actor)});
      const frame=mosaicArchive.getFrame(replay[2],actor,Number(replay[3]));
      return frame?send(res,200,frame):send(res,404,hidden);
    }catch{return send(res,404,hidden);}
  }
  if(url.pathname==='/api/async-mosaic/queue'){
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    const hidden={error:'Queue not available.'};
    // An ordinary guest cookie is sufficient to derive a candidate ID, but
    // only the approved frozen seat may appear in an actual returned row.
    const eligible=req.method==='GET'&&req.url===url.pathname&&linkedRoomActor(req,partyPreviewKey,'0'.repeat(48));
    if(!asyncStore||!eligible)return send(res,404,hidden);
    try{return send(res,200,{matches:asyncStore.queue(partyId=>
      /^[a-f0-9]{48}$/.test(partyId)?linkedRoomActor(req,partyPreviewKey,partyId):undefined,20)});}
    catch{return send(res,503,hidden);}
  }
  if(url.pathname==='/api/previews/async-mosaic') {send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!asyncStore}:{error:'Method not allowed.'});return;}
  const consent=asyncConsentPath.exec(url.pathname);
  if(consent) {
    const hidden={error:'Not found.'};
    if(!asyncStore||(req.method!=='POST'&&req.method!=='GET')||req.url!==url.pathname)return send(res,404,hidden);
    const partyId=consent[1]!, actor=linkedRoomActor(req,partyPreviewKey,partyId);
    if(!actor)return send(res,404,hidden);
    if(req.method==='GET'){
      const scope=partyApi.asyncParty(partyId,actor);
      if(!scope?.open||!scope.players.some(p=>p.id===actor))return send(res,404,hidden);
      const values=scopedAsyncApprovals(partyId,scope.epoch)?.players;
      const expected=values?.get(scope.players[0]?.id??'');
      const agreedHours=expected!==undefined&&scope.players.every(p=>p.ready&&values?.get(p.id)===expected)?expected:null;
      return send(res,200,{agreedHours,ownHours:values?.get(actor)??null,
        approvals:scope.players.filter(p=>values?.has(p.id)).length,players:scope.players.length,epoch:scope.epoch});
    }
    if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return send(res,415,{error:'Use JSON.'});
    const input=asyncConsentInput.safeParse(await body(req).catch(()=>null));
    if(!input.success)return send(res,400,{error:'Check the consent details.'});
    const scope=partyApi.asyncParty(partyId,actor);
    if(!scope?.open||scope.epoch!==input.data.epoch||!scope.players.some(p=>p.id===actor))return send(res,404,hidden);
    let list=scopedAsyncApprovals(partyId,scope.epoch);
    if(!list&&input.data.enabled) {
      if(asyncApprovals.size>=64)return send(res,503,{error:'Try later.'});
      list={epoch:scope.epoch,expiresAt:Date.now()+10*60*1000,players:new Map()};
      asyncApprovals.set(partyId,list);
    }
    if(input.data.enabled)list?.players.set(actor,input.data.turnHours);else list?.players.delete(actor);
    return send(res,200,{enabled:input.data.enabled});
  }
  if(url.pathname==='/api/previews/party-inbox')return send(res,req.method==='GET'?200:405,req.method==='GET'?{enabled:!!partyInbox}:{error:'Method not allowed.'});
  const inboxParty=url.pathname.match(/^\/api\/parties\/([a-f0-9]{48})\/inbox$/)?.[1];
  if(inboxApi&&inboxParty) {
    // Read-side recovery only observes the already durable latest turn. It
    // never advances a match or retroactively schedules private messages.
    const actor=req.method==='GET'&&req.url===url.pathname?linkedRoomActor(req,partyPreviewKey,inboxParty):undefined;
    if(actor&&asyncStore&&partyApi.asyncParty(inboxParty,actor)?.member) {
      try{const saved=asyncStore.read(inboxParty);if(saved)reconcileAsyncInbox(saved);}catch{/* Game state does not affect inbox access. */}
    }
    if(await inboxApi(req,res,url,body))return;
  }
  if(asyncApi&&await asyncApi(req,res,url,body))return;
  if (url.pathname === '/health') { send(res, 200, { status: 'ok' }); return; }
  if (url.pathname.startsWith('/api/debug/')) {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') && ['localhost', '127.0.0.1'].includes(url.hostname);
    const match = url.pathname.match(/^\/api\/debug\/tables\/([A-Z0-9]{6})(?:\/(advance))?$/i);
    if (!development || !local || !match) { send(res, 404, { error: 'Not found.' }); return; }
    const room = rooms.get(match[1]!.toUpperCase());
    if (!room || room.partyLink || isNewGame(room.gameId)) { send(res, 404, { error: 'Table not found.' }); return; }
    if(match[2]){
      if(req.method!=='POST'||!sameOrigin(req)||!validAdminKey(String(req.headers['x-opentaverns-dev-key']||''))||!['werewolf','wildways','clockwork-couriers','starloom','night-transit'].includes(room.gameId)||!room.game){send(res,403,{error:'Authorized local development access is required.'});return;}
      try{if(room.gameId==='night-transit'){const g=room.game as night.Game;room.game=night.applyAction(g,'@system',night.timeoutAction(g));}else if(room.gameId==='starloom'){const g=room.game as starloom.Game;room.game=starloom.applyAction(g,'@system',{type:'TIMEOUT',round:g.round,revision:g.revision,phase:g.phase});}else if(room.gameId==='clockwork-couriers')room.game=clockwork.applyAction(room.game as clockwork.Game,'@system',clockwork.timeoutAction(room.game as clockwork.Game));else if(room.gameId==='wildways')room.game=wildways.applyAction(room.game as wildways.Game,'@system',{type:'TIMEOUT'});else room.game=werewolf.applyAction(room.game as werewolf.Game,'@system',{type:'TIMEOUT'});setDeadline(room);broadcast(room);void runBotTurns(room);send(res,200,{ok:true});}catch(error){send(res,400,{error:(error as Error).message});}return;
    }
    send(res, 200, { code: room.code, host: room.host, seed: room.seed, seats: room.seats.map(({ id, name, connected, bot }) => ({ id, name, connected, bot })), connections: [...room.sockets.values()].reduce((n, sockets) => n + sockets.size, 0), game: room.game });
    return;
  }
  if (url.pathname === '/api/parties' || url.pathname.startsWith('/api/parties/')) return partyApi(req, res, url, body);
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  const requested = resolve(dist, '.' + decodeURIComponent(url.pathname));
  const path = requested === dist || requested.startsWith(dist + sep) ? requested : dist;
  try { let file = path; try { if (!(await stat(path)).isFile()) file = resolve(dist, 'index.html'); } catch { file = resolve(dist, 'index.html'); } const data = await readFile(file); res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404); res.end('Run the web development server on port 5173 or build the client.'); }
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 16000 });
server.on('upgrade', (req, socket, head) => {
  if (tailnetPilot && !tailnetPilot.accepts(req, true)) { socket.destroy(); return; }
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname !== '/ws' || !sameOrigin(req)) { socket.destroy(); return; }
  const room = rooms.get((url.searchParams.get('table') || '').toUpperCase());
  if (tailnetPilot && !room?.partyLink) { socket.destroy(); return; }
  const sessionToken = room?.partyLink ? partyRoomSession(req, room) : parse(req.headers.cookie || '').ot_session;
  if (!room || !sessionToken || (!viewer(room, sessionToken) && !room.spectators.has(sessionToken))) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => {
    alive.add(ws); ws.on('pong', () => alive.add(ws));
    let sockets = room.sockets.get(sessionToken);
    if (!sockets) { sockets = new Set(); room.sockets.set(sessionToken, sockets); }
    const resumeBots = room.paused;
    sockets.add(ws); reconnect(room, sessionToken, true);
    room.controllers.set(sessionToken, ws);
    ws.send(JSON.stringify({ type: 'STATE', state: roomView(room, sessionToken) }));
    if (resumeBots) void runBotTurns(room);
    ws.on('message', data => {
      try {
        const message = messageSchema.parse(JSON.parse(data.toString()));
        if (rooms.get(room.code) !== room) throw Error('The host deleted this table.');
        const seat = viewer(room, sessionToken);
        if (!seat) throw Error('Spectators cannot play.');
        if (!room.game) throw Error('The match has not started.');
        if (room.controllers.get(sessionToken) !== ws) throw Error('A newer tab controls this seat.');
        if (isNewGame(room.gameId) && message.matchId!==room.matchId) throw Error('That action belongs to a previous match.');
        const actionKey = isNewGame(room.gameId) ? `${room.matchId}:${seat.id}:${message.id}` : `${seat.id}:${message.id}`;
        if (room.seenActions.has(actionKey)) { ws.send(JSON.stringify({ type: 'ACTION_ACK', id: message.id })); return; }
        if(isNewGame(room.gameId)){
          if(message.expectedRevision!==(room.game as cipher.Game|guild.Game).revision)throw Error('The table changed. Review the latest state.');
          room.game = room.gameId==='cipher' ? cipher.applyAction(room.game as cipher.Game,seat.id,parseCipherAction(message.action)) : guild.applyAction(room.game as guild.Game,seat.id,parseGuildAction(message.action));
          setDeadline(room);
        }
        else if(room.gameId==='night-transit'){const g=room.game as night.Game;if(message.matchId!==room.matchId)throw Error('That action belongs to a previous match.');if(message.expectedRevision!==g.revision)throw Error('The pursuit changed. Review the latest state.');room.game=night.applyAction(g,seat.id,nightActionSchema.parse(message.action));if(room.game.revision!==g.revision)setDeadline(room);}
        else if(room.gameId==='starloom'){
          const g=room.game as starloom.Game;if(message.matchId!==room.matchId)throw Error('That action belongs to a previous match.');if(message.expectedRevision!==g.revision)throw Error('The table changed. Review the latest state.');room.game=starloom.applyAction(g,seat.id,starloomActionSchema.parse(message.action));setDeadline(room);
        }
        else if(room.gameId==='clockwork-couriers'){
          if(message.matchId!==room.matchId)throw Error('That action belongs to a previous match.');
          const g=room.game as clockwork.Game;
          // Independent locks may share a planning snapshot, but never another window.
          if(message.expectedRevision===undefined||message.expectedRevision<g.planningRevision||message.expectedRevision>g.revision)throw Error('The table changed. Review the latest state.');
          room.game=clockwork.applyAction(g,seat.id,clockworkActionSchema.parse(message.action));if(room.game.phase!==g.phase)setDeadline(room);
        }
        else if(room.gameId==='wildways'){if(message.matchId!==room.matchId)throw Error('That action belongs to a previous match.');const g=room.game as wildways.Game;if(message.expectedRevision!==undefined&&message.expectedRevision!==g.revision)throw Error('The table changed. Review the latest state.');const action=wildwaysActionSchema.parse(message.action) as wildways.Action;if(action.type==='TIMEOUT')throw Error('Only the server can time out a turn.');room.game=wildways.applyAction(g,seat.id,action);setDeadline(room);}
        else if(room.gameId==='mosaic'){if(message.matchId!==room.matchId)throw Error('That action belongs to a previous match.');const g=room.game as mosaic.Game;if(message.expectedRevision!==undefined&&message.expectedRevision!==g.revision)throw Error('The table changed. Review the latest state.');room.game=mosaic.applyAction(g,seat.id,mosaicActionSchema.parse(message.action));setDeadline(room);}
        else if(room.gameId==='werewolf'){if(message.matchId!==room.matchId)throw Error('That action belongs to a previous match.');const g=room.game as werewolf.Game;room.game=werewolf.applyAction(g,seat.id,werewolfActionSchema.parse(message.action) as werewolf.Action);if((room.game as werewolf.Game).window!==g.window)setDeadline(room);}
        else if (room.gameId === 'tidecall') {
          if (message.matchId !== room.matchId) throw Error('That action belongs to a previous match.');
          const action = tidecallActionSchema.parse(message.action) as tidecall.Action;
          const game = room.game as tidecall.Game;
          const independent = ['LOCK_FORECAST','LOCK_COMPASS'].includes(action.type);
          if (!independent && message.expectedRevision !== undefined && message.expectedRevision !== game.revision) throw Error('The table changed. Review the latest state and try again.');
          room.game = tidecall.applyAction(game,seat.id,action);
          if (room.game.phase !== game.phase || (room.game as tidecall.Game).trick.current !== game.trick.current) setDeadline(room);
        } else if (room.gameId === 'blackout') {
          const action = blackoutActionSchema.parse(message.action) as blackout.Action;
          const game = room.game as blackout.Game;
          const independent = ['CONFIRM_ROLE','LOCK_RESPONSE','CAST_AUDIT_VOTE'].includes(action.type);
          if (!independent && message.expectedRevision !== undefined && message.expectedRevision !== game.revision) throw Error('The table changed. Review the latest state and try again.');
          room.game = blackout.applyAction(game, seat.id, action);
          if (room.game.phase !== game.phase) setDeadline(room);
        } else if (room.gameId === 'saigon-grid') {
          const action = gridActionSchema.parse(message.action) as grid.Action;
          if (message.expectedRevision !== undefined && message.expectedRevision !== (room.game as grid.Game).revision) throw Error('The table changed. Review the latest state and try again.');
          room.game = grid.applyAction(room.game as grid.Game, seat.id, action);
        } else room.game = applyAction(room.game as Game, seat.id, actionSchema.parse(message.action) as Action);
        room.seenActions.add(actionKey);
        if (development) console.log(JSON.stringify({ tableId: room.code, gameId: room.gameId, playerId: seat.id, actionId: message.id, gameRevision: room.gameId === 'wildways' ? (room.game as wildways.Game).revision : room.gameId === 'blackout' ? (room.game as blackout.Game).revision : room.gameId === 'saigon-grid' ? (room.game as grid.Game).revision : undefined, phase: room.game.phase, eventType: 'GAME_ACTION' }));
        broadcast(room);
        void runBotTurns(room);
      } catch (error) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ACTION_REJECTED', error: error instanceof z.ZodError ? 'That action was malformed.' : error instanceof Error ? error.message : 'Invalid action.' })); }
    });
    ws.on('close', () => { sockets.delete(ws); if (room.controllers.get(sessionToken) === ws) { const next = [...sockets].at(-1); if (next) room.controllers.set(sessionToken, next); else room.controllers.delete(sessionToken); } if (!sockets.size) { room.sockets.delete(sessionToken); reconnect(room, sessionToken, false); } });
  });
});
const previewLoopbackOnly = process.env.OPENTAVERNS_PARTY_LOCAL_PREVIEW === '1' || newGamesEnabled || !!asyncStore;
if (tailnetPilot) server.listen(tailnetPilot.socketPath, () => { console.log('Private Game Night pilot listening on its Unix socket.'); });
else server.listen(port, loopbackOnly || previewLoopbackOnly ? '127.0.0.1' : '0.0.0.0', () => { console.log(`OpenTaverns server listening on http://localhost:${port}`); console.log(`Host management (private): http://localhost:${port}/manage#key=${encodeURIComponent(store.adminKey)}`); console.log(`Table storage: ${store.directory} (${rooms.size} restored)`); });
if(asyncStore&&process.env.OPENTAVERNS_ASYNC_MOSAIC_TIMER_PREVIEW==='1'){
  let after:string|null=null;
  const sweep=()=>{
    try {
      after=asyncStore.sweep(Date.now(),{after,limit:16,onAdvanced:reconcileAsyncInbox}).after;
    } catch {after=null;}
  };
  setTimeout(sweep,0).unref();
  setInterval(sweep,10_000).unref();
}
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    if (!alive.has(ws)) { ws.terminate(); continue; }
    alive.delete(ws); ws.ping();
  }
}, 30000);
// Access expires even between sweeps. Remove expired recipes on quiet
// servers under the same writer lock used for startup pruning and terminal saves.
const replaySweepMs = 5 * 60_000;
const replayArchives = [
  {archive:mosaicArchive,label:'Mosaic'},
  {archive:nightArchive,label:'Night Transit'},
  {archive:starloomArchive,label:'Starloom'},
  {archive:wildwaysArchive,label:'Wildways'},
  {archive:clockworkArchive,label:'Clockwork Couriers'},
  {archive:blackoutRecap,label:'Blackout'},
  {archive:tidecallScorecards,label:'Tidecall'},
  {archive:hearthlandsReviews,label:'Hearthlands'},
  {archive:saigonGridReviews,label:'Saigon Grid'},
  {archive:werewolfReviews,label:'Werewolf'},
  {archive:cipherReplayPreview,label:'Cipher'},
  {archive:guildforgeReplayPreview,label:'Guildforge'},
  {archive:localHistory,label:'Local Archive'},
].filter(entry=>entry.archive!=null);
let nextReplaySweep = replayArchives.length ? Date.now() + replaySweepMs : Infinity;
let nextInboxSweep=partyInbox?Date.now()+10_000:Infinity,inboxAfter:string|null=null;
const blackoutClock = setInterval(() => {
  const now=Date.now();
  if(partyInbox&&now>=nextInboxSweep){
    nextInboxSweep=now+10_000;
    try{inboxAfter=partyInbox.sweep(now,inboxAfter).after;}catch{inboxAfter=null;}
  }
  if (now >= nextReplaySweep) {
    nextReplaySweep=now+replaySweepMs;
    for(const {archive,label} of replayArchives){
      try { archive?.prune(); }
      catch { console.error(`Local ${label} history pruning failed.`); }
    }
  }
  for (const room of rooms.values()) {
    if (room.paused) continue;
    if(room.gameId==='cipher'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='GAME_OVER'){
      const g=room.game as cipher.Game;room.game=cipher.applyAction(g,'@system',{type:'TIMEOUT',revision:g.revision});setDeadline(room);broadcast(room);void runBotTurns(room);continue;
    }
    if(room.gameId==='night-transit'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='GAME_OVER'){try{const g=room.game as night.Game;room.game=night.applyAction(g,'@system',night.timeoutAction(g));setDeadline(room);broadcast(room);void runBotTurns(room);}catch(error){room.deadlineAt=null;console.error('Night Transit timeout failed',error);}continue;}
    if(room.gameId==='starloom'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='GAME_OVER'){try{const g=room.game as starloom.Game;room.game=starloom.applyAction(g,'@system',{type:'TIMEOUT',round:g.round,revision:g.revision,phase:g.phase});setDeadline(room);broadcast(room);void runBotTurns(room);}catch(error){room.deadlineAt=null;console.error('Starloom timeout failed',error);}continue;}
    if(room.gameId==='clockwork-couriers'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='MATCH_OVER'){try{room.game=clockwork.applyAction(room.game as clockwork.Game,'@system',clockwork.timeoutAction(room.game as clockwork.Game));setDeadline(room);broadcast(room);void runBotTurns(room);}catch(error){room.deadlineAt=null;console.error('Clockwork Couriers timeout failed',error);}continue;}
    if(room.gameId==='mosaic'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='GAME_OVER'){try{room.game=mosaic.applyAction(room.game as mosaic.Game,'@system',{type:'TIMEOUT'});setDeadline(room);broadcast(room);void runBotTurns(room);}catch(error){room.deadlineAt=null;console.error('Mosaic timeout failed',error);}continue;}
    if(room.gameId==='wildways'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='GAME_OVER'){try{room.game=wildways.applyAction(room.game as wildways.Game,'@system',{type:'TIMEOUT'});setDeadline(room);broadcast(room);void runBotTurns(room);}catch(error){room.deadlineAt=null;console.error('Wildways timeout failed',error);}continue;}
    if(room.gameId==='werewolf'&&room.deadlineAt&&Date.now()>=room.deadlineAt&&room.game&&room.game.phase!=='GAME_OVER'){try{room.game=werewolf.applyAction(room.game as werewolf.Game,'@system',{type:'TIMEOUT'});setDeadline(room);broadcast(room);void runBotTurns(room);}catch(error){room.deadlineAt=null;console.error('Werewolf timeout failed',error);}continue;}
    if (room.gameId === 'tidecall' && room.deadlineAt && Date.now() >= room.deadlineAt && room.game && room.game.phase !== 'MATCH_OVER') {
      try { room.game = tidecall.applyAction(room.game as tidecall.Game,'@system',{type:'TIMEOUT'}); setDeadline(room); broadcast(room); void runBotTurns(room); }
      catch (error) { room.deadlineAt = null; console.error(`Tidecall timeout failed at table ${room.code}:`,error); }
      continue;
    }
    if (room.gameId !== 'blackout' || !room.deadlineAt || Date.now() < room.deadlineAt || !room.game || room.game.phase === 'GAME_OVER') continue;
    try { room.game = blackout.applyAction(room.game as blackout.Game, '@system', { type: 'TIMEOUT' }); setDeadline(room); broadcast(room); void runBotTurns(room); }
    catch (error) { room.deadlineAt = null; console.error(`Blackout timeout failed at table ${room.code}:`, error); }
  }
}, 1000);
const alive = new WeakSet<WebSocket>();
server.on('close', () => { clearInterval(heartbeat); clearInterval(blackoutClock); });
function shutdown() {
  // Preserve pending turns: bot loops and clocks must stop before sockets close.
  for (const room of rooms.values()) room.paused = true;
  for (const ws of wss.clients) ws.terminate();
  server.close();
  server.closeAllConnections();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
