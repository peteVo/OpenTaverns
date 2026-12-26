import { z } from 'zod';
import type { Action as CipherAction } from '@opentaverns/cipher';
import { cardIds, type Action as GuildAction } from '@opentaverns/guildforge';
import type { Action as CollectorAction } from '@opentaverns/collector';
import type { Action as LabyrinthAction } from '@opentaverns/labyrinth';
import type { Action as DeepvaultAction } from '@opentaverns/deepvault';
import { trackIds as watchTracks, type Action as WatchtowerAction } from '@opentaverns/watchtower';
import type { Action as InkRidgeAction } from '@opentaverns/ink-and-ridge';
import type { Action as GildedBidAction } from '@opentaverns/gilded-bid';
import { commandCards as crownCards, provinceIds as crownProvinces, type Action as CrownlandsAction } from '@opentaverns/crownlands';
import type { Action as TelegraphAction } from '@opentaverns/telegraph';
import type { Action as RailwrightAction } from '@opentaverns/railwright';
import { slotIds as millSlots, type Action as MillbrookAction } from '@opentaverns/millbrook';
import { goods as marketGoods, type Action as MarketbellAction } from '@opentaverns/marketbell';
import type { Action as IronbridgeAction } from '@opentaverns/ironbridge';
import type { Action as LanternsAction } from '@opentaverns/lanterns';
import type { Action as ChaliceAction } from '@opentaverns/chalice';
import type { Action as ScriptoriumAction } from '@opentaverns/scriptorium';
import type { Action as CourtyardAction } from '@opentaverns/courtyard';
import type { Action as BeaconAction } from '@opentaverns/beacon';
import type { Action as CompassAction } from '@opentaverns/compass';

const revision=z.number().int().nonnegative();
const card=z.enum(cardIds);
const cipherIntent=z.union([
  z.object({type:z.literal('CLUE'),revision,word:z.string().min(1).max(80),count:z.number().int().min(1).max(3)}).strict(),
  z.object({type:z.literal('GUESS'),revision,cell:z.number().int().min(0).max(19)}).strict(),
  z.object({type:z.enum(['PASS','WITHDRAW']),revision}).strict(),
]);
const guildIntent=z.union([
  z.object({type:z.enum(['PLAY','BUY']),revision,card}).strict(),
  z.object({type:z.literal('CHOOSE'),revision,card:card.nullable()}).strict(),
  z.object({type:z.enum(['MARKET','END']),revision}).strict(),
]);
const collectorIntent=z.union([
  z.object({type:z.literal('DRAFT'),revision,slot:z.number().int().min(0).max(3)}).strict(),
  z.object({type:z.literal('EXHIBIT'),revision,cards:z.array(z.string().min(3).max(24)).min(1).max(4)}).strict(),
  z.object({type:z.literal('PASS'),revision}).strict(),
]);
const labyrinthIntent=z.union([
  z.object({type:z.literal('SHIFT'),revision,axis:z.enum(['row','col']),index:z.union([z.literal(1),z.literal(3)]),dir:z.union([z.literal(1),z.literal(-1)]),orientation:z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)])}).strict(),
  z.object({type:z.literal('MOVE'),revision,row:z.number().int().min(0).max(4),col:z.number().int().min(0).max(4)}).strict(),
]);
const deepvaultIntent=z.object({type:z.literal('DECIDE'),revision,choice:z.enum(['PRESS','RETREAT'])}).strict();
const watchtowerIntent=z.union([
  z.object({type:z.literal('PLAY_CARD'),revision,cardId:z.string().min(3).max(24),track:z.enum(watchTracks)}).strict(),
  z.object({type:z.literal('REST'),revision}).strict(),
]);
const inkRidgeIntent=z.object({type:z.literal('MARK'),revision,row:z.number().int().min(0).max(3),col:z.number().int().min(0).max(3)}).strict();
const gildedBidIntent=z.object({type:z.literal('BID'),revision,amount:z.number().int().min(0).max(30)}).strict();
const crownlandsIntent=z.object({type:z.literal('PLAY_COMMAND'),revision,card:z.enum(crownCards),province:z.enum(crownProvinces)}).strict();
const telegraphIntent=z.union([
  z.object({type:z.literal('SWAP'),revision,r1:z.number().int().min(0).max(3),c1:z.number().int().min(0).max(3),r2:z.number().int().min(0).max(3),c2:z.number().int().min(0).max(3)}).strict(),
  z.object({type:z.literal('ROTATE'),revision,row:z.number().int().min(0).max(2),col:z.number().int().min(0).max(2)}).strict(),
]);
const railwrightIntent=z.union([
  z.object({type:z.literal('DRAW'),revision}).strict(),
  z.object({type:z.literal('CLAIM_ROUTE'),revision,routeId:z.string().min(2).max(8)}).strict(),
]);
const millbrookIntent=z.object({type:z.literal('PLACE_WORKER'),revision,slot:z.enum(millSlots),buildId:z.string().min(2).max(12).nullable().optional()}).strict();
const marketbellIntent=z.object({type:z.literal('SUBMIT_ORDER'),revision,commodity:z.enum(marketGoods),side:z.enum(['BUY','SELL','HOLD']),qty:z.union([z.literal(0),z.literal(1),z.literal(2)])}).strict();
const ironbridgeIntent=z.object({type:z.literal('PLAY_CARD'),revision,cardId:z.string().min(3).max(8),span:z.number().int().min(0).max(4)}).strict();
const lanternsIntent=z.object({type:z.literal('PLAY_CARD'),revision,cardId:z.string().min(2).max(6)}).strict();
const chaliceIntent=z.discriminatedUnion('type',[
  z.object({type:z.literal('PLACE_COASTER'),revision,index:z.number().int().min(0).max(3)}).strict(),
  z.object({type:z.literal('BID'),revision,count:z.number().int().min(1).max(24)}).strict(),
  z.object({type:z.literal('PASS'),revision}).strict(),
  z.object({type:z.literal('FLIP'),revision,targetId:z.string().min(1).max(64)}).strict(),
]);
export const parseCipherAction=(raw:unknown):CipherAction=>cipherIntent.parse(raw);
export const parseGuildAction=(raw:unknown):GuildAction=>guildIntent.parse(raw);
export const parseCollectorAction=(raw:unknown):CollectorAction=>collectorIntent.parse(raw);
export const parseLabyrinthAction=(raw:unknown):LabyrinthAction=>labyrinthIntent.parse(raw);
export const parseDeepvaultAction=(raw:unknown):DeepvaultAction=>deepvaultIntent.parse(raw);
export const parseWatchtowerAction=(raw:unknown):WatchtowerAction=>watchtowerIntent.parse(raw);
export const parseInkRidgeAction=(raw:unknown):InkRidgeAction=>inkRidgeIntent.parse(raw);
export const parseGildedBidAction=(raw:unknown):GildedBidAction=>gildedBidIntent.parse(raw);
export const parseCrownlandsAction=(raw:unknown):CrownlandsAction=>crownlandsIntent.parse(raw);
export const parseTelegraphAction=(raw:unknown):TelegraphAction=>telegraphIntent.parse(raw);
export const parseRailwrightAction=(raw:unknown):RailwrightAction=>railwrightIntent.parse(raw);
export const parseMillbrookAction=(raw:unknown):MillbrookAction=>millbrookIntent.parse(raw);
export const parseMarketbellAction=(raw:unknown):MarketbellAction=>marketbellIntent.parse(raw);
export const parseIronbridgeAction=(raw:unknown):IronbridgeAction=>ironbridgeIntent.parse(raw);
export const parseLanternsAction=(raw:unknown):LanternsAction=>lanternsIntent.parse(raw);
const scriptoriumCard = z.enum(['ink', 'parchment', 'quill', 'ledger', 'charter', 'press', 'atelier', 'guildhall', 'folio', 'masterwork']);
const scriptoriumIntent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('PLAY_CARD'), revision, cardId: scriptoriumCard }).strict(),
  z.object({ type: z.literal('PLAY_ALL_COIN'), revision }).strict(),
  z.object({ type: z.literal('BUY_CARD'), revision, cardId: scriptoriumCard }).strict(),
  z.object({ type: z.literal('END_TURN'), revision }).strict(),
]);
export const parseChaliceAction=(raw:unknown):ChaliceAction=>chaliceIntent.parse(raw);
const courtyardIntent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('PLACE_TILE'), revision, offerIndex: z.number().int().min(0).max(2), rotation: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), x: z.number().int().min(0).max(5), y: z.number().int().min(0).max(5) }).strict(),
  z.object({ type: z.literal('PEBBLE'), revision, x: z.number().int().min(0).max(5), y: z.number().int().min(0).max(5) }).strict(),
]);
export const parseScriptoriumAction=(raw:unknown):ScriptoriumAction=>scriptoriumIntent.parse(raw);
export const parseCourtyardAction=(raw:unknown):CourtyardAction=>courtyardIntent.parse(raw);
const beaconIntent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SUBMIT_CLUE'), revision, clue: z.string().min(1).max(32) }).strict(),
  z.object({ type: z.literal('GUESS'), revision, guess: z.string().min(1).max(32) }).strict(),
  z.object({ type: z.literal('PASS'), revision }).strict(),
  z.object({ type: z.literal('NEXT_ROUND'), revision }).strict(),
]);
export const parseBeaconAction=(raw:unknown):BeaconAction=>beaconIntent.parse(raw);
const compassIntent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('BID'), revision, bid: z.number().int().min(0).max(6) }).strict(),
  z.object({ type: z.literal('PLAY_CARD'), revision, cardId: z.string().min(2).max(4) }).strict(),
]);
export const parseCompassAction=(raw:unknown):CompassAction=>compassIntent.parse(raw);
