# OpenTaverns 2.0 development progress

## 2026-12-10 · Linux baseline

- The clean starting branch was `night-transit/implementation` at `29b6dd0d502cdc15f5f93b4dff153aff8e083ad3`, tracking the same commit at `origin/night-transit/implementation`. `git fetch origin` advanced `origin/master` to `55959ac6def84af3d1290f19e34986a6e615dc38`. `git pull --ff-only` confirmed the tracked branch was current. `git merge --ff-only origin/master` incorporated the roadmap. The 2.0 work uses `opentaverns-2.0/implementation`, branched from that verified commit, to keep release work separate from the Night Transit branch. GitHub returned zero check runs for the baseline commit. No workflow files or persistent disk declaration are checked in.
- The root agent owns integration, acceptance and publishing. The runtime advertises `gpt-6-luna` as Luna. Independent baseline inventory and reliability reviews were launched with that explicit model override. Delegates have read-only scopes. The session has no separate readout of the root model or reasoning setting.
- Impeccable 4.13.2 loaded the context from `apps/web`, the sole UI workspace. The approved visual direction is in [the design system](design-system.md). The existing [product record](../PRODUCT.md) and [design record](../DESIGN.md) describe the incumbent product. Cipher and Guildforge use [the new game briefs](new-games.md).

## Milestones

| ID | Status | Prerequisites | Scope and next action |
| --- | --- | --- | --- |
| M00 | Verified | — | Ten-game baseline at `55959ac` inventoried. Unit/integration, build, lint, visual baseline, and development and production browser checks recorded below. Published at `12ec22e76cfacb4b9eb4f9d495278123f48d15ac`. |
| M01 | Active | M00 | Integrate the verified reconnect fix, review shared metadata and retry contracts, and run the cross-game gates. |
| M02 | Pending | M00–01 | Implement the Retro Board Game Club catalogue, Host and Join flows, shared shell, and After Hours. |
| M03 | Pending | M02 | Rework all ten game surfaces and review real desktop and narrow gameplay states. |
| M04 | Pending | M01–03 | Add playable engine-backed tutorials and supported guest practice. |
| M05 | Pending | M01–02 | Persist Game Night parties, votes, invitations, room transitions, and results. |
| M06 | Pending | M01–04 | Implement Cipher. Coordinate its replay evidence with M09. |
| M07 | Pending | M01–04 | Implement Guildforge. Coordinate its replay evidence with M09. |
| M08 | Pending | M01–02 | Add optional club identity, guest linking, profiles, and friends. |
| M09 | Pending | M01, M08 | Record authorized history, statistics, achievements, and interactive replays. |
| M10 | Pending | M02, M08 for account-specific features | Add PWA installability, a safe offline shell, and opt-in notifications. |
| M11 | Pending | M01, M08–10 | Add durable asynchronous play for compatible games. |
| M12 | Pending | M05, M08, M11 for asynchronous queues | Add opt-in matchmaking with operational moderation and privacy controls. |
| M13 | Pending | M00–12 | Verify the full release, simulations, regressions, accessibility, and rollout evidence. |

## M00 implementation inventory

All ten games have a workspace engine and engine tests, a server create/start and action dispatch, a browser renderer, structured Rules content, and at least one browser spec covering the title. Player ranges come from the authoritative server. These code facts establish implementation status. Match completion and other acceptance claims depend on the command and browser evidence below. [Server](../apps/server/src/index.ts) · [Client shell](../apps/web/src/main.tsx) · [Rules](../apps/web/src/Rules.tsx) · [E2E specs](../tests/e2e)

| Implemented title | Players | Engine guide |
| --- | ---: | --- |
| Hearthlands | 3–6 | [Engine](hearthlands-engine.md) |
| Saigon Grid | 2–6 | [Engine](saigon-grid-engine.md) |
| Blackout | 5–10 | [Engine](blackout-engine.md) |
| Tidecall | 3–6 | [Engine](tidecall-engine.md) |
| Werewolf | 8–18 | [Engine](werewolf-engine.md) |
| Mosaic | 2–4 | [Engine](mosaic-engine.md) |
| Wildways | 2–5 | [Engine](wildways-engine.md) |
| Clockwork Couriers | 2–5 | [Engine](clockwork-couriers-engine.md) |
| Starloom | 2–5 | [Engine](starloom-engine.md) |
| Night Transit | 2–6 | [Engine](night-transit-engine.md) |

Cipher and Guildforge currently have briefs only. Collector, Labyrinth and Deepvault have no registered engine or playable route and remain deferred.

- **Entry and identity.** Home uses a guest display name and game selection for hosting, a room code or `/t/<code>` for private invitations, and `/manage` for separate server host administration. Ordinary hosts occupy a seat. Optional host-only owners are spectators with table-management authority outside the roster. Seat ownership is bound to the browser's HTTP-only, 90-day guest cookie. There is no account, friend directory, cross-device identity or durable party.
- **Transport and persistence.** The single Node process owns the room and WebSocket lifecycle. Clients receive the transport's public seat metadata plus that viewer's game projection. Each committed table state is saved as a versioned atomic JSON snapshot. The single-writer disk lock and process-local connection/deadline state set today's scaling limit. The Render Blueprint declares one Node service with `/health`. Production persistence needs an operator-provisioned mounted disk and backups. As a price reference, one $7/month service and a 1 GB disk at $0.25/GB per month total $7.25/month before usage charges and tax. Render's free web service does not support persistent disks. Actual billing, deployment configuration, backup policies and capacity remain unverified. [Architecture](ARCHITECTURE.md) · [Table storage](table-storage.md) · [Blueprint](../render.yaml) · [Render pricing](https://render.com/pricing) · [Render free tier](https://render.com/docs/free)
- **History and privacy.** Engines retain their own action/history data and some games reveal a truth timeline after completion. There is no cross-game replay event protocol or archive UI. Normal client access is through scoped projections. Development scenarios and debug state are separate from production routes. The existing browser suites exercise private views, independent clients, reconnect, Away takeover and retry behavior across multiple titles, including host and spectator coverage for all ten games.
- **Moderation and operations.** Play is invitation-based. The server host can remove a room and its snapshot. The route and dependency inventory shows no public queue, user reports, blocking, retention policy automation, or third-party analytics. Logs are operational plus opt-in development action metadata. The web manifest exists. The platform has no service worker, offline tutorials, subscription route or return-to-turn queue. The client queues unsent actions in tab memory during a disconnect. [Network protocol](network-protocol.md) · [Security notes](security.md) · [Web manifest](../apps/web/public/manifest.webmanifest)
- **Design and accessibility.** The collection and shared entry are English, while Rules and multiple game renderers already provide EN/DE/VI. Existing browser specs include keyboard submission, focus return, touch/landscape, Rules contrast, localized narrow screens, reduced motion and clipboard fallback. Physical devices and screen readers require separate review. The collection currently offers direct Rules access and stylized thumbnails, with play time and group-size filtering still absent. The joined-table guest form, shared controls and game-specific themes need inspection in the corresponding redesign milestones. [Home](../apps/web/src/Home.tsx) · [Accessibility specs](../tests/e2e/design-accessibility.spec.ts)

### Baseline commands

Installed Node v26.13.1, npm 11.20.0, Playwright 1.63.0 and Vitest 3.2.7. Existing workspace dependencies were used. A clean `npm ci` was outside this baseline run.

| Command | Result |
| --- | --- |
| `npm test` with `TMPDIR` in `.test-data` | 502 passed in 12 files, including all ten engines, the table store, and restart/retry integration. |
| `npm run lint` | Passed. |
| `npm run build` via `npm run test:e2e -- --development` | Typecheck, web build and server build passed. Vite reported 131.10 kB gzip for the entry JS and 10.36 kB gzip for the entry CSS. Individual game chunks load on demand. |
| `npm run test:e2e -- --development` | 75 passed, 6 skipped in 16.8 minutes using headless Chromium 156 and workspace scratch space. Five skips are production-mode checks run separately. The sixth is the opt-in legacy visual capture. This baseline includes 42 fresh ten-game captures separately. |
| `node node_modules/playwright/cli.js test -c .test-data/production.config.ts --grep production --reporter=line` | All five named production-mode checks passed on a separate local test server with the same build. The local wrapper used port 3104 to avoid interfering with the development suite. |
| `node node_modules/playwright/cli.js test -c .test-data/production.config.ts --grep 'host-only creator controls all ten\|home Rules keep readable\|phone touch supports\|entry supports keyboard' --reporter=line` | Four production-build browser smoke checks passed in 23.7 seconds, including actual lobby and gameplay starts for all ten games, touch join, keyboard entry and Rules. |
| `node scripts/simulate.mjs --game <id> --games 1 --seed 20` | One completed bot smoke match for every registered title. The CLI used each game's default player count. This sample establishes that the command runs a whole match and does not establish balance. |

The host `/tmp` user quota prevented the default shell sandbox from initializing and caused the first Vitest and Playwright attempts to error before collecting tests. Workspace scratch storage restored Vitest. Edge is absent on this machine. System Chromium failed to launch with the initial long scratch path because of its Unix socket limit. The rerun uses the installed Playwright headless Chromium executable explicitly and a shorter path. Only isolated `.test-data` stores were used for this work.

### Visual baseline and redesign priorities

Captured 42 full-page images from the built client on a production-mode test server: Home and each game's filled lobby and first active view, each at 1440 × 1000 and 390 × 844. The automated document-width check found zero horizontal overflow across the 42 captures. The Home images and desktop/mobile game contact sheets were inspected visually. Local evidence is under `.test-data/retro-baseline/` (`home-{1440,390}.png`, `<game>-lobby-{1440,390}.png`, `<game>-active-{1440,390}.png`, and the three contact sheets). These disposable local captures include generated test invitation details and stay out of Git.

- **M02:** At 390 px, Join starts below the initial viewport, and reaching the shelf requires scrolling past both the welcome copy and the combined entry form. Bring Host and Join up, reduce duplicated introductions and adopt illustrated covers with fit and runtime metadata. Preserve direct Rules access and link-based guest joining.
- **M02–03:** Lobby rosters, invite and QR placement, and Start controls appear in different orders across titles. Keep room controls findable in narrow layouts, including tall rosters like Werewolf's, where the order matters most. Preserve dedicated host-only behavior and private role prompts.
- **M03:** Large surfaces already have useful game-specific composition at desktop width. Starloom's dense active view becomes a long single column on a phone. Inspect access to current choices and details in later phases at 320 and 360 px, especially for dense boards and long translated text. The initial snapshots establish the baseline for this work. They do not establish midgame, results, game usability, or physical-device accessibility.

## M00 publication

Verified `origin/opentaverns-2.0/implementation` at `12ec22e76cfacb4b9eb4f9d495278123f48d15ac` with `git ls-remote`. GitHub returned zero check runs and zero commit statuses. GitHub rejected the first push due to email privacy. The unpublished commit was recreated with the public no-reply address and the same tree. The subsequent ordinary push succeeded.

## M01 reliability

- **Reconnect recovery:** A seated guest opening their existing table could get stuck on the invitation form if the first room GET lost connectivity after the page loaded. The browser now retries network and server errors with exponential backoff. Coming online or returning to the tab can resume a scheduled attempt immediately. Client errors such as a guest opening a new invitation still show the join form. [Client](../apps/web/src/main.tsx) · [Browser regression](../tests/e2e/reconnect-recovery.spec.ts) · [Protocol](network-protocol.md)
- **Candidate checked in isolation:** The reconnect regression failed against the unchanged production build. An isolated build of the candidate passed that regression and six existing browser checks for invite joining, browser history, all ten host-only lobbies, host register deletion, refresh, and host transfer. The integration branch kept its original application source through the complete M00 run. The temporary checkout and scripts are retained in the ignored `node_modules/.cache/opentaverns-2-audit.PIDoBG/` directory.
- **Integrated reconnect checks:** `npm run test:e2e -- --grep 'lost initial room\|phone touch supports\|entry supports keyboard\|host privilege transfers\|three friends start\|host-only creator controls all ten\|host register' --reporter=line` passed typecheck, both builds and seven production browser checks in 28.7 seconds of browser time. Entry JS was 131.30 kB gzip and CSS was 10.36 kB gzip. `npm run lint -- --ignore-pattern '.test-data/**'` and `git diff --check` passed. Plain lint had visited generated Playwright transforms from the quota workaround. `npm test` passed all 502 tests when run after the browser suite exited. The overlapping run recorded one existing Clockwork test at 5096 ms against its 5000 ms limit. The isolated rerun completed the same 2,000-snapshot test in 3521 ms.
- **Reconnect publication:** Verified `26ab7c7950201310b9e9bf0a79d49afa3e601105` as the GitHub implementation tip after the push. GitHub returned zero check runs and zero commit statuses.
- **Long-running tables:** The Luna audit found that accepted action IDs accumulate across rematches and are rewritten on every snapshot. Existing clients can retry an old accepted ID and get a duplicate acknowledgment across a rematch. Any future storage bound needs a deliberate retry protocol decision and measured evidence. Keep that behavior for the initial recovery fix.
- **Performance budgets:** Keep the built entry JS at or below 145 kB gzip and the entry CSS at or below 12 kB gzip. In the baseline lab, seven fresh Chromium 156 contexts at 390 × 844, touch emulation and 4× CPU slowdown measured a median 565 ms from navigation to the visible Create control (525–645 ms) and median 40 ms from the catalogue tap handler to a second animation frame (33–45 ms). Use median budgets of 750 ms for startup and 65 ms for selection in the same loopback lab. Physical phones and real networks require separate measurements.
- **Metadata audit:** All ten player ranges match between the server, catalogue and engine entry points. The existing IDs, limits and pacing-choice flags are repeated across server, Home, Rules and simulation entry points. A small shared catalogue should leave matching rules and transport dispatch in their existing packages. The existing Home Rules contrast sweep covers seven games. Extend it to include Clockwork Couriers, Starloom and Night Transit with the catalogue work.
- **Werewolf pacing:** A host-only table created with nested `werewolfSettings.pacing` set to `FAST` and no top-level pace started `ROLE_REVEAL` with a 180-second deadline. The server now reads the active match's pace for ordinary phase deadlines. The new assertion for a 30-second Fast reveal failed before the fix and passed afterward. `npm run test:e2e -- --development werewolf-multiplayer.spec.ts --reporter=line` passed typecheck, both builds and three browser cases including an eighteen-seat match, with one production-only skip. `npm test -- packages/werewolf/src/engine.test.ts apps/server/src/persistence.test.ts` passed 76 tests. `npm run lint -- --ignore-pattern '.test-data/**'` and `git diff --check` passed. [Engine guide](werewolf-engine.md) · [Regression test](../tests/e2e/werewolf-multiplayer.spec.ts)
- **Werewolf publication:** Verified `404ed9af219fbda4bcee944a88853b5aaf7066d8` as the GitHub implementation tip after the push. GitHub returned zero check runs and zero commit statuses.
- **Shared catalogue:** The web entry, authoritative room limits and capabilities, Rules game type, and simulation CLI now read one metadata-only workspace. Game engines and their transport dispatch retain their own setup and phase logic. `npm install --offline --ignore-scripts --no-audit --no-fund` linked the new workspace and updated only its entries and the two app dependency lists in the lockfile. `npm run test:e2e -- --grep 'home Rules keep readable\|host-only creator controls all ten\|lost initial room' --reporter=line` passed typecheck, both builds and three browser checks in 25.1 seconds. Coverage includes Rules contrast and focus from both collection entry points at 1440 and 390 px, plus player range labels, pacing control visibility, host-only game starts and capacity limits for all ten games. Inspected both rendered home widths. Entry JS was 131.49 kB gzip and CSS was 10.36 kB gzip. One `node scripts/simulate.mjs --game <id> --games 1 --seed 20` run completed for each of the ten IDs. Lint with the generated test directory excluded and `git diff --check` passed. The full cumulative M01 browser run still needs to finish before milestone verification. [Catalogue](../packages/game-catalog/src/games.json)
- **Cumulative unit and lab checks:** `npm test` passed all 502 tests across 12 files in 31.6 seconds without a browser workload. Repeating the seven-run phone lab with the new production build measured median startup of 430 ms (378–498 ms) and median selection of 29 ms (28–37 ms). The measurements and entry bundles were within the budgets above. The lab results vary with machine load.
