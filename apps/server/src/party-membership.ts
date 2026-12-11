import {createHmac} from 'node:crypto';

// Build this from the same unambiguous guest cookie accepted by the HTTP
// boundary, never from a caller-selected actor ID. The key must be a dedicated
// stable 32-byte server secret, not the table administrator key or a cookie.
export function partyActorId(key: Uint8Array, partyId: string, guestSession: string): string {
  if (key.byteLength !== 32) throw Error('Invalid party identity key.');
  if (typeof partyId !== 'string' || !/^[a-f0-9]{48}$/.test(partyId)) throw Error('Invalid party identity.');
  if (typeof guestSession !== 'string' || guestSession.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(guestSession) ||
      Buffer.from(guestSession, 'base64url').toString('base64url') !== guestSession) throw Error('Invalid guest session.');
  return createHmac('sha256', key)
    .update('opentaverns:party-actor:v1\0')
    .update(partyId)
    .update('\0')
    .update(guestSession)
    .digest('base64url');
}
