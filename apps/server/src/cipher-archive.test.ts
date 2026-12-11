import { expect, test } from 'vitest';
import { applyAction, createFixture, legalClue } from '@opentaverns/cipher';
import { captureCipherArchive, readCipherArchive } from './cipher-archive';

const players = ['0', '1', '2', '3'].map(n => ({ id: 'seat-' + n, name: 'Player ' + n }));
const seats = players.map(({ id }, i) => ({ seatId: id, memberId: 'member-' + i }));
function fixture() {
  const opening = createFixture(players, 42, 4);
  const master = opening.players.find(p => p.team === opening.first && p.master)!;
  const guesser = opening.players.find(p => p.team === opening.first && !p.master)!;
  const word = ['glimmer', 'zephyr', 'peculiar'].find(w => legalClue(opening.words, w))!;
  const guess = applyAction(opening, master.id, { type: 'CLUE', revision: 0, word, count: 1 });
  const trap = guess.key.indexOf('trap');
  const end = applyAction(guess, guesser.id, { type: 'GUESS', revision: 1, cell: trap });
  return { opening, end, master, guesser, word, trap };
}
test('real replay yields clue and trap only on their true frames and the key only to a frozen master in viewer mode', () => {
  const { opening, end, master, guesser, word, trap } = fixture();
  const masterMember = seats.find(s => s.seatId === master.id)!.memberId;
  const guesserMember = seats.find(s => s.seatId === guesser.id)!.memberId;
  end.players[0]!.connected = false;
  const a = captureCipherArchive('match', 100, end, seats);
  expect(a).toEqual({ matchId: 'match', completedAt: 100, frames: 2 });
  const start = readCipherArchive(a, masterMember, 0)!;
  expect(start.clue).toBeNull(); expect(start.winner).toBeNull();
  expect(start.cells.every(c => c.mark === null)).toBe(true);
  expect(start.self).toBeNull();
  expect(readCipherArchive(a, masterMember, 0, 'viewer')?.self?.key).toEqual(opening.key);
  expect(readCipherArchive(a, guesserMember, 1, 'viewer')?.self?.key).toBeNull();
  expect(readCipherArchive(a, guesserMember, 1)?.clue?.word).toBe(word);
  const finish = readCipherArchive(a, guesserMember, 2)!;
  expect(finish.reason).toBe('trap'); expect(finish.cells[trap]?.mark).toBe('trap');
  expect(finish.cells.filter(c => c.mark !== null)).toHaveLength(1);
  expect(JSON.stringify(finish)).not.toMatch(/seat-|member-|"log"|"key"/);
  end.key.fill('trap'); end.words.fill('changed'); end.log.length = 0;
  expect(readCipherArchive(a, guesserMember, 2)).toEqual(finish);
});
test('rejects outsider, forged handles, invalid ranges, partial matches, wrong results and duplicate seat bindings', () => {
  const { opening, end } = fixture(), a = captureCipherArchive('match', 2, end, seats);
  for (const m of ['spectator', 'seat-0']) expect(readCipherArchive(a, m, 1, 'viewer')).toBeNull();
  for (const f of [-1, 0.1, 3, Infinity]) expect(readCipherArchive(a, 'member-0', f)).toBeNull();
  expect(readCipherArchive({ ...a }, 'member-0', 0)).toBeNull();
  expect(() => captureCipherArchive('match', 2, opening, seats)).toThrow('Cipher archive unavailable.');
  expect(() => captureCipherArchive('match', 2, { ...end, reason: 'turn-limit' }, seats)).toThrow('Cipher archive unavailable.');
  expect(() => captureCipherArchive('match', 2, end, [seats[0]!, seats[0]!, ...seats.slice(2)])).toThrow('Cipher archive unavailable.');
});
