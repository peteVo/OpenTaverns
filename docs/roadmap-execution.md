# OpenTaverns — Active Execution Checklist

Updated December 21, 2026. **`v2.0.0`** (`c5612c2`) is live on `master` and verified on CI (`50612313824`). The full multi-horizon roadmap lives in [PLANS.md](../PLANS.md); completed L01–L08 evidence and rollback switches live in [release-checkpoint.md](release-checkpoint.md) and [development-progress.md](development-progress.md).

## Active queue

| Slice | Status | Dependencies / owner gates | Next concrete action |
|---|---|---|---|
| **2.0.1** · Real-world validation & patch | Waiting on owner hardware | Physical phone/desktop, Safari/Firefox/Edge, VoiceOver/TalkBack/NVDA, human playtests, stopped `data/` restore, optional Tailscale Serve (`--check-tailnet-pilot`) | Walk through [release-checkpoint.md](release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough); log concrete defects and fix as patch commits. |
| **2.0.2** · CI & server modularization | **Done** (CI `50764119416`) | None | Completed: `actions/checkout@v7`, `actions/setup-node@v7`, `browser-smoke` job, and extracted `game-action-schemas.ts`, `static-files.ts`, and `history-routes.ts` from `apps/server/src/index.ts` (`1,525` → `1,198` lines). |
| **2.0.3** · 12-title polish | **Done locally** (Render external) | Render dashboard access for `render.yaml` check | Completed locally: 96-word EN/DE/VI Cipher packs, Casual/Standard solo bot difficulty tiers across Mosaic/Wildways/Starloom/Guildforge, and explicit opt-in zero-storage-default Hearthlands tutorial resume. |
| **v2.1.0** · M08 accounts, profiles & friends | Blocked on owner policy | Approved OIDC provider, production HTTPS origin, erasure/retention policy ([club-account-erasure.md](club-account-erasure.md)); complete `2.0.2` first | Lock provider/origin/policy decisions, then mount existing `club-*` modules behind reversible flags with guests kept first-class. |
| **v2.1.1** · M09 online cross-device Archive | Waiting on `v2.1.0` | Verified M08 accounts & consent UX | Wire `club-guest-claim` + `local-history-store` for explicit opt-in guest migration and deletion parity. |
| **v2.1.2** · M11 async & M10 Web Push | Waiting on `v2.1.0` + hosting | Persistent storage/scheduler, VAPID keys, real-device push test | Graduate `async-mosaic` + `party-inbox` beyond local previews, expand to Wildways/Starloom/Guildforge/Hearthlands, add opt-in Web Push with in-app fallback. |
| **v2.1.3** · M12 matchmaking & moderation | Waiting on `v2.1.0` + policy | Rate/retention rules, staffed moderation policy before public queues | Open friends/club queues first using `matchmaking-*` and `club-moderation*`; keep public queues flagged off until staffed. |
| **v2.1.4** · M13 online release audit | Waiting on `v2.1.0`–`v2.1.3` | Staging host & real devices | Rehearse two-device OIDC/revocation/erasure, phone push, async restart recovery, backup restore, and load/security checks. |
| **v2.2** · Collector, Labyrinth & Deepvault | Deferred after `v2.1` | Design spec freeze before each engine | Ship one vertical slice per title (engine, 1,000-match sim, EN/DE/VI rules, lesson, solo practice, Game Night, Archive review). |
| **v2.3** · Club & social depth | Deferred after `v2.2` | Core `v2.1` account/archive surfaces | Game Night tournaments/series, curated house-rule presets, consented shareable replays, extra locales. |
| **v3.0** · Scale & operations | Deferred (traffic-driven) | Real multi-instance load exceeding single-writer `data/` | Migrate persistence to PostgreSQL + Redis pub/sub, encrypted PITR backups, privacy-safe metrics, cross-browser Playwright CI matrix. |

## Cross-runtime handoff rules

Both Codex and Antigravity follow [ORCHESTRATOR.md](../ORCHESTRATOR.md) and share [development-progress.md](development-progress.md):
1. Sync `opentaverns-2.0/implementation`, verify clean state, and pick the next unblocked slice above — never restart completed `v2.0.0` milestones.
2. Keep externally blocked owner/infrastructure work clearly separated so independent local engineering (`2.0.2`, `2.0.3` bot/tutorial work) stays moving.
3. Update this table only when a slice's status or gate actually changes; append concrete verification evidence to [development-progress.md](development-progress.md).
