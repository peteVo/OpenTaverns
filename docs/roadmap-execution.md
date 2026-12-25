# OpenTaverns — Active Execution Checklist

Updated December 25, 2026. Both **`master`** and **`opentaverns-2.0/implementation`** are synced at **`d02b0e1`** (CI [`51669928922`](https://github.com/peteVo/OpenTaverns/actions/runs/51669928922) green; **`25` playable games**, `25` lessons, `24` solo practices, **`15` Couch Mode games**, full EN/DE/VI/FR rulebooks, EN/DE/VI/FR/ES club shell). The full multi-horizon plan lives in [PLANS.md](../PLANS.md); detailed logs live in [development-progress.md](development-progress.md), and release evidence/rollback switches live in [release-checkpoint.md](release-checkpoint.md).

## Finished milestones summary (`v2.0.0` → `v2.9.5`)

- **`v2.0.0` (`c5612c2`, `master` tag `v2.0.0`, CI `50612313824`):** 12-game guest-first platform, retro Daylight/After Hours shell, EN/DE/VI, bundled fonts, 12 lessons / 11 solo practices, private Game Night, 12 role-limited reviews, unified `/archive`, safe static PWA shell, Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`.
- **`2.0.2` (`5d0cae6`, CI `50764119416`):** `actions/checkout@v7` & `setup-node@v7`, Chromium `browser-smoke` CI job, modularized server route/schema files.
- **`2.0.3` local (`5dd913f`, CI `50766236154`):** 96-word EN/DE/VI Cipher packs, `Casual`/`Standard` solo bot tiers (Mosaic, Wildways, Starloom, Guildforge), opt-in zero-storage-default Hearthlands tutorial resume.
- **`v2.2.1`–`v2.2.3` (`53fe96c`, `01259ce`, `b82dcec`):** Added **Collector** (2–4p), **Labyrinth** (2–4p), and **Deepvault** (2–5p).
- **`v2.3.1`–`v2.3.2` (`e5185f2`, `3d4fff5`, docs `3df8038`, CI `50771125120`):** Game Night multi-round series & rotating host, curated `presetVersion = 1` Werewolf & Night Transit presets, unanimous-consent shareable post-game recaps (`/replay/shared/:shareId`, immediate revoke), EN/DE/VI locale registry + key-parity tests + template exporter.
- **`v2.4.1`–`v2.4.4` (`299f5f5`, `1bdf05d`, `a161cab`, `9a96aed`):** Lazy rulebooks (`159.42 kB` → **`100.08 kB` gzip** entry JS), typed server & client `GameAdapter` registries, full EN/DE/VI rulebook parity, Archive Share/Consent UI, `TrioRecapStore`, and `PracticeDifficultyBar` across all remaining solo practices.
- **`v2.5.1`–`v2.5.3` (`ab81362`, `8c349ce`, `ec93645`, CI `51169105586`):** Opt-in Web Audio synth (`sound.ts`), `@media print` styling (`print.css`), offline zero-storage pass-and-play `/couch`, expanded `presetVersion = 1` presets, multi-table Game Night tournament pods (`party-tournament.ts`), and 4th club shell locale **`fr` (Français)**.
- **`v2.6.1`–`v2.6.3` (`21a358b`, `b6dc7be`, `1f57d2b`, `a11f56e`, CI `51173841294`):** Added **Watchtower** (#16, 1–4p pure co-op, solo 1p table support + Game Night 2p floor fix), **Ink & Ridge** (#17, 1–8p flip-and-write survey), and **Gilded Bid** (#18, 3–5p sealed unique-bid auction).
- **`v2.7.1`–`v2.7.2` (`c67721b`, `9bf0d40`, CI `51176156589`):** Added **Crownlands** (#19, 2–5p area-majority command) and **Telegraph** (#20, 2–6p 4×4 signal grid patterns).
- **`2.8.1`–`2.8.4` (`b497b05`, `fb47ec2`, `279c780`, `2a9881a`):** Full `GameAdapter` dispatch & `StandardRenderer`, `tidecall-scorecard-store` 15s timeout, `/couch` expanded to 11 games, generic standings recaps + SVG/`RulesButton` polish on #16–#20 + Series Awards, lazy French rulebooks (`rules-fr.ts`), and 5th club locale **`es` (Español)**.
- **`v2.9.1`–`v2.9.5` (`dbd398d`, `716e433`, `7436b6a`, `86dd791`, `9d5a889`):** Added **Railwright** (#21, 2–5p network builder), **Millbrook** (#22, 2–4p worker placement, 8 blocking slots), **Marketbell** (#23, 2–6p sealed market trading), **Ironbridge** (#24, 2p asymmetric tactical duel), and **Lanterns** (#25, 2–5p co-op trick-taking missions, `CREW` outcome). Full 25-game verified totals: **`107/107` Vitest files / `899/899` tests**, `6/6` production safeguards (`3.9s`), **`36 passed / 4 skipped / 0 failures`** across 18 Playwright specs (`1.2m`), entry JS **`106.83 kB` gzip** (`dist/index.js` **`842.3kb`**).

## Remaining execution queue

| Slice | Status | Dependencies / owner gates | Next concrete action |
|---|---|---|---|
| **2.0.1** · Real-world validation | Waiting on owner hardware & approval | Physical phone/desktop, Safari/Firefox/Edge, VoiceOver/TalkBack/NVDA, PWA lifecycle, human playtests, cold `data/` restore, optional Tailscale Serve, Render check | Complete [release-checkpoint.md](release-checkpoint.md#december-20-release-prep-audit--owner-acceptance-walkthrough) and fix real defects observed with friends. |
| **v2.4–v2.9** · Architecture, craft, locales & games #16–#25 | **Done locally & merged to `master`** | None | Completed (`d02b0e1`, CI `51669928922`). |
| **2.10.1** · Lobby, LAN Join & Table Flow | **Ready** | None | Open QR code + readable LAN URL, startup LAN URL print, kick idle seat, in-lobby game switcher / keep table after match, and live lobby bot difficulty (`Casual`/`Standard`). |
| **2.10.2** · 25-Game Shelf Discoverability | **Ready** | None | Search, category filters, "Random game for N players", estimated playtimes for all 25 games, and compact mobile cards (`Home.tsx`). |
| **2.10.3** · Mobile Turn Alerts, Touch Polish & 5-Locale / Audio Parity | **Ready** | None | Tab title turn alert + sticky cue, `playCue` on remaining 11 classic games, `uiLocale` in `ClubLobby.tsx` & `CouchMode.tsx`, lazy `rules-es.ts` (25-game parity), misclick guard & `lanterns.css` contrast tweak. |
| **2.11.1** · Legacy `GameAdapter` Migration (`#1–#12`) | **Ready** | `2.10.1` | Move remaining `apply`, `botStep`, `timeout`, and `scenario` dispatch out of `apps/server/src/index.ts` into `game-registry.ts` and simplify `apps/web/src/main.tsx`. |
| **2.11.2** · Expanded Presets & Cross-Browser Smoke CI | **Ready** | None | Add `presetVersion = 1` variants for `#16–#25` (`presets.ts`) and Firefox + WebKit smoke jobs in `.github/workflows/ci.yml`. |
| **v2.1.0–v2.1.4** · Online club platform (`M08`–`M13`) | Blocked on owner policy & infra | Approved OIDC provider, production HTTPS origin, durable storage/backup SLA, signed erasure & moderation policies, VAPID keys | Lock prerequisites, then mount existing tested `club-*`, `async-*`, `matchmaking-*`, `party-inbox*` modules behind reversible flags with guests kept first-class. |
| **v3.0** · Scale & operations | Deferred (traffic-driven) | Real multi-instance load exceeding single-writer `data/` | Migrate to PostgreSQL + Redis pub/sub, encrypted PITR backups, privacy-safe metrics, and cross-browser Playwright CI matrix. |

## Cross-runtime handoff rules

Both Codex and Antigravity follow [ORCHESTRATOR.md](../ORCHESTRATOR.md) and share [development-progress.md](development-progress.md):
1. Sync `opentaverns-2.0/implementation`, verify clean state, and never restart completed `v2.0.0`–`v2.9.5` milestones.
2. Keep externally blocked owner/infrastructure work (`2.0.1`, `v2.1`, `v3.0`) clearly separated from completed local engineering.
3. Update this table only when a slice's status or gate actually changes; append concrete verification evidence to [development-progress.md](development-progress.md).
