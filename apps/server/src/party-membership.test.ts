import assert from 'node:assert/strict';
import {test} from 'vitest';
import {createParty,projectParty} from './party-model';
import {partyActorId} from './party-membership';

const party = 'ab'.repeat(24);
const sibling = 'bc'.repeat(24);
const cookie = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const key = Buffer.alloc(32, 1);

test('party actors survive reconnect, but differ by guest, party and key', () => {
  const actor = partyActorId(key, party, cookie(2));
  assert.match(actor, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(partyActorId(Buffer.from(key), party, cookie(2)), actor);
  assert.equal(new Set([actor, partyActorId(key, party, cookie(3)), partyActorId(key, sibling, cookie(2)),
    partyActorId(Buffer.alloc(32, 4), party, cookie(2))]).size, 4);
  assert.notEqual(actor, cookie(2));
});

test('rejects short keys and noncanonical or malformed adapter values', () => {
  assert.throws(() => partyActorId(Buffer.alloc(31), party, cookie(2)), /identity key/);
  assert.throws(() => partyActorId(key, party.toUpperCase(), cookie(2)), /party identity/);
  assert.throws(() => partyActorId(key, party, cookie(2) + '='), /guest session/);
  assert.throws(() => partyActorId(key, party, cookie(2).slice(0, -1) + 'B'), /guest session/);
});

test('a session from another party or guest cannot read an existing roster', () => {
  const guest = cookie(2);
  const ownActor = partyActorId(key, party, guest);
  const state = createParty(party, {id:ownActor, name:'Host', role:'player'});
  assert.equal(projectParty(state, ownActor).self.id, ownActor);
  assert.throws(() => projectParty(state,partyActorId(key,sibling,guest)), /No party member/);
  assert.throws(() => projectParty(state,partyActorId(key,party,cookie(3))), /No party member/);
  assert.equal(JSON.stringify(projectParty(state,ownActor)).includes(guest), false);
});
