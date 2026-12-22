# OpenTaverns — Active Execution Checklist

Updated December 22, 2026. **`opentaverns-2.0/implementation`** is at **`3df8038`** (`15` playable games, `15` lessons, `14` solo practices, CI [`50771125120`](https://github.com/peteVo/OpenTaverns/actions/runs/50771125120) green). The full multi-horizon plan lives in [PLANS.md](../PLANS.md); detailed logs live in [development-progress.md](development-progress.md), and release evidence/rollback switches live in [release-checkpoint.md](release-checkpoint.md).

## Finished milestones summary (`v2.0.0` → `v2.3.2`)

- **`v2.0.0` (`c5612c2`, `master` tag `v2.0.0`, CI `50612313824`):** 12-game guest-first platform, retro Daylight/After Hours shell, EN/DE/VI, bundled fonts, 12 lessons / 11 solo practices, private Game Night, 12 role-limited reviews, unified `/archive`, safe static PWA shell, Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`.
- **`2.0.2` (`5d0cae6`, CI `50764119416`):** `actions/checkout@v7` & `setup-node@v7`, Chromium `browser-smoke` CI job, modularized server route/schema files (`1,525` → `1,198` lines).
- **`2.0.3` local (`5dd913f`, CI `50766236154`):** 96-word EN/DE/VI Cipher packs, `Casual`/`Standard` solo bot tiers (Mosaic, Wildways, Starloom, Guildforge), opt-in zero-storage-default Hearthlands tutorial resume.
- **`v2.2.1`–`v2.2.3` (`53fe96c`, `01259ce`, `b82dcec`):** Added **Collector** (2–4p), **Labyrinth** (2–4p), and **Deepvault** (2–5p) — 15 games total, 1,000 seeded bot matches each, EN/DE/VI UI/Rules, SVG covers, lessons, and solo practice.
- **`v2.3.1`–`v2.3.2` (`e5185f2`, `3d4fff5`, docs `3df8038`, CI `50771125120`):** Game Night multi-round series & rotating host, curated `presetVersion = 1` Werewolf & Night Transit presets, unanimous-consent shareable post-game recaps (`/replay/shared/:shareId`, immediate revoke), EN/DE/VI locale registry + key-parity tests + template exporter (`scripts/export-i18n-template.mjs`, `docs/i18n.md`). Verified totals: `93` Vitest files / `869` tests, `6/6` production safeguards, `20/0` Playwright regression, `159.42 kB` gzip entry JS.

## Active execution queue

| Slice | Status | Dependencies / owner gates | Next concrete action |
|---|---|---|---|
| **2.0.1 + `v2.3.0`** · Real-world validation & `master` release | Waiting on owner hardware & approval | Physical phone/desktop, Safari/Firefox/Edge, VoiceOver/TalkBack/NVDA, PWA lifecycle, human playtests, cold `data/` restore, optional Tailscale Serve, Render check | Run `npm run check:release-browser` on `3df8038`, complete [release-checkpoint.md](release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough), fix real defects, then promote `v2.3.0` to `master`. |
| **2.4.1** · Bundle & startup diet | **Ready (local, recommended start)** | None | Lazy-load all 15 rulebooks in `Rules.tsx` and per-game text modules; bring entry JS gzip `< 115 kB`. |
| **2.4.2** · Typed Game Registry | **Ready (local)** | None | Replace 15-way `gameId` switches in `apps/server/src/index.ts` and `apps/web/src/main.tsx` with a single typed `GameAdapter` registry. |
| **2.4.3** · Full EN/DE/VI Rules parity | **Ready (local)** | None | Translate remaining 6 English-only rulebooks (`Hearthlands`, `Saigon Grid`, `Blackout`, `Tidecall`, `Werewolf`, `Mosaic`) to DE/VI with key-parity checks. |
| **2.4.4** · Archive & Replay parity | **Ready (local)** | None | Wire Share/Consent controls into `Archive.tsx`; add turn-by-turn recaps/replays for Collector/Labyrinth/Deepvault; add `Casual`/`Standard` bots to remaining 7 solo practice modes. |
| **2.5.1** · Synthesized tactile audio | Ready after `2.4` | None | Add opt-in muted-by-default procedural Web Audio feedback respecting reduced motion. |
| **2.5.2** · Pass-and-Play (Couch Mode) | Ready after `2.4` | None | Offline single-device mode with explicit privacy curtains for hidden-hand/secret-target games. |
| **2.5.3** · Expanded presets & printables | Ready after `2.4` | None | Add version-tagged presets for Collector/Deepvault/Guildforge/Hearthlands stamped into Archive/recaps + `@media print` Rules & Series scorecards. |
| **2.5.4** · Multi-table Game Night events | Ready after `2.4` | None | Optional Swiss/bracket tournament pairing 6–16 members across 2–3 linked tables. |
| **2.5.5** · 4th community locale | Ready after `2.4.3` | None | Validate `scripts/export-i18n-template.mjs` and `docs/i18n.md` by adding a dynamically loaded 4th locale across the shared club shell. |
| **2.6.1–2.6.3** · Watchtower, Ink & Ridge, Gilded Bid | Ready after `2.4.2` | Design spec freeze per title | Ship vertical slices through the Game Registry (pure co-op 1–4p, simultaneous flip-and-write 1–8p, sealed blind-bid auction 3–5p). |
| **2.7.1–2.7.2** · Crownlands & Telegraph | Ready after `2.6` | Design spec freeze per title | Ship vertical slices through the Game Registry (deterministic area-majority 2–5p, pattern/word construction 2–6p). |
| **v2.1.0–v2.1.4** · Online club platform (`M08`–`M13`) | Blocked on owner policy & infra | Approved OIDC provider, production HTTPS origin, durable storage/backup SLA, signed erasure & moderation policies, VAPID keys | Lock prerequisites, then mount existing tested `club-*`, `async-*`, `matchmaking-*`, `party-inbox*` modules behind reversible flags with guests kept first-class. |
| **v3.0** · Scale & operations | Deferred (traffic-driven) | Real multi-instance load exceeding single-writer `data/` | Migrate to PostgreSQL + Redis pub/sub, encrypted PITR backups, privacy-safe metrics, and cross-browser Playwright CI matrix. |

## Cross-runtime handoff rules

Both Codex and Antigravity follow [ORCHESTRATOR.md](../ORCHESTRATOR.md) and share [development-progress.md](development-progress.md):
1. Sync `opentaverns-2.0/implementation`, verify clean state, and pick the next unblocked slice above — never restart completed `v2.0.0`–`v2.3.2` milestones.
2. Keep externally blocked owner/infrastructure work (`2.0.1`, `v2.1`, `v3.0`) clearly separated so independent local engineering (`v2.4`–`v2.7`) stays moving.
3. Update this table only when a slice's status or gate actually changes; append concrete verification evidence to [development-progress.md](development-progress.md).
