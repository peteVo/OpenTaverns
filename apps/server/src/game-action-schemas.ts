import { z } from 'zod';
import * as clockwork from '@opentaverns/clockwork-couriers';
import * as night from '@opentaverns/night-transit';
import * as starloom from '@opentaverns/starloom';
import * as werewolf from '@opentaverns/werewolf';

export const safeName = (value: unknown) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 24) : '';
export const inventorySchema = z.object({ Timber: z.number().int().nonnegative(), Stone: z.number().int().nonnegative(), Provisions: z.number().int().nonnegative(), Textiles: z.number().int().nonnegative(), Metal: z.number().int().nonnegative() }).strict();
export const materialSchema = z.enum(['Timber', 'Stone', 'Provisions', 'Textiles', 'Metal']);
export const numberSchema = z.number().int().nonnegative();
export const actionSchema = z.discriminatedUnion('type', [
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
export const gridSideSchema = z.object({ credits: z.number().int().nonnegative(), assets: z.array(numberSchema).max(28) }).strict();
export const gridActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ROLL') }), z.object({ type: z.literal('PURCHASE') }), z.object({ type: z.literal('DECLINE') }),
  z.object({ type: z.literal('BID'), amount: z.number().int().positive(), revision: numberSchema }), z.object({ type: z.literal('WITHDRAW'), revision: numberSchema }),
  z.object({ type: z.literal('END_TURN') }), z.object({ type: z.literal('DEVELOP'), asset: numberSchema }), z.object({ type: z.literal('SELL_DEVELOPMENT'), asset: numberSchema }),
  z.object({ type: z.literal('TAKE_LOAN'), asset: numberSchema }), z.object({ type: z.literal('REPAY_LOAN'), asset: numberSchema }),
  z.object({ type: z.literal('PROPOSE_TRADE'), to: z.string(), give: gridSideSchema, receive: gridSideSchema }),
  z.object({ type: z.literal('COUNTER_TRADE'), trade: numberSchema, give: gridSideSchema, receive: gridSideSchema }),
  z.object({ type: z.literal('ACCEPT_TRADE'), trade: numberSchema, revision: numberSchema }), z.object({ type: z.literal('REJECT_TRADE'), trade: numberSchema }), z.object({ type: z.literal('CANCEL_TRADE'), trade: numberSchema }),
  z.object({ type: z.literal('PAY_REVIEW') }), z.object({ type: z.literal('USE_REVIEW_PASS') }), z.object({ type: z.literal('DECLARE_INSOLVENT') }),
]);
export const blackoutActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('CONFIRM_ROLE') }), z.object({ type: z.literal('ACK_INCIDENT') }), z.object({ type: z.literal('START_ASSIGNMENT') }),
  z.object({ type: z.literal('SET_TEAMS'), teams: z.tuple([z.array(z.string()).max(10), z.array(z.string()).max(10)]) }), z.object({ type: z.literal('LOCK_ASSIGNMENT') }),
  z.object({ type: z.literal('LOCK_RESPONSE'), response: z.enum(['STABILIZE','DIAGNOSE','INTERFERE']) }),
  z.object({ type: z.literal('USE_ABILITY'), order: z.union([z.literal(0),z.literal(1)]).optional() }),
  z.object({ type: z.literal('ADVANCE_RESOLUTION') }), z.object({ type: z.literal('CAST_AUDIT_VOTE'), choice: z.string().regex(/^R[1-8][AB]$/).nullable() }),
  z.object({ type: z.literal('END_ROUND') }),
]);
export const messageSchema = z.object({ type: z.literal('GAME_ACTION'), id: z.uuid(), expectedRevision: numberSchema.optional(), matchId: z.string().optional(), action: z.unknown() }).strict();
export const tidecallActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('LOCK_FORECAST'), round: numberSchema, value: numberSchema }).strict(),
  z.object({ type: z.literal('LOCK_COMPASS'), round: numberSchema, adjustment: z.union([z.literal(-1),z.literal(0),z.literal(1)]) }).strict(),
  z.object({ type: z.literal('PLAY_CARD'), round: numberSchema, trick: numberSchema, card: z.string().regex(/^(WAVE|WIND|REEF|SUN)-(1[0-3]|[1-9])$/) }).strict(),
  z.object({ type: z.literal('ADVANCE'), round: numberSchema, phase: z.enum(['DEALING','TIDE_REVEAL','FORECAST_REVEAL','COMPASS_REVEAL','TRICK_RESOLUTION','ROUND_SCORING']) }).strict(),
]);
export const mosaicPlacementSchema = z.object({tile:z.string().max(40),row:z.number().int().min(0).max(4),col:z.number().int().min(0).max(4)}).strict();
export const mosaicActionSchema = z.object({type:z.literal('DRAFT_AND_PLACE'),round:z.number().int().min(1).max(10),turn:z.number().int().min(1).max(40),revision:numberSchema,offer:z.string().max(40),placements:z.tuple([mosaicPlacementSchema,mosaicPlacementSchema])}).strict();
export const wildwaysActionSchema = z.discriminatedUnion('type',[
  z.object({type:z.literal('PLACE_LANDSCAPE_TILE'),round:z.number().int().positive(),turn:z.number().int().positive(),revision:numberSchema,offer:z.string().max(40),tile:z.string().max(40),x:z.number().int(),y:z.number().int(),orientation:z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)]),marker:z.enum(['habitat','route']).nullable()}).strict(),
  z.object({type:z.literal('TIMEOUT')}).strict()
]);
export const nightSettingsSchema = z.object({shadowSeat:z.number().int().min(0).max(5),assistance:z.boolean()}).strict();
export const nightMoveSchema = z.object({to:z.number().int().min(1).max(100),transport:z.enum(night.transports),veil:z.boolean()}).strict();
export const nightRevision = {revision:z.number().int().nonnegative()};
export const nightActionSchema = z.discriminatedUnion('type',[
  z.object({type:z.literal('SHADOW_MOVE'),...nightRevision,move:nightMoveSchema}).strict(),
  z.object({type:z.literal('SHADOW_DOUBLE_MOVE'),...nightRevision,moves:z.tuple([nightMoveSchema,nightMoveSchema])}).strict(),
  z.object({type:z.literal('DETECTIVE_MOVE'),...nightRevision,agent:z.enum(['D1','D2','D3','D4','D5']),to:z.number().int().min(1).max(100),transport:z.enum(night.transports)}).strict(),
  z.object({type:z.literal('DETECTIVE_WAIT'),...nightRevision,agent:z.enum(['D1','D2','D3','D4','D5'])}).strict(),
  z.object({type:z.literal('TEAM_PING'),...nightRevision,station:z.number().int().min(1).max(100).nullable(),kind:z.enum(night.pingKinds)}).strict(),
  z.object({type:z.literal('UPDATE_NOTES'),...nightRevision,text:z.string().max(2000)}).strict(),
  z.object({type:z.literal('TEAM_NOTE'),...nightRevision,text:z.string().max(280)}).strict()
]);
export const starloomTurn = {round:z.number().int().min(1).max(6),revision:z.number().int().nonnegative()};
export const starloomActionSchema = z.discriminatedUnion('type',[
  z.object({type:z.literal('DRAFT_DIE'),...starloomTurn,die:z.string().max(32),track:z.enum(starloom.tracks),focus:z.union([z.literal(-1),z.literal(0),z.literal(1)])}).strict(),
  z.object({type:z.literal('BUY_INSTRUMENT'),...starloomTurn,instrument:z.string().max(64)}).strict(),
  z.object({type:z.literal('PASS_PURCHASE'),...starloomTurn}).strict()
]);
export const clockworkActionSchema = z.object({ type:z.literal('LOCK_PROGRAM'), round:z.number().int().min(1).max(8), program:z.object({ commands:z.tuple([z.enum(clockwork.commands),z.enum(clockwork.commands),z.enum(clockwork.commands)]), priority:z.union([z.literal(0),z.literal(1),z.literal(2)]).nullable() }).strict() }).strict();
export const werewolfSettingsSchema = z.object({ruleset:z.enum(['CLASSIC','CLASSIC_PLUS','CUSTOM']),preset:z.enum(['BASIC','POWERS']),roles:z.array(z.enum(werewolf.roles)).max(18).optional(),sheriff:z.boolean(),pacing:z.enum(['RELAXED','STANDARD','FAST']),nightSeconds:z.number().int().min(10).max(600),discussionSeconds:z.number().int().min(0).max(3600),revealDeaths:z.boolean()}).strict();
export const werewolfActionSchema = z.discriminatedUnion('type',[
  z.object({type:z.literal('CONFIRM_ROLE'),window:numberSchema}).strict(),
  ...(['ACK_LOVERS','READY','ADVANCE','WOLF_LOCK'] as const).map(type=>z.object({type:z.literal(type),window:numberSchema}).strict()),
  ...(['DEFENDER_CHOICE','SEER_CHOICE','WOLF_CHOICE','VOTE','REACTION_CHOICE','SHERIFF_DECISION'] as const).map(type=>z.object({type:z.literal(type),window:numberSchema,target:z.string().nullable()}).strict()),
  z.object({type:z.literal('THIEF_CHOICE'),window:numberSchema,choice:z.union([z.literal(0),z.literal(1)]).nullable()}).strict(),
  z.object({type:z.literal('CUPID_CHOICE'),window:numberSchema,players:z.tuple([z.string(),z.string()])}).strict(),
  z.object({type:z.literal('WITCH_CHOICE'),window:numberSchema,heal:z.boolean(),poison:z.string().nullable()}).strict(),
  z.object({type:z.literal('PEEK'),window:numberSchema,peek:z.boolean()}).strict()
]);
