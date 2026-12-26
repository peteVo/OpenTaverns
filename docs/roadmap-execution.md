# OpenTaverns — Active Execution Checklist

Updated December 26, 2026. **`opentaverns-2.0/implementation`** completed **`v2.0.0`–`v2.11.2`** locally (`4bfc08a`, CI [`51913548658`](https://github.com/peteVo/OpenTaverns/actions/runs/51913548658) `success`; `master` remains at `d02b0e1`). Full multi-horizon plan lives in [PLANS.md](../PLANS.md); historical logs live in [development-progress.md](development-progress.md).

## Finished milestones summary (`v2.0.0` → `v2.11.2`)

- **`v2.0.0`–`2.0.3` (`c5612c2`, `5d0cae6`, `5dd913f`):** 12-game guest-first platform, retro Daylight/After Hours shell, Apache-2.0 `LICENSE`/`NOTICE`, `vitest ^5.1.2`, modular server routes, Chromium CI, 96-word EN/DE/VI Cipher packs, `Casual`/`Standard` solo bots.
- **`v2.2`–`v2.9` (`d02b0e1`, CI `51669928922`):** Expanded to **25 games / 25 lessons / 24 solo practices / 15 offline `/couch` titles**; added Game Night series/tournament pods, unanimous-consent shared replays, lazy rulebooks (`en|de|vi|fr`), ES club shell, muted-by-default Web Audio synth, and `@media print`.
- **`v2.10`–`v2.11` (`94c9a4c`, `1c62cf8`, `7726d5e`, `c3e8d4b`, `4bfc08a`, CI `51913548658`):** Open QR + LAN URL + startup print, seat kick, in-lobby/post-game switch, live bot difficulty; 25-game shelf search/category chips/random picker/playtimes; mobile turn alerts & classic audio cues; lazy Spanish rulebooks (`rules-es.ts`, EN/DE/VI/FR/ES parity); unified 25-game `GameAdapter` dispatch (`dist/index.js` `841.0kb`); `#16–#25` 5-locale presets; Firefox/WebKit CI matrix. Totals: **`108/108` Vitest files / `901/901` tests**, `6/6` production safeguards, **`15 passed / 4 skipped / 0 failures`** across 8 E2E specs, entry JS **`109.62 kB` gzip**.

## Active execution queue (`v2.12`–`v2.14`)

| Slice | Status | Next concrete action |
|---|---|---|
| **2.12.1** · Live presets, pause/resume, seat-bot, nudge & reactions | **In progress** | Add `presetsForGame`, `/preset`, `/pause`, `/seat-bot`, `/nudge`, `/react` + `ClubLobby` & in-match table bar + unit/E2E tests. |
| **2.12.2** · TV Display Mode & `npm run host` | Pending | Add lazy public-only `TvDisplay` (`?display=tv`) and `scripts/host-lan.mjs`. |
| **2.13.1** · Couch Mode (`15` → `19`) & custom Cipher packs | Pending | Add Lanterns/Wildways/Tidecall/Saigon Grid to `/couch` and ephemeral custom word packs to Cipher. |
| **2.13.2** · Multi-Game Night playlists & 5-locale boards | Pending | Add backward-compatible `playlist` to Game Night series and FR/ES translations for `#13–#25`. |
| **2.14.1** · **Chalice** (#26, 3–6p bluffing) | Pending | Headless engine, 1,000-match sim, UI/Rules/lesson/practice, Couch Mode (`20`), E2E. |
| **2.14.2** · **Scriptorium** (#27, 2–4p deck-builder) | Pending | Headless engine, 1,000-match sim, UI/Rules/lesson/practice, Couch Mode (`21`), E2E. |
| **2.14.3** · **Courtyard** (#28, 1–5p polyomino) | Pending | Headless engine, 1,000-match sim, UI/Rules/lesson/practice, Couch Mode (`22`), E2E. |
| **2.14.4** · **Beacon** (#29, 3–8p co-op word clues) | Pending | Headless engine, 1,000-match sim, 5-locale packs, UI/Rules/lesson/practice, E2E. |
| **2.14.5** · **Compass** (#30, 3–6p exact-bid trick-taking) | Pending | Headless engine, 1,000-match sim, UI/Rules/lesson/practice, Couch Mode (`23`), E2E. |
| **2.14.6** · Final verification & doc reconciliation | Pending | Full suite, bundle guard (`< 125 kB` gzip), CI green, reconcile docs (**30 games**). |

## Deferred external / owner gates

| Slice | Status | Dependencies / owner gates |
|---|---|---|
| **2.0.1** · Real-world validation | Waiting on owner hardware | Physical phones/tablets, Safari/Firefox/Edge, manual AT speech, PWA install/update, human playtests, cold `data/` restore, optional Tailscale Serve, Render check. |
| **v2.1.0–v2.1.4** · Online club platform (`M08`–`M13`) | Blocked on owner policy & infra | Approved OIDC provider, production HTTPS origin, durable storage/backup SLA, signed erasure & moderation policies, VAPID keys. |
| **v3.0** · Horizontal scale | Deferred (traffic-driven) | Multi-instance load exceeding single-writer `data/`. |
