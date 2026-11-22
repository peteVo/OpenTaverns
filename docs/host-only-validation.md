> Ten-game extension: [synchronization and publication validation](integration-publish-validation.md). The original seven-game evidence below is preserved.

# Host-only tables and seven-game validation

**Completed:** 2026-11-09. Local Windows/Edge validation in the existing OpenTaverns checkout, with simulation evidence from 2026-11-08. `git pull --ff-only` reported already up to date at baseline `b5b896b`. No push or deployment was performed.

## Behavior delivered

Select **Host only — don’t play** before creating a table. The creating browser owns table setup, invitations, bots, starting and supported rematches without consuming a player seat. Friends join on their own screens. Leave the option unchecked to host and play as before.

The host-only screen always gets the game's public spectator projection and cannot make gameplay moves. Ownership survives refresh, multiple tabs, disconnect and server restart using the same cookie. Opening its own invitation cannot silently seat the owner. A dedicated owner stays owner while offline; ordinary seated-host transfer continues as before. Player limits, readiness and game state contain only actual seats. The table owner has no server-wide deletion privilege. Losing the creating browser cookie loses its controls.

The server persists a separate private host credential, publishes only `hostName`, `hostOnly` and viewer-specific `isHost`, and validates management permissions independently from gameplay identity. Legacy snapshots keep their seated hosts. After restart a seated player or dedicated owner may resume a paused room, including an all-bot game; an ordinary spectator cannot.

Additional findings were fixed: long bot games now continue after their first 100-action batch, Blackout spectators receive public waiting instructions instead of being told to read a private role, and initial browser connections wait for viewer identity to settle before opening a socket. That last fix removes a brief false Here/Away transition which could reject a start or transfer a seated host during page loading.

## Executed checks

| Check | Result |
| --- | --- |
| Pre-edit unit baseline | 346/346 passed |
| `npm test` | **347/347 passed**, nine files; includes legacy and all-seven-game host-only restart recovery |
| `npm run typecheck`, `npm run lint`, `npm run build` | Passed; final build includes the Blackout copy correction |
| `node scripts/test-e2e.mjs --development` | **52 passed**, 3 intentional skips, 9.2m |
| Production host-only and security sweep | **6 passed**, 1 intentional development-only skip, 29.1s |
| Final Blackout development scenario sweep | **3 passed**, 7.0s |
| Previously intermittent six-game takeover check, `--repeat-each=5` | **5/5 passed**, 58.6s, after the connection fix |
| Complete engine simulations | **2,400 matches**, every supported player count; all 48 batches exited 0 |

The final full browser sweep includes the connection fix, Blackout spectator-copy correction and host-only setup/takeover checks. The production sweep separately verifies the final host-only UI, permissions, setup and six-game takeover paths; the separate Blackout sweep verifies its final phase surfaces. No game-engine rule source changed.

The restricted test process initially failed to resolve the global npm installation. Setting `npm_config_prefix` to the installed Node directory for the command process restored normal npm commands; no machine configuration was changed.

## Gameplay and edge-case coverage

| Game | All supported seats exercised | Completed simulations | Additional gameplay evidence |
| --- | --- | ---: | --- |
| Hearthlands | 3–6 | 250 | Full six-seat server match; setup, production, trades, privacy, refresh, host transfer; bot play beyond 100 actions |
| Saigon Grid | 2–6 | 275 | Auction resolution, trades, debt/insolvency scenarios, reconnect and bot takeover |
| Blackout | 5–10 | 300 | Private simultaneous responses and Audit, reconnect in meaningful phases, retry/phase forgery rejection, spectator role copy |
| Tidecall | 3–6 | 250 | Full ten-round server match, private locks and hands, real FAST defaults, latest-tab policy, takeover and rematch |
| Werewolf | 8–18, Classic and Classic Plus | 850 | Full 18-seat server match, private nights, death reactions, Sheriff/votes/victory, setup, reconnect, grace and rematch |
| Mosaic | 2–4 | 225 | Complete 2/3/4-seat server matches, atomic placements, forged/stale turns, real FAST fallback, takeover and rematch |
| Wildways | 2–5 | 250 | Complete 2–5-seat server matches, scoring/ties/Milestones, forged/stale turns, real FAST fallback and once-only grace, touch/pinch/long-map navigation |

The dedicated-host checks cover zero-seat creation, minimum-start rejection, maximum capacity excluding the host, malformed input, self-join staying unseated, public projections, denied owner gameplay, denied nonowner management, cookie ownership through refresh/new tabs/offline, existing seated hosts, Werewolf setup and Away-seat takeover in every game supporting it. Replaced player cookies can only watch after rejoining and cannot act from the bot seat. Host-only all-bot Mosaic and Wildways finish and rematch successfully. Restart tests cover all seven games, an empty lobby and resuming a saved all-bot match only after an authorized reconnect.

The existing browser suite additionally covers same-origin protections, forged identity/actions, UUID retries, revisions/match boundaries, spectators, late HTTP responses, invitation/clipboard fallback, keyboard entry, Rules focus and contrast, reduced motion, multiple viewport sizes, languages and themes. Production checks verify debug/moderator controls remain inaccessible.

## Reproducible simulation sweep

For each game's minimum and maximum seat count, run `npm run simulate -- --game GAME --games 100 --players COUNT --seed 81000` (seeds 81000–81099). For every intermediate count, use `--games 25 --seed 82000` (seeds 82000–82024). Werewolf runs both `--ruleset CLASSIC` and `--ruleset CLASSIC_PLUS` at each count. This gives 16 endpoint batches and 32 intermediate batches.

All matches completed without simulator failures. Tidecall, Werewolf, Mosaic and Wildways explicitly report zero failure counters; the earlier engines report successful completion rather than those same counters. These are bot-engine observations, not human balance or match-duration guarantees. Several Werewolf simulations legitimately finish with no winner; that outcome is distinct from a deadlock.

## Rendered evidence

The new option and host-only views were inspected on desktop and phone-sized Edge. All seven games have desktop/mobile lobby and public-table captures in ignored `.test-data/host-only/`; selected captures are kept here:

- [Desktop creation](images/host-only/home-desktop.png) and [phone creation](images/host-only/home-phone.png).
- [Nonplaying host lobby](images/host-only/host-lobby-phone.png) and [Blackout public hosting screen](images/host-only/blackout-public-phone.png).

## Failures investigated and limits

The first host-only browser run exposed an about:blank relative-fetch mistake in the new test helper; switching it to the authenticated request client fixed the test. The new restart test initially expected absent Hearthlands fields, while its established spectator projection explicitly uses `private: null` and a redacted `seed: null`. Those assertions now match the existing privacy contract; the final 347-test run passed. No hidden player data was exposed by these failures.

An initial broad browser sweep passed 50 checks but failed the Wildways grace test during setup: two parallel initial socket connections could transfer the seated host before start. Its setup now connects the creator first. Separately, strict takeover checks reproduced a real browser bootstrap issue in three of five repeats: the first socket opened just before viewer identity triggered effect cleanup, producing a temporary Away seat and a correctly rejected start. Startup now settles identity before connecting; the same six-game check passed all five repeats after the fix, without weakening readiness checks or adding sleeps. The final clean sweep is recorded above.

This is broad automated coverage, not exhaustive proof of every action sequence, disconnect timing, custom role pool or device. Physical iOS/Android devices, real Wi-Fi failure conditions, screen-reader certification, sustained hosting load and human balance/playtime were not tested. Hosting remains single-process with persistent local storage. Host-only creation uses normal game setup; development scenario creation deliberately rejects `hostOnly: true`. Hearthlands, Saigon Grid and Blackout still use their existing new-table flow after a finished game rather than gaining a new rematch implementation in this change.
