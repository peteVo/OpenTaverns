# Night Transit engine

Night Transit is an original asymmetric hidden-movement game for 2–6 seats. One Shadow faces one cooperating Detective team. Every Detective wins or loses together; there are no individual scores or objectives. The implementation lives in `packages/night-transit`, with no React or network dependencies.

## Rules lineage and original city

The game uses familiar hidden-movement genre ideas: a secret fugitive, public transport clues, limited pursuit tickets, periodic sightings and collective capture. Its numbered city arrangement, route topology, SVG artwork, terminology, UI and explanations were created for OpenTaverns. No official London board or commercial component artwork is used.

`city.ts` defines100 fixed stations, stable coordinates in an1100×820 map, eight districts and217 undirected typed edges:173 Street,30 Tram and14 Metro. Street links form a connected local network with three crossings of the central river boundary. Tram routes span medium distances; Metro links14 pairs of major interchanges. A pair can have several explicitly represented transport types. Geographical proximity never creates an edge.

Adjacency and shortest-path distances are cached from the immutable topology. `validateCity()` checks station and edge identity, valid endpoints, recognized transport, no self-edges and complete connectivity. City generation is deterministic construction, not an unlimited random-map generator.

## Roles, five agents and starts

The host chooses a Shadow seat in the lobby. Other seats are Detectives. Agents D1–D5 are assigned round-robin to Detective seats in seat order. Ownership is displayed before starting:5;3+2;2+2+1;2+1+1+1;or one each. Bots can occupy either role. One human Detective with a bot Shadow naturally supplies practice with all five agents; no second ruleset is required.

The server chooses a32-bit seed. Mulberry32 selects one of four curated five-station rosters, shuffles their assignment, and chooses the secret Shadow start from the publicly defined eligible pool. Eligible starts have at least two route options and lie at least three graph steps from every Detective start. All starting agent stations are distinct. An empty pool is an error, never an invalid fallback. Production rejects client seed overrides through the existing table API.

Roles stay on the chosen sides for rematch under the disclosed lobby policy. There is no automatic side swap or unagreed reassignment.

## State machine and authoritative actions

```mermaid
stateDiagram-v2
  [*] --> SHADOW
  SHADOW --> DETECTIVES: one move or atomic two-step Double
  DETECTIVES --> DETECTIVES: next agent D1 through D5
  DETECTIVES --> SHADOW: fifth response, steps below20, legal escape exists
  DETECTIVES --> GAME_OVER: capture / trap / final response survived
```

Shared table setup and lobby remain outside the nullable game state. `SHADOW_MOVE`, `SHADOW_DOUBLE_MOVE`, `DETECTIVE_MOVE` and `DETECTIVE_WAIT` are typed intentions. The session supplies identity, not an action payload. Strict server schemas reject extra fields, nonexistent stations, invalid transport and client victory claims. The engine validates phase, current owner, graph edge, occupancy, resources and revision before copying or mutating state.

Each committed movement opportunity increments gameplay revision once. A Double Move is one transaction even though it adds two movement records. Existing per-seat action UUIDs, match IDs, exact expected revisions, latest-tab ownership and persisted retry IDs protect against double taps, stale tabs, reconnect retries and old-match actions. Rejected intentions leave the input unchanged.

## Movement, tickets and specials

Each Detective agent begins with 12 Street,6 Tram and3 Metro tickets. One legal move spends one matching ticket and traverses one edge. Wait spends nothing and consumes that agent's response opportunity. Tickets cannot be transferred. A destination occupied by another agent is illegal.

The Shadow has unlimited ordinary transport and no Wait action. It cannot enter an occupied agent station. Four Veil Tickets hide a leg's real transport as `Unknown`, while still requiring an actual edge. Two Double-Move Tokens allow two consecutive legal legs before only one D1–D5 response. Each leg advances the 20-step limit and may use a Veil separately.

Both Double legs, including intermediate occupancy, are validated from the current snapshot before consuming any token. No partial first-leg state is broadcast or committed. At least two steps must remain. Returning along an edge is legal if occupancy permits it.

## Sightings and outcome timing

Reveal steps are rules data:3,8,13,18. Each leg records the exact station reached if scheduled. A Double covering8–9 reveals station8 and then hides the final station9. A Veil conceals transport even at a sighting, but does not cancel the station reveal.

A legal Detective move onto the true Shadow station immediately ends the match. Every Detective ID enters `winners`; the capturing agent is explanatory metadata, not an individual winner or score.

After D5, if fewer than20 Shadow steps have occurred, no legal Shadow destination means a trapped Shadow and shared Detective victory. A Double cannot rescue a position without a legal first leg. Initial configurations always permit a move.

After step 20, Detectives receive their final full response. Capture still wins immediately. If the final eligible agent finishes without capture, the Shadow wins alone. No additional trap check occurs after this exhausted pursuit limit.

## Separate truth and public evidence

The authoritative state stores `shadow.start`, `shadow.station`, seed/RNG and private `truth` movement records. Public chronological `events` are constructed separately:

- Shadow events contain step, public transport clue or Unknown, Veil/Double flags, optional exact sighting and the five publicly known occupied stations at that moment.
- Detective events contain agent, owner, origin, destination, ticket type or Wait, and the public capture outcome.

`project()` explicitly allowlists live public fields and player identity fields. Only the Shadow's own `self` includes its current station. Detectives receive no hidden destination, origin or actual veiled transport. Spectators receive neither `self` nor team information. `shadowLocation` is public only for a current scheduled sighting or after game over. An old sighting is kept separately in the UI as historical knowledge.

The full start and actual route history become public only after `GAME_OVER`. Team/private notes remain scoped even then. Debug state is development-only, loopback/admin-gated and absent in production. Client preview, route inspection, map interaction, pings, errors and analytics never consult an unauthorized hidden location.

## Chronological deduction

`deduceLocations()` reads only public initial candidates and public events. It has no hidden-position argument. At each Shadow leg:

1. Expand the current candidate set over clue-compatible edges. Unknown includes every transport.
2. Exclude destinations occupied by Detectives **at that movement's recorded time**.
3. Intersect with an exact scheduled sighting if present.

After a non-capturing Detective response, eliminate its new station from the current candidate set. A confirmed capture restricts the set to the capture station. Double legs are processed individually and in order, including a sighting on the first leg. Current agent positions are never retroactively applied to older moves. An empty set throws an explicit consistency error; it never substitutes the authoritative Shadow position.

The invariant checker verifies that the true location remains among these independently derived possibilities. The host can disable the UI assistance, and each Detective can otherwise select Off, Possible Locations or Sightings. This preference does not make public deductions secret or prevent legitimate manual reasoning.

## Team cooperation and notebook privacy

Detectives can inspect all agent positions and inventories. Each Detective can maintain one Suspect, Search and Cover ping, at most15 total. A short shared team note per Detective is limited to280 characters. Private notes are limited to2000 characters and projected only to their author. These are annotations, not verified evidence or movement claims.

Coordination updates increment a private team revision but not the public movement revision or turn deadline. Shadow and spectator game projections remain byte-identical after a private note/ping update. The shared transport still persists successful action IDs and state atomically. The frontend preserves higher private-team revisions when a stale HTTP response races a newer WebSocket update.

A compact per-player shared note system satisfies team communication without introducing a separate chat service. Raw private coordination never enters the public event timeline.

## Continuity and timeout policy

The existing cookie-backed table and atomic disk snapshots preserve roles, agents, tickets, Shadow truth, notes, pings and idempotency records. Reconnect restores only the viewer's authorized projection. Committed moves are never re-applied; local uncommitted previews may reset.

Relaxed/Standard/Fast movement deadlines are180/90/45 seconds, with the existing one-time30-second disconnect grace. A human Shadow timeout takes the first deterministic legal ordinary route without spending Veil or Double resources. An unattended Detective waits without ticket cost. Bot takeover retains the same seat, role and state. The normal bot policy may spend special resources after takeover, but only through legal actions.

Rematch retains table, identities, host and spectators. It resets roles according to the chosen side policy, starts, tickets, specials, notes, pings and history. A fresh seed is guaranteed different from the actual previous game seed, including replay scenarios that searched deterministically for a suitable fixture.

## Bots and simulations

Bots receive role-authorized `View` data. The Shadow bot knows its own position, assesses public one-step interception risk, distance and escape degree, and considers bounded one- or two-leg options. Veil decisions compare public uncertainty with known-transport uncertainty and respect scheduled sightings. Double choices account for immediate danger, late-game tempo and first-leg reveal escapes. It does not read future Detective previews or private team notes.

Detective bots derive possibilities from public evidence. A bounded team heuristic assigns complementary target stations, rewards immediate candidate coverage, avoids overlap, considers shortest paths and ticket scarcity, then submits the active agent's legal move or Wait. It never reads Shadow truth.

```sh
npm run simulate -- --game night-transit --games 1000 --players 4 --seed 1
```

Release evidence covers1000 unique seeds distributed200 each across 2–6 seats with varied Shadow seat assignments. Counters include team wins, steps, capture distribution, traps, Veils, Doubles, sightings, candidate counts and per-transport ticket usage. Any illegal action, inconsistent state or150-action stall throws with seed, seat count and action index.

## Invariants and development scenarios

Every accepted action validates roles, canonical assignments, five distinct agents, station validity, ticket conservation, secret/public movement ledgers, Double grouping, exact sightings, current possibilities, revision counts, team-note ownership, capture termination, trap resolution, final response timing and shared winners. Tests also inspect actual serialized HTTP/WebSocket projections, not CSS-hidden fields.

Development scenarios are legal action replays, not forged UI statistics. They cover new pursuit, role turns, Street/Metro/Veil clues, sightings, Double through reveal, near capture, trap, capture, final response, escape, notes, reconnect, takeover and final replay. Unknown or unreachable scenarios fail explicitly and cannot be requested in production.

## Verification limits

See [release validation](night-transit-release-validation.md), [simulation data](night-transit-simulation.json) and the independent design review. Bot results are not proof of human balance or a25–45-minute human match. Physical-device touch and actual assistive-technology speech require separate human testing. No commercial map SDK, sound framework or external runtime dependency was added.

## Measured map analysis

The [retained graph analysis](night-transit-map-analysis.json) reports2–10 distinct neighbors, a10-step all-transport diameter and station46 as the lowest mean-distance hub (2.768 moves). The four starting rosters yield26/47/28/39 eligible Shadow starts, all at least three moves from every starting agent. These candidate-pool differences are deliberate variety requiring human balance observation; the bot suite does not prove equal roster strength.
