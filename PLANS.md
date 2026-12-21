# OpenTaverns — Long-Term Roadmap

Updated December 21, 2026. **`v2.0.0`** (`c5612c2`) is merged to `master` and verified on CI (`50612313824`). Detailed historical logs live in [development-progress.md](docs/development-progress.md), release evidence and rollback switches in [release-checkpoint.md](docs/release-checkpoint.md), and the 2.0/2.1 split contract in [release-scope.md](docs/release-scope.md). Active slice execution order is tracked in [docs/roadmap-execution.md](docs/roadmap-execution.md).

## Shipped baseline — `v2.0.0` (guest-first private platform)

| Milestone | Status | Delivered scope |
|---|---|---|
| M00–M02 · Baseline, reliability & retro shell | Done (`v2.0.0`) | Authoritative single-process server, 12-game catalogue, Daylight/After Hours palettes, EN/DE/VI, bundled same-origin fonts, unified Shelf / Game Night / Archive masthead. |
| M03 · Per-title gameplay UX & recovery | Done locally | Representative responsive & retry/recovery checks across all 12 games ([m03-qa-gaps.md](docs/m03-qa-gaps.md)). Real hardware & manual AT remain in `2.0.1`. |
| M04 · Interactive Learn & Practice | Done locally | 12 guided starter lessons + 11 full solo bot modes, zero network/storage defaults, localized EN/DE/VI Werewolf live-group limitation notice ([learning-coverage.md](docs/learning-coverage.md)). |
| M05 · Private Game Night | Done locally | Loopback & RFC1918/ULA LAN admission, `0o600` `party-identity-key`, invites, voting, ready checks, launch, handover, consecutive games, cold restore. Live Tailscale Serve remains in `2.0.1`. |
| M06–M07 · Cipher & Guildforge | Done locally | Original headless engines, 1,000-match bot simulations each, normal multiplayer, host-only control, EN/DE/VI retries, Game Night team/draw results, role-filtered reviews ([new-games.md](docs/new-games.md)). |
| M09 (local) · Archive & 12 reviews | Done locally | Unified `/archive` (`LocalHistoryStore`, 90-day / 200-entry retention, export/clear, 6 achievements, isolated Workshop marks) + 9 replays/scorecards/recaps + Hearthlands, Saigon Grid, and Werewolf role-limited recaps. |
| M10 (local) · Safe PWA shell | Done locally | Default `club.webmanifest`, EN/DE/VI install tray, static `/` offline fallback (`/t/*`, `/game-night/*`, `/archive`, `/manage`, `/api/*` uncached). Web Push kept off. |
| M13 (local) · Release & licensing | Done (`v2.0.0`) | Apache-2.0 `LICENSE` / `NOTICE`, `0` `npm audit` vulnerabilities, 10 MIT/ISC runtime deps, `vitest` `^5.1.2`, `850` tests, `223/0` across 102 browser specs (`3469d23`), `6/6` production safeguards, combined rollbacks, `master` tag `v2.0.0`. |

Open real-world checks carried forward from `v2.0.0` (physical devices, Safari/Firefox/Edge, manual screen-reader speech, human play/balance, live Tailscale Serve, stopped `data/` restore, and external Render auto-deploy check) are tracked as **`2.0.1`** below rather than claimed verified from headless Chromium.

## Horizon 1 — `v2.0.x`: Real-world validation, hygiene & pre-2.1 prep

| Slice | Goal | Deliverables & exit bar |
|---|---|---|
| **2.0.1** · Hardware, AT & playtest patch | Validate `v2.0.0` in real use | Run the owner walkthrough in [release-checkpoint.md](docs/release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough) (real phone/desktop, VoiceOver/TalkBack/NVDA, PWA install/update, Cipher/Guildforge/Werewolf human sessions, stopped `data/` restore, optional Tailscale Serve `--check-tailnet-pilot`). Ship focused fixes for real issues found. |
| **2.0.2** · CI & server modularization | Prepare cleanly for 2.1 | Upgrade deprecated Node 20 GitHub Actions (`checkout`/`setup-node`) in `.github/workflows/ci.yml` and add a fast Playwright smoke job. Split `apps/server/src/index.ts` (~1,525 lines) into focused route modules (tables, Game Night, reviews, archive, static) with zero behavior change and full suite + `check:release-browser` green. |
| **2.0.3** · 12-title polish | Improve depth without changing rules | Expand curated EN/DE/VI Cipher word packs from human play; add Casual/Standard solo bot difficulty tiers; optional explicit local resume for multi-step tutorials (keeping zero-storage defaults); confirm external Render auto-deploy behavior (`render.yaml`). |

## Horizon 2 — `v2.1`: Online club platform (`M08`–`M13` online)

Guest play stays permanently first-class. Existing unmounted foundations live in `apps/server/src/` (`club-*`, `async-*`, `matchmaking-*`, `party-inbox*`).

### Owner prerequisites before mounting live `v2.1` routes
1. Approved **OIDC identity provider** and **production HTTPS origin**.
2. **Durable storage & backup/retention SLA** (persistent volume single-writer or managed database).
3. Signed-off **account erasure & privacy policy** ([club-account-erasure.md](docs/club-account-erasure.md)) and **moderation policy** (required before public queues).

| Release | Milestone | Reused modules | Scope & acceptance |
|---|---|---|---|
| **v2.1.0** | **M08** · Optional accounts, profiles & friends | `club-oidc-provider`, `club-session-store`, `club-account-http`, `club-session-reauth`, `club-profile-store`, `club-account-data` | OIDC PKCE sign-in, multi-device session listing & fresh-reauth revocation, privacy-first Profile/Friends UI (incoming requests off by default), data export, and crash-safe cross-store erasure. No passwords, no email/location exposure, rollback switch intact. |
| **v2.1.1** | **M09 online** · Cross-device Archive & migration | `club-guest-claim`, `local-history-store` | Explicit, user-consented linking of a browser `ot_session` ledger to a verified M08 account (no silent auto-migration); cross-device history, stats, achievements, and linked Game Night reviews with full export/deletion parity. |
| **v2.1.2** | **M11 + M10 online** · Hosted async & opt-in Web Push | `async-match`, `async-match-store`, `async-mosaic-http`, `party-inbox`, `club-inbox` | Durable restart-safe turn deadlines, authoritative clock resolution, race-safe action vs timeout, return-to-game queue. Launch with **Mosaic**, then **Wildways**, **Starloom**, **Guildforge**, **Hearthlands** (exclude realtime/discussion games such as Werewolf and Clockwork Couriers). Add opt-in VAPID Web Push (explicit user trigger, quiet hours, lock-screen-safe text, clean unsubscribe) with in-app inbox fallback. |
| **v2.1.3** | **M12** · Matchmaking & moderation | `matchmaking-model`, `matchmaking-store`, `matchmaking-room`, `matchmaking-http`, `club-moderation*` | Roll out **friends/club queues** first, then **opt-in public queues** filtered by game, player count, and live vs async mode. Enforce report/block, per-account rate limits, display-name/clue moderation rules, retention-bounded abuse logs, and an operator moderation queue before opening public matchmaking. |
| **v2.1.4** | **M13 online** · Production release audit | Full suite + staging drills | Two-device OIDC sign-in/revocation/erasure rehearsal, real-device Web Push delivery & unsubscribe, async server-restart deadline recovery, backup/restore drill, load & rate-limit testing, and security review. |

## Horizon 3 — `v2.2` → `v3.0`: Expansion, social depth & scale

| Release | Theme | Scope |
|---|---|---|
| **v2.2** | Deferred original games | Ship **Collector** (set-collection / drafting), **Labyrinth** (modular tile-shifting / spatial navigation), and **Deepvault** (push-your-luck / resource delving) one vertical slice at a time. Each requires a headless package, 1,000-match bot simulation, EN/DE/VI rules, guided lesson, solo practice, Game Night support, and role-safe Archive review. |
| **v2.3** | Club & social depth | Multi-round Game Night tournaments/series with rotating hosts and exportable summaries; curated per-title house-rule presets (version-tagged for replays); opt-in all-player-consented shareable public replay links; i18n bundle extraction for additional community locales beyond EN/DE/VI. |
| **v3.0** | Horizontal scale & operations | Triggered only by real traffic: migrate from single-writer `data/` disk snapshots to **PostgreSQL** (durable matches, accounts, archives, async jobs) + **Redis pub/sub** (multi-instance WebSocket rooms & locks), automated encrypted PITR backups & restore drills, privacy-safe operational metrics/alerts (no PII/secrets in logs), and a cross-browser Playwright CI matrix. |

## Standing quality & delivery bar
- Verify real user actions end-to-end; never count placeholders or mocked rules as complete.
- Keep game rules authoritative on the server and filter all hidden state server-side across snapshots, logs, bots, and replays.
- Maintain responsive, accessible EN/DE/VI UI with keyboard paths, non-color cues, Daylight/After Hours contrast, and reduced motion.
- Ship behind reversible flags/migrations; keep guest play working and dependencies minimal.
- Record real-world hardware, AT, human-play, and hosting checks separately from automated Chromium runs.
- Commit, push, and verify CI for each completed slice under [ORCHESTRATOR.md](ORCHESTRATOR.md); keep production deployments separately authorized.
