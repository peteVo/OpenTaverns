# OpenTaverns — Long-Term Development Plan

Updated December 22, 2026. Branch `opentaverns-2.0/implementation` is at **`3df8038`** (`15` playable games, `15` guided lessons, `14` solo practice modes, `v2.0.0`–`v2.3.2` locally verified, GitHub Actions CI [`50771125120`](https://github.com/peteVo/OpenTaverns/actions/runs/50771125120) green). Detailed historical logs live in [development-progress.md](docs/development-progress.md), release evidence and rollback switches in [release-checkpoint.md](docs/release-checkpoint.md), and the 2.0/2.1 split contract in [release-scope.md](docs/release-scope.md). Active slice execution order is tracked in [docs/roadmap-execution.md](docs/roadmap-execution.md).

## Completed & locally verified baseline (`v2.0.0` → `v2.3.2`)

| Release / Slice | Status | Commit / CI | Delivered scope |
|---|---|---|---|
| **v2.0.0** · Guest-first private platform | Done (`master` tag `v2.0.0`) | `c5612c2` (`50612313824`) | 12-game authoritative single-process server (`Hearthlands`, `Saigon Grid`, `Blackout`, `Tidecall`, `Werewolf`, `Mosaic`, `Clockwork Couriers`, `Starloom`, `Night Transit`, `Wildways`, `Cipher`, `Guildforge`), Daylight/After Hours retro shell, EN/DE/VI, bundled same-origin fonts, 12 lessons / 11 solo practices (localized Werewolf live-group note), loopback/LAN Game Night (`0o600` key), 12 role-limited reviews, unified `/archive`, safe static PWA shell (`Web Push` off), Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`. |
| **2.0.2** · CI & server modularization | Done | `5d0cae6` (`50764119416`) | Upgraded GitHub Actions to `checkout@v7` & `setup-node@v7`, added Chromium `browser-smoke` job, and extracted `game-action-schemas.ts`, `static-files.ts`, and `history-routes.ts` from `apps/server/src/index.ts` (`1,525` → `1,198` lines). |
| **2.0.3** · 12-title polish | Done locally | `5dd913f` (`50766236154`) | Expanded EN/DE/VI Cipher packs to 16 groups / 96 fold-unique words; added `Casual`/`Standard` solo bot difficulty tiers across Mosaic, Wildways, Starloom, and Guildforge; added explicit opt-in zero-storage-default Hearthlands tutorial resume (`render.yaml` dashboard check remains owner-controlled). |
| **v2.2** · 3 deferred original games | Done locally | `53fe96c`, `01259ce`, `b82dcec` (`50771125120`) | Expanded catalogue to **15 games**: **Collector** (2–4p set-collection specimen drafting), **Labyrinth** (2–4p sliding stone corridors & secret relics), and **Deepvault** (2–5p simultaneous sealed push-your-luck delving). Each ships with a headless package, 1,000-match bot simulation, EN/DE/VI UI & Rules, original SVG cover, guided lesson, `Casual`/`Standard` solo practice, and 1440px/320px screenshot review. |
| **v2.3** · Club & social depth | Done locally | `e5185f2`, `3d4fff5`, `3df8038` (`50771125120`) | Game Night multi-round series (`3`/`5` rounds, optional rotating host, cumulative standings, JSON export); curated `presetVersion = 1` EN/DE/VI presets for Werewolf & Night Transit; unanimous-consent shareable post-game recaps (`/replay/shared/:shareId`, immediate revoke); EN/DE/VI locale registry, key-parity tests, and zero-dependency template exporter ([export-i18n-template.mjs](scripts/export-i18n-template.mjs), [docs/i18n.md](docs/i18n.md)). Verified totals: `93` Vitest files / `869` tests, `6/6` production safeguards, `20/0` Playwright regression, `159.42 kB` gzip entry JS. |

---

## Immediate gate — Promote & validate `v2.0`–`v2.3` (`2.0.1` + `v2.3.0`)

1. **Full browser matrix & `master` release:** Run `npm run check:release-browser` across all specs on the latest `opentaverns-2.0/implementation` build, then fast-forward `master` and tag **`v2.3.0`** once approved.
2. **Owner-attended real-world walkthrough (`2.0.1`):** Run the walkthrough in [release-checkpoint.md](docs/release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough) covering physical phone/tablet touch, Safari/Firefox/Edge, manual VoiceOver/TalkBack/NVDA speech, real PWA install/update lifecycle, human playtesting/balance notes (especially **Cipher**, **Guildforge**, **Collector**, **Labyrinth**, **Deepvault**), cold `data/` restore, optional Tailscale Serve (`--check-tailnet-pilot`), and external Render auto-deploy check (`render.yaml`).

---

## Horizon A — `v2.4`: Architecture diet, performance & 15-game parity *(locally achievable)*

Fixing structural boilerplate accumulated across 15 games makes every future game faster to build and lighter on phones.

| Slice | Focus | Deliverables & exit bar |
|---|---|---|
| **2.4.1** · Bundle & startup diet | Entry JS `159.42 kB` → `< 115 kB` gzip | Lazy-load all 15 rulebooks inside `apps/web/src/Rules.tsx` (currently eagerly imports 10 full rulebooks into the main chunk) and lazy-load per-game text modules (`cipher-text`, `guildforge-text`, `collector-text`, `labyrinth-text`, `deepvault-text`). |
| **2.4.2** · Typed Game Registry | Remove 15-way switch boilerplate | Replace nested `gameId` ternaries in `apps/server/src/index.ts` (`1,261` lines) and `apps/web/src/main.tsx` (`478` lines) with a single typed `GameAdapter` registry (`create`, `validate`, `project`, `apply`, `parseAction`, `botStep`, `deadline`, `botName`). Game #16+ registers in 1 file instead of ~12. |
| **2.4.3** · Full EN/DE/VI Rules parity | Zero English fallbacks | Translate the 6 remaining English-only rulebooks (`Hearthlands`, `Saigon Grid`, `Blackout`, `Tidecall`, `Werewolf`, `Mosaic`) into German and Vietnamese, verified by `apps/web/src/i18n/registry.test.ts`. |
| **2.4.4** · Archive & Replay parity | Complete consent & replay coverage | Wire one-click **Share recap / Consent toggle** UI directly into `apps/web/src/Archive.tsx` (backing API & `SharedReplay.tsx` already exist); add turn-by-turn recaps/replays for **Collector**, **Labyrinth**, and **Deepvault**; add `Casual`/`Standard` bot tiers to the remaining 7 solo practice modes (`Hearthlands`, `Saigon Grid`, `Blackout`, `Tidecall`, `Clockwork Couriers`, `Night Transit`, `Cipher`). |

---

## Horizon B — `v2.5`: Table craft, couch modes & club depth *(locally achievable)*

| Slice | Focus | Deliverables & exit bar |
|---|---|---|
| **2.5.1** · Synthesized tactile audio | Zero-asset Web Audio feedback | Opt-in, **muted-by-default** procedural sound pack (wood tile tap, card flip, dice roll, soft turn chime) using native Web Audio API, persisted locally, respecting `prefers-reduced-motion` and accessible mute controls. |
| **2.5.2** · Local Pass-and-Play (Couch Mode) | Single-device 2–5p play | Offline single-tablet/laptop mode with explicit *"Pass device to [Player] — Tap to reveal"* privacy curtains for hidden-hand/secret-target titles (`Collector`, `Labyrinth`, `Deepvault`, `Guildforge`, `Mosaic`, `Wildways`, `Starloom`). |
| **2.5.3** · Expanded presets & printables | Replayability & table printouts | Expand `packages/game-catalog/src/presets.ts` with version-tagged variants across more titles (`Collector` Blitz 6-round, `Deepvault` 7-expedition gauntlet, `Guildforge` curated kingdoms, `Hearthlands` Fast 8 VP), stamped into Archive & shared recaps; add clean `@media print` Rules sheets and Game Night Series scorecards. |
| **2.5.4** · Multi-table Game Night events | Bigger groups (6–16 people) | Optional **Swiss / Multi-Table Tournament** mode in Game Night pairing 6–16 members across 2–3 simultaneous linked tables and aggregating standings back to the party hub. |
| **2.5.5** · 4th community locale | Validate `docs/i18n.md` end-to-end | Use `scripts/export-i18n-template.mjs` to add a dynamically loaded 4th community locale (e.g. `fr` or `es`) across the shared club shell, verifying key parity and `320px` text-expansion fit. |

---

## Horizon C — `v2.6` → `v2.7`: Next wave of original board games *(locally achievable)*

Each title ships through the `v2.4.2` Game Registry as one vertical slice: headless engine, 1,000-match bot simulation, EN/DE/VI UI & Rules, original SVG art, guided lesson, `Casual`/`Standard` solo practice, Game Night & Archive integration, and `1440px`/`320px` visual audit.

| Slice | Title (working) | Players | Genre gap filled | Core hook & privacy model |
|---|---|---|---|---|
| **v2.6.1** | **Watchtower** | 1–4 | **Pure cooperative crisis** *(first full co-op)* | Shared town defense against an escalating deterministic deck of storms/breaches; players coordinate limited actions and win/lose together. Native 1p solo. |
| **v2.6.2** | **Ink & Ridge** | 1–8 | **Flip-and-write / survey** | Simultaneous shared terrain cards drawn each turn; everyone marks their own 6×6 survey sheet for public/private goals. Zero downtime, ideal for phones & large groups. |
| **v2.6.3** | **Gilded Bid** | 3–5 | **Blind-bid valuation auction** | Closed-economy antique auctions with sealed simultaneous bids (strict server secrecy until reveal) and shifting market values. |
| **v2.7.1** | **Crownlands** | 2–5 | **Deterministic area-majority** | Shared-incentive territory influence & card-driven maneuvers with zero dice randomness and crisp pacing. |
| **v2.7.2** | **Telegraph** | 2–6 | **Pattern & word construction** | Shared shifting letter/symbol grid with simultaneous timed rounds and lightweight party energy. |

---

## Horizon D — `v2.1`: Online club platform *(owner/infrastructure-gated)*

Guest play stays permanently first-class. Existing unmounted, unit-tested foundations live in `apps/server/src/` (`club-*`, `async-*`, `matchmaking-*`, `party-inbox*`).

### Owner prerequisites before mounting live `v2.1` routes
1. Approved **OIDC identity provider** and **production HTTPS origin**.
2. **Durable storage & backup/retention SLA** (persistent volume single-writer or managed database).
3. Signed-off **account erasure & privacy policy** ([club-account-erasure.md](docs/club-account-erasure.md)) and **moderation policy** (required before public queues).

| Release | Milestone | Reused modules | Scope & acceptance |
|---|---|---|---|
| **v2.1.0** | **M08** · Optional accounts, profiles & friends | `club-oidc-provider`, `club-session-store`, `club-account-http`, `club-session-reauth`, `club-profile-store`, `club-account-data` | OIDC PKCE sign-in, multi-device session listing & fresh-reauth revocation, privacy-first Profile/Friends UI (incoming requests off by default), data export, and crash-safe cross-store erasure. No passwords, rollback switch intact. |
| **v2.1.1** | **M09 online** · Cross-device Archive & migration | `club-guest-claim`, `local-history-store` | Explicit, user-consented linking of a browser `ot_session` ledger to a verified M08 account; cross-device history, stats, achievements, and linked Game Night reviews with full export/deletion parity. |
| **v2.1.2** | **M11 + M10 online** · Hosted async & opt-in Web Push | `async-match`, `async-match-store`, `async-mosaic-http`, `party-inbox`, `club-inbox` | Durable restart-safe turn deadlines, authoritative clock resolution, race-safe action vs timeout, return-to-game queue (`Mosaic`, `Wildways`, `Starloom`, `Guildforge`, `Hearthlands`, `Collector`, `Labyrinth`). Opt-in VAPID Web Push with quiet hours, lock-screen-safe text, unsubscribe, and in-app inbox fallback. |
| **v2.1.3** | **M12** · Matchmaking & moderation | `matchmaking-model`, `matchmaking-store`, `matchmaking-room`, `matchmaking-http`, `club-moderation*` | Friends/club queues first, then opt-in public queues filtered by game, player count, and live vs async mode. Enforce report/block, per-account rate limits, clue/name moderation, retention-bounded logs, and an operator moderation queue before opening public matchmaking. |
| **v2.1.4** | **M13 online** · Production release audit | Full suite + staging drills | Two-device OIDC/revocation/erasure rehearsal, real-device Web Push delivery & unsubscribe, async restart deadline recovery, backup/restore drill, load & rate-limit testing, and security review. |

---

## Horizon E — `v3.0`: Horizontal scale & operations *(traffic-driven)*

Triggered only when real concurrent load exceeds single-writer `data/` JSON snapshots:
- **PostgreSQL + Redis pub/sub** storage/room layer behind existing store interfaces for multi-instance WebSocket rooms, durable async schedulers, and encrypted PITR backups.
- **Cross-browser Playwright CI matrix** (Chromium + Firefox + WebKit) and scheduled canary/backup-restore drills.
- **Privacy-safe operational metrics & alerts** (latency, room counts, error rates — zero PII, cookies, or hidden game state in logs).

---

## Standing quality & delivery bar
- Verify real user actions end-to-end; never count placeholders or mocked rules as complete.
- Keep game rules authoritative on the server and filter all hidden state server-side across snapshots, logs, bots, and replays.
- Maintain responsive, accessible EN/DE/VI UI with keyboard paths, non-color cues, Daylight/After Hours contrast, and reduced motion.
- Ship behind reversible flags/migrations; keep guest play working and dependencies minimal.
- Record real-world hardware, AT, human-play, and hosting checks separately from automated Chromium runs.
- Commit, push, and verify CI for each completed slice under [ORCHESTRATOR.md](ORCHESTRATOR.md); keep production deployments separately authorized.
