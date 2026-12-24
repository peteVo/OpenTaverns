# OpenTaverns — Active Execution Checklist

Updated December 22, 2026. **`opentaverns-2.0/implementation`** is at **`9bf0d40`** (**`20` playable games**, `20` lessons, `19` solo practices, Horizons A–C **`v2.4`–`v2.7` complete and locally verified**, CI [`51176156589`](https://github.com/peteVo/OpenTaverns/actions/runs/51176156589) green). The full multi-horizon plan lives in [PLANS.md](../PLANS.md); detailed logs live in [development-progress.md](development-progress.md), and release evidence/rollback switches live in [release-checkpoint.md](release-checkpoint.md).

## Finished milestones summary (`v2.0.0` → `v2.7.2`)

- **`v2.0.0` (`c5612c2`, `master` tag `v2.0.0`, CI `50612313824`):** 12-game guest-first platform, retro Daylight/After Hours shell, EN/DE/VI, bundled fonts, 12 lessons / 11 solo practices, private Game Night, 12 role-limited reviews, unified `/archive`, safe static PWA shell, Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`.
- **`2.0.2` (`5d0cae6`, CI `50764119416`):** `actions/checkout@v7` & `setup-node@v7`, Chromium `browser-smoke` CI job, modularized server route/schema files.
- **`2.0.3` local (`5dd913f`, CI `50766236154`):** 96-word EN/DE/VI Cipher packs, `Casual`/`Standard` solo bot tiers (Mosaic, Wildways, Starloom, Guildforge), opt-in zero-storage-default Hearthlands tutorial resume.
- **`v2.2.1`–`v2.2.3` (`53fe96c`, `01259ce`, `b82dcec`):** Added **Collector** (2–4p), **Labyrinth** (2–4p), and **Deepvault** (2–5p).
- **`v2.3.1`–`v2.3.2` (`e5185f2`, `3d4fff5`, docs `3df8038`, CI `50771125120`):** Game Night multi-round series & rotating host, curated `presetVersion = 1` Werewolf & Night Transit presets, unanimous-consent shareable post-game recaps (`/replay/shared/:shareId`, immediate revoke), EN/DE/VI locale registry + key-parity tests + template exporter.
- **`v2.4.1`–`v2.4.4` (`299f5f5`, `1bdf05d`, `a161cab`, `9a96aed`):** Lazy rulebooks (`159.42 kB` → **`100.08 kB` gzip** entry JS), typed server & client `GameAdapter` registries, full EN/DE/VI rulebook parity, Archive Share/Consent UI, `TrioRecapStore`, and `PracticeDifficultyBar` across all remaining solo practices.
- **`v2.5.1`–`v2.5.3` (`ab81362`, `8c349ce`, `ec93645`, CI `51169105586`):** Opt-in Web Audio synth (`sound.ts`), `@media print` styling (`print.css`), offline zero-storage pass-and-play `/couch`, expanded `presetVersion = 1` presets, multi-table Game Night tournament pods (`party-tournament.ts`), and 4th club shell locale **`fr` (Français)**.
- **`v2.6.1`–`v2.6.3` (`21a358b`, `b6dc7be`, `1f57d2b`, `a11f56e`, CI `51173841294`):** Added **Watchtower** (#16, 1–4p pure co-op, solo 1p table support + Game Night 2p floor fix), **Ink & Ridge** (#17, 1–8p flip-and-write survey), and **Gilded Bid** (#18, 3–5p sealed unique-bid auction).
- **`v2.7.1`–`v2.7.2` (`c67721b`, `9bf0d40`, CI `51176156589`):** Added **Crownlands** (#19, 2–5p area-majority command) and **Telegraph** (#20, 2–6p 4×4 signal grid patterns). Full verified totals: `102/102` Vitest files / `885/885` tests (`101/102` first pass + `tidecall-scorecard-store` `3/3` rerun), `6/6` production safeguards (`7.4s`), `26 passed / 4 skipped / 0 failures` across 13 Playwright specs (`56.0s`), entry JS **`103.90 kB` gzip** (`dist/index.js` `799.0kb`).

## Remaining execution queue

| Slice | Status | Dependencies / owner gates | Next concrete action |
|---|---|---|---|
| **2.0.1 + `v2.3.0`** · Real-world validation & `master` release | Waiting on owner hardware & approval | Physical phone/desktop, Safari/Firefox/Edge, VoiceOver/TalkBack/NVDA, PWA lifecycle, human playtests, cold `data/` restore, optional Tailscale Serve, Render check | Run `npm run check:release-browser` on latest `opentaverns-2.0/implementation`, complete [release-checkpoint.md](release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough), fix real defects, then promote to `master` when approved. |
| **v2.4.1–v2.4.4** · Architecture diet & parity | **Done locally** | None | Completed (`299f5f5`, `1bdf05d`, `a161cab`, `9a96aed`). |
| **v2.5.1–v2.5.5** · Audio, Couch Mode, presets/print, tournaments, `fr` | **Done locally** | None | Completed (`ab81362`, `8c349ce`, `ec93645`). |
| **v2.6.1–v2.6.3** · Watchtower, Ink & Ridge, Gilded Bid | **Done locally** | None | Completed (`21a358b`, `b6dc7be`, `1f57d2b`, `a11f56e`). |
| **v2.7.1–v2.7.2** · Crownlands & Telegraph (**20 games**) | **Done locally** | None | Completed (`c67721b`, `9bf0d40`). |
| **2.8.1** · Complete `GameAdapter` dispatch & flake fix | **Ready (active)** | None | Move `apply` + `botStep` for #13–#20 into `apps/server/src/game-registry.ts`, add `StandardRenderer` in `main.tsx`, bump `tidecall-scorecard-store` timeout. |
| **2.8.2** · Expand Couch Mode (`/couch`) to 11 games | **Ready** | `2.8.1` | Add `Gilded Bid`, `Crownlands`, `Telegraph`, `Ink & Ridge`, `Watchtower`, `Mosaic`, and `Starloom` with dynamic counts & privacy curtains. |
| **2.8.3** · Generic Standings Recaps, SVG/Rules polish & Series Awards | **Ready** | `2.8.1` | Generalize `trio-recap-store.ts`, add `RulesButton` + SVG emblems + sound cues on #16–#20, add Game Night Series Awards ribbon. |
| **2.8.4** · Full French (`fr`) rulebooks & 5th locale (`es`) | **Ready** | `2.8.3` | Lazy `apps/web/src/i18n/rules-fr.ts` (20 games) + Spanish (`es`) club shell/presets with 5-locale parity tests. |
| **v2.9.1–v2.9.5** · Railwright, Millbrook, Marketbell, Ironbridge, Lanterns (**25 games**) | **Ready** | `2.8.4` | Ship 5 genre-gap vertical slices through the `GameAdapter` registry (network, worker placement, market trading, 2p duel, co-op trick-taking). |
| **v2.1.0–v2.1.4** · Online club platform (`M08`–`M13`) | Blocked on owner policy & infra | Approved OIDC provider, production HTTPS origin, durable storage/backup SLA, signed erasure & moderation policies, VAPID keys | Lock prerequisites, then mount existing tested `club-*`, `async-*`, `matchmaking-*`, `party-inbox*` modules behind reversible flags with guests kept first-class. |
| **v3.0** · Scale & operations | Deferred (traffic-driven) | Real multi-instance load exceeding single-writer `data/` | Migrate to PostgreSQL + Redis pub/sub, encrypted PITR backups, privacy-safe metrics, and cross-browser Playwright CI matrix. |

## Cross-runtime handoff rules

Both Codex and Antigravity follow [ORCHESTRATOR.md](../ORCHESTRATOR.md) and share [development-progress.md](development-progress.md):
1. Sync `opentaverns-2.0/implementation`, verify clean state, and never restart completed `v2.0.0`–`v2.7.2` milestones.
2. Keep externally blocked owner/infrastructure work (`2.0.1`, `v2.1`, `v3.0`) clearly separated from completed local engineering.
3. Update this table only when a slice's status or gate actually changes; append concrete verification evidence to [development-progress.md](development-progress.md).
