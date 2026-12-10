# Network protocol

All HTTP and WebSocket traffic uses one origin. The server issues a random 256-bit `ot_session` cookie with `HttpOnly` and `SameSite=Lax`; HTTPS requests also set `Secure`. The browser never reads the token.

## HTTP

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/tables` | Create a table for any registered game with display name and game ID; optional seed/scenario in development only |
| `POST` | `/api/tables/:code/join` | Claim or restore a seat, or enter as spectator |
| `GET` | `/api/tables/:code` | Current projected room for this session |
| `POST` | `/api/tables/:code/bots` | Host adds a bot or replaces an Away seat during play |
| `POST` | `/api/tables/:code/start` | Host starts Hearthlands or Tidecall with 3–6, Saigon Grid or Night Transit with 2–6, Blackout with 5–10, Werewolf with 8–18, Mosaic with 2–4, or Wildways, Clockwork Couriers or Starloom with 2–5 connected seats |
| `POST` | `/api/tables/:code/rematch` | Host starts a fresh Tidecall, Werewolf, Mosaic, Wildways, Clockwork Couriers, Starloom or Night Transit match in the same table after the previous match ends |
| `GET` | `/health` | Liveness |

Creation has `{ "name": "Minh", "gameId": "saigon-grid", "hostOnly": false }`; `hostOnly` is an optional boolean defaulting to false. Join has `{ "name": "Linh", "spectator": false }`. A room view includes code, invitation URL, game ID, host ID, self ID or null, spectator flag, seat connection states, and that game's projection when started. Eliminated Saigon Grid players receive the spectator projection. A room code is not an authentication secret; the cookie is the seat credential.

Room views also expose `hostName`, `hostOnly` (the table has a nonplaying host) and `isHost` (this authenticated viewer may manage the table). A host-only creator has `self: null`, `spectator: true`, zero initial seats and a public host ID outside the seat list. The server's separate private host credential never enters the room projection. Creation, Werewolf setup, bot management, start and supported rematch routes use server-checked ownership; game actions still require an actual player seat. A host-only creator calling join remains unseated. Capacity and readiness count only actual seats. Existing seated hosts retain automatic host transfer; a dedicated host-only owner retains ownership while disconnected, preventing players or spectators from claiming it by reconnecting.

## Tidecall additions

Create with `gameId: "tidecall"` and optional `pacing: "RELAXED" | "STANDARD" | "FAST"`. Start needs 3–6 connected seats. Away bot takeover works during a match and retains the same seat. `POST /api/tables/:code/rematch` is host-only, requires a finished Tidecall game and connected human seats, and preserves the Table and spectators.

Room views include `matchId` and `deadlineAt`. Tidecall gameplay messages must include that match ID. Actions are `LOCK_FORECAST {round,value}`, `LOCK_COMPASS {round,adjustment}`, `PLAY_CARD {round,trick,card}`, and dealer `ADVANCE {round,phase}`. Server-only TIMEOUT is absent from the client schema. Forecast/Compass locks allow independent arrivals without a global-revision race; card/presentation actions enforce `expectedRevision`. Strict schemas reject client actor, scores, deck and outcome fields. An old match ID is rejected even if its round/trick numbers happen to match the new game.

## WebSocket

Durable room snapshots retain session credentials and accepted action IDs across restart. Restored human seats become Away and timed games wait for a seated reconnect. Server-host table deletion sends `TABLE_DELETED {code}` before closing the socket; clients stop retrying and show a closed-table view. Protected management routes are documented in [table storage](table-storage.md).

Connect to `/ws?table=CODE` using the same origin and browser cookie. The server rejects unknown rooms, missing sessions, and cross-origin upgrades. Messages are JSON and limited to 16 KiB.

Client to server:

```json
{"type":"GAME_ACTION","id":"ab10ad4a-4819-4c13-b942-40cd38ab7650","action":{"type":"BUILD_TRAIL","link":12}}
```

The action schema is selected by the room's game ID and validated at runtime with Zod. A UUID identifies each submitted intention; repeats from the same seat are acknowledged without applying twice. Saigon Grid messages may include `expectedRevision`; bids and trades also carry their local auction/trade revision. The server derives the player from the cookie and seat; it never accepts an actor ID in the message. The newest WebSocket tab controls the seat, while older tabs receive state without write permission.

Server to client:

- `STATE`: a fresh public room projection plus the viewer's private section, if seated.
- `ACTION_REJECTED`: understandable error text for an invalid or stale action.
- `ACTION_ACK`: a duplicate action ID was already applied.

On a table page load, the browser fetches its current projection and opens a WebSocket. A failed network request or server error during that initial fetch retries with exponential backoff. An invitation for a guest who has yet to join opens the display-name form. Returning online or bringing the tab to the foreground can resume a scheduled attempt immediately. The cookie reclaims the seat, and the browser sends any unsent actions queued in the current tab when the socket reopens. A disconnected seat remains in the room. A seated host's privilege can transfer to another connected seat. State updates include `eventNumber` for debugging and stale-message investigation.

## Werewolf additions

Create with `gameId: "werewolf"` and optional `werewolfSettings` (ruleset, preset, optional role array, Sheriff, pacing, night seconds, discussion seconds and death reveals). Host-only `POST /api/tables/:code/setup` updates the unstarted composition; start checks the completed role inventory against 8–18 connected seats. Werewolf intentions carry `matchId` and `window`; identity is taken from the authenticated seat, never the payload. Independent votes/private actions do not use a global expected-revision gate. Night projections omit the secret window, schedule step and raw revision; only an eligible player receives their private prompt window. Server-only TIMEOUT is rejected by client schemas.

Development-only `POST /api/debug/tables/:code/advance` advances a Werewolf clock window. It requires loopback peer/host, same origin and `x-opentaverns-dev-key` matching the server management key. Production returns 404. Normal table hosts do not have moderator access.

## Mosaic additions

Create with `gameId: "mosaic"` and optional table pacing. Start requires 2–4 connected seats. Client `DRAFT_AND_PLACE` carries round, global turn, revision, offer ID and exactly two `{tile,row,col}` placements. The message adds match identity, UUID and expected revision. Strict schemas reject extra actor/score/outcome/refill fields. Offer identities change after refill; stale moves fail atomically. Public state includes boards, scores, market, Commissions and history, never bag order/seed/RNG. On timeout the server uses a deterministic complete legal turn. Restart retains transactions and retry IDs; rematch resets game secrets and match identity within the same Table.

## Wildways additions

Create with `gameId: "wildways"` and optional `pacing: "RELAXED" | "STANDARD" | "FAST"`. Start requires 2–5 connected seats. `POST /api/tables/:code/rematch` is host-only and requires a finished match plus connected human seats or explicit bot replacements. The same Table, seats and spectators remain; production uses a fresh seed and every rematch gets a new `matchId`.

The public projection contains the shared board, three-offer market, player marker counts, marker ownership, components, influence and leaders, calculated scores, two public Milestones and placement history. It omits the future bag order, RNG state and action log. Players and spectators receive the same game projection.

Client action `PLACE_LANDSCAPE_TILE` carries exactly `round`, `turn`, `revision`, `offer`, `tile`, `x`, `y`, `orientation` and `marker`, plus `type`. The room message adds a UUID action ID, `matchId` and `expectedRevision`. The Zod schema is strict; the engine checks active seat, current round/turn/revision, offer/tile identity, empty orthogonally adjacent location, marker availability and marker/tile compatibility. Client-supplied ownership, board, score, Milestone claims, tile properties, market refill and RNG fields are rejected. Action UUID retries are acknowledged without applying twice, and messages from previous matches are rejected.

Server-only `TIMEOUT` is rejected from client actions. At deadline the server applies the engine's deterministic fallback through `@system`; deadlines are 300/180/60 seconds for Relaxed/Standard/Fast, with one 30-second disconnect grace extension. The latest-tab rule applies. An Away player may be replaced by a bot while preserving that seat, and durable table saves retain action IDs and game state. The development advance route can trigger a Wildways timeout only with the local admin key. See [Wildways rules and engine](wildways-engine.md).
