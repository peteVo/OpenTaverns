export type TournamentPlayer = { id: string; name: string; points?: number };
export type TournamentPod = { tableIndex: number; playerIds: string[] };
export type TournamentPlan = { podSize: 2 | 3 | 4; round: number; pods: TournamentPod[] };

/** Deterministically splits 4–16 players into balanced 2–4p pods using Swiss
 * standing sort + round rotation. Never produces a 1-player orphan pod. */
export function generateTournamentPods(
  players: readonly TournamentPlayer[],
  podSize: 2 | 3 | 4,
  round = 1,
): TournamentPlan {
  if (players.length < 4 || players.length > 16) {
    throw new Error('Tournament pairing requires 4–16 players.');
  }
  const ordered = [...players].sort((a, b) => {
    const pts = (b.points ?? 0) - (a.points ?? 0);
    if (pts !== 0) return pts;
    return a.id.localeCompare(b.id);
  });
  const shift = ((Math.max(1, round) - 1) * 3) % ordered.length;
  const rotated = [...ordered.slice(shift), ...ordered.slice(0, shift)];

  let podCount = Math.ceil(rotated.length / podSize);
  while (podCount > 1 && Math.floor(rotated.length / podCount) < 2) {
    podCount--;
  }
  const pods: TournamentPod[] = Array.from({ length: podCount }, (_, idx) => ({
    tableIndex: idx + 1,
    playerIds: [],
  }));

  // Snake-distribute players so pod sizes differ by at most 1 (no orphan 1p pod).
  for (let i = 0; i < rotated.length; i++) {
    const row = Math.floor(i / podCount);
    const col = i % podCount;
    const target = row % 2 === 0 ? col : podCount - 1 - col;
    pods[target]!.playerIds.push(rotated[i]!.id);
  }

  return { podSize, round: Math.max(1, round), pods };
}
