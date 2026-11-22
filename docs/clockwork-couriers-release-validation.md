# Clockwork Couriers release validation

Local evidence collected 2026-11-06 from baseline `b5b896b` on Linux. Nothing was pushed or deployed. The starting tree was clean. The implementation adds an eighth game without modifying any incumbent rules package.

## Baseline

README, AGENTS, current status, decisions, architecture, network/storage conventions, Tidecall simultaneous projections and installed Impeccable instructions were inspected first. Initial check attempts could not find dependencies; `npm ci` installed the existing lockfile. An untouched archive of the baseline then passed:

- `npm test`: 346 tests, 9 files. The first sandboxed attempt denied localhost port 3106; the authorized rerun passed, including persistence.
- `npm run typecheck`, `npm run lint`, `npm run build`: passed.

No pre-existing functional check failure remained after dependencies and local-server permissions were available. Microsoft Edge was unavailable on this machine; browser validation uses installed Chromium via the new optional `OPENTAVERNS_BROWSER_PATH=/usr/bin/chromium` override. The default Edge channel is retained.

## Implementation and automated evidence

The engine implements 49 connected intersections, ten permanent barriers, twelve depots, safe round closures, private three-command locks, deterministic simultaneous contests/swaps/dependencies/cycles, two conserved passes, four public contracts, automatic parcel sequencing, eight rounds, exact delivery scoring and shared tie victories. The shared server provides strict schemas, per-viewer state, match/revision checks, idempotency, latest-tab control, timers, saved locks, restart/reconnect, spectators, Away takeover and fresh rematch seeds.

The 382-test unit/restart run passed after integration. New tests cover 2,000 generated movement snapshots in multiple iteration orders, every named collision case, program privacy/validation, parcel sequencing, seeded full matches at all four player counts, serialized restore/replay, final-tick scoring and invariant-checked development scenarios. The existing persistence suite now restores all eight games, including Clockwork's private lock and retry acknowledgement.

Browser validation includes complete independent-session matches, same-planning-revision locks, malicious outcomes/identity/schema rejection, immutable locks, retry IDs, old-match rejection, spectators, reconnect, mobile draft persistence, reorder, pass attachment, Rules preservation, keyboard controls, latest-tab control, Away takeover and an actual 45-second FAST planning timeout. Production refuses local development scenarios and debug state. Development-only clock advances require the existing local admin-key boundary.

The full production browser run exercised 60 checks: 39 passed and 20 development-only checks skipped; one takeover fixture failed because it allowed the invited seat to connect first and inherit host privilege. The fixture now establishes the intended host connection before navigating the second player. The corrected production takeover test passed three independent repeats (7.8 seconds total). The final full development browser suite passed **56 checks with 4 intentional skips in 13.6 minutes**, including all eight games, real timers, privacy, reconnect, multiplayer, rematch, localization and development scenarios. Clockwork completed independent matches at every count from 2–5; the five-seat test also reconnected after pickup and delivery. Other failures encountered during implementation were corrected test selectors, a test-controller handshake race, and a restart-test acknowledgement matcher; none are suppressed. A final additional five-player phone test exposed repeated Vietnamese points units overflowing at 320px. The compact five-player strip now omits repeated unit text at ≤360px while full standings and item titles retain points context. The targeted production browser check passes en/de/vi at 320/360/390 and five two-digit stress labels. The independent reviewer scored that single correction resolved; the token guide and sidecar were rechecked. Synthetic 88 labels exist only in this test’s layout-stress DOM, never authoritative game state or shipping values.

## Reproducible simulations

The release sample is 250 matches per count, 1,000 total. Raw command outputs are normalized in [clockwork-couriers-simulation.json](clockwork-couriers-simulation.json).

| Players | Seeds | Mean points/player | Deliveries/player | Seat victories, including shared wins |
| --- | --- | ---: | ---: | --- |
| 2 | 1000–1249 | 13.540 | 2.500 | 123, 136 |
| 3 | 1250–1499 | 12.600 | 2.372 | 81, 84, 93 |
| 4 | 1500–1749 | 10.450 | 1.944 | 70, 63, 61, 62 |
| 5 | 1750–1999 | 9.577 | 1.850 | 42, 61, 52, 53, 51 |

All 1,000 matches completed, with zero deadlocks, illegal actions, invariant violations and zero-delivery matches. Invariants prevent overlapping robots, duplicated contract IDs, double scoring and inconsistent pass counts. Projections are checked in the simulation; malicious wire actions are covered separately by browser tests.

Initial bot evidence found four zero-delivery matches and speculative token use. Public collision memory now penalizes repeated jammed cells and staggers retries; public route estimates restrict token spending. The revised sample eliminated zero-delivery matches and raised successful contest wins per spent pass to 12.0% / 16.0% / 17.9% / 15.8%. Passes can legitimately be spent without a contest or fail after winning one. The 3/5/8 delivery values remain unchanged: observed delivered contract values remain diverse, with no severe seat concentration. Organic bot cycles were not observed; deterministic four-robot cycle tests verify that rule explicitly. This evidence does not establish human strategy balance or measured 20–30-minute playtime.

Reproduce with `npm run simulate -- --game clockwork-couriers --games 250 --players N --seed S` using each row's first seed.

## Impeccable design and browser evidence

Impeccable context, new-work, craft-floor, responsive/hardening guidance, the actual concept seed and its finish-review/documentation workflow were used. The user explicitly chose code-first within the pinned miniature clockwork city brief. The surface contract is committed under `apps/web/.impeccable/surfaces/`. No commercial artwork, generated raster asset, 3D engine or external runtime dependency was introduced. Original city geometry, twelve depot pictograms and five numbered robot silhouettes ship as SVG.

Two batched visual rounds used actual Chromium at 1440, 390, 320, 360 and 768 pixels. States included collection, lobby, planning/preview, lock, reveal, movement outcomes, contest, priority win/tie, chain, four-robot cycle, pickup, delivery, roadworks, late game, scoring, shared victory, reconnect, spectator, dark theme and German/Vietnamese Rules. Captures were opened and inspected. Automated checks confirmed no horizontal overflow and programming targets at least 44×44 pixels.

The first critique moved scores above the board, compacted the phone commit row, added immediate traffic explanations and a ledger link, and corrected the collection volume's placement and teal treatment. The second round confirmed those changes. The detector ran once on changed markup and returned `[]`.

The independent finish review found two material issues: terminal next-round copy and local hover styling leaking into shared Rules. Both were fixed in one batch. Recaptures at desktop/390/320 and actual en/de/vi hovered-close contrast checks ≥4.5 confirmed the corrections. The same reviewer returned **ship for those two scored fixes**, without claiming a second whole-surface review. No approved raster comp or catalog QUALITY BAR card existed; review authority was the user-pinned code-led contract.

## Final commands

- `npm test`: **382 passed**, 10 files.
- `npm run typecheck`, `npm run lint`, `npm run build`: **passed**.
- `OPENTAVERNS_BROWSER_PATH=/usr/bin/chromium npm run test:e2e -- --development`: **56 passed, 4 intentional skips**; all eight games covered.
- Full production `npm run test:e2e` with the same browser override: **39 passed, 20 intentional skips**, one corrected fixture race; the corrected takeover check then passed **3 production repeats**. Production-only security checks passed in the full run.
- Additional production browser check for five narrow localized couriers: **passed**, after the scoped overflow correction.
- Four 250-match `npm run simulate` runs at 2–5 seats: **1,000 complete**, zero deadlocks, illegal actions, invariant violations or zero-delivery matches. `--seed 0` was additionally verified.
- `git diff --check`: **passed**. Private runtime data, credentials, generated builds and unrelated files are excluded from the diff.

## Remaining practical checks

Real phone hardware, screen-reader speech, Windows high-contrast behavior, and human playtime/strategy balance are unverified. The renderer supplies keyboard buttons, visible focus, reduced motion, non-color robot identity, score announcements and localized Rules; viewport automation does not substitute for those hardware checks. Only a standard heuristic bot difficulty ships. Sound is omitted because the platform has no shared game audio infrastructure.
