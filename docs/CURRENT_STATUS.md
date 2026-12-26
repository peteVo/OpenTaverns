# OpenTaverns v2.12–v2.14 local update — 2026-12-26

Horizons J, K, and L (`v2.12`–`v2.14`) are complete and locally verified on `opentaverns-2.0/implementation` (**`master` remains at `d02b0e1` / 25-game baseline until approved for merge**):

- **Thirty playable games:** Added **Chalice** (#26, 3–6p bluffing coasters, `45598e1`), **Scriptorium** (#27, 2–4p deck-builder, `202b620`), **Courtyard** (#28, 1–5p polyomino tile-packing, `cc849df`), **Beacon** (#29, 3–8p co-op simultaneous one-word clues with native EN/DE/VI/FR/ES word packs, `684ae52`), and **Compass** (#30, 3–6p exact-bid trick-taking with dealer hook, `684ae52`). Totals: **`30` games / `30` guided lessons / `29` solo practices / `23` offline `/couch` titles** with full lazy `en|de|vi|fr|es` rulebooks and 5-locale `#13–#30` boards.
- **`v2.12`–`v2.13` live friend-night UX, TV mode, playlists & Cipher packs:** `2.12.1` (`54476f3`: `presetsForGame`, `/preset`, `/pause`, `/seat-bot`, `/nudge`, `/react`, `.club-table-bar`), `2.12.2` (`d2264e7`: lazy public-only `TvDisplay` `?display=tv` and `npm run host` via `scripts/host-lan.mjs`), `2.13.1` (`18118ed`: Couch Mode 15 → 19 + ephemeral validated Cipher custom word packs), and `2.13.2` (`f7c43cf`: Game Night multi-game `playlist` + FR/ES parity for `#13–#25`).
- **Fresh 30-game verified totals:** `npm run lint -- --ignore-pattern '.test-data/**'`, `npm run typecheck`, **`116/116` Vitest files / `923/923` tests (`45.43s`)**, `npm run build` (`index-DS0Uc4rW.js` `364.13 kB` / **`114.15 kB` gzip**, `dist/index.js` **`935.0kb`**), **`6/6` production safeguards (`3.3s`)**, and **`19 passed / 1 intentional skip / 0 failures` (`32.3s`)** across 14 Playwright specs (`beacon`, `chalice`, `cipher-custom-words`, `compass`, `couch-mode`, `courtyard`, `design-revamp`, `game-night-playlist`, `lobby-flow`, `scriptorium`, `shelf-discoverability`, `shelf-learning`, `table-controls`, `tv-display`).
- **Remaining non-local gates (unchanged):** `2.0.1` physical phone/tablet/AT/human playtests/cold `data/` restore/Tailscale/Render, `v2.1.0`–`v2.1.4` OIDC/HTTPS/durable storage/VAPID/moderation, and `v3.0` traffic-driven PostgreSQL+Redis scaling remain explicitly deferred.

# OpenTaverns v2.10–v2.11 local update — 2026-12-25

Horizons H and I (`v2.10`–`v2.11`) are complete and locally verified on `opentaverns-2.0/implementation` (`master` remains at `d02b0e1` / 25-game baseline until approved for merge):

- **`v2.10` Friend-Night UX, Shelf & 5-Locale Parity:** `2.10.1` (`94c9a4c`: open QR + readable LAN URL + startup LAN print, seat kick, in-lobby/post-game game switch, live `Casual`/`Standard` bot difficulty, 5-locale `ClubLobby`/`InvitationCopy`), `2.10.2` (`1c62cf8`: 25-game shelf search, category chips, random picker, estimated playtimes on all 25 cards, compact `<= 480px` mobile cards), `2.10.3` (`7726d5e`: `isViewerTurn` tab-title + sticky turn banner + `playCue('turn')`, 1-line `playCue('click')` fallback for the 10 classic games, Couch Mode FR/ES, lazy Spanish rulebooks `rules-es.ts` at `7.06 kB` gzip with EN/DE/VI/FR/ES parity across all 25 games, `lanterns.css` waiting-card contrast polish).
- **`v2.11` `GameAdapter` Unification, Presets & Cross-Browser CI:** `2.11.1` (`c3e8d4b`: all 25 games unified under required `GameAdapter.apply`/`botStep`/`timeout`, `-137` net lines in `apps/server/src/index.ts`, `dist/index.js` `841.0kb`), `2.11.2` (5-locale `presetVersion = 1` presets for `#16–#25`, `OPENTAVERNS_BROWSER` in `playwright.config.ts`, `browser-cross-engine` `firefox`/`webkit` CI matrix).
- **Fresh verified totals:** `npm run lint -- --ignore-pattern '.test-data/**'`, `npm run typecheck`, **`108/108` Vitest files / `901/901` tests**, `npm run build` (`index-DGcd3WaU.js` `347.15 kB` / **`109.62 kB` gzip**, `dist/index.js` **`841.0kb`**), **`6/6` production safeguards (`3.4s`)**, and **`15 passed / 4 skipped / 0 failures`** across 8 core Playwright specs (`35.4s`), plus **`9/9`** `table` + `lanterns` and **`18 passed / 5 skipped / 0 failures`** across 6 legacy real-time multiplayer specs in `2.11.1`.
- **Remaining non-local gates (unchanged):** `2.0.1` owner/physical-device/AT/human-playtest/Tailscale/Render checks, `v2.1.0`–`v2.1.4` OIDC/HTTPS/durable-storage/VAPID/moderation services, and `v3.0` traffic-driven PostgreSQL+Redis scaling remain explicitly deferred.

# OpenTaverns 25-game & v2.8–v2.9 local update — 2026-12-24

All locally achievable milestones on the roadmap (`v2.4`–`v2.9`) are implemented, verified, and pushed on `opentaverns-2.0/implementation` (runtime HEAD `9d5a889`):

- **Twenty-five playable games:** Added **Railwright** (#21, 2–5p route/network builder, `dbd398d`), **Millbrook** (#22, 2–4p worker placement Euro with 8 unique blocking slots, `716e433`), **Marketbell** (#23, 2–6p simultaneous sealed market trading, `7436b6a`), **Ironbridge** (#24, 2p asymmetric Vanguard vs Sappers duel, `86dd791`), and **Lanterns** (#25, 2–5p co-op trick-taking missions with `CREW` team outcome, `9d5a889`) — all wired cleanly through `GameAdapter` with zero edits to `apps/server/src/index.ts` or `apps/web/src/main.tsx`. Totals: **`25` games / `25` guided lessons / `24` solo practices / `15` offline Couch Mode titles**.
- **`v2.8` craft, architecture & locales:** Completed `GameAdapter` dispatch & `StandardRenderer`, bumped `tidecall-scorecard-store` timeout to `15s`, expanded offline `/couch` from 4 → 15 titles (with dynamic seat clamping & privacy curtains), generalized `trio-recap-store.ts`, added in-table `RulesButton` + SVG emblems on #16–#20 + Game Night Series Awards, shipped lazy full French rulebooks (`rules-fr.ts`, all 25 games), and added **Spanish (`es` — Español)** as the 5th club shell locale.
- **Fresh 25-game verified totals:** `npm run lint -- --ignore-pattern '.test-data/**'`, `npm run typecheck`, **`107/107` Vitest files / `899/899` tests** (0 failures, 0 flakes), `npm run build` (`index-os-jUe0f.js` `338.11 kB` / **`106.83 kB` gzip**, `dist/index.js` **`842.3kb`**), **`6/6` production safeguards (`3.9s`)**, and **`36 passed / 4 skipped / 0 failures`** across 18 Playwright specs (`1.2m`).
- **Remaining non-local gates (explicitly deferred):** `2.0.1` (physical phone/tablet touch, Safari/Firefox/Edge, manual VoiceOver/TalkBack/NVDA, real PWA install/update lifecycle, human playtesting/balance, cold `data/` restore, optional Tailscale Serve, Render dashboard check, `master` merge approval), `v2.1.0`–`v2.1.4` (live OIDC provider + HTTPS origin, durable storage/backup SLA, signed-off erasure & moderation policies, VAPID Web Push keys, staffed moderation queue), and `v3.0` (traffic-driven PostgreSQL + Redis horizontal scaling, PITR backups, cross-browser Playwright CI matrix).

# OpenTaverns 20-game & v2.4–v2.7 local update — 2026-12-22

All locally achievable milestones on the roadmap (`v2.4`, `v2.5`, `v2.6`, and `v2.7`) are implemented, verified, pushed, and CI-green on `opentaverns-2.0/implementation` (HEAD `9bf0d40`, CI [`51176156589`](https://github.com/peteVo/OpenTaverns/actions/runs/51176156589)):

- **Twenty playable games:** Added **Watchtower** (#16, 1–4p pure co-op, `21a358b` / `b6dc7be`), **Ink & Ridge** (#17, 1–8p flip-and-write survey, `1f57d2b`), **Gilded Bid** (#18, 3–5p sealed unique-bid auction, `a11f56e`), **Crownlands** (#19, 2–5p deterministic area-majority command, `c67721b`), and **Telegraph** (#20, 2–6p 4×4 signal grid patterns, `9bf0d40`) — each with headless engine, 1,000-match bot simulation, EN/DE/VI UI & Rules, EN/DE/VI/FR genre, original SVG cover art, zero-storage guided lesson, `Casual`/`Standard` solo practice, and `1440px`/`320px` screenshot review (`20` lessons / `19` solo practices; entry JS **`103.90 kB` gzip**, `dist/index.js` **`799.0kb`**).
- **`v2.4`–`v2.5` platform & club polish:** Lazy rulebooks (`159.42 kB` → `100.08 kB` gzip), typed server/client `GameAdapter` registries, full EN/DE/VI rulebook parity, opt-in Archive Share/Consent UI, `TrioRecapStore`, `PracticeDifficultyBar` across all solo modes, muted-by-default Web Audio synth (`sound.ts`), `@media print` styling (`print.css`), offline zero-storage pass-and-play `/couch`, expanded `presetVersion = 1` presets, multi-table Game Night tournament pods (`party-tournament.ts`), and 4th club shell locale **`fr` (Français)**.
- **Fresh 20-game verified totals:** `npm run lint -- --ignore-pattern '.test-data/**'`, `npm run typecheck`, `102/102` Vitest files / `885/885` tests (`101/102` first pass under `--maxWorkers=2` + `tidecall-scorecard-store.test.ts` `3/3` rerun), `npm run build` (`index-DJ7fo_EY.js` `328.06 kB` / `103.90 kB` gzip, `dist/index.js` `799.0kb`), `6/6` production safeguards (`7.4s`), and **`26 passed / 4 skipped / 0 failures`** across 13 Playwright specs (`56.0s`).
- **Remaining non-local gates (explicitly deferred):** `2.0.1` (physical phone/tablet touch, Safari/Firefox/Edge, manual VoiceOver/TalkBack/NVDA, real PWA install/update lifecycle, human playtesting/balance, cold `data/` restore, optional Tailscale Serve, Render dashboard check, `master` merge approval), `v2.1.0`–`v2.1.4` (live OIDC provider + HTTPS origin, durable storage/backup SLA, signed-off erasure & moderation policies, VAPID Web Push keys, staffed moderation queue), and `v3.0` (traffic-driven PostgreSQL + Redis horizontal scaling, PITR backups, cross-browser Playwright CI matrix).

# OpenTaverns 15-game & v2.3 local update — 2026-12-21

All locally achievable milestones on the consolidated roadmap (`2.0.2`, `2.0.3` local, `v2.2.1`–`v2.2.3`, and `v2.3.1`–`v2.3.2`) are implemented and verified on `opentaverns-2.0/implementation`:

- **Fifteen playable games:** Shipped **Collector** (2–4p, `53fe96c`), **Labyrinth** (2–4p, `01259ce`), and **Deepvault** (2–5p, `b82dcec`) with headless packages, 1,000-match bot simulations each, EN/DE/VI UI & Rules, original SVG cover art, guided lessons, and Casual/Standard solo practice (`15` lessons / `14` solo practice modes; entry JS `159.42 kB` gzip).
- **2.0.2–2.0.3 & v2.3 local features:** Upgraded CI to `actions/checkout@v7` / `setup-node@v7` with Chromium `browser-smoke`, modularized `apps/server/src/index.ts`, expanded EN/DE/VI Cipher packs (`96` words/locale), added Casual/Standard solo bot tiers and explicit opt-in zero-storage-default Hearthlands tutorial resume, added Game Night multi-round series & rotating host (`e5185f2`), curated `presetVersion = 1` Werewolf & Night Transit presets, unanimous-consent shareable post-game recaps (`/replay/shared/:shareId`, `3d4fff5`), and the EN/DE/VI i18n registry/key-parity tests/template exporter.
- **Verified totals:** `93` Vitest files / `869` tests (`84.24s`), `6/6` production safeguards (`2.9s`), and `20 passed / 4 skipped / 0 failures` across the 10-spec Playwright suite (`40.1s`). Remaining owner/external gates (`2.0.1` physical devices/AT/human playtests/Tailscale Serve/cold `data/` restore/Render check, `v2.1.0`–`v2.1.4` real OIDC/HTTPS/durable hosting/VAPID push/staffed moderation, and `v3.0` traffic-driven PostgreSQL+Redis scaling) are honestly deferred and unfabricated.

# OpenTaverns 2.0 local release candidate — 2026-12-20

The [OpenTaverns 2.0 release split](release-scope.md) (L01–L08) is locally implemented and verified on `opentaverns-2.0/implementation` (exact verified runtime [`3469d23`](https://github.com/peteVo/OpenTaverns/commit/3469d23f911152c414c76c574ece5a18500debde), L08 docs [`4e6114f`](https://github.com/peteVo/OpenTaverns/commit/4e6114f809dd59a8fd772530d7e2c8035a4b5aeb), Node 22 GitHub Actions CI [`50316811338`](https://github.com/peteVo/OpenTaverns/actions/runs/50316811338)).

- **Guest-first private product (default-enabled):** Twelve multiplayer games (including Cipher and Guildforge), 12 interactive starter lessons and 11 solo practice modes (with localized EN/DE/VI explanation for Werewolf), loopback/private-LAN Game Night with `0o600` key persistence, 12 role-limited Game Night post-match reviews/recaps, unified `/archive` local history/stats/achievements (`ot_session` HMAC ledger + isolated browser-only Workshop milestones), Daylight/After Hours retro styling in EN/DE/VI with same-origin bundled fonts, static `/` offline fallback (`Web Push` off), and documented runtime/build rollback flags.
- **Verification & release-prep baseline:** `npm run lint`, `npm run typecheck`, `npm run check:e2e-runner`, `85` Vitest files / `850` unit & integration tests, `223 passed / 66 intentional skips / 0 failures` across all `102` Playwright specs (`npm run check:release-browser`), `6/6` production safeguards, server + client/server rollbacks, `npm audit --omit=dev` & `npm audit` (`0` vulnerabilities), SPDX runtime license inventory (`10` MIT/ISC packages), top-level Apache-2.0 [LICENSE](../LICENSE) & [NOTICE](../NOTICE), and committed `vitest` (`^5.1.2`).
- **Owner promotion & remaining real-world gates:** Owner approved Apache-2.0 licensing, committing `vitest` (`^5.1.2`), and fast-forwarding `master` (`v2.0.0`). Physical phone/tablet & cross-browser QA, manual assistive-technology speech pass, real human play/balance, owner-controlled Tailscale Serve & cold backup/restore walkthrough, external Render auto-deploy confirmation (`render.yaml`), and OpenTaverns 2.1 online account/async/push/matchmaking services remain separate checks. See [release checkpoint](release-checkpoint.md), [remaining execution checklist](roadmap-execution.md), and [development ledger](development-progress.md).

The earlier December 10 and historical checkpoints below are preserved as baseline evidence.

# OpenTaverns 2.0 baseline — 2026-12-10

The 2.0 implementation branch starts from the synchronized ten-game platform. The [development ledger](development-progress.md) records current implementation scope, browser captures, test results and milestone status. The roadmap adds Cipher and Guildforge and retains all ten existing games.

The verified reliability milestone adds recovery from an interrupted initial room request, corrects Werewolf deadline selection, and shares the ten-game catalogue between the collection and server. The cumulative run passed 502 engine and integration tests, 77 development-mode browser tests, and five production-only browser tests.

The retro shell brings illustrated covers, group-size filtering, distinct Host and Join actions, and a shared lobby for all ten games. The lobby displays occupancy, spectator and host status, game setup, invitation controls and reconnect feedback. The catalogue, lobby and Rules sheet share Daylight and After Hours. English, German and Vietnamese controls carry between entry and lobby. See the [design system](design-system.md#shared-club-surfaces) for the documented palette and the [development ledger](development-progress.md) for verification.

# Ten-game synchronization update — 2026-11-22

The three new games are checkpointed and synchronized with upstream’s nonplaying-host feature. All ten games retain their player boundaries and private/public projections; new renderers support the host capability without adding a host player. Shutdown now pauses outstanding bot/timer work before closing sockets. Post-merge validation passed 502 unit/integration tests, typecheck, lint and build, with targeted real-browser checks. See the [synchronization/publication record](integration-publish-validation.md) for exact commands, outcomes and retained captures. Earlier per-game reports below are historical; their uncommitted-work statements describe that earlier stage.

# Night Transit implementation update — 2026-11-22

Night Transit is integrated as the tenth game, preserving the existing local Clockwork Couriers and Starloom implementations and the seven earlier engines. One Shadow faces five agents controlled by a cooperative Detective team. The original 100-station city, tickets, atomic Double Moves, Veil clues, scheduled sightings, public-knowledge deduction, secure role projections, team notes, bots and post-game pursuit replay are implemented. See the [engine guide](night-transit-engine.md), [release validation](night-transit-release-validation.md), [simulation data](night-transit-simulation.json) and [independent design review](night-transit-design-review.md) for verified results and limits. Verified locally: 501 unit/integration tests, 1,000 reproduced simulations, typecheck/lint/build, 6 production security cases, and all 70 exercised development browser cases across the full run and a fixture-correction rerun. The full browser command had one setup race; see the release record for the exact non-green command result. These are local results; no deployment was performed.

The earlier dated evidence below is preserved as history.

# Starloom implementation update — 2026-11-20

Starloom is integrated as the ninth game, preserving the existing local Clockwork implementation and the previous seven games. It implements competitive dice drafting, six-round observatory engines, all16 instruments, bounded two-stage linked effects, all9 Discovery definitions, scoring, bots and existing multiplayer/table lifecycle. See the [engine guide](starloom-engine.md), [release validation](starloom-release-validation.md), [simulation data](starloom-simulation.json) and [independent design review](starloom-design-review.md). These are local results; no deployment was performed.

The earlier dated release evidence below is preserved as history.

# Clockwork Couriers integration — 2026-11-06

The collection now registers eight games. Clockwork Couriers adds a separate headless package and lazy renderer while retaining the seven released engines and shared table/session/Rules boundaries. Its deterministic simultaneous movement, private programs, eight-round delivery economy, bots, simulations, localized UI and original SVG city are implemented. Validation commands, measured results and remaining hardware/playtest limits are recorded in [the Clockwork release record](clockwork-couriers-release-validation.md).

The previous seven-game release evidence below remains historical evidence for that release.

# Current status

**Evidence checked:** 2026-11-09. All seven games remain implemented. The latest local change adds a dedicated nonplaying host across the platform, based on `b5b896b`. These are local validation results, not evidence of remote deployment.

## Implemented

- Seven registered games: Hearthlands, Saigon Grid, Blackout, Tidecall, Werewolf, Mosaic and Wildways. Each game keeps its own headless rules package and renderer, integrated through the shared table, server and Rules UI.
- Wildways provides a shared seeded landscape, public three-tile market, habitat and route networks, Survey Marker influence, public Milestones, previews, bots and simulations. See [Wildways rules and engine](wildways-engine.md).
- The platform provides the shared browser client and authoritative HTTP/WebSocket server, cookie-backed seats, spectators, table codes/invites/QR, action validation, viewer projections, retry protection, reconnect, bot takeover, rematches, and atomic local table snapshots. Runtime rooms remain single-process; see [architecture](ARCHITECTURE.md) and [table storage](table-storage.md).

## Latest release: nonplaying hosts

- Creation now offers **Host only — don’t play** across all seven games. Management ownership is separate from a player seat; the host receives public spectator data and retains ownership through disconnect and restart. Existing seated hosts keep their behavior.
- Final checks passed: 347 unit tests, typecheck, lint/build, 52 development browser checks (3 intentional skips), 6 production checks (1 development-only skip), 3 final Blackout scenario checks, and 2,400 complete simulations across every allowed player count and both Werewolf rulesets.
- Long bot-only games continue beyond 100 actions. Browser startup no longer creates a temporary false Away seat while settling viewer identity. Blackout's spectator role-reveal text now describes player activity without implying the spectator has a role.
- See [host-only behavior, test matrix and evidence limits](host-only-validation.md). Physical-device, assistive-technology and human balance checks remain unverified.

## Wildways release evidence

- `npm test` passed 346/346 tests, including 75 Wildways tests. Typecheck, lint and production build passed, including a final lint check after the map/icon refinements.
- The clean full development Edge suite passed 46 checks with 3 intentional skips in 7.4 minutes. It covered the seven-game browser regression suite and Wildways' actual 60-second timeout, atomic fallback and one-time disconnect grace.
- Production security checks passed (2), and Wildways production-mode checks passed (2). The post-final-map/icon targeted UI and multiplayer run passed all 5 checks in 23.9 seconds.
- The 2026-10-21 [Wildways simulation report](WILDWAYS_SIMULATION.md) records 1,000 complete bot matches, 250 each at 2–5 players using seeds 1–250, with zero invalid actions, deadlocks or invariant violations. Results are bot evidence, not a human balance claim.
- Desktop and mobile captures are linked from the [README](../README.md#opentaverns). The [Wildways design review](wildways-design-review.md) and [release validation record](wildways-release-validation.md) describe the visual and browser evidence. Physical devices, assistive-technology certification and human playtesting remain unverified.

## Existing limits

- Runtime rooms and WebSocket connections belong to one server process. Do not run multiple instances against one data directory or scale horizontally without shared storage and coordinated room actions.
- Saved state is private and disk-backed. Ephemeral hosting storage loses it; backups are operator-managed. Human seats need their existing browser cookies to reclaim them.
- Bots are QA and seat-filling heuristics, not substitutes for human playtests or evidence of human balance.
- Browser evidence uses Edge on Windows at browser-sized viewports. Physical phones/tablets, assistive-technology certification and human testing are not established by the recorded checks.
- Cross-computer clean installation and deployment were not exercised in this release work. E2E currently pins the Microsoft Edge channel.

## Remaining checks

1. Verify map navigation, touch targets, focus and Rules behavior on physical phones and tablets.
2. Complete assistive-technology evaluation and human Wildways matches across 2–5 players; track playtime, Milestone frequency and strategy variety before changing balance.
3. Exercise a clean install on a second computer and verify the deployment uses a persistent disk and one server instance.

## Starting a new Codex session

Read `AGENTS.md`, `README.md`, this file, `docs/DECISIONS.md` and `docs/ARCHITECTURE.md`. Then inspect `git status --short --branch`, recent commits, and the relevant game/server/client files. Treat release reports as dated evidence, not proof that today's checkout has just passed those commands.
