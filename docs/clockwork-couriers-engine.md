# Clockwork Couriers engine

Clockwork Couriers is an original competitive simultaneous programming game for 2–5 players. Eight rounds of three commands give exactly 24 authoritative ticks. Only completed parcel deliveries score. The target session length is 20–30 minutes; human playtime and balance still need playtesting.

## Package and boundaries

`packages/clockwork-couriers/src/` contains the serializable types, city graph, pure simultaneous movement resolver, game state machine, viewer projections, bots, scenarios and structured localized Rules. The shared server owns sessions, strict runtime action schemas, match IDs, retry IDs, revision windows, deadlines, connections, durable snapshots and bot takeover. React never decides an outcome. No new external dependency or second application was introduced.

## City and routes

The city is a 7×7 orthogonal graph with 49 nodes and 84 possible undirected edges. Ten curated permanent barriers leave 74 streets. A seed selects one of four rotations. Twelve distinct depots and five outer garages rotate with the streets. Two players use opposite garages, four use the corners, three use two corners and the fifth garage, and five use all starts. A seeded shuffle assigns starts to seats to reduce seat bias. Garages never overlap depots and do not grant any special ability.

`validateCityGraph` checks the full edge partition, adjacent canonical endpoints, unique locations and connectivity of all 49 nodes. An invalid city throws before a game can start. Curated layouts avoid a fallible random topology generator. `calculateShortestPath` uses bounded breadth-first search. The temporary closure is excluded only when requested.

At each round's planning entry, one seeded open edge is selected from candidates whose removal preserves all-cell connectivity. It differs from the previous round's closure. No safe candidate means no temporary closure. Closures never change during a three-command program. The SVG distinguishes permanent teal barriers from striped roadworks.

## Programs and clock

Commands are absolute `NORTH`, `EAST`, `SOUTH`, `WEST`, `WAIT`. North decreases Y. A program has exactly three commands and one nullable priority index, 0–2. It cannot attach priority to Wait or use a nonexistent pass. Each robot starts with two passes, with at most one committed per round.

The implemented authoritative phases are:

```mermaid
stateDiagram-v2
    [*] --> PLANNING: setup city, market and roadworks
    PLANNING --> PROGRAM_REVEAL: all locks or timeout
    PROGRAM_REVEAL --> TICK_RESOLUTION: resolve tick 1
    TICK_RESOLUTION --> TICK_RESOLUTION: resolve tick 2
    TICK_RESOLUTION --> ROUND_RESULTS: resolve tick 3, rounds 1–7
    ROUND_RESULTS --> PLANNING: change roadworks, clear programs
    TICK_RESOLUTION --> MATCH_OVER: resolve tick 24 and score
```

Lobby is shared table state. Setup and round start occur atomically on entry to planning; individual lock state is represented by presence in the private program map. There is no separate UI-driven rules phase. The reveal is public before the first tick. Resolved ticks persist before their broadcast, so animation completion has no authority.

Relaxed / Standard / Fast planning lasts 180 / 90 / 45 seconds. Missing submissions become three Waits without priority. Presentation transitions take two seconds each and round results four seconds. The shared one-time 30-second disconnect grace applies. Restored tables pause until a human reconnects. System clock actions include round, phase and resolved tick identity; retrying a transition fails instead of executing it twice.

## Deterministic traffic

`resolveSimultaneousMovement` reads one snapshot, never moving players sequentially:

1. Create all proposals. Reject boundaries, permanent barriers and roadworks; Wait remains stationary.
2. Group initially legal proposals by destination. With exactly one Priority Pass, it wins that contest. With zero or multiple passes, all proposals to the contested destination fail.
3. Reject direct swaps, even when one attempted swap also lost a destination contest.
4. Repeatedly reject proposals whose destination occupant cannot vacate. Continue to a fixed point.
5. Apply every survivor together. A dependency cycle of at least three may survive; in an orthogonal grid the minimum geometric cycle is four.

Examples:

```text
A → □ ← B        Both stop (unless exactly one has priority).
A → B → □        Both move; B vacates for A.
A → B → C ·      If C stays, the entire chain stops.
A ⇄ B            Direct swap: both stop, priority never overrides it.
A → B            Four robots move around the square together.
↑   ↓            All destinations are unique and all occupants vacate.
D ← C
```

A pass wins only the destination contest. It cannot override an occupant, swap or closed street. It is consumed when its designated tick executes, regardless of outcome. Movement events separately record `priority` (`NONE`, `SPENT`, `WON`, `TIED`) and blocking reason (`BOUNDARY`, `CLOSED_ROAD`, `ROADWORKS`, `CONTEST`, `PRIORITY_TIE`, `SWAP`, `OCCUPIED`, or `WAIT`). Thus `WON` plus `OCCUPIED` means the contest was won but movement still failed. Event order is sorted by identity for stable replay; outcomes are independent of input iteration order.

## Public contracts and interactions

The target market is four available contracts at distinct pickups. Pickups cannot spawn under any robot. Candidate pairs are different depots with permanent shortest distance 2–8. The finite valid pair list is sampled with seeded randomness, so there is no unbounded rejection loop. If no eligible pair exists, replenishment defers.

| Permanent distance | Fixed points |
| --- | ---: |
| 2–3 | 3 |
| 4–5 | 5 |
| 6–8 | 8 |

Every contract retains its immutable ID, pickup, destination, permanent distance, point value and creation tick. Status moves `AVAILABLE → CARRIED → DELIVERED`; collection/delivery timestamps and carrier are recorded. Delivered contracts remain public history and never return to the market. The carrier field on a delivered contract attributes the completed delivery.

After simultaneous movement, each robot interacts once:

1. If loaded and at its destination, deliver, clear cargo and award the fixed points/distance.
2. Otherwise, if empty and at an available pickup, collect.
3. Otherwise, do nothing.

Wait and blocked movement can still trigger an interaction at the final position. Loaded robots cannot collect; delivering and collecting in the same tick is forbidden. All robots interact before the market refills, so a newly generated parcel cannot be collected retroactively. Final tick interactions and market replenishment occur before standings; new available parcels still award no points. Cargo left aboard scores zero.

## Victory and history

Standings compare points, delivered count, then total permanent distance of delivered contracts. Remaining ties share victory. No elimination, health, upgrades, trading or damage mechanics exist.

Every reveal preserves the round's closure and complete programs. Every tick has a unique `round.tick` ID and records from/intended/final positions, commands, movement/priority/cycle outcomes, parcel events and cumulative scores. The UI moves all SVG robot groups on the same snapshot and exposes a public round ledger. Reconnect renders the latest accepted snapshot, without reapplying a tick. Final results retain the city and provide deliveries, delivered contract list, pass usage, traffic blocks and a real round-by-round score table.

## Privacy, revisions and server validation

`project(game, viewer)` constructs an explicit allowlist. It sends city, positions, contracts, scores, public lock IDs, completed reveals and tick history. During planning `revealed` is null; only `self.program` contains the requesting seat's own locked program. Spectators get `self: null`. Pending opponents' programs, RNG state, start seed, serial counter and private action log are absent. The host receives no special rules access. The development-only local debug endpoint follows the platform's existing boundary and is refused in production.

The server derives actor identity from its HttpOnly session and uses a strict `LOCK_PROGRAM` schema. Clients cannot submit timeouts or outcome-setting actions. The engine checks phase, round, owner, prior lock, commands and pass availability. Transport requires the current match ID and an expected revision within the current planning window, from `planningRevision` through the current revision. This permits independent simultaneous locks against one shared snapshot while rejecting old windows and future revisions. A player's lock is immutable.

Accepted UUIDs are registered per seat and retained across rematches. Duplicate messages acknowledge the original effect without repeating it. Latest-tab control prevents two tabs from committing independently. Durable saves include locks, RNG and retry IDs before acknowledgement. Restart/reconnect produces fresh per-seat projections and restores exactly authorized secrets.

## Bots and simulations

Bots consume only `project(game, actor)`. Loaded robots route toward delivery. Empty robots compare value, pickup travel, delivery distance, public competition and remaining ticks. Bounded weighted search penalizes public congestion. Public collision history increases the cost of recently jammed cells and staggers retries with deterministic Waits. Priority is attached only when a rival's estimated public shortest route contests the same tick destination. No bot reads hidden programs or future draws. One standard difficulty ships; higher difficulty variants remain optional.

```sh
npm run simulate -- --game clockwork-couriers --games 250 --players 2 --seed 1000
npm run simulate -- --game clockwork-couriers --games 250 --players 3 --seed 1250
npm run simulate -- --game clockwork-couriers --games 250 --players 4 --seed 1500
npm run simulate -- --game clockwork-couriers --games 250 --players 5 --seed 1750
```

Metrics include scores, deliveries, contract values, traffic blocks, swap/cycle participants, pass use and success, roadworks blocks, seat wins, undelivered cargo, zero-delivery matches, deadlocks and invariant failures. Cycle counts measure participating movements, not unique cycles. The bot estimator can mispredict traffic; pass win rate is a bot diagnostic, not a measure of optimal human value. See the release validation record and committed simulation JSON for measured evidence.

## Invariants and tests

Accepted actions run `validateGame`: connected full graph, safe closure, distinct valid robots, valid clock/phase/revisions, unique contracts and market pickups, legal fixed contract routes/values, timestamps and carrier lifecycle, cargo capacity, scores derived from delivered contracts, conserved two-pass budgets, complete programs after reveal, exactly three ticks per completed round, ordered unique tick IDs and correct final winners.

Tests cover every requested collision pattern plus 2,000 seeded snapshots under multiple input orders. Contract tests cover generated distance/value, simultaneous pickup, loaded capacity, delivery sequencing, market refill, occupied pickup prevention and final-tick delivery. Complete seeded games validate serialization, authorized projections, replay and final standings at every player count. Browser tests cover independent human sessions, malicious payloads, retry/revision/match rejection, latest tabs, reconnect, spectators, Away takeover, real FAST timeout and rematch. Shared restart tests include Clockwork's private program and retry ID.

Development scenarios are opt-in on a local development server, never production controls. They include planning, three commands, private lock, reveal, contest, priority win/tie, following chain, four-robot cycle, pickup, delivery, roadworks, late game, results, shared victory, reconnect and rematch. Traffic fixtures deliberately author starting positions on validated open streets; other fixtures use legal seeded bot play. Each is invariant checked. `THREE_COMMANDS` is a planning fixture for browser draft editing; draft commands are intentionally not fabricated as server state.

## UI and limits

The original SVG city and twelve depot signs, five numbered robot silhouettes, planned-route overlays and traffic tokens use existing React/CSS/SVG. Game styles and theme tokens stay under `.cc`; local preferences follow the existing game-local theme/locale pattern. English, German and Vietnamese controls, explanations and Rules share one structured Rules presentation. Keyboard buttons, visible focus, non-color identities, score announcements and reduced-motion CSS are implemented. Ordinary buttons support all programming operations; no dragging is required.

Physical phone touch behavior, assistive technology speech output and human balance require hardware/playtesting. Browser viewport checks are evidence of responsive rendering, not those hardware checks. Sound is omitted because the platform has no shared game sound system.
