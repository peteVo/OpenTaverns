# OpenTaverns

OpenTaverns is a browser-based multiplayer game table for friends. It includes ten games: **Hearthlands** (3–6 players), an illustrated frontier strategy game; **Saigon Grid** (2–6), a city game about auctions, development, negotiation, and debt; **Blackout** (5–10), hidden-role infrastructure crisis; **Tidecall** (3–6), prediction and trick-taking with private hands; **Werewolf** (8–18), a digital adaptation of *The Werewolves of Miller’s Hollow Classic* with an automatic moderator and optional Defender/Village Idiot roles; **Mosaic** (2–4), original ceramic tile drafting and composition; **Clockwork Couriers** (2–5), simultaneous secret movement programs and competitive robot deliveries; **Starloom** (2–5), competitive dice drafting and astronomical engine building; **Night Transit** (2–6), one Shadow against a cooperative team controlling five Detective agents; and **Wildways** (2–5), a shared landscape game about habitats, route networks, influence and public milestones. Players create or join a table by code, invitation link, or QR code and choose a display name. No account is needed.

The application uses React, TypeScript, Vite, and a Node.js/WebSocket server. Each game has a separate rules engine; the server validates actions and sends each player only the state they are allowed to see. Tables are saved locally so a single server can restore them after restart.

![Hearthlands board on desktop](docs/images/hearthlands-desktop.png)

[See the mobile table](docs/images/hearthlands-mobile.png).

![Saigon Grid city circuit on desktop](docs/images/qa/grid-board-desktop-pass2.png)

[See the Saigon Grid phone board](docs/images/qa/grid-board-mobile-final.png) and [match result](docs/images/qa/qa-grid-result-mobile-pass2.png).

![Blackout city systems and response assignment](docs/images/qa/blackout-assignment-desktop-final.png)

[See Blackout's private phone response](docs/images/qa/blackout-operator-mobile-final.png) and [post-game truth](docs/images/qa/blackout-truth-mobile-final.png).

![Tidecall navigation table](docs/images/qa/tidecall-trick-desktop-final.png)

[See Tidecall's phone Forecast](docs/images/qa/tidecall-forecast-mobile-final.png), [six-player trick](docs/images/qa/tidecall-six-player-mobile-final.png), and [shared Rules](docs/images/qa/tidecall-rules-mobile-final.png).

![Werewolf village on desktop](docs/images/qa/werewolf-village-desktop-final.png)

[See the private phone decision](docs/images/qa/werewolf-witch-mobile-final.png), [engine and edition decisions](docs/werewolf-engine.md), and [role interactions](docs/werewolf-role-interactions.md).

![Mosaic ceramic composition](docs/images/qa/mosaic-desktop-final.png)

[See Mosaic’s phone preview](docs/images/qa/mosaic-preview-mobile-final.png), [dark studio](docs/images/qa/mosaic-dark-mobile-final.png), and [engine guide](docs/mosaic-engine.md).

![Wildways landscape atlas on desktop](docs/images/wildways/landscape-desktop.png)

[See Wildways' phone preview](docs/images/wildways/phone-preview.png), [release validation](docs/wildways-release-validation.md), and [simulation results](docs/WILDWAYS_SIMULATION.md).

## Night Transit

One Shadow moves secretly through an original 100-station city while a single Detective team coordinates five agents. Follow Street, Tram and Metro clues, exact sightings, Veils and atomic Double Moves. Capture or trap the Shadow together; otherwise the Shadow escapes after step 20 and the final response. No individual Detective scores. Includes private team notes/pings, personal notebook notes, an optional public-evidence deduction overlay, bots, practice with a bot Shadow, reconnect, fresh rematches and post-game truth replay.

The original SVG city supports pan, pinch, wheel zoom, fit, centering and an accessible station search/route list. Phone controls use a collapsible movement/notebook dock. UI and shared Rules are available in English, German and Vietnamese, with light/dark map themes.

![Night Transit Detective pursuit on desktop](docs/images/night-transit/pursuit-desktop.png)

[Phone Double Move preview](docs/images/night-transit/phone-double-preview.png) · [Public sighting](docs/images/night-transit/phone-sighting.png) · [Shared Detective victory](docs/images/night-transit/phone-capture.png)

See the [engine guide](docs/night-transit-engine.md), [release validation](docs/night-transit-release-validation.md), and [simulation evidence](docs/night-transit-simulation.json). Run `npm run simulate -- --game night-transit --games 1000 --players 4`.

## Starloom

Draft two dice each round in rotating snake order, direct them through three observatory tracks, and assemble an engine from 16 instrument types. Exactly two activation stages make linked combinations predictable; three public Discovery races reward competing strategies. Six rounds, two Focus tokens, transparent final scoring. Includes authoritative multiplayer, bots, spectators, reconnect, rematches, original SVG instruments and patterned dice, exact previews, phone controls, themes and English/German/Vietnamese UI and shared Rules.

![Starloom observatory and linked activation preview](docs/images/starloom/observatory-desktop.png)

[Phone drafting](docs/images/starloom/phone-draft.png), [instrument purchase](docs/images/starloom/phone-purchase.png), [light observatory](docs/images/starloom/light-phone.png) and [final results](docs/images/starloom/results-phone.png).

See the [engine guide](docs/starloom-engine.md), [validation record](docs/starloom-release-validation.md), and [simulation evidence](docs/starloom-simulation.json). Run `npm run simulate -- --game starloom --games 1000 --players 4`.

## Clockwork Couriers

Program three secret movement commands, then watch every robot resolve together across a compact 7×7 city. Race for four public parcel contracts, use two limited Priority Passes, and route around changing roadworks. Eight rounds, 24 ticks: highest delivered value wins, then delivery count and scored travel distance. The game includes bots, spectators, saved private programs, reconnect, timers, rematches, original SVG city artwork, phone controls, light/dark themes and English/German/Vietnamese Rules. See the [desktop city](docs/images/clockwork/city-desktop.png), [phone programmer](docs/images/clockwork/program-phone.png), [engine guide](docs/clockwork-couriers-engine.md) and [release validation](docs/clockwork-couriers-release-validation.md).

## Start locally

Requirements: Node.js 20.19+ or 22.12+ and npm (the installed Vite version's supported Node range).

```sh
npm ci
npm run dev
```

Open `http://localhost:5173`. The web development server forwards API and WebSocket traffic to the authoritative server on port 3000. Choose a game and create a table, then open the invitation in separate browser profiles or devices. The host can add bots in the lobby.

To use the hosting laptop or PC as a shared host screen, select **Host only — don’t play** before creating the table. That screen can share the invitation, add bots, configure Werewolf, start the match and manage supported rematches without occupying a player seat or receiving private cards/roles. Players join from their own phones or browser profiles. Leave the option unchecked to host and play as before.

Host-only ownership stays with the creating browser's cookie, including after refresh, disconnect and server restart. Opening its invitation again in that browser keeps it host-only. Use another browser/profile/device to play. Losing that cookie loses those table controls; a nickname or invitation code cannot reclaim them. The PC must keep running the server even if its browser tab is closed. Host-only controls do not grant the server-wide deletion key.

The web development server listens on all network interfaces for local Wi-Fi testing. The API and WebSocket proxy target `localhost:3000`; keep the server on its default port unless you also update the Vite proxy configuration in `apps/web/vite.config.ts`.

For local diagnosis, the development server exposes full table state at `http://localhost:3000/api/debug/tables/CODE`. It is disabled in production and restricted to loopback access.

For a production-style local run:

```sh
npm run build
npm start -w @opentaverns/server -- --loopback
```

Open `http://127.0.0.1:3000`. The server serves the built client and WebSockets from one origin on this computer only. For LAN play, use the separate Wi-Fi instructions below.

The normal shelf now serves all twelve titles (including **Cipher** and **Guildforge**) with shared host-only lobbies, invitations, Rules, localized views, and rollback protection (`OPENTAVERNS_DISABLE_NEW_GAMES=1` on the server or `VITE_DISABLE_NEW_GAMES=1` on the client seals saved tables without deleting them and returns the shelf to the original ten games). See the [ten-game synchronization record](docs/integration-publish-validation.md) for the earlier baseline.

## Saved tables and host management

All twelve games save tables automatically to `data/` after every accepted action and room change, before sending the new state. Restart with the same data directory and players can reopen their original links using the same browser cookies. Private hands, roles, locked choices, scores, bots and retry IDs are retained. Human seats begin Away; timed matches pause until a seated player or the dedicated host-only owner reconnects, with at least 30 seconds to resume.

The server prints a **private Host management link** at startup. Open it to list all saved tables, reopen invitations and permanently delete tables. The collection footer also links to **Host register** at `/manage`; it requires the key from the private link. A deletion confirmation identifies the table and connected players. Deleting closes connected clients and removes the saved snapshot.

Keep `data/` between upgrades and back it up while the server is stopped. It contains private game state and seat credentials; never publish it. `OPENTAVERNS_DATA_DIR` selects another directory. `OPENTAVERNS_ADMIN_KEY` may supply a private key of 32–200 characters; otherwise a random key is generated once in `data/admin-key`. The key grants management access to every table. A lock prevents two server processes using the same directory.

The server also reads `PORT` (default `3000`; hosting providers commonly set it). The optional variables are `PORT`, `OPENTAVERNS_DATA_DIR`, and `OPENTAVERNS_ADMIN_KEY`. `.env.example` is a reference file; this repository does not load `.env` automatically. Configure variables in your shell or hosting service. Never put real keys in `.env.example` or commit `.env`.

When developing through port 5173, use `/manage` there with the same key, or use the printed port-3000 link after building the client. For deployment, place the data directory on a persistent disk/volume and set `OPENTAVERNS_DATA_DIR` to its mount path. An ephemeral filesystem cannot preserve tables when the host replaces the container.

## Play over local Wi-Fi

Run `npm run dev` on the host computer. Open `http://HOST_IP:5173` from devices on the same Wi-Fi. If the host creates from `localhost`, the invitation replaces that hostname with a private LAN address when one is available. Allow ports 5173 and 3000 through the host firewall if needed. Keep the host computer awake during the match.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Web client and game server |
| `npm run build` | Typecheck and build the production client/server |
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint |
| `npm test` | Rules tests |
| `npm run test:e2e` | Real Edge browser checks; requires Microsoft Edge |
| `npm run simulate -- --games 1000` | Six-player bot simulations |
| `npm run simulate -- --games 100 --players 5 --seed 482913` | Reproduce a simulation range |
| `npm run simulate -- --game saigon-grid --games 1000` | Saigon Grid bot simulations |
| `npm run simulate -- --game blackout --games 1000 --players 10` | Blackout bot simulations, 5–10 seats |
| `npm run simulate -- --game tidecall --games 1000 --players 4` | Tidecall simulations, 3–6 seats; privacy, scoring and Tide metrics |
| `npm run simulate -- --game werewolf --games 1000 --players 12` | Classic Werewolf bot simulation, 8–18 seats; add `--ruleset CLASSIC_PLUS` for Defender/Idiot |
| `npm run simulate -- --game mosaic --games 1000 --players 4` | Mosaic complete-match simulations and pattern/Commission metrics, 2–4 seats |
| `npm run simulate -- --game wildways --games 100 --players 4` | Wildways complete-match scoring and network diagnostics, 2–5 seats |
| `npm run simulate -- --game clockwork-couriers --games 250 --players 5 --seed 1750` | Clockwork deliveries, traffic, tokens and invariant diagnostics, 2–5 seats |
| `node scripts/tidecall-scoring.mjs` | Compare Tidecall scoring candidates and unconditional zero strategy |

The browser suite is configured for Microsoft Edge (`channel: 'msedge'`) and requires Edge installed on the computer. On a machine with another Chromium-family browser, set `OPENTAVERNS_BROWSER_PATH` to its executable path (for example `/usr/bin/chromium`) to override the default Edge channel. Development-only scenario tests can be selected with `npm run test:e2e -- --development`; those fixtures are not exposed by production servers.

A browser run uses a disposable data folder and listens on IPv4 loopback, port `3102` by default. To run isolated groups side by side, build once with `npm run build`, then use distinct ports and output directories, for example `node scripts/test-e2e.mjs --port=3491 --output=.test-data/browser-3491 --development wildways`. For a single group including the build, use `npm run test:e2e -- --port=3491 wildways`. The runner refuses an occupied port before probing it, and refuses live pilot mode; the separate pilot fixture manages its own synthetic server and data. After building, `npm run check:e2e-runner` verifies argument handling, listener ownership, pilot refusal, and cleanup without opening a browser.

For a local release browser check, run **`npm run check:release-browser`** from a clean checkout after `npm ci`. It builds once with product previews off and runs the normal browser specs on isolated loopback ports (synthetic development scenarios are enabled for the tests). Use `-- --list` to see the file groups without building or starting anything, `-- --jobs=2` to reduce load, or `-- --port=3551` to select the first port. Keep the generated test logs local; this is not a deploy or a physical-device check.

## Project guides

- [Agent instructions](AGENTS.md) — working conventions and validation commands.
- [Architecture](docs/ARCHITECTURE.md) — runtime boundaries, data flow, privacy and persistence.
- [Current status](docs/CURRENT_STATUS.md) — implemented state, limitations, and next checks.
- [Decision log](docs/DECISIONS.md) — decisions supported by the source, with certainty stated.
- [Network protocol](docs/network-protocol.md), [security model](docs/security.md), and [table storage](docs/table-storage.md).
- [Wildways rules and engine](docs/wildways-engine.md) — landscape placement, influence, scoring, milestones, privacy, and server actions.

## How Hearthlands works

The world has 19 hexagonal Regions, 54 Sites, and 72 Links. Each player places a Lodge and connected Trail in seat order, then repeats in reverse order. The second Lodge grants one Material from each adjacent productive Region, subject to shared supply.

On a turn, the active player draws from a ten-mark production wheel. Marks 1–9 produce the matching Regions; Lodges receive one Material and Halls two. A 10 wakes the Rover. Hands above eight discard half, rounded down; the active player moves the Rover and may take one random Material from an eligible neighboring player. The Rover blocks its Region.

The active player may build, exchange with the supply or another player, draw a Chronicle Card, and play one previously drawn Chronicle Card. A five or six-player round ends with **Wayfare**: each player may construct one piece or pass, without another production draw. Trails must connect to a player's network, Lodges must connect to a Trail and cannot neighbor an occupied Site, and Halls upgrade an owned Lodge. Ownership and costs are checked by the server.

| Purchase | Timber | Stone | Provisions | Textiles | Metal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Trail | 1 | 1 | 0 | 0 | 0 |
| Lodge | 1 | 1 | 1 | 1 | 0 |
| Hall | 0 | 0 | 2 | 0 | 2 |
| Chronicle Card | 0 | 0 | 1 | 1 | 1 |

Supply exchanges are 4:1 by default, 3:1 with a generic Exchange, or 2:1 for a matching specialized Exchange. A Lodge is worth one Renown; a Hall is worth two. Great Route and Vanguard each add two. Legacy Chronicle Cards add hidden Renown. Reach **9 Renown** on your own turn to win.

See [the full Hearthlands rules](docs/hearthlands-engine.md) for placement, actions, cards, achievements, and ties.

## How Saigon Grid works

Players travel a 28-stop metropolitan circuit, buy real Ho Chi Minh City street names as Holdings, compete in open auctions, complete Districts, add Developments and Landmarks, trade, and manage Credits and Secured Loans. The two Transit Hubs are **Bến Xe Miền Đông** and **Bến Xe Miền Tây**; the Companies are **Electricity** and **Water**. The last solvent player wins. The rules are original to Saigon Grid, and its Districts are game groupings rather than administrative claims. See the [Saigon Grid rules and verified names](docs/saigon-grid.md) and [engine guide](docs/saigon-grid-engine.md).

## How Blackout works

Every player has a secret faction and an unrelated public profession. Most are Operators; a minority are Disruptors who know one another. Each Incident opens two Work Orders. The rotating Shift Lead assigns separate teams, and assigned players privately lock Stabilize, Diagnose, or, for Disruptors, Interfere. Diagnose sacrifices progress for shared Insight, so a failed order is not proof of sabotage. Two Insight can fund a private simultaneous Audit vote; an Audit reveals the number of Interfere actions on one order, never the actor.

The four systems have public Stability from 0 to 5. Failed orders lower Stability and raise Crisis. Disruptors win at Crisis 5 or when two systems are Offline after resolution. Operators win by surviving eight rounds. Nobody is eliminated early. After the match, a complete round-by-round truth view reveals factions, assignments, actions, abilities, and Audit results. The in-game **Rules** button is available in all eight games without leaving the table. See [Blackout's engine and privacy guide](docs/blackout-engine.md).

## How Tidecall works

Ten rounds follow a 3→4→5→6→7→7→6→5→4→3 card arc. Wave, Wind, Reef and Sun each have ranks 1–13. The dealer rotates and the player after them leads first. A public Tide changes dominance or rank order; players always follow the lead suit when able. Forecasts lock privately and reveal together. One Compass per match allows a simultaneous private ±1 correction before the first trick. Exact calls score 12 + 3 per predicted trick; misses lose 4 per trick apart. Highest total wins, then most exact rounds, then shared victory.

Only your own hand and pending choices reach your device. Spectators see played cards and public results. Reconnect restores your seat and locked decisions. The host can replace an Away seat with a bot without changing its hand or score. At the end, Play Again keeps the Table, crew and spectators while resetting the match. Relaxed, Standard and Fast pacing have safe timeout defaults. The same Rules sheet works in the lobby and match. See [Tidecall's engine, privacy and balance guide](docs/tidecall-engine.md) and [visual QA record](docs/tidecall-visual-audit.md).

## How Werewolf works

Classic uses the publisher’s 2023 English rules, with familiar characters and a server moderator. Privately reveal your role, elect a public Sheriff, then alternate padded private nights with public discussion and simultaneous votes. Village must eliminate every wolf; wolves must eliminate every Villager. Parity is not victory. Lovers, Hunter reactions and Sheriff succession resolve completely before victory. The Witch has two independent potions; the Seer learns exact characters. Little Girl peeking has a clearly labelled uncertain digital adaptation.

Classic Plus adds the verified New Moon Defender and Village Idiot. The host may use a recommended pool or build a validated Custom pool. Private prompts, knowledge and locked decisions survive reconnect/restart; bots inherit the same seat and character. After completion, a day-by-day truth reveal exposes all decisions, and Play Again deals fresh roles in the same Table. Rules are available without leaving the current action. See the [engine and source guide](docs/werewolf-engine.md), [interaction matrix](docs/werewolf-role-interactions.md), and [simulation results](docs/werewolf-simulation.json).

## How Mosaic works

Choose one of five persistent two-tile Palettes. Preview both tiles, placing in order beside your existing composition, then confirm one atomic turn. The first tile on an empty board may go anywhere. Every player drafts twenty tiles across ten rounds, with rotating initiative. Matching orthogonal pairs earn 2 points; maximal runs of 3/4/5 add 3/6/10; each filled four-family 2×2 square earns 5. Two shared Gallery Commissions add final bonuses. Ties favor rainbow squares, then completed Commissions, then shared victory.

The phone interface supports tap placement, order changes, editing, Undo, local preview recovery, exact score highlights and opponent inspection. Rules preserve the preview. Light and dark studio treatments keep distinct family marks readable. Server sessions, restart recovery, spectators, bots and Play Again use the same Table. Future bag order stays private. See [exact rules and privacy](docs/mosaic-engine.md), [simulation diagnostics](docs/mosaic-simulation.json) and [visual QA](docs/mosaic-visual-audit.md).

## How Wildways works

Wildways uses a shared square map of Forest, Meadow and Highland tiles. On each turn, choose one of three public offers, rotate it and place it orthogonally beside the existing landscape. Same-habitat tiles form regions. Trails and Streams form separate networks only when matching route ports face across an edge. You may place one of your eight permanent Survey Markers on the tile just placed, to influence its habitat or its route; you can also save the marker. Control updates whenever the map connects or merges components, so projected network scores can change during play.

Habitat regions of at least three tiles are worth two points per tile and three per landmark. Trail and Stream networks of at least three route tiles are worth three points per tile and two per landmark. A unique leader receives the full value; tied leaders split it evenly, rounding down. Two seeded public Milestones, one for a habitat and one for a network, award lasting points to the active player who first meets each condition. Matches last 18 turns per player with two seats, 15 with three, 13 with four, and 12 with five. The highest score wins; ties compare Milestones claimed and then uniquely controlled scoring networks, with any remaining tie shared.

The map, market, influence, control, scores, Milestones and turn history are public; the future tile supply and random state stay on the server. The responsive atlas interface supports map panning and zoom, tile rotation, legal-placement previews, marker selection, network inspection, light and dark themes, and English, German or Vietnamese. Server sessions, timed turns, spectators, bots, reconnects, saved tables and rematches use the shared Table. See the [Wildways rules, engine and privacy guide](docs/wildways-engine.md).

## Architecture

- `packages/hearthlands`: deterministic, headless TypeScript rules, topology, projections, replay, invariants, tests, and bots that act from their own projected view.
- `packages/saigon-grid`: separate deterministic, headless city rules, transactions, events, scenarios, invariants, tests, and bots.
- `packages/blackout`: deterministic simultaneous-action rules, private projections, Incidents, professions, bots, replay, invariants, and development scenarios.
- `packages/tidecall`: deterministic card rules, eight Tides, private hands and simultaneous locks, scoring, replay, bots, invariants and scenarios.
- `packages/werewolf`: Classic and two verified expansion characters, private scheduler, queued death reactions, projections, replay, bots and scenarios.
- `packages/mosaic`: deterministic paired drafting, connected placement, pure patterns/Commissions, supply invariants, public projections, bots, replay and scenarios.
- `packages/clockwork-couriers`: deterministic city graph, simultaneous traffic, private programs, public contracts, scoring, projections, bots, replay and scenarios.
- `packages/starloom`: seeded dice drafting, instrument activations, Discoveries, scoring, public projections, bots and scenarios.
- `packages/night-transit`: transit graph and movement, private Shadow state and Detective coordination, deduction, bots and post-game pursuit replay.
- `packages/wildways`: deterministic landscape tile supply, habitat/route networks, influence control, scoring, public Milestones, projections, bots and scenarios.
- `apps/server`: shared room and session management, runtime message validation, game dispatch, authoritative actions, WebSocket state delivery, and static hosting.
- `apps/web`: collection, shared table and Rules flows, and separate React renderers for all ten games. The server validates client actions. Game renderers load on demand.
- `tests/e2e`: multi-browser create/join, a complete six-seat match through victory, refresh and disconnect recovery, host transfer, trade races, security checks, and desktop/mobile screenshots.

The server sends Hearthlands inventory and unrevealed Chronicle Cards only to their owner. Saigon Grid portfolios and its ledger are public. Its random state and event decks stay server-side. Blackout sends each player only their own faction, allies if Disruptor, and locked response. Live spectators see public assignments and outcomes. Blackout's private votes remain hidden until all required votes arrive or the window expires. Its validated action log reconstructs a match. All ten game states serialize as JSON in atomic room snapshots.

See [architecture](docs/ARCHITECTURE.md), [network protocol](docs/network-protocol.md), and [security](docs/security.md).

## Accessibility and mobile

Board Sites, Links, and Rover Regions offer mouse, touch, and keyboard activation, with legal positions highlighted. Materials have labels and distinct silhouettes. Players have colors, sigils, and names. Focus styles and reduced-motion preferences are respected. On phones, the board scrolls within its own surface and the action rail moves below it.

The included web manifest and icon support standalone installation where the browser permits it. Multiplayer requires a live connection; offline play is not provided.

## Deploy

The repository includes `render.yaml` for a single [Render web service](https://render.com/docs/web-services). Connect the repository in Render and deploy the Blueprint, or create one Node web service manually with build command `npm ci && npm run build`, start command `npm start -w @opentaverns/server`, and health path `/health`. Render supports [public WebSocket connections](https://render.com/docs/websocket), so the same HTTPS origin serves the app, API, and `wss` connection. The server binds `0.0.0.0` and reads Render's `PORT` automatically. Choose an always-on single instance and a persistent disk/volume for saved tables. Set OPENTAVERNS_DATA_DIR to its mount path; see the saved-table instructions above.

Do not scale this version to multiple instances: rooms are process-local, and a WebSocket reconnect may reach a different instance. Add shared room persistence and distributed action serialization before doing that. Secure `HttpOnly`, `SameSite=Lax` cookies are issued on HTTPS; the server checks request origins. No CORS configuration is required for the single-origin deployment.

## Current limits and next steps

Tables survive process restarts using their saved data directory. Deployment replacements require a persistent disk or volume. Multiplayer play requires a live connection. Blackout has a post-game truth timeline and replayable engine log. Multi-instance public hosting still requires shared storage and coordinated actions.

## OpenTaverns 2.0 — The Retro Board Game Club

The implementation branch ships the illustrated catalogue, guest entry and shared lobbies for the ten existing games. Daylight, After Hours and English, German or Vietnamese preferences carry between those screens. To restore the original lobby renderers, rebuild with `VITE_LEGACY_LOBBIES=1`. Existing invitation links and table snapshots work with either lobby.

The remaining roadmap covers mobile gameplay, interactive tutorials and practice, Game Night parties, optional club accounts, match history and replays, achievements, PWA installation, asynchronous play and public matchmaking. It also adds Cipher and Guildforge.

First lessons run in memory and default off. Set the title’s [tutorial flag](apps/web/src/tutorials/preview-flags.ts) to `1` when running `npm run build`, then use its **Learn** link on the shelf.

For a full solo match, build with the corresponding flag: `VITE_HEARTHLANDS_PRACTICE=1`, `VITE_MOSAIC_PRACTICE=1`, `VITE_WILDWAYS_PRACTICE=1`, `VITE_CLOCKWORK_PRACTICE=1`, `VITE_STARLOOM_PRACTICE=1`, `VITE_TIDECALL_PRACTICE=1`, `VITE_GUILDFORGE_PRACTICE=1`, `VITE_SAIGON_GRID_PRACTICE=1`, `VITE_BLACKOUT_PRACTICE=1`, `VITE_CIPHER_PRACTICE=1` or `VITE_NIGHT_TRANSIT_PRACTICE=1`. The **Practice** link appears when that title is shown on the shelf. Hearthlands, Guildforge, Saigon Grid, Blackout and Night Transit also open directly at `/practice/hearthlands`, `/practice/guildforge`, `/practice/saigon-grid`, `/practice/blackout`, and `/practice/night-transit` when their practice flags are enabled. In Night Transit, lead the five Detectives or explicitly start a new pursuit as the Shadow. The local Detectives act only on public clues; the Shadow can use Veil Tickets and stage a two-leg Double Move. Cipher opens directly at `/practice/cipher` with its independent flag. Play as the Amber field reader without the key, or start a new board as the clue writer with the private key and the authored clues that the local teammate understands. The shelf also needs the Cipher game card preview. These modes use the actual rules and keep results in the current page; they do not create a room or save standings.

To try the two new titles on the same computer, build with `VITE_NEW_GAMES_PREVIEW=1 npm run build` and start the built server with `OPENTAVERNS_NEW_GAMES_PREVIEW=1 npm start -w @opentaverns/server -- --development` and a separate `OPENTAVERNS_DATA_DIR`. Open the shelf at `http://127.0.0.1:3000` and use separate browser profiles for guests. Cipher uses the host's selected shelf language for its word board. These previews do not appear in ordinary builds or Game Night ballots. The server binds to loopback while enabled; do not expose this listener through a proxy. Turning the preview off seals its rooms without touching existing ordinary tables.

To review a finished, all-human Cipher preview, also enable `VITE_CIPHER_REPLAY_PREVIEW=1` at build time and `OPENTAVERNS_CIPHER_REPLAY_PREVIEW=1` on the same local server. Configure `OPENTAVERNS_CIPHER_REPLAY_KEY` privately with a dedicated, stable 32-byte base64url key, different from any party/admin key, and use the exact IPv4 loopback address above, not a proxy or alternate host. Replay is available only in the current finished match, to its original playing browsers; starting a rematch closes that view. It is not a permanent personal history. Each clue writer sees only their authorized key; readers and spectators cannot obtain a hidden key from replay. This preview retains private replay material for up to 30 days: protect its data directory and backups. No hosted replay is enabled.

Guildforge has the same local-only review boundary with its own flags: `VITE_GUILDFORGE_REPLAY_PREVIEW=1`, `OPENTAVERNS_GUILDFORGE_REPLAY_PREVIEW=1`, and a separate stable 32-byte base64url `OPENTAVERNS_GUILDFORGE_REPLAY_KEY`. It must be on when the all-human match starts. The review shows the public market, played cards, zone counts, and that original browser's own hand. It never shows another hand, an ordered deck or future draws. A rematch ends review of the previous game; no hosted history is enabled.

The local Game Night preview supports invitation codes, a shared roster, game voting, and passing the host role. It defaults off. Build with `VITE_GAME_NIGHT_PREVIEW=1 npm run build`, then start the built server with a separate development data directory and a dedicated, stable 32-byte base64url `OPENTAVERNS_PARTY_IDENTITY_KEY` supplied in the environment.

```sh
OPENTAVERNS_PARTY_LOCAL_PREVIEW=1 npm start -w @opentaverns/server -- --development
```

Open **Game Night** on the shelf at `http://127.0.0.1:3000`. To try an invitation, open a separate browser profile at the same address and enter the code under **Join a party**. Keep the preview on the local machine.

For linked match previews, also set `OPENTAVERNS_PARTY_LAUNCH_PREVIEW=1` when starting the server. After voting and marking all players ready, the host can open the selected game’s table. The party reopens after a match and keeps its latest 20 results. The host can cancel an unstarted table and start a fresh ballot. Turning off launch creation keeps existing linked tables available to their reserved members. Turning off the entire Game Night preview closes linked-table access.

Night Transit has a separate, default-off Game Night history preview. Build with `VITE_NIGHT_TRANSIT_HISTORY_PREVIEW=1` alongside the Game Night client flag, and use `OPENTAVERNS_NIGHT_HISTORY_PREVIEW=1` and a dedicated stable 32-byte base64url `OPENTAVERNS_NIGHT_HISTORY_KEY` with the local party server. Enable it before starting a linked pursuit. After a match, original playing browsers that are still in the party can open a historical timeline of public clues, sightings, and Detective moves. It does not publish the Shadow’s hidden route or personal/team notes. Late joins, spectators and ordinary tables do not qualify. The history interface stops serving a replay 30 days after completion. While its server preview is enabled, expired replay recipes are pruned on startup and checked for cleanup every five minutes. This does not erase the finished table, party result, or older backups. Disable either preview flag to close that corresponding interface; private archive files and backups still need protection.

Development references:
- [Product goal](GOAL.md)
- [Milestone roadmap](PLANS.md)
- [Development progress and validation](docs/development-progress.md)
- [Orchestration protocol](ORCHESTRATOR.md)
- [Retro design direction](docs/design-system.md)
- [New-game briefs](docs/new-games.md)

For local development in either Codex or Antigravity, follow [APPLY.md](APPLY.md) and select the corresponding strict model/effort profile in [ORCHESTRATOR.md](ORCHESTRATOR.md). Both tools resume the same roadmap and progress ledger. Completed verified changes are committed and pushed under the shared Git policy.

### Local Starloom replay preview

Starloom history is off by default. For an isolated **loopback development** rehearsal, enable the Game Night front-end and local launch flags, build with `VITE_STARLOOM_HISTORY_PREVIEW=1`, and set `OPENTAVERNS_STARLOOM_HISTORY_PREVIEW=1` with its own stable 32-byte base64url `OPENTAVERNS_STARLOOM_HISTORY_KEY`. Use a separate key from the Game Night identity or any other history key. Do not mount this preview through Tailscale or expose the development server.

Blackout has a separate default-off Game Night recap: use `VITE_BLACKOUT_RECAP_PREVIEW=1` with the Game Night client and local launch flags, plus `OPENTAVERNS_BLACKOUT_RECAP_PREVIEW=1` and its own stable 32-byte base64url `OPENTAVERNS_BLACKOUT_RECAP_KEY`. It shows public order progress, city stability, audit totals, and the winner after a completed linked match. Players must have been in the original human lineup and still be players in that party. Recaps omit names, individual votes/responses, roles, and the unrevealed deck even after the match. They expire after 30 days; cleanup affects only the derived recap. The original table and separate backups are unaffected. This is a local loopback preview, not part of the Tailscale pilot.

Tidecall scorecards use `VITE_TIDECALL_SCORECARD_PREVIEW=1` with the Game Night client and local launch flags, plus `OPENTAVERNS_TIDECALL_SCORECARD_PREVIEW=1` and a distinct stable 32-byte base64url `OPENTAVERNS_TIDECALL_SCORECARD_KEY`. The ten-round scorecard explains each final Forecast, Compass adjustment, tricks won, and points after a linked match finishes. It uses seat numbers instead of names and stores no hands, deck, raw actions or trick cards. Original human playing seats must still be players in that party. The preview is off by default, expires at 30 days, and is not served over Tailscale. The derived scorecard can be pruned without removing source matches or backups.



After an eligible completed Game Night match, original players can open **Starloom replays** under the party results and step through the recorded scores, dice, and visible market. Spectators and unfinished games are not admitted. History expires at 30 days and the local cleanup sweep removes expired archive recipes without deleting source matches or backup copies. Archives are authenticated, not encrypted; use owner-only storage and keep backups private.

### Local Wildways replay preview

Wildways history is also off by default. For an isolated **loopback development** rehearsal, enable the Game Night front-end and local launch flags, build with `VITE_WILDWAYS_HISTORY_PREVIEW=1`, and set `OPENTAVERNS_WILDWAYS_HISTORY_PREVIEW=1` with its own distinct 32-byte base64url `OPENTAVERNS_WILDWAYS_HISTORY_KEY`. After an eligible completed Game Night match, original players can open **Wildways replays** to step through placed tiles, the open tile market, milestone claims, and scores at each recorded turn while spectators are excluded, future bag/seed state remains hidden, and history expires at 30 days. Do not mount this preview through Tailscale.

### Local Clockwork Couriers replay preview

Clockwork Couriers history is off by default. For an isolated **loopback development** rehearsal, enable the Game Night front-end and local launch flags, build with `VITE_CLOCKWORK_HISTORY_PREVIEW=1`, and set `OPENTAVERNS_CLOCKWORK_HISTORY_PREVIEW=1` with its own distinct 32-byte base64url `OPENTAVERNS_CLOCKWORK_HISTORY_KEY`. After an eligible completed Game Night match, original players can open **Clockwork replays** to step through the 33 public round/tick snapshots (revealed route programs, tick resolutions, deliveries, roadworks, and scores) without exposing spectators, unrevealed planning programs, seeds, RNG, or internal seat IDs. Do not mount this preview through Tailscale.

The optional Hearthlands learning route can continue through the entire three-seat opening and calculate your second Lodge’s real starting materials. It stops before the first production action.

## Release direction: private 2.0, online 2.1

The current development target is a usable guest-first private product with all twelve games, learning modes, Game Night, local history/achievements and safe PWA behavior. Online accounts, cross-device history, hosted async, Web Push and public matchmaking remain the next release scope. See [the approved release split and implementation checklist](docs/release-scope.md). The preceding preview commands describe current availability, not a claim that the new normal defaults have landed. Follow [APPLY.md](APPLY.md) with the appropriate Codex or Antigravity profile.
