import {createHmac, timingSafeEqual} from 'node:crypto';

// Server-only primitive; present as a private POST-body credential, never in a
// URL or logs. Reusable until expiry or generation rotation. The caller must
// read generation from durable party state, not the client; host authorization,
// phase, rate limits and admission policy are separate from signature validity.
type Binding = {partyId:string;generation:number};
export const maxPartyInviteSeconds = 24 * 60 * 60;
const integer = (n:number) => Number.isSafeInteger(n) && n >= 0;
const valid = (key:Uint8Array, binding:Binding, now:number) =>
  key instanceof Uint8Array && key.byteLength===32 && typeof binding?.partyId==='string' &&
  binding.partyId.length===48 && /^[a-f0-9]+$/.test(binding.partyId) && integer(binding.generation) && integer(now);

function mac(key:Uint8Array, {partyId,generation}:Binding, time:Buffer) {
  return createHmac('sha256',key).update('opentaverns:party-invite:v1\0').update(partyId)
    .update('\0').update(String(generation)).update('\0').update(time).digest();
}

export function issuePartyInvite(key:Uint8Array,binding:Binding,nowSeconds:number,ttlSeconds:number):string {
  if (!valid(key,binding,nowSeconds) || !integer(ttlSeconds) || ttlSeconds<1 ||
      ttlSeconds>maxPartyInviteSeconds || !integer(nowSeconds+ttlSeconds)) throw Error('Invalid party invitation parameters.');
  const time=Buffer.alloc(16);
  time.writeBigUInt64BE(BigInt(nowSeconds)); time.writeBigUInt64BE(BigInt(nowSeconds+ttlSeconds),8);
  return Buffer.concat([time,mac(key,binding,time)]).toString('base64url');
}

export function verifyPartyInvite(key:Uint8Array,binding:Binding,nowSeconds:number,token:unknown):boolean {
  // 48 bytes = 64 base64url characters; no padding or partial trailing sextet.
  if (!valid(key,binding,nowSeconds) || typeof token!=='string' || token.length!==64 ||
      !/^[A-Za-z0-9_-]+$/.test(token)) return false;
  const bytes=Buffer.from(token,'base64url');
  if(bytes.length!==48 || bytes.toString('base64url')!==token) return false;
  const time=bytes.subarray(0,16), issued=time.readBigUInt64BE(), expires=time.readBigUInt64BE(8);
  const now=BigInt(nowSeconds);
  return timingSafeEqual(bytes.subarray(16),mac(key,binding,time)) &&
    issued<=now && now<expires && expires-issued<=BigInt(maxPartyInviteSeconds);
}
