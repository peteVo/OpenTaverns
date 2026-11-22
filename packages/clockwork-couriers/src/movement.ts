import { cell, destination, edge, inside, need, same } from './city.js';
import type { City, Command, Coord, Movement, StreetEdge } from './types.js';

/** Every proposal reads one snapshot. Sorting is only for stable event order. */
export function resolveSimultaneousMovement(
  robots: { id: string; position: Coord; command: Command; priority: boolean }[],
  city: Pick<City, 'edges'>,
  roadworks: StreetEdge | null = null,
): Movement[] {
  need(new Set(robots.map(r => r.id)).size === robots.length && new Set(robots.map(r => cell(r.position))).size === robots.length && robots.every(r => inside(r.position)), 'Robots must have distinct valid positions and identities.');
  const proposals: Movement[] = [...robots].sort((a,b) => a.id.localeCompare(b.id)).map(r => {
    const intended = destination(r.position, r.command), e = edge(r.position, intended);
    const reason = r.command === 'WAIT' ? 'WAIT' : !inside(intended) ? 'BOUNDARY' : !city.edges.some(open => open.id === e.id) ? 'CLOSED_ROAD' : e.id === roadworks?.id ? 'ROADWORKS' : null;
    return { player:r.id, from:{...r.position}, intended, to:{...r.position}, command:r.command, moved:false, reason, priority:r.priority ? 'SPENT' : 'NONE', cycle:false };
  });
  const targets = new Map<number, Movement[]>();
  for (const p of proposals.filter(p => !p.reason)) { const group = targets.get(cell(p.intended)) || []; group.push(p); targets.set(cell(p.intended), group); }
  for (const group of targets.values()) if (group.length > 1) {
    const priority = group.filter(p => p.priority === 'SPENT');
    for (const p of group) {
      if (priority.length === 1 && p === priority[0]) p.priority = 'WON';
      else { p.reason = priority.length > 1 ? 'PRIORITY_TIE' : 'CONTEST'; if (p.priority === 'SPENT' && priority.length > 1) p.priority = 'TIED'; }
    }
  }
  // A direct swap is forbidden even if one of its proposals lost a contest.
  for (const p of proposals) if (!p.reason) {
    const occupant = proposals.find(other => same(other.from, p.intended));
    if (occupant && occupant.command !== 'WAIT' && same(occupant.intended, p.from)) { p.reason = 'SWAP'; if (!occupant.reason) occupant.reason = 'SWAP'; }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of proposals) if (!p.reason) {
      const occupant = proposals.find(other => same(other.from, p.intended));
      if (occupant?.reason) { p.reason = 'OCCUPIED'; changed = true; }
    }
  }
  const active = proposals.filter(p => !p.reason);
  for (const p of active) {
    const seen = new Set<string>(); let current: Movement | undefined = p;
    while (current && !seen.has(current.player)) { seen.add(current.player); current = active.find(other => same(other.from, current!.intended)); }
    p.cycle = !!current && seen.size >= 3;
    p.moved = true; p.to = {...p.intended};
  }
  need(new Set(proposals.map(p => cell(p.to))).size === robots.length, 'Traffic resolution produced overlapping robots.');
  return proposals;
}
