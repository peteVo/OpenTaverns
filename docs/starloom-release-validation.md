# Starloom release validation

Local evidence for the Starloom implementation on 2026-11-20. This is not a deployment or human playtest report.

## Synchronization and preservation

The first operation inspected Git before architecture or implementation. The Linux workspace is `/home/petevo/Projects/OpenTaverns`; the Windows path in the request is unavailable on this machine. `master` tracked `origin/master` at `https://github.com/peteVo/OpenTaverns`. Fetch succeeded; local and remote were both `b5b896b370a2741976e96653eb65a93aca48fd4a` (`fix: restore dark home and isolate Rules button styles`), divergence 0/0. The configured rebase mode initially refused a dirty pull. `git -c pull.rebase=false pull --ff-only` then succeeded with “Already up to date,” without changing configuration, stashing, discarding work or rewriting history.

Created `starloom/implementation`. Existing uncommitted Clockwork/platform/design changes were retained and backed up outside the repository before Starloom edits. No push or deployment was performed. Shared modified files include both pre-existing Clockwork integration and the new Starloom dispatch; they should not be mistaken for wholly new Starloom changes.

## Starloom file manifest

New headless package: `packages/starloom/package.json`; `packages/starloom/src/types.ts`, `catalog.ts`, `activation.ts`, `index.ts`, `client.ts`, `bot.ts`, `simulate.ts`, `scenarios.ts`, `rules.ts`, `engine.test.ts`.

New renderer: `apps/web/src/Starloom.tsx`, `StarloomArt.tsx`, `starloom.css`, `starloom-text.ts`.

Integration edits: `apps/server/src/index.ts`, `apps/server/src/persistence.test.ts`, `apps/server/package.json`, `apps/web/package.json`, `apps/web/src/main.tsx`, `Home.tsx`, `ManageTables.tsx`, `Rules.tsx`, `platform.css`, `scripts/simulate.mjs`, `package-lock.json`.

New browser checks: `tests/e2e/starloom.spec.ts`. A narrow fixture correction in `tests/e2e/wildways-clock.spec.ts` connects the host before the guest; concurrent initial connections could legitimately transfer the Away host and make the fixture's start request fail. The existing host-transfer behavior and Wildways engine are unchanged. Fifteen pre-existing Clockwork source/test files were hash-compared against the pre-Starloom backup and remained identical. Final runs use the existing configurable Chromium executable path; Starloom did not change the existing Playwright configuration.

Documentation: `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, `apps/web/.impeccable/surfaces/apps-web-src-starloom-tsx.md`, `docs/ARCHITECTURE.md`, `docs/CURRENT_STATUS.md`, `docs/DECISIONS.md`, `docs/design-system.md`, `docs/starloom-engine.md`, `docs/starloom-release-validation.md`, `docs/starloom-simulation.json`, `docs/starloom-design-review.md`. Captures: `docs/images/starloom/{observatory-desktop,phone-draft,phone-purchase,light-phone,results-phone}.png`.

The repository also contains pre-existing uncommitted Clockwork files and integration changes. Those were not replaced or committed by this task. Existing unrelated game engine packages were not edited. There are no new external runtime dependencies.

## Baseline

- Tests: 381 passed, 1 timed out in the existing Clockwork 2,000-snapshot property test at its five-second limit. No assertion failure.
- Typecheck, ESLint and production build passed.
- Eight games existed on disk, including the local Clockwork implementation. The actual sources, rather than older seven-game documentation, determined integration scope.

## Implemented and exercised

All 16 instrument types and all nine Discovery definitions are implemented with the requested values. Six rounds, rotating snake draft, independent seeded dice, exact two-stage effects, Focus, persistent market, slot constraints, atomic purchases, Discovery races, scoring and shared ties are headless rules. The existing server provides authenticated seats, strict schemas, exact revisions, persisted action IDs, reconnect, latest-tab control, spectators, bots, timers, snapshots and fresh-seed rematches.

The UI includes original SVG astronomical geometry and four pip patterns, exact shared-engine previews, resource/score breakdowns, public observatory inspection, purchase selection and confirmation, causal activation ledgers, history, final observatories and round scores, dismissible guidance, themes, and EN/DE/VI text and shared Rules.

## Engine and simulation evidence

The Starloom engine suite has 71 tests, including each instrument's exact match/nonmatch/output/copies/Focus and purchase behavior, two-stage thresholds and nonrecursion, every Discovery threshold, malicious/stale actions, projections, full matches at every supported player count, all-Transmission and upgrade strategies, timeouts, serialization, corruption checks, generated loadouts and eleven legal development replay scenarios. The entire repository suite passed **453/453** with `npm test -- --maxWorkers=1`.

An earlier parallel run under simultaneous simulation/browser CPU load timed out the existing Clockwork property test and Werewolf 18-seat simulation at their five-second limits (451 assertions passed). A one-worker full rerun passed without increasing timeouts or changing unrelated engines. These failures are recorded rather than omitted.

The final 1,000-match run used strict event-ledger invariants: 250 games each at 2,3,4,5 players, seeds1–250. All finished. No deadlocks, invalid actions or invariant failures. There were 42,000 committed die activations; all sixteen instrument types appeared in activation metrics. Full data: [starloom-simulation.json](starloom-simulation.json).

| Players | Average score | Instruments/player | Focus used/player | Seat wins, including shared wins |
|---|---:|---:|---:|---|
| 2 | 38.56 | 3.36 | 1.47 | 128,122 |
| 3 | 35.94 | 3.16 | 1.45 | 65,92,96 |
| 4 | 35.21 | 3.22 | 1.48 | 56,73,57,67 |
| 5 | 34.00 | 3.09 | 1.50 | 49,46,48,57,54 |

Bot behavior favors Transmission for slightly more than half its dice but still buys roughly three instruments per player. Focus is used substantially. Spectrum Atlas and Threefold are usually claimed; 5-output objectives are harder, especially Deep Scan. All nine objectives were claimed somewhere in the run. The sample shows strategy and objective-frequency differences; it does not establish human balance or eliminate seat advantage. No costs, thresholds or scoring rules were changed. One standard bot difficulty is provided.

## Browser and design evidence

Two batched Impeccable self-review rounds used actual Chromium captures, then an independent finish reviewer inspected the evidence. Desktop1440, phone320/360/390, tablet768 and landscape844 were exercised. The 79-capture matrix includes collection/lobby, selected dice, track previews, Focus controls, buying, linked reactions, Discoveries, six instruments, late game, results, reconnect, spectator, light/dark and German/Vietnamese Rules. Source detector: zero primary findings; advisory new palette colors are registered by the documenter. Existing platform Fraunces remains intentional under the existing narrow font ignore; no new suppression or unrelated typography change.

The reviewer requested exposing Transmission above phone confirmation, promoting the exchange during purchase, and updating product/design records. Those requests are tracked in [the design review](starloom-design-review.md). Matching recaptures and the final verdict are recorded there. Gameplay controls have measured44px targets, no measured horizontal overflow, accessible names, native buttons/details, visible focus, reduced-motion CSS and concise live score announcements. The fixed confirmation has an explicit browser check for track occlusion at320/360/390. A subsequent Chromium accessibility-tree check caught generic resource-number spans; explicit named image roles now announce Insight, Energy and Prestige. Keyboard dice/track selection passed, and emulated reduced motion reports no activation animation. Actual screen-reader speech remains unverified.

## Final command record

- `npm run typecheck`, `npm run lint`, `npm run build`: passed on the final source.
- `npm test -- --maxWorkers=1`: 453 passed across11 files, including nine-game restart persistence.
- Production Chromium security selection (`--grep 'production|server rejects forged actions'`): 5 passed, covering Starloom seed/debug/system-action restrictions and existing game protections.
- Review correction selection: takeover, real45-second no-Focus timeout and actual purchase confirmation passed; the complete79-capture matrix passed after the phone fixes.
- An earlier full browser run recorded a test-title mismatch after its title was edited during collection and the Wildways fixture connection-order race described above. The long stable rerun recorded62 passed,5 intentional skips and1 failure in the cached old Wildways fixture. A fresh worker loaded the corrected host-first fixture and passed it (1.1s; command1/1 passed). Thus all63 exercised development cases have passing evidence, but the whole-suite command itself did not exit green; it was not run a third time after the targeted correction. Production-only checks passed separately (5/5).

## Scope and limits

No optional sound framework, alternate bot difficulties or standalone Rules system were added. Physical-device touch quality, actual screen-reader use, color-vision hardware evaluation, human match duration and human strategy balance remain unverified. Browser-sized Chromium checks do not certify those. Deployment, multi-process scaling and a clean install on another computer were not tested. Existing single-process/persistent-disk platform limits remain.

## Handoff

Changes remain uncommitted on `starloom/implementation`; HEAD is the synchronized upstream commit `b5b896b370a2741976e96653eb65a93aca48fd4a`. No push or deployment occurred. Shared files already contained Clockwork work before this task, so no mixed commit was created. All local QA servers started for this task were stopped. Review captures and reproducible simulation evidence are retained; runtime test snapshots remain ignored.
