# Architecture

## Repository and runtime

This is an npm-workspaces monorepo. `apps/web` is the React/TypeScript browser application; `apps/server` is the Node.js HTTP and WebSocket host; each `packages/<game>` package owns a deterministic, browser-independent game engine. The web app imports game renderers lazily. Shared table, session and transport code stays in the server and shared web shell.

[`packages/game-catalog`](../packages/game-catalog/src/games.json) defines the registered IDs, display names, player ranges and table capabilities. The server, collection, Rules game type and simulation tool use the same catalogue. Each game engine still validates its own setup and actions. Artwork, localized Rules, rendering and authoritative game dispatch live with their current consumers.

```mermaid
flowchart LR
  Browser[React client] -->|HTTP actions / WebSocket| Server[Authoritative Node server]
  Server --> Room[Room and session registry]
  Room --> Engine[Selected headless game package]
  Engine -->|validated state| Room
  Room -->|public or per-seat projection| Browser
  Room -->|atomic versioned JSON snapshot| Disk[(Private data directory)]
```

During development, Vite runs on port 5173 and proxies `/api` and `/ws` to the server on port 3000. In production, the server serves the built `apps/web/dist` client and handles HTTP and WebSocket traffic from one origin. `npm run build` typechecks, builds the client, then bundles the server. The checked-in Render Blueprint runs one Node web service; it needs persistent disk storage for tables. `PORT`, `OPENTAVERNS_DATA_DIR`, and `OPENTAVERNS_ADMIN_KEY` are the server environment settings. See the root README and [table storage](table-storage.md) for setup and operations.

The browser opens the shared lobby while a table is waiting to start. It uses the existing room projection for seats and permissions and passes each setup form through the same authoritative endpoints. Existing active matches open their game renderer. For a build that uses the original lobbies, set `VITE_LEGACY_LOBBIES=1` during the Vite build. Both builds accept the same table URLs and snapshots.

Each room's accepted actions are handled serially by the single server process. The selected engine validates the action and returns a new valid state; the server saves the updated room before acknowledging/broadcasting its viewer-specific projection. This ordering avoids acknowledging unsaved actions. The transport uses HTTP for table/session operations and WebSocket messages for live state and actions; detailed message names are in [network protocol](network-protocol.md).

## Boundaries

The room server knows codes, seats, host privilege, spectators, cookie sessions, connections, and one selected game ID. Hearthlands owns Regions, Materials, private hands, and Renown. Saigon Grid owns its city circuit, Holdings, Credits, auctions, trades, and obligations. Blackout owns factions, professions, Incidents, concurrent Work Orders, Stability, Crisis, Insight, and Audits. Wildways owns its shared landscape, market, influence markers, network control, Milestones and scoring. Each browser renders a projected snapshot and submits a typed action to the selected game's headless `applyAction` engine. Rejected actions leave the original state unchanged.

Room actions are processed sequentially on one Node event loop. This makes trade acceptance atomic for one server instance. Client-supplied IDs select an existing game object or recipient; they never supply random results or authoritative balances.

## Determinism and saves

Hearthlands `createGame(players, seed)` derives terrain, production marks, and Exchanges from a server-owned world seed. A separate 128-bit private key drives an HMAC-SHA-256 counter stream for the Chronicle shuffle, production, and random transfers. In development, an explicit debug seed deterministically derives both streams. Hearthlands `serializeGame`, `restoreGame`, and `replayGame` support snapshots and replay from its validated action history.

Saigon Grid uses a serializable seeded random state for dice and shuffled event decks. Its `gameVersion: 1` state includes all rules data required to resume a match, including auctions, trades, debt, ownership, and supply. The public projection omits the random state and undrawn decks. Connection presence is transport metadata and does not affect either game's rules.

Blackout also has a serializable `gameVersion: 1` state and deterministic incident/role shuffles. Its action log reconstructs a complete match. The explicit phase machine accepts independent responses and votes from several seats without a single active player. Locks and votes remain server-side while pending, and a timeout supplies a safe Stabilize or Save default. Its full history is released in a post-game truth timeline. The separate default-off Blackout Game Night recap verifies the authoritative terminal by replaying the recorded engine commands, then stores only aggregate public work-order and audit frames. It does not retain the truth timeline, raw actions or names. A frozen original-human roster, active player membership and the exact loopback origin fence this read-only recap. The room server owns per-phase deadlines, disconnect grace, and bot takeover; Blackout owns the rules for what those events do.

The live room registry is backed by atomic versioned JSON snapshots after accepted actions and room changes, before broadcasts. Saved credentials, game state and retry IDs restore the same table after process restart. Human presence is reset and timed matches pause until a seated player or the dedicated host-only owner reconnects. A data-directory lock enforces one writer. Keep the server single-instance until shared storage and cross-instance coordination exist. See [table storage and host management](table-storage.md).

The loopback-only Game Night launch API preview adds a separate party reservation before creating a match snapshot. Linked rooms use `.party.json` files so older servers skip them. On startup, the newer server commits a pending reservation only after verifying the room’s launch ID, game and frozen seats. HTTP and WebSocket admission derive a party-scoped credential from the canonical guest cookie and require both a verified link and the reserved role. Existing linked rooms can recover when launch creation is disabled. Switching off the entire party preview seals their admission.

After saving a terminal game state, the server records the result and reopens the party in one party snapshot update. A restart can finish that update from the exact committed table and can authenticate a completed room against its archived match identity and roster digest. Members receive game names, completion times and team outcomes or the winning display names. The party keeps up to 20 results. Canceling an unstarted table commits the reopened roster first, revokes linked admission and redirects connected guests back to the party.

## State delivery

Hearthlands `project(game, viewerId)` gives everyone the same board, turn, public totals, achievements, offers, remaining deck count, and events. It adds exact inventory and unrevealed cards only for that viewer. The deck order, private random key/counter, and action log stay on the server. After game over, remaining hidden Legacy cards and final Renown become public. Saigon Grid `project(game)` gives all viewers the same public portfolios and ledger, while withholding random state and undrawn event decks.

Blackout `project(game, viewerId)` sends public systems, professions, teams, lock counts, Incident, and safe history to everyone. A player's own projection adds only their faction, ally IDs if Disruptor, private response, and optional forecast. Spectators receive no `self`. Live projections omit the deck, RNG, action log, and hidden ballots; after `GAME_OVER`, `truth` exposes the complete timeline. The local suspicion notebook never enters the network protocol. The server broadcasts a fresh per-viewer projection after each accepted action or connection change. This is intentionally simple for a small table; measured traffic can justify deltas later.

## Tidecall: private cards and short rounds

Tidecall owns cards, Tides, Forecasts, Compass, trick turns and round scores. Its explicit phases combine simultaneous secret decisions with clockwise card play. Viewer-specific projections send only the viewer's hand and pending locks; spectators receive public tricks and revealed calls. Shared transport never assumes a board or a universal turn model.

Tidecall reuses room pacing, disconnect grace and bot takeover. The server advances short presentation phases and card deadlines; the pure engine decides safe timeout behavior. Every card/Forecast/Compass intention carries round identity, and card play includes trick identity. The transport also checks a match identifier, so an old message cannot apply to a new match with round number one. Independent locks tolerate parallel revision changes; card play requires the current revision.

Host-controlled rematch keeps the existing Table, current host, seats, cookies and spectators. It requires connected human seats or explicit bot replacement and resets only the selected game. Accepted action IDs remain registered and a new match ID prevents cross-match replay. Production uses a fresh seed. The platform still uses small explicit dispatch branches rather than a universal card-game framework.

All ten game modules supply structured content to the same Rules sheet. Game renderers are loaded as separate client chunks and use the existing React/CSS/SVG stack. No new runtime dependency is required.

## Nonplaying table hosts

Table creation accepts an optional `hostOnly` flag. A dedicated host has a separate public identity/name and a private cookie-bound credential in the room snapshot, outside `seats` and game `players`. The server publishes `isHost`, `hostName` and a boolean `hostOnly`, while still deriving gameplay projections only from a player seat. All ten renderers use `isHost` for management controls. Nonplaying hosts receive the public spectator projection and cannot submit gameplay actions.

Host-only ownership persists through refresh, disconnect and restart, without automatic transfer to a connected player. Legacy seated-host rooms keep their existing transfer behavior. Rejoining from the dedicated host's cookie cannot silently create a player. An authorized host reconnect can resume a restored paused room, including one with only bots; an ordinary spectator cannot. Long bot games continue in bounded batches instead of stopping after the first 100 actions. The server-wide Host register key remains a separate privilege.

## Adding a game

Add a game package with serializable state, an authoritative action function, a viewer-specific projection, a client renderer, and a structured `rules` export. Register its metadata in the shared catalogue and extend the server dispatch, collection art, and Rules loader. The shell renders every game's rules in one responsive, accessible sheet without leaving the table. The platform's room and session messages carry participants and actions. Each game defines its own board, components, and turn structure.

## Werewolf: private role schedule and death reactions

Werewolf owns character distribution, Lover relationships, Sheriff office, padded night windows, private pack intentions, simultaneous votes and a deterministic death/reaction queue. It does not use parity victory. Server dispatch routes typed intentions into its pure engine and sends per-seat projections. Night public revisions stay unchanged while secret choices arrive; the server maintains fixed window deadlines even without an eligible character. Dead seats lose live private prompts except their own mandatory reaction. Final truth and replay become public only after completion.

Werewolf uses the existing sessions, latest-tab policy, idempotent action IDs, grace, takeover, durable saves, Rules sheet and rematch transport. Its prompt window and match identifier reject stale actions while permitting independent simultaneous arrivals. Its lazy frontend chunk supplies an original SVG village and private phone controls. No generic social-game framework was introduced. See [Werewolf engine](werewolf-engine.md).

## Mosaic: atomic drafting and composition

Mosaic owns its conserved hundred-tile pool, five two-tile market slots, connected personal boards, rotating initiative and pure scoring/Commission predicates. The engine validates two ordered placements before consuming an offer or changing a board. Scores are derived from boards. DRAFTING and GAME_OVER are authoritative; preview/order/undo are client-local and keyed to match/turn. The public projection omits future bag order and random state.

The platform reuses cookie sessions, UUID retries, current-tab control, deadlines/grace, populated-seat takeover, atomic saves, shared Rules and fresh-match lifecycle. A shared small player-count table replaces repeated bound expressions. A lazy game chunk supplies DOM/SVG ceramics and responsive score inspection. See [Mosaic engine](mosaic-engine.md).

## Wildways: a shared landscape and changing control

Wildways owns a seeded supply of 72 tiles, a three-offer public market and a shared orthogonal map. Each player places one tile per turn. Same-habitat neighbors form a region; Trail or Stream tiles connect only when matching ports face across an edge. A placed tile can receive one of its owner's eight permanent Survey Markers, for its habitat or route, or the marker can be saved. Merged components combine influence, so control and projected network scores are recalculated from the map after each move.

Habitat regions of three or more tiles score 2 per tile and 3 per landmark. Route networks of three or more score 3 per tile and 2 per landmark. Unique control awards the full value; a tie splits it evenly and rounds each award down. One seeded Habitat Milestone and one Network Milestone are selected per match. Only the active player is checked after their turn; a qualifying first claim earns permanent 8 or 10 point value. Match lengths are configured per player count: 18 turns each at two seats, 15 at three, 13 at four and 12 at five. Standings compare total score, Milestones claimed, and uniquely controlled scoring networks; any remaining tie is shared.

The `PLACING` and `GAME_OVER` phases are authoritative. The browser stages tile, rotation, coordinate and optional marker choices locally and can preview resulting control, scores and Milestone claims through the pure `previewTurn` function. It commits one `PLACE_LANDSCAPE_TILE` action containing round, turn, revision, offer and tile IDs, coordinate, orientation and marker mode. The server validates the strict action schema, match ID, revision and engine legality before saving. On deadline, the server calls the engine's system-only `TIMEOUT`; its deterministic fallback uses the first market offer, first legal coordinate, zero rotation and no marker.

All players and spectators receive the same public projection: board, remaining offer data, markers, influence, control, score, Milestones and history. The tile bag order, random state and action log remain server-side. The interface uses the `.wy` root, `.wy-dark` theme and `--w-*` tokens for its nature-atlas palette and controls. Its lazy renderer provides a panning/zooming map, rotation and legal-placement controls, network inspection, local scoring preview, responsive score rails, light/dark theme and English/German/Vietnamese text. See [Wildways engine and rules](wildways-engine.md).

## Verified scope and limitations

The components above are implemented in the repository. Named scenario routes are development-only; they are not production game content. Persistence is a local single-writer JSON store, not a distributed database. Rooms and live sockets are process-local, so the current server must run as one instance. Client-side preview state (for example, Mosaic or Wildways placement staging) is distinct from accepted server state. E2E tests use Playwright configured for the installed Microsoft Edge browser channel.

## Clockwork Couriers: secret programs and simultaneous traffic

Clockwork Couriers owns the 7×7 city graph, 2–5 robots, three-command programs, eight rounds, roadworks, traffic tokens, contracts and delivery scores. A pure proposal/contest/swap/dependency resolver applies each tick simultaneously. The explicit PLANNING → PROGRAM_REVEAL → TICK_RESOLUTION → ROUND_RESULTS/MATCH_OVER machine advances through server deadlines. Clock transitions include round/phase/tick identity. Clients animate accepted positions and do not advance the rules.

Per-viewer projections expose only the viewer's own locked program during planning. Public reveal records are created only when all locks arrive or a timeout fills missing Wait programs. RNG, seed and private action log remain server-side. Independent locks accept revisions within the current planning window; session-derived actor identity, immutable locks, strict schemas, match IDs, retry IDs and latest-tab control protect submission. Shared persistence, reconnect, grace, Away takeover and rematch retain the table. Rematches always use a fresh Clockwork seed, including incremented explicit development seeds. See [the engine guide](clockwork-couriers-engine.md).

## Starloom

`packages/starloom` owns deterministic dice, snake drafting, atomic purchases, the 16-card-type registry, bounded two-stage activations, nine Discovery conditions, scores, projections, bots and legal development replays. The existing server dispatch, sessions, revision/idempotency boundary, storage, deadlines and rematch lifecycle serve Starloom. `Starloom.tsx` uses the headless activation engine for local previews; future deck/RNG information is never projected. See [the engine guide](starloom-engine.md).

## Night Transit: role projections and public-knowledge deduction

`packages/night-transit` owns the original transit graph, secret Shadow state, five assigned agents, tickets, atomic Double Moves, exact sightings, outcome timing, public history and deduction. Public events are separate from private route truth. The server projects each authenticated seat; spectators and the Shadow never receive Detective notes/pings, and Detectives never receive live Shadow locations. Coordination uses private revisions without resetting the movement deadline. The lazy renderer operates an original SVG map and shared Rules. Bots receive role-authorized views. See [the engine guide](night-transit-engine.md).

The optional loopback-only Tidecall Game Night scorecard verifies exact authoritative terminal reconstruction. The durable projection stores ten rounds of Forecast and scoring arithmetic with numbered seats, no hands, raw moves, cards, or names. Only original playing members still seated as players can open it.
