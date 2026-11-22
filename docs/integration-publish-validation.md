# Ten-game synchronization and publication validation

Evidence recorded 2026-11-22 for the authorized publication of `night-transit/implementation`. The earlier per-game release reports remain historical records of their implementation and pre-merge checks.

## Preserved history and publication scope

The existing Clockwork Couriers, Starloom and Night Transit implementations were checkpointed together as `e8f9913` (`feat: add Clockwork Couriers, Starloom and Night Transit`). Their shared integration files were already interdependent, so no artificial partial-game commits were created. A source-only patch and untracked-source archive were also retained under ignored `.test-data/push-backup/` before synchronization.

Fetched `origin/master` at `b2b97fe06f7fbc4ec2a6235f7d9acdeeebec7136`, which adds nonplaying table hosts. A normal merge preserves both that commit and the game checkpoint. Conflicts in the server, client entry, home, CSS, README and a test comment were resolved by retaining both features. No history was rewritten. A final remote-reference check still reported the same upstream master.

The authorized publication target is the implementation branch on `https://github.com/peteVo/OpenTaverns`. This does not merge changes into remote master or authorize deployment. Verify the published branch ref against the final local HEAD; the final task report supplies that commit.

GitHub rejected the first actual push with GH007 because the two new local commits used a private email address. Only those unpublished commits were recreated with the existing public identity `88302556+peteVo@users.noreply.github.com`. Their source trees and published upstream parents are unchanged; a local backup branch retains the original commits. No privacy setting was disabled and no force push was used.

Only selected source, tests, design records and documentation/screenshots were staged. No runtime snapshots, `.env`, credentials, management keys, generated builds, node_modules or local QA logs were included. Selected text passed a credential-pattern scan and staged-path review.

## Host compatibility and shutdown

All three new renderers use the server's `isHost` capability for lobby management, Away-seat replacement and supported rematches. A nonplaying host remains outside the game player roster. Clockwork hides unrevealed programs, Night Transit hides the live Shadow truth and Detective notes, and Starloom omits future deck/RNG state. Host management does not confer a gameplay seat or bypass action authorization.

Night Transit configuration accepts an authenticated nonplaying owner before the match while refusing other sessions. Existing seated-host behavior, five-agent assignment and private projections remain intact. The upstream bounded bot-batch continuation is preserved.

An expanded restart check exposed a shutdown issue: outstanding all-bot loops continued after sockets closed, so a short game could finish before the process exited. Reordering test teardown alone did not resolve it. Shutdown now marks rooms paused before closing sockets, stopping timed and bot progression. Restart then restores an unfinished committed game and resumes it only for the authorized seat/owner. The test stops the server before terminating its client sockets and explicitly asserts the saved bot game is unfinished.

## Verification

- `npm test -- --maxWorkers=1`: **502 passed across 12 files**, 91.69s. Includes three persistence tests, private state/retries for all ten games, and restored nonplaying hosts for all ten games.
- `npm run typecheck`, `npm run lint`, `npm run build`: passed after the merge and shutdown fix.
- Expanded host-only Chromium suite: **5 cases passed**, covering ten-game desktop/phone lobby and public game views, capacities, owner/session boundaries, all-bot completion/rematch for Mosaic/Wildways/Clockwork/Starloom/Night, long Hearthlands bot batches and takeover. That initial harness later returned signal 143 during cleanup; its command is not labeled a clean exit.
- Final shutdown/ownership Chromium selection: **2 passed**,12.1s, clean command exit after the lifecycle fix.
- Final seated-player Chromium selection: **6 passed**,1.0m. Complete Clockwork/Starloom/Night multiplayer matches, retries, private projections, spectators, reconnect/rematches, phone Double+Veil, map gestures/keyboard and shared forged identity/cross-site rejection.
- Final production-only security selection: **6 passed**,6.9s, clean command exit.

No headless game rules were changed during synchronization. Their earlier simulation and full-browser evidence remains linked in the respective release reports. The entire long browser matrix was not rerun after this integration; these are the exact targeted post-merge checks. Human balance/play duration, physical devices and screen-reader speech remain unverified.

## Browser evidence

The expanded suite captured actual desktop 1440 and phone 390 layouts. The new host-only phone views were visually inspected; controls remain available, the host banner is explicit and the game view stays public. Retained copies:

- [Clockwork host-only lobby](images/host-only/clockwork-host-phone.png)
- [Starloom host-only lobby](images/host-only/starloom-host-phone.png)
- [Night Transit public host screen](images/host-only/night-host-phone.png)

These are local Chromium screenshots from `tests/e2e/host-only.spec.ts`, not generated artwork or physical-device certification. Logs and complete captures remain in ignored `.test-data/`.
