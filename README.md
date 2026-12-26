# OpenTaverns

OpenTaverns is a browser-based multiplayer game table for friends. It includes thirty games: **Hearthlands** (3–6 players), an illustrated frontier strategy game; **Saigon Grid** (2–6), a city game about auctions, development, negotiation, and debt; **Blackout** (5–10), hidden-role infrastructure crisis; **Tidecall** (3–6), prediction and trick-taking with private hands; **Werewolf** (8–18), a digital adaptation of *The Werewolves of Miller’s Hollow Classic* with an automatic moderator and optional Defender/Village Idiot roles; **Mosaic** (2–4), original ceramic tile drafting and composition; **Clockwork Couriers** (2–5), simultaneous secret movement programs and competitive robot deliveries; **Starloom** (2–5), competitive dice drafting and astronomical engine building; **Night Transit** (2–6), one Shadow against a cooperative team controlling five Detective agents; **Wildways** (2–5), a shared landscape game about habitats, route networks, influence and public milestones; **Cipher** (4–10), team word deduction (with optional custom word packs); **Guildforge** (2–4), competitive workshop deck building; **Collector** (2–4), set-collection specimen drafting; **Labyrinth** (2–4), sliding-tile navigation for secret relics; **Deepvault** (2–5), simultaneous push-your-luck delving; **Watchtower** (1–4), pure cooperative crisis defense; **Ink & Ridge** (1–8), simultaneous flip-and-write 4×4 survey grid; **Gilded Bid** (3–5), sealed unique-bid antique auction; **Crownlands** (2–5), deterministic area-majority command; **Telegraph** (2–6), 4×4 shared signal grid pattern construction; **Railwright** (2–5), route and network building with private contracts; **Millbrook** (2–4), seasonal worker placement; **Marketbell** (2–6), simultaneous sealed market trading; **Ironbridge** (2), asymmetric tactical bridge duel; **Lanterns** (2–5), cooperative trick-taking missions; **Chalice** (3–6), bluffing coaster stack duel; **Scriptorium** (2–4), deck-building engine; **Courtyard** (1–5), polyomino tile-packing; **Beacon** (3–8), cooperative simultaneous one-word clues; and **Compass** (3–6), escalating exact-bid trick-taking with the dealer hook. It also includes an offline pass-and-play **Couch Mode** (`/couch`, 23 games), **30** guided lessons / **29** solo practice modes, a public-only **TV Display Mode** (`?display=tv`), `npm run host` LAN setup helper, full lazy **EN/DE/VI/FR/ES** rulebooks, and an **EN/DE/VI/FR/ES** club shell. Players create or join a table by code, invitation link, or QR code and choose a display name. No account is needed.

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

For an ordinary production-style run (loopback and private LAN Wi-Fi, with no required feature flags):

```sh
npm ci
npm run build
npm start -w @opentaverns/server
```

Open `http://localhost:3000` (or pass `--loopback` to restrict the server to `127.0.0.1`). One origin serves the built retro client, WebSockets, all twelve normal multiplayer games, twelve guided lessons and eleven solo modes, private **Game Night**, post-match **Match archive** replays/recaps, the browser **Club Archive** (`/archive`), and the safe static PWA install/offline shell (`Web Push` remains off; live play always requires an active connection). Roll back individual surfaces safely if needed via `VITE_DISABLE_LEARNING=1`, `VITE_DISABLE_NEW_GAMES=1` / `OPENTAVERNS_DISABLE_NEW_GAMES=1`, `VITE_DISABLE_GAME_NIGHT=1` / `OPENTAVERNS_DISABLE_GAME_NIGHT=1`, `VITE_DISABLE_HISTORY=1` / `OPENTAVERNS_DISABLE_HISTORY=1`, `VITE_DISABLE_ARCHIVE=1` / `OPENTAVERNS_DISABLE_ARCHIVE=1`, or `VITE_DISABLE_PWA_SHELL=1`. See the [ten-game synchronization record](docs/integration-publish-validation.md) for the earlier baseline.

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

The OpenTaverns 2.0 guest experience connects the illustrated **Game shelf** (`/`), **Game Night** (`/game-night`), and **Club Archive** (`/archive`) through shared Daylight (`#f3e8d0` / `#292923` / `#993b25`) and After Hours (`#292923` / `#f3e8d0` / `#d9ad42`) navigation across English, German, and Vietnamese. To restore the original lobby renderers, rebuild with `VITE_LEGACY_LOBBIES=1`. Existing invitation links and table snapshots work with either lobby.

The public shelf includes safe static **PWA install guidance and an inert offline fallback document** (`/ot-offline-sw.js` + `/pwa/club.webmanifest`, stating clearly across EN/DE/VI that live games require a connection). The service worker caches only its static fallback response for `GET /` navigations—never `/t/*`, `/game-night/*`, `/archive`, `/manage`, `/api/*`, or query URLs—and **Web Push** stays strictly disabled. Rebuilding with `VITE_DISABLE_PWA_SHELL=1` (or `VITE_PWA_SHELL=0`) unregisters the worker and clears only `opentaverns:neutral-shell:*` caches.

First lessons and solo practice modes run in browser memory and are enabled on the normal shelf across English, German, and Vietnamese (all 12 guided lessons plus 11 full solo modes; Werewolf keeps its guided lesson with an explicit solo limitation notice on the shelf and `/practice/werewolf`). None of these routes create live rooms, access cookies/storage, or save competitive standings. Rebuild with `VITE_DISABLE_LEARNING=1` to hide all learning routes, or set any single flag in [learning flags](apps/web/src/tutorials/preview-flags.ts) to `0` (`VITE_*_TUTORIAL=0` / `VITE_*_PRACTICE=0`) to turn off an individual mode.

Each solo match plays the actual game rules: Night Transit lets you lead the Detectives (acting only on public clues) or start as the Shadow with Veil Tickets and Double Moves; Cipher lets you play as the Amber field reader without the key or switch to the clue writer on a fresh board. Hearthlands’ guided lesson also supports continuing through the full three-seat opening and first production draw. See [what each game’s practice mode covers](docs/learning-coverage.md) for exact scope and L06 Werewolf details.

Cipher and Guildforge are enabled by default in normal multiplayer, with post-match reviews included on finished matches (and suppressed cleanly if rebuilt with `VITE_DISABLE_HISTORY=1`, started with `OPENTAVERNS_DISABLE_HISTORY=1`, or turned off via per-feature `=0` overrides): Cipher lets original players inspect the finished board while showing each clue writer only their own authorized key (spectators and readers never obtain hidden keys), and Guildforge lets original playing browsers review the public market, played cards, zone counts, and their own hand (never another hand, deck order, or future draws). Starting a rematch closes that previous table review. Both retain material locally for up to 30 days; protect `data/` and backups. No hosted replay is enabled.

**Game Night** is enabled by default for loopback (`127.0.0.1` / `localhost`) and private LAN Wi-Fi guests, providing 1-hour invitation codes, shared rosters, voting (including Guildforge alongside eligible multi-game tables), ready checks, launch, host handover, spectator/seat boundaries, cancellation/rematches, and up to 20 retained results. On startup the server automatically persists an owner-only `data/party-identity-key` (`0600`) when no `OPENTAVERNS_PARTY_IDENTITY_KEY` is configured (if an existing `data/parties` or `party-identity-v1` directory is restored without `party-identity-key`, configure the original `OPENTAVERNS_PARTY_IDENTITY_KEY`), enforces exact same-origin / private-IP admission, and rejects untrusted proxies and public-internet clients. Wait until the host is ready to open a table; turning off launches (`OPENTAVERNS_PARTY_LAUNCH_PREVIEW=0`) keeps existing linked tables reachable, and `OPENTAVERNS_DISABLE_GAME_NIGHT=1` / `VITE_DISABLE_GAME_NIGHT=1` rolls back Game Night cleanly without deleting saved tables. Separate Tailscale Serve activation remains an owner-controlled pilot (`--check-tailnet-pilot` with an explicit `.ts.net` hostname, login allowlist, `OPENTAVERNS_TAILNET_DIR`, and `OPENTAVERNS_PARTY_IDENTITY_KEY`).

**Match archive & retained post-match reviews** are enabled by default inside Game Night under the shared **Match archive** navigation for original active players (never spectators, outsiders, or live tables): Mosaic, Night Transit, Starloom, Wildways, and Clockwork Couriers provide step-through public replays, while Blackout, Tidecall, Hearthlands, Saigon Grid, and Werewolf provide compact post-match recaps preserving hidden hands, decks, RNG/seeds, private chats/votes, and undisclosed Werewolf roles/actions. On startup the server automatically maintains an owner-only `0600` `data/history-master-key` to derive distinct HMAC keys unless explicit `OPENTAVERNS_*_KEY` variables are configured (and refuses to serve over the Tailscale pilot). Retained archives expire 30 days after match completion and are swept on startup and every five minutes without removing source tables or backups; set `OPENTAVERNS_DISABLE_HISTORY=1` (server) and/or rebuild with `VITE_DISABLE_HISTORY=1` (or set individual `=0` overrides) to roll back cleanly.

**Club Archive (`/archive`)** gives each browser a unified guest-session ledger of completed live tables and linked Game Night matches across all twelve games, showing per-game wins/shared wins/team wins/losses/draws, six live club achievements, and a clearly separated browser-local **Workshop & learning milestones** tracker (`opentaverns.learning.v1` in `localStorage`) that never alters competitive stats or `/learn/*` and `/practice/*` zero-storage guarantees. Live records stay scoped to the browser's `ot_session` cookie (90 days, up to 200 matches per owner across up to 500 owners; clearing cookies or switching devices starts a fresh ledger, with account sync remaining in 2.1). Players can export version-1 JSON or clear their own live records and Workshop marks inline; set `OPENTAVERNS_DISABLE_ARCHIVE=1` (server) and/or rebuild with `VITE_DISABLE_ARCHIVE=1` (or set `*_HISTORY=1`) to roll back cleanly.

Development references:
- [Product goal](GOAL.md)
- [Milestone roadmap](PLANS.md)
- [Development progress and validation](docs/development-progress.md)
- [Orchestration protocol](ORCHESTRATOR.md)
- [Retro design direction](docs/design-system.md)
- [New-game briefs](docs/new-games.md)

For local development in either Codex or Antigravity, follow [APPLY.md](APPLY.md) and select the corresponding strict model/effort profile in [ORCHESTRATOR.md](ORCHESTRATOR.md). Both tools resume the same roadmap and progress ledger. Completed verified changes are committed and pushed under the shared Git policy.

### Game Night replay & recap details

- **Replays (Mosaic, Night Transit, Starloom, Wildways, Clockwork Couriers):** Original human players can step through public post-match frames without exposing hidden routes, unrevealed bags/seeds, planning programs, or internal seat IDs.
- **Recaps (Blackout, Tidecall, Hearthlands, Saigon Grid, Werewolf):** Original players see public match outcomes, 1-based standings/scores, and game-appropriate public history (such as Blackout order/stability audits, Tidecall round forecasts/tricks, Hearthlands public awards/lodges, Saigon Grid holdings/public ledger, and Werewolf public ballots/eliminations) without leaking hidden hands, decks, notes, or private role actions.
- **Optional Hearthlands learning route:** Continues through the three-seat opening and first scripted production draw without creating live server rooms.

## Release direction: private 2.0, online 2.1

The current development target is a usable guest-first private product with all twelve games, learning modes, Game Night, local history/achievements and safe PWA behavior. Online accounts, cross-device history, hosted async, Web Push and public matchmaking remain the next release scope. See [the approved release split and implementation checklist](docs/release-scope.md). Follow [APPLY.md](APPLY.md) with the appropriate Codex or Antigravity profile.

## License

OpenTaverns source code is licensed under the [Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE) and [docs/web-asset-inventory.md](docs/web-asset-inventory.md) for bundled typeface OFL 1.1 notices and third-party dependency licenses.
