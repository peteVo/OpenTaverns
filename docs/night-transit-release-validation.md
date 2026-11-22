# Night Transit release validation

Local implementation evidence, 2026-11-20 through 2026-11-22. This is not a deployment, physical-device certification or human playtest report.

## Remote synchronization and preservation

Git synchronization was the first task before architecture inspection or source edits. The available Linux checkout is `/home/petevo/Projects/OpenTaverns`; the requested Windows path is not mounted here. The starting branch was `starloom/implementation`, without its own upstream. `master` tracked `origin/master`; the remote was `https://github.com/peteVo/OpenTaverns`. Fetch/prune succeeded, HEAD versus origin/master was0/0, and `git -c pull.rebase=false pull --ff-only origin master` succeeded with “Already up to date.” The synchronized HEAD was `b5b896b370a2741976e96653eb65a93aca48fd4a` (`fix: restore dark home and isolate Rules button styles`).

Created `night-transit/implementation` at that commit. Existing tracked and untracked Clockwork Couriers, Starloom and platform work was retained. A source-only diff and untracked archive were initially made under `/tmp/night-transit-baseline`; temporary files were lost when the machine resumed, but the working tree remained intact. No destructive Git commands, mixed implementation commit, push or deployment occurred. Shared files contain contributions from the earlier local integrations as well as Night Transit; their entire diffs are not solely this task.

## Exact Night Transit file manifest

New package: `packages/night-transit/package.json`; `packages/night-transit/src/{types,city,deduction,index,client,bot,simulate,scenarios,rules,engine.test}.ts`.

New renderer: `apps/web/src/{NightTransit.tsx,NightMap.tsx,night-transit.css,night-text.ts}`.

Integration edits: `apps/server/src/index.ts`, `apps/server/src/persistence.test.ts`, `apps/server/package.json`, `apps/web/package.json`, `apps/web/src/main.tsx`, `apps/web/src/Home.tsx`, `apps/web/src/ManageTables.tsx`, `apps/web/src/Rules.tsx`, `apps/web/src/platform.css`, `scripts/simulate.mjs`, `package-lock.json`.

New browser suite: `tests/e2e/night-transit.spec.ts`. The existing Playwright executable-path support, Wildways host-first fixture correction, `.gitignore` and shared Rules typography changes predate Night Transit. No unrelated game engine was edited and no new external runtime dependency was added.

Documentation: `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, `apps/web/.impeccable/surfaces/apps-web-src-nighttransit-tsx.md`, `docs/ARCHITECTURE.md`, `docs/CURRENT_STATUS.md`, `docs/DECISIONS.md`, `docs/design-system.md`, `docs/night-transit-engine.md`, `docs/night-transit-release-validation.md`, `docs/night-transit-design-review.md`, `docs/night-transit-simulation.json`, `docs/night-transit-map-analysis.json` and selected browser captures under `docs/images/night-transit/`.

## Baseline

Nine games existed on disk, including the uncommitted Clockwork and Starloom implementations. Before Night edits, `npm test -- --maxWorkers=1` passed453 tests across 11 files. Typecheck, ESLint and the production build passed. Older seven-game status text is preserved as historical evidence.

## Rules and cooperation

The original fictional city has100 numbered stations and217 bidirectional typed edges:173 Street,30 Tram,14 Metro. Four validated start rosters distribute five agents; the public candidate pool excludes starts within three graph steps of an agent and requires escape options. The graph is connected and contains an original river/crossing structure, not a commercial board topology.

Measured [graph analysis](night-transit-map-analysis.json) gives2–10 distinct neighbors per station and a10-step all-transport diameter. Station46 is the most central by mean shortest-path distance (2.768). The four start rosters provide26,47,28 and39 public Shadow candidates respectively; every candidate is at least three moves from every starting agent. This identifies a meaningful initial-uncertainty difference for human balance testing, not proof that the rosters are equally strong.

Exactly one Shadow and five Detective agents exist for 2–6 seats. Round-robin assignment balances agents among Detective players. Every Detective shares the capture/trap victory or escape defeat; no individual scores, competitive Detective rewards or rival objectives exist.

All requested starting tickets and special resources are implemented. Movement requires graph edges, ownership, phase, tickets and occupancy. Double Moves are fully atomic, including both Veil costs and exact intermediate sightings. Reveal steps remain3,8,13,18. After actual Shadow step 20, all eligible Detective responses occur before an uncaptured Shadow wins. Capture ends the game immediately. No legal Shadow escape at its next turn gives shared Detective trap victory.

Detectives share public agent inventories, three annotation kinds and short per-player team notes. Personal notes remain private to their author. Coordination uses a private revision without spending a turn or resetting its deadline. This lightweight notes/ping system provides team communication without a separate chat framework.

## Security and continuity

The server constructs role-specific allowlisted projections. Live Detective and spectator payloads contain no hidden Shadow station, route truth, actual veiled transport, RNG state or seed. Only the Shadow receives its own true station. Scheduled sightings disclose their exact historical leg; a later hidden leg removes the live marker. Full route truth appears only after game over. Team notes/pings remain hidden from Shadow/spectators even then.

The deduction assistant reads only public candidate starts and chronological evidence: typed clues, movement-time occupancy snapshots, exact sightings and non-capture evidence. Double legs are processed separately. It never reads the hidden current station or substitutes truth when the candidate set is empty. A consistency failure throws. Detective bots use the same public knowledge, with complementary interception assignments; the Shadow bot uses its authorized role view and bounded escape-risk estimates. One standard bot difficulty is implemented.

Existing authenticated sessions, strict schemas, action IDs, exact revisions, match IDs, latest-tab handling, atomic snapshots, reconnect, disconnect grace, takeover and rematches are reused. Human timeout fallback never spends Shadow specials; unattended Detectives wait without ticket cost. Rematches preserve chosen sides under the disclosed lobby policy and generate a fresh seed, resetting the case and notes.

## Engine and simulation

The 48-test Night suite covers map/assignments across player counts and seeds, typed movements and tickets, ownership/phase/stale actions, occupancy, capture and trap, exhausted specials, atomic Double rejection, reveal timing, final response, public deduction and historical occupancy, serialized privacy, restored state, corrupt state rejection, role-authorized bots and18 valid development scenarios.

A final repeat of 1,000 invariant-checked simulations exactly reproduced the retained [simulation data](night-transit-simulation.json):200 matches for each 2–6 seat count, distinct seed ranges1–200 through 801–1000. Roles rotate by seed. There were zero invalid actions, deadlocks or invariant failures. Any rejected bot action or stalled game throws with seed, players and action index; zero counters describe a successful run, not a separate adversarial-client audit.

| Seats | Detective wins | Shadow wins | Mean Shadow steps | Traps | Mean possible locations |
|---|---:|---:|---:|---:|---:|
| 2 | 160 | 40 | 13.895 | 47 | 17.25 |
| 3 | 141 | 59 | 14.74 | 36 | 16.69 |
| 4 | 140 | 60 | 14.655 | 25 | 16.57 |
| 5 | 160 | 40 | 13.885 | 33 | 17.73 |
| 6 | 159 | 41 | 14.24 | 32 | 17.25 |

The 760/240 team split warrants human testing. Bots with exact public deduction are not a human balance model; these results do not prove a fair role win rate, map centrality balance or the estimated25–45-minute duration. Both specials are used, graph travel remains legal and candidate sets remain consistent. No ticket counts, step limits, reveal schedule or map balance rules were changed in response to these bot statistics.

## Visual, mobile and accessibility evidence

Actual Chromium runs covered desktop 1440, portrait 320/360/390, tablet 768 and landscape 844, both roles and the key pursuit states. Two implementation/refinement passes were followed by an independent Impeccable finish review and matching correction captures. Original SVG map geometry and authored role/transport marks ship directly in code; no generated raster artwork or map SDK ships. Screenshot copies are browser evidence, not production art assets.

The review found Street ticket contrast, an unqualified duration estimate and missing spaces in localized step copy. Corrections separate accessible text colors from quieter route strokes, label duration estimates in EN/DE/VI, and repair Rules/control spacing. The documenter merges the new local tokens with the preserved existing game identities. The independent reviewer returned `disposition: ship` for all four scored fixes, without re-certifying the whole surface. See [the independent review](night-transit-design-review.md) for its exact scope.

Browser checks measured at least44px for map, route and confirm controls and no document horizontal overflow at tested widths. Actual emulated two-touch pinch, mouse pan/wheel and station-search keyboard alternatives changed camera/selection without committing movement. Phone movement confirmation, notebook access, true private two-leg previews, themes and German/Vietnamese Rules were exercised. Accessibility-tree checks confirmed named tickets, resources, station, turn and public clues for both roles; keyboard route preview passed. Emulated reduced motion returned zero transition duration and no animation. These checks do not verify actual screen-reader speech or physical touch hardware.

## Final command results

- `npm test -- --maxWorkers=1`:501 passed across12 files (77.85s), including all ten games and restart/privacy persistence.
- `npm run typecheck`, `npm run lint` and `npm run build`: passed on the application source. Typecheck and lint passed again after the fixture-only correction.
- Production-only Chromium selection (`--grep 'production|server rejects forged actions'`), separate isolated port 3103: 6 passed (6.8s).
- Final corrected Impeccable capture matrix: 1 passed (1.0m),189 captures at six widths. Accessibility-tree/keyboard/reduced-motion probe: passed for both roles.
- `npm run simulate -- --game night-transit --games 200 --players N --seed S`, five runs for N=2…6 and S=1,201,401,601,801:1,000 completed; exact reproduction of the retained data.
- Full ten-game development browser command: 69 passed,6 intentional skips,1 failure (17.5m). The failure was the connected-seat fixture race described below. The six skipped cases are a development-only optional legacy scenario matrix and five production-only cases; production protections were exercised separately. All existing-game cases passed.
- Connected-seat fixture correction: map pan/wheel/two-touch pinch/keyboard test passed 5/5 consecutive repetitions (13.6s).
- Complete Night development browser rerun: 7 passed,1 production-only skip (1.9m), including the corrected gesture test, six-player full match/privacy/reconnect/rematch, phone Double+Veil, practice/settings/notebook, six-width matrix, real45-second fallbacks and Shadow takeover.
- Thus all 70 exercised development cases have passing evidence across the full and correction runs, with all 63 existing-game/shared cases passing in the full run. The full command itself exited with one fixture failure; it was not rerun wholesale after the test-only correction. This record does not label that command green.

## Earlier failures and corrections

Early browser checks exposed a real lobby settings race and a phone notebook obstructed by the movement drawer. Optimistic settings with serialized saves, a disabled start during configuration, and separate Movement/Notebook dock controls corrected those behaviors. A disabled native-option assertion was also changed to inspect the actual `HTMLOptionElement.disabled` property. Fresh practice and complete capture selections passed afterward.

On the resumed machine, an ordinary sandbox unit run passed499 tests but could not start the persistence server (`listen EPERM` on3106); its two tests were skipped after suite setup failed. The authorized local-binding rerun passed all501. Temporary standalone accessibility/production probe files caused three lint errors (an unused import and empty retry catches); moving those completed helpers out of the lint tree restored a passing lint run. An initial accessibility probe expected resource labels ending “remaining”; the UI correctly named them “left.” The corrected probe passed without an application change.

The first complete browser run exposed a Night map-gesture fixture race: it issued start immediately after navigation, before the host seat was connected. The failure occurred before map interactions. The fixture now waits for the rendered lobby and an authenticated connected human seat, then checks the start response with its diagnostic body. Five repeated gesture checks and the complete Night suite passed. This run and its correction are recorded above rather than counted as a clean whole-suite command.

## Limits and handoff

No optional sound framework or alternate bot difficulty was added. Lightweight team notes/pings replace a full conversational chat service. No automatic side-swap policy was introduced. Real human role balance, play duration, physical-phone touch quality, mobile Safari/Firefox, assistive-technology speech and color-vision hardware evaluation remain unverified. The existing single-process/disk-persistence deployment limits remain; no deployment or clean installation on another machine was tested.

The working branch remains `night-transit/implementation` at synchronized HEAD `b5b896b370a2741976e96653eb65a93aca48fd4a`; changes are uncommitted to avoid combining earlier user work into a mixed checkpoint. Nothing was pushed or published. All QA servers started for this task were stopped; evidence logs remain under ignored `.test-data/night-transit/evidence/`, with selected screenshots and simulation/map data retained in `docs/`.
