import { z } from 'zod';
import type { Action as CipherAction } from '@opentaverns/cipher';
import { cardIds, type Action as GuildAction } from '@opentaverns/guildforge';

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
export const parseCipherAction=(raw:unknown):CipherAction=>cipherIntent.parse(raw);
export const parseGuildAction=(raw:unknown):GuildAction=>guildIntent.parse(raw);
