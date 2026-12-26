# OpenTaverns — Long-Term Development Plan

Updated December 26, 2026. **`opentaverns-2.0/implementation`** has completed **`v2.0.0`–`v2.11.2`** locally (HEAD `4bfc08a`, CI [`51913548658`](https://github.com/peteVo/OpenTaverns/actions/runs/51913548658) all 4 jobs `success`: `verify`, `browser-smoke`, `browser-cross-engine (firefox)`, `browser-cross-engine (webkit)`; **`master`** remains at `d02b0e1` / 25-game baseline until approved for merge). Historical logs live in [development-progress.md](docs/development-progress.md), release evidence in [release-checkpoint.md](docs/release-checkpoint.md), and the 2.0/2.1 split contract in [release-scope.md](docs/release-scope.md). Active execution order is tracked in [docs/roadmap-execution.md](docs/roadmap-execution.md).

## Completed & locally verified baseline (`v2.0.0` → `v2.11.2`)

- **Core platform & security (`v2.0.0`, `2.0.2`, `2.0.3`):** Authoritative single-process server (`c5612c2`), guest-first Daylight/After Hours retro shell, Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`, modular routes/schemas (`5d0cae6`), Chromium `browser-smoke`, 96-word EN/DE/VI Cipher packs, and `Casual`/`Standard` solo bots (`5dd913f`).
- **25-game catalogue (`v2.2`, `v2.6`, `v2.7`, `v2.9`):** 12 launch titles + **Collector**, **Labyrinth**, **Deepvault** + **Watchtower**, **Ink & Ridge**, **Gilded Bid**, **Crownlands**, **Telegraph** + **Railwright**, **Millbrook**, **Marketbell**, **Ironbridge**, **Lanterns** — all with headless engines, 1,000-match bot simulations, SVG covers, guided lessons (`25`), and solo practices (`24`).
- **Architecture, social depth & 5-locale parity (`v2.3`–`v2.5`, `v2.8`, `v2.10`–`v2.11`):**
  - Unified all 25 games under required `GameAdapter.apply`/`botStep`/`timeout` (`c3e8d4b`, `dist/index.js` `841.0kb`); lazy rulebooks (`en|de|vi|fr|es`, entry JS **`109.62 kB` gzip**).
  - Offline pass-and-play `/couch` (**15** games), muted-by-default Web Audio (`sound.ts`), `@media print`, Game Night series/tournament pods, unanimous-consent shared replays (`/replay/shared/:shareId`), `/archive` + `TrioRecapStore`.
  - Friend-night lobby (`94c9a4c`: open QR + LAN URL + startup print, seat kick, in-lobby/post-game switch, live bot difficulty), 25-game shelf discoverability (`1c62cf8`), mobile turn alerts & classic click cues (`7726d5e`), 5-locale presets for `#16–#25`, and Firefox/WebKit CI matrix (`4bfc08a`).
- **Latest verified baseline (`4bfc08a`):** **`108/108`** Vitest files / **`901/901`** tests, **`6/6`** production safeguards, **`15 passed / 4 skipped / 0 failures`** across 8 core Playwright specs, **`18 passed / 5 skipped / 0 failures`** across 6 legacy multiplayer specs, and CI [`51913548658`](https://github.com/peteVo/OpenTaverns/actions/runs/51913548658) green.

---

## Immediate owner gate — `2.0.1` & `master` promotion

- **Fast-forward `master`:** Promote `opentaverns-2.0/implementation` to `master` when approved by the owner.
- **Real-world walkthrough (`2.0.1`):** Physical phone/tablet touch, Safari/Firefox/Edge, manual VoiceOver/TalkBack/NVDA speech, real PWA install/update lifecycle, human playtesting/balance, cold `data/` restore, optional Tailscale Serve, and Render auto-deploy check ([release-checkpoint.md](docs/release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough)).

---

## Horizon J — `v2.12`: Live Friend-Night UX, Presets, TV Screen Mode & LAN Helper

| Slice | Focus | Deliverables & exit bar |
|---|---|---|
| **2.12.1** · Live Presets, Host Controls & Reactions | Instant variants & real-world interruption controls | `presetsForGame(gameId)` + `POST /api/tables/:code/preset` + shared preset pill bar in `ClubLobby`; host `POST /pause` (preserves remaining deadline, blocks actions), `POST /seat-bot` (on-demand bot swap + reclaim), rate-limited `POST /nudge`, and zero-moderation `POST /react` enum chips (`thinking`, `nice`, `ready`, `gg`). |
| **2.12.2** · TV Display Mode & `npm run host` | Living-room screen & effortless LAN startup | Lazy `TvDisplay` (`?display=tv` / host-only & spectator toggle) showing strictly public state, oversized turn spotlight, standings, reactions, pause badge, and corner QR; `scripts/host-lan.mjs` (`npm run host`) detecting LAN/Tailscale IPs, checking read-only `ufw` status, building if needed, and launching cleanly. |

---

## Horizon K — `v2.13`: Expanded Couch Mode, Custom Cipher Packs, Playlists & 5-Locale Boards

| Slice | Focus | Deliverables & exit bar |
|---|---|---|
| **2.13.1** · Couch Mode (`15` → `19`) & Custom Cipher Packs | More offline games & friend-group word lists | Add **Lanterns**, **Wildways**, **Tidecall**, and **Saigon Grid** to `/couch`; add ephemeral validated `customWords` (25–200 unique folded words) to Cipher engine, server setup, and host lobby UI. |
| **2.13.2** · Multi-Game Night Playlists & 5-Locale Boards | Multi-game evenings & FR/ES in-table parity | Optional backward-compatible `playlist` in Game Night series (`party-store.ts`, `party-http.ts`, `GameNight.tsx`); add `fr`/`es` board translations across `#13–#25` `StandardRenderer` modules with key-parity Vitest check. |

---

## Horizon L — `v2.14`: Five Genre-Completing Original Games (`25` → `30`)

Every game `#26–#30` ships with headless engine, strict per-viewer projection, `Casual`/`Standard` bot, 1,000-match simulation, 5-locale UI & Rules (`en|de|vi|fr|es`), SVG cover, 5-locale presets, zero-storage lesson & solo practice (except pure social where noted — all 5 support solo practice!), Playwright E2E + `1440px`/`320px` screenshot review, and entry JS kept `< 125 kB` gzip.

| Slice | Game | Players / Time | Genre & core mechanic |
|---|---|---|---|
| **2.14.1** | **Chalice** (#26) | 3–6p · ~10 min | Quick bluffing coaster stack & bid duel (Rose/Skull coasters, blind flip reveal, first to 2 points). + Couch Mode (`20`). |
| **2.14.2** | **Scriptorium** (#27) | 2–4p · ~25 min | Deck-building engine (starter Ink/Parchment deck, 6-card guild market, Gilded Folio/Masterwork VP race). + Couch Mode (`21`). |
| **2.14.3** | **Courtyard** (#28) | 1–5p · ~15 min | Polyomino spatial tile-packing (`6×6` courtyard, circular 12-tile ring, rotate & place blossoms/fountains/stone). + Couch Mode (`22`). |
| **2.14.4** | **Beacon** (#29) | 3–8p · ~10 min | Co-op simultaneous one-word clue party game (5-locale word decks, duplicate-clue cancellation, `CREW` score >= 6/8). |
| **2.14.5** | **Compass** (#30) | 3–6p · ~20 min | Competitive exact-bid trick-taking (52-card deck, 5 escalating rounds 2–6 cards, trump suit, dealer hook). + Couch Mode (`23`). |
| **2.14.6** | **Final verification** | — | Full lint/typecheck/Vitest/build/E2E/CI pass + doc reconciliation (**30 games / 30 lessons / 29 solo practices / 23 Couch Mode titles**). |

---

## Horizon D — `v2.1`: Online club platform *(owner/infrastructure-gated)*

Guest play stays permanently first-class. Existing unmounted, unit-tested foundations live in `apps/server/src/` (`club-*`, `async-*`, `matchmaking-*`, `party-inbox*`). Requires approved OIDC provider, production HTTPS origin, durable storage/backup SLA, signed-off erasure & moderation policies, and VAPID keys.

- **v2.1.0 (`M08`):** OIDC accounts, profiles, friends, session revocation, export/erasure.
- **v2.1.1 (`M09 online`):** Consented cross-device Archive linking & migration.
- **v2.1.2 (`M11 + M10 online`):** Durable restart-safe async matches & opt-in VAPID Web Push.
- **v2.1.3 (`M12`):** Friends/club queues, opt-in public matchmaking & moderation queue.
- **v2.1.4 (`M13 online`):** Two-device OIDC/push/async/backup/security production audit.

## Horizon E — `v3.0`: Horizontal scale & operations *(traffic-driven)*

Triggered only when real load exceeds single-writer `data/` JSON snapshots: PostgreSQL + Redis pub/sub behind existing store interfaces, encrypted PITR backups, and privacy-safe operational metrics.

## Standing quality bar
- Server owns authoritative state and filters all hidden info server-side across snapshots, logs, bots, replays, and TV mode.
- Keep guest play working, bundle lean (`< 125 kB` gzip entry JS), dependencies minimal, and CI green on Chromium/Firefox/WebKit.
- Commit, push, and verify CI after each completed slice per [ORCHESTRATOR.md](ORCHESTRATOR.md).
