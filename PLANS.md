# OpenTaverns — Long-Term Development Plan

Updated December 25, 2026. **`opentaverns-2.0/implementation`** has completed **Horizons H–I (`v2.10`–`v2.11`)** locally (`94c9a4c`, `1c62cf8`, `7726d5e`, `c3e8d4b`, plus `2.11.2`; **`master`** remains at `d02b0e1` / 25-game baseline until approved for merge). Detailed historical logs live in [development-progress.md](docs/development-progress.md), release evidence and rollback switches in [release-checkpoint.md](docs/release-checkpoint.md), and the 2.0/2.1 split contract in [release-scope.md](docs/release-scope.md). Active slice execution order is tracked in [docs/roadmap-execution.md](docs/roadmap-execution.md).

## Completed & locally verified baseline (`v2.0.0` → `v2.11.2`)

| Release / Slice | Status | Commit / CI | Delivered scope |
|---|---|---|---|
| **v2.0.0** · Guest-first private platform | Done (`master` tag `v2.0.0`) | `c5612c2` (`50612313824`) | 12-game authoritative single-process server (`Hearthlands`, `Saigon Grid`, `Blackout`, `Tidecall`, `Werewolf`, `Mosaic`, `Clockwork Couriers`, `Starloom`, `Night Transit`, `Wildways`, `Cipher`, `Guildforge`), Daylight/After Hours retro shell, EN/DE/VI, bundled same-origin fonts, 12 lessons / 11 solo practices (localized Werewolf live-group note), loopback/LAN Game Night (`0o600` key), 12 role-limited reviews, unified `/archive`, safe static PWA shell (`Web Push` off), Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`. |
| **2.0.2** · CI & server modularization | Done | `5d0cae6` (`50764119416`) | Upgraded GitHub Actions to `checkout@v7` & `setup-node@v7`, added Chromium `browser-smoke` job, and extracted `game-action-schemas.ts`, `static-files.ts`, and `history-routes.ts` from `apps/server/src/index.ts`. |
| **2.0.3** · 12-title polish | Done locally | `5dd913f` (`50766236154`) | Expanded EN/DE/VI Cipher packs to 16 groups / 96 fold-unique words; added `Casual`/`Standard` solo bot difficulty tiers across Mosaic, Wildways, Starloom, and Guildforge; added explicit opt-in zero-storage-default Hearthlands tutorial resume (`render.yaml` dashboard check remains owner-controlled). |
| **v2.2** · 3 deferred original games | Done locally | `53fe96c`, `01259ce`, `b82dcec` (`50771125120`) | Expanded catalogue to 15 games: **Collector** (2–4p set-collection specimen drafting), **Labyrinth** (2–4p sliding stone corridors & secret relics), and **Deepvault** (2–5p simultaneous sealed push-your-luck delving). Each ships with headless package, 1,000-match bot simulation, EN/DE/VI UI & Rules, SVG cover, lesson, `Casual`/`Standard` solo practice, and 1440px/320px screenshot review. |
| **v2.3** · Club & social depth | Done locally | `e5185f2`, `3d4fff5`, `3df8038` (`50771125120`) | Game Night multi-round series (`3`/`5` rounds, optional rotating host, cumulative standings, JSON export); curated `presetVersion = 1` EN/DE/VI presets for Werewolf & Night Transit; unanimous-consent shareable post-game recaps (`/replay/shared/:shareId`, immediate revoke); EN/DE/VI locale registry, key-parity tests, and template exporter ([export-i18n-template.mjs](scripts/export-i18n-template.mjs), [docs/i18n.md](docs/i18n.md)). |
| **v2.4** · Architecture diet & 15-game parity | Done locally | `299f5f5`, `1bdf05d`, `a161cab`, `9a96aed` (`511639...`) | Lazy-loaded rulebooks (`Rules.tsx`) bringing entry JS from `159.42 kB` → **`100.08 kB` gzip**; typed server & client `GameAdapter` registries (`game-registry.ts`); full EN/DE/VI `rulesByLanguage` parity across all 15 titles; opt-in Archive Share/Consent UI, `TrioRecapStore` (`Collector`/`Labyrinth`/`Deepvault`), and `PracticeDifficultyBar` across all remaining solo practices. |
| **v2.5** · Table craft, Couch Mode & 4th locale | Done locally | `ab81362`, `8c349ce`, `ec93645` (`51169105586`) | Zero-dependency muted-by-default Web Audio synth (`sound.ts`), `@media print` styling (`print.css`), offline zero-network/zero-storage pass-and-play `/couch` (`Collector`/`Labyrinth`/`Deepvault`/`Guildforge` with privacy curtains), expanded `presetVersion = 1` presets (`werewolf`, `night-transit`, `collector`, `deepvault`, `guildforge`, `hearthlands`), multi-table Game Night tournament pods (`party-tournament.ts`, orphan-free snake pairing), and 4th club shell locale **`fr` (Français)** (`toRulesLocale` fallback `'fr' -> 'en'`). |
| **v2.6** · Watchtower, Ink & Ridge, Gilded Bid | Done locally | `21a358b`, `b6dc7be`, `1f57d2b`, `a11f56e` (`51173841294`) | **Watchtower** (#16, 1–4p pure co-op crisis defense, solo 1p table support + Game Night 2p floor fix), **Ink & Ridge** (#17, 1–8p simultaneous flip-and-write 4×4 survey grid), and **Gilded Bid** (#18, 3–5p sealed unique-bid auction). Each ships with headless engine, 1,000-match bot simulation, EN/DE/VI UI & Rules, EN/DE/VI/FR genre, SVG cover, zero-storage lesson & `Casual`/`Standard` solo practice, and 1440px/320px screenshot review. |
| **v2.7** · Crownlands & Telegraph (**20 games**) | Done locally | `c67721b`, `9bf0d40` (`51176156589`) | **Crownlands** (#19, 2–5p deterministic area-majority with recycled 5-card command hands) and **Telegraph** (#20, 2–6p 4×4 shared signal grid & strictly private target patterns). Full 20-game verification: `102/102` Vitest files / `885/885` tests (`101/102` first pass + `tidecall-scorecard-store` `3/3` rerun), `6/6` production safeguards, `26 passed / 4 skipped / 0 failures` across 13 Playwright specs, entry JS **`103.90 kB` gzip** (`dist/index.js` `799.0kb`). |
| **v2.8** · Craft, Couch Mode, FR rules & ES shell | Done locally | `b497b05`, `fb47ec2`, `279c780`, `2a9881a` | Completed `GameAdapter` dispatch (`AnyView`, `apply`, `botStep` for #13–#20) & `StandardRenderer` in `main.tsx` (new games touch neither `index.ts` nor `main.tsx`); bumped `tidecall-scorecard-store` timeout to `15s`; expanded `/couch` from 4 → 11 games; generalized `trio-recap-store.ts` & added `RulesButton` + SVG emblems on #16–#20 + Game Night Series Awards; lazy French rulebooks (`rules-fr.ts`) & 5th club locale **`es` (Español)**. |
| **v2.9** · Railwright, Millbrook, Marketbell, Ironbridge, Lanterns (**25 games**) | Done locally | `dbd398d`, `716e433`, `7436b6a`, `86dd791`, `9d5a889` | Added **Railwright** (#21, 2–5p route/network builder), **Millbrook** (#22, 2–4p worker placement Euro, 8 unique blocking slots), **Marketbell** (#23, 2–6p simultaneous market trading), **Ironbridge** (#24, 2p asymmetric tactical duel), and **Lanterns** (#25, 2–5p co-op trick-taking missions, `CREW` team outcome). Full 25-game verification: **`107/107` Vitest files / `899/899` tests**, `6/6` production safeguards, **`36 passed / 4 skipped / 0 failures`** across 18 Playwright specs, entry JS **`106.83 kB` gzip** (`dist/index.js` **`842.3kb`**). |
| **v2.10** · Friend-Night UX, 25-game shelf & mobile/5-locale polish | Done locally | `94c9a4c`, `1c62cf8`, `7726d5e` | Open QR + LAN URL + startup LAN print, seat kick, in-lobby/post-game game switch, live `Casual`/`Standard` bot difficulty; shelf search/category chips/random picker/25 playtimes/compact mobile cards; `isViewerTurn` tab-title + sticky banner + `playCue('turn')` + classic `playCue('click')` fallback, Couch Mode FR/ES, lazy Spanish rulebooks (`rules-es.ts`, `7.06 kB` gzip, EN/DE/VI/FR/ES parity), `lanterns.css` contrast polish. |
| **v2.11** · Full `GameAdapter` unification, `#16–#25` presets & cross-browser CI | Done locally | `c3e8d4b` + `2.11.2` | Unified all 25 games under required `GameAdapter.apply`/`botStep`/`timeout` (`-137` net lines in `apps/server/src/index.ts`, `dist/index.js` **`841.0kb`**); 5-locale `presetVersion = 1` presets for `#16–#25`; `OPENTAVERNS_BROWSER` + GitHub Actions `browser-cross-engine` (`firefox`, `webkit`). Verified: **`108/108` Vitest files / `901/901` tests**, `6/6` production safeguards (`3.4s`), **`15 passed / 4 skipped / 0 failures`** across 8 regression specs (`35.4s`), entry JS **`109.62 kB` gzip**. |

---

## Immediate gate — Promote & validate `v2.0`–`v2.3` (`2.0.1` + `v2.3.0`)

1. **Full browser matrix & `master` release:** Run `npm run check:release-browser` across all specs on the latest `opentaverns-2.0/implementation` build, then fast-forward `master` and tag **`v2.3.0`** once approved.
2. **Owner-attended real-world walkthrough (`2.0.1`):** Run the walkthrough in [release-checkpoint.md](docs/release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough) covering physical phone/tablet touch, Safari/Firefox/Edge, manual VoiceOver/TalkBack/NVDA speech, real PWA install/update lifecycle, human playtesting/balance notes (especially **Cipher**, **Guildforge**, **Collector**, **Labyrinth**, **Deepvault**), cold `data/` restore, optional Tailscale Serve (`--check-tailnet-pilot`), and external Render auto-deploy check (`render.yaml`).

---

## Horizon H — `v2.10`: Friend-Night UX, 25-Game Shelf & Mobile Polish *(DONE locally)*

| Slice | Focus | Deliverables & exit bar |
|---|---|---|
| **2.10.1** · Lobby, LAN Join & Table Flow | Frictionless phone joining & lobby control | Open QR code by default with readable LAN URL underneath, clear startup LAN URL print, host remove/kick idle seat before start, in-lobby game switcher + post-game "Play another game (keep table)" without re-scanning QR codes, and live lobby bot difficulty (`Casual`/`Standard`). |
| **2.10.2** · 25-Game Shelf Discoverability | Faster game picking on phones | Search input, category filters (*Co-op*, *Hidden Role / Party*, *2-Player*, *Strategy*, *Quick*), "Random game for N players" picker, estimated playtimes for all 25 games (currently 4/25), and compact mobile cards (`apps/web/src/Home.tsx`). |
| **2.10.3** · Mobile Turn Alerts, Touch Polish & Full 5-Locale / Audio Parity | Complete polish across all 25 titles | Browser tab title turn indicator (`● Your turn — OpenTaverns`) + sticky turn cue, `playCue` audio cues across the remaining 11 classic games, `uiLocale` (`en|de|vi|fr|es`) in `ClubLobby.tsx` & `CouchMode.tsx`, lazy Spanish rulebooks (`apps/web/src/i18n/rules-es.ts`, 0 bytes in entry JS, 25-game parity test), and touch/contrast hardening (misclick guard on narrow screens + sharper waiting-card contrast in `apps/web/src/lanterns.css`). |

---

## Horizon I — `v2.11`: Legacy `GameAdapter` Unification, Presets & Cross-Browser CI *(DONE locally)*

| Slice | Focus | Deliverables & exit bar |
|---|---|---|
| **2.11.1** · Complete Legacy `GameAdapter` Migration (`#1–#12`) | Cut remaining inline dispatch boilerplate | Move remaining `apply`, `botStep`, `timeout`, and `scenario` dispatch out of `apps/server/src/index.ts` (`1,263` lines) into `apps/server/src/game-registry.ts` and simplify `apps/web/src/main.tsx` (`419` lines) with full test parity. |
| **2.11.2** · Expanded Presets & Cross-Browser Smoke CI | Variants & non-Chromium browser coverage | Add `presetVersion = 1` curated variants for `#16–#25` in `packages/game-catalog/src/presets.ts`, and add Firefox + WebKit (Safari engine) smoke jobs to `.github/workflows/ci.yml`. |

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
