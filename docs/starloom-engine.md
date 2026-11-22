# Starloom engine

Starloom is a competitive, public-information observatory game for 2–5 players. The headless TypeScript package is `packages/starloom`. It has no React or networking dependencies. Client intentions travel through the existing OpenTaverns table service; there is no separate game server.

## Randomness and components

Production Starloom table creation rejects client-supplied seeds; deterministic seed overrides are development-only. A server-owned unsigned 32-bit seed drives the documented Mulberry32 PRNG in `index.ts`. Each die independently chooses one of four colors with probability 1/4 and a face with probability 1/6 using a uniform PRNG sample. Azure circles, Violet diamonds, Amber triangles and Teal crosses identify the four colors in the SVG dice. Colors never restrict track assignment.

Each round rolls `2N + 2` uniquely identified dice. Every player claims exactly two; two are discarded. The 48-card deck contains exactly three uniquely identified instances of each of 16 instrument types. Fisher–Yates shuffles it once. Five cards are revealed; unpurchased cards persist, and purchased cards refill only from the remaining deck. Three distinct Discoveries are selected from nine.

`project()` explicitly allowlists public fields. It omits seed, PRNG state, deck order and internal action log for humans, host, spectators and bots alike. Revealed dice, installed cards, inventories, objectives and structured history are public. Projection returns detached data.

## Rounds and actions

Start with 1 Insight, 1 Energy, 0 Prestige, 2 Focus tokens and no instruments. Six rounds use:

```mermaid
stateDiagram-v2
  [*] --> DICE_DRAFT
  DICE_DRAFT --> INSTRUMENT_PURCHASE: 2N atomic drafts
  INSTRUMENT_PURCHASE --> ROUND_RESULTS: N purchases or passes, rounds 1–5
  ROUND_RESULTS --> DICE_DRAFT: server advances round
  INSTRUMENT_PURCHASE --> GAME_OVER: final purchase in round 6
```

The seeded starting seat rotates clockwise once per round. For four players, the first pass A B C D is followed by D C B A; purchase order is D C B A. Each `DRAFT_DIE` commits a die ID, track and Focus adjustment together. Each `BUY_INSTRUMENT` commits an available instance ID. `PASS_PURCHASE` is always legal on the player's purchase turn. Each intention includes round and engine revision. Validation precedes all mutation; rejected intentions leave the input unchanged.

The server authenticates the seat from the cookie-backed WebSocket session, requires the newest tab controller, strict action schema, matching match ID and exact expected revision. Successful action UUIDs are persisted per seat; retries acknowledge without applying again. Engine revision and phase-qualified system timeouts prevent replaying a transition. Clients cannot submit `TIMEOUT`, arbitrary rewards, future dice or phase changes.

## Tracks, Focus and activation

Observation generates Insight, Research generates Energy, Transmission generates Prestige. Faces 1–3 generate 1, faces 4–6 generate 2. Insight and Energy are spendable and persist; Prestige cannot be spent. A Focus adjustment is −1, 0 or +1. A nonzero adjustment consumes one token only on a successful draft, cannot leave 1–6, and applies before every trigger. Tokens never replenish.

`calculateActivation()` is the shared pure preview and authoritative resolution function. It never reads future draws.

1. Calculate the selected track's base output.
2. Resolve matching non-linked instruments in canonical numeric instance order.
3. Freeze the generated **primary** totals, excluding previous inventory.
4. Evaluate all linked instruments from the chosen track and those primary totals only.
5. Apply each linked reward once. Never evaluate another stage.

Each physical instance triggers at most once per die. Duplicate copies trigger independently. All effects add; no choices occur during resolution. Stage 2 cannot cause Stage 2 recursion.

Example: Azure 5 on Observation with Prism Array, Orbit Clock and Broadcast Lattice gives base +2 Insight and Prism +2 Insight. The primary output is 4 Insight; Orbit Clock adds 1 Energy and Broadcast Lattice adds 1 Prestige. Final output is 4 Insight, 1 Energy, 1 Prestige.

## Instrument registry

Costs below are **Energy, Insight**. Each card installs in its fixed home track. Two slots per track, six total; no selling or replacement. A purchase affects future activations only.

| Instrument | Home | Cost E,I | Condition | Reward |
|---|---|---|---|---|
| Prism Array | Observation | 2,0 | face ≥4 | 2 Insight |
| Azure Filter | Observation | 1,1 | Azure | 1 Insight, 1 Prestige |
| Spectral Ledger | Observation | 0,3 | odd face | 2 Prestige |
| Comet Lens | Observation | 2,1 | Teal | 1 Energy, 1 Insight |
| Dynamo Coil | Research | 0,2 | face ≥4 | 2 Energy |
| Amber Capacitor | Research | 1,1 | Amber | 1 Energy, 1 Prestige |
| Midnight Reactor | Research | 1,2 | even face | 2 Prestige |
| Orbit Mill | Research | 2,1 | Teal | 1 Energy, 1 Insight |
| Signal Booster | Transmission | 2,1 | face ≥4 | 2 Prestige |
| Violet Relay | Transmission | 2,0 | Violet | 1 Prestige, 1 Insight |
| Pulse Router | Transmission | 1,2 | odd face | 1 Energy, 1 Prestige |
| Longwave Beacon | Transmission | 1,2 | face ≤3 | 2 Prestige |
| Echo Chamber | Observation | 2,2 | Research primary Energy ≥2 | 1 Insight |
| Orbit Clock | Research | 2,2 | Observation primary Insight ≥2 | 1 Energy |
| Broadcast Lattice | Transmission | 3,1 | Observation primary Insight ≥2 | 1 Prestige |
| Meridian Beacon | Transmission | 2,2 | Research primary Energy ≥2 | 1 Prestige |

The first twelve conditions require assignment to their home track. The last four are linked and may react across tracks.

## Discoveries and scoring

After a committed draft or purchase, only the acting player can claim newly satisfied, unclaimed objectives. One action claims all eligible objectives in stable public order. No initialization or pass claims. Claims remain earned.

| Discovery | Points | Exact condition |
|---|---:|---|
| Threefold Observatory | 5 | Activate all three tracks in the match |
| Balanced Array | 7 | At least one installed instrument in each track |
| Twin Lenses | 5 | Two installed Observation instruments |
| Deep Scan | 8 | One complete activation generates ≥5 Insight |
| Power Surge | 8 | One complete activation generates ≥5 Energy |
| Clear Signal | 8 | One complete activation generates ≥5 Prestige |
| Spectrum Atlas | 6 | Draft all four colors |
| Resonance | 7 | Trigger ≥3 distinct instance IDs in one round |
| Grand Observatory | 7 | Own ≥4 instruments |

Activation thresholds include linked output. Resonance counts physical instances, not types or repeated triggers. Discovery progress derives from public history and installed cards.

Final and projected score use the same function: `Prestige + Discovery points + 2 × installed instruments + floor((Insight + Energy) / 4)`. Highest total wins, then most Discoveries, then most instruments, then shared victory. Seat order sorts the display only and never breaks a shared victory.

## Persistence, deadlines and rematch

Existing atomic table snapshots preserve the whole authoritative game, cookie seats, successful action IDs and current deadline. Restart pauses human tables until reconnect. Reconnect restores committed resources, cards, claims and history; rewards are not replayed. Local uncommitted selections may be discarded.

Relaxed/Standard/Fast decision windows are 180/90/45 seconds; round results last 3 seconds. Existing one-time disconnect grace adds 30 seconds. A human timeout takes the first available die on Transmission with no Focus; purchase timeout passes. Bot takeover retains the same identity and observatory and uses the normal bot policy. Spectators never act. A rematch preserves table, seats and spectators and draws a guaranteed different server seed, resetting every game component.

## Bots and simulation

Bots receive only `View`. A bounded search evaluates each available die × track × legal Focus choice through the real activation engine, weighting Prestige, needed resources, objective claims/progress and token cost. Purchases compare expected activation output across all 24 color/face combinations before and after installation, remaining rounds, final instrument points, resource opportunity cost and Discovery progress. Public deterministic tie-breaking makes seed replays reproducible. There is one standard difficulty.

```sh
npm run simulate -- --game starloom --games 1000 --players 4 --seed 1
```

The release simulation is distributed across 2–5 players. Metrics include scores, Prestige, purchases, unspent resources, Focus use, objective claim frequency, track use, each instrument's activation count, linked activations, average activation output and seat wins. Invalid actions or invariants throw with seed, player count and action index. A 110-action bound detects stalls.

`validateGame()` runs after every engine action and in simulations. It checks component identity/conservation, two slots per track, resource and Focus ledgers, exact per-instance activation output, public history revision/turn sequence, rolled-versus-drafted dice, two picks per completed round, unique Discovery claims and their eligibility, completed rounds and final winners. It does not trust saved aggregate scores.

Development scenarios are replayed from legal actions and rejected in production. They cover drafting, Focus, buying, linked reactions, Discovery claims, six installed instruments, late game, results, reconnect and rematch. Tests validate their states rather than silently returning a fallback.

## Balance

The initial published instrument costs, base yields, Discovery rewards and scoring formula are unchanged. Simulation evidence and limitations are recorded in [the release record](starloom-release-validation.md) and [the simulation data](starloom-simulation.json). Bot play is not evidence of human playtime or solved balance. Deep Scan and the other 5-output objectives intentionally require specialized engines; their lower claim frequency warrants human playtesting before altering thresholds.
