# Private Game Night: from a local rehearsal to a pilot

**Goal:** a host invites two guests; the same party finishes Night Transit and Mosaic, survives a restart and sees the correct results without exposing a private seat. An automated rehearsal, a synthetic staging run and a session with real people are **three different results**. Mark them separately.

## Run the local rehearsal

Use a disposable checkout on a trusted, network-isolated development machine with this repo's supported Node/npm, not a server with live rooms. Stop if TCP port 3107 is already in use; never terminate an unknown listener. The fixture uses the server's `--loopback` option, including when the party preview is switched off. Browser rehearsals use loopback as well. The party transport itself requires direct IPv4 loopback; a tunnel, reverse proxy, LAN IP or forwarded-header exception is **not** a supported substitute. No cloud account, device, invite or real user data is needed.

From the checkout root:

```sh
git rev-parse HEAD
npm ci --no-audit --no-fund
npm test -- apps/server/src/party-room.test.ts --maxWorkers=1
```

The [fixture](../apps/server/src/party-room.test.ts) bundles the server, creates a disposable private directory under `.test-data`, starts its own instances with synthetic keys, and dials HTTP and WebSocket on `127.0.0.1:3107`. Do **not** supply operator data, credentials or production flags. An exit code of zero and **one passing test** are required, not a skipped test. It is an API/transport rehearsal, not a browser or physical-device test.

| What it checks | What must happen |
| --- | --- |
| Invite and launch | A nonplaying host admits two named players; vote and ready rules hold. Retrying the launch yields one room. No outsider may open the linked room. |
| First game and reconnect | Night Transit reconnects using the same synthetic seat identity. The Detective's note stays out of Shadow and spectator views. Completion records exactly one team result, resets readiness and reopens the party. |
| New host, new game | The host transfers control. The new host launches a different room for Mosaic. The party records both games in order and Mosaic names match the final engine winners. A restart recovers an interrupted result write without duplicating it. |
| Cold restore | With the writer stopped, the fixture copies the synthetic data to a backup, omits the runtime lock, and starts a second copy with the matching keys. The two results, completed match and authorized public-clue replay survive. Spectator and outsider cannot obtain the replay. A write to the restore leaves both source and backup file contents unchanged. |
| Rollback | Switching off party preview hides linked party tables and private history; creating an ordinary guest table still works. Disabling features is not deletion, and this is not a hosted application downgrade. |

For a separate **browser** pass, use the [Game Night UI tests](../tests/e2e/game-night-local.spec.ts). Desktop Chromium plus a 320px touch viewport are useful evidence for a candidate, but neither proves a phone or screen reader worked. Other previews (accounts, public matchmaking, push) are not part of this pilot.

## Gates before inviting anyone

1. **Approve a private staging host and supported transport.** Record the candidate SHA, exact origin, access boundary, single writer, persistent volume and operator. The current preview is deliberately *not* this transport. A second phone cannot join the laptop's loopback address. Do not broaden listen/origin checks to make the rehearsal appear to pass. Review the intended hosted authentication, TLS, HTTP and WebSocket admission, and origin/privacy behavior before enabling on staging.
2. **Prove operational recovery using staging data only.** Stop or quiesce the single writer and take a consistent snapshot of the entire data directory, not just a single match. Restore into a new private volume with matching keys provided through the approved secret store. Never copy a live lock or write into the original. Check both results and a denied outsider; record recovery time and prove writes on the restored copy cannot change the backup. Rehearse switching back to the last approved build against a compatible snapshot. See [storage procedure](table-storage.md#operating-and-backing-up) and [release rollback](release-checkpoint.md#rollback).
3. **Agree on testers, devices and data handling.** A participating host and two players use separate browser profiles, including at least one actual phone; name the browser/OS versions and assistive technology to test, the operator who may stop the run, and when synthetic sessions/backups will be removed. Use pseudonyms. No public sign-up, accounts, marketing, analytics or contact with testers is required for local work. Do not share an invite, cookie, secret, raw snapshot, private move or unredacted screenshot as a test artifact.

## Short owner-only second-device check (not yet run)

This is the next attended check, not an invitation to a group. Use the reviewed private build and disposable staging data. Before opening Serve, the owner verifies that the tailnet policy restricts this node’s HTTPS access, the app’s login allowlist contains only the owner, and no existing mounts will be changed. Do not start if any of these checks is unclear.

1. On the ThinkPad, host as a seated player. Open the private HTTPS address on the owner's second device in a separate browser profile. With the same approved Tailscale login, use the invitation to join as a second player; verify distinct seats.
2. On the second device, mark ready, enter Mosaic and commit one legal turn. Observe the update on the host. Disconnect and reopen in the second device’s same browser profile. Verify the same seat and the already-committed move, with no replayed action.
3. On the second device, use its screen reader for invite entry and the ready control. Leave focus on a stable control while the ThinkPad causes a meaningful state change, such as a roster or ready update. Record the browser, OS and reader versions, which words were spoken without moving focus, and whether the announcement was silent, delayed or repeated. Locate the text by swiping afterward if needed, but record that separately from a live announcement. If no reader is used, record the check as not run.
4. Stop the foreground Serve mount, verify it is gone, then stop the isolated server. Record the candidate SHA and pass/fail states without sharing invite URLs, login names or credentials.

This does not prove that an unlisted real tailnet identity is denied, that restoration works on the intended host, that the whole app is accessible, or that a group can play two games. Those checks remain separate.

## Human session card (not yet run)

Use an isolated staging build **only after the gates above pass**. Begin at the shelf’s **Game Night** link, not an ordinary game table. Do not send players a raw room URL as a substitute for party admission.

1. The host chooses **Game Night**, hosts as spectator and creates an invitation. Each player joins with the supplied invitation. On the phone, vote for Night Transit and mark ready. Confirm the host's roster updates; an uninvited profile cannot enter the linked table.
2. Start Night Transit. The Detective adds a harmless private note, disconnects, and rejoins in the original browser profile. Confirm the right seat returns, its private note is available to that team only, and the spectator sees no private role information. Finish the game, return to the party, and check the winning **team**, not an inferred per-seat ranking.
3. Transfer hosting to a player, vote for Mosaic and ready again. Finish that match and return to the same party. Compare the listed winner(s) with endgame standings. The history must show two distinct games exactly once.
4. Have the operator restart the staging process on its persistent volume. Reopen with the existing profiles and confirm both party results. A Tailscale candidate must not expose the separate replay routes to any role. If rehearsing a separate loopback build with a history preview, validate authorized player history there and confirm revoked, outsider and spectator sessions cannot gain access. Test the final flag-off build using non-sensitive fixtures; if behavior or authorization diverges, stop the pilot.
5. On the actual phone, exercise invite entry, ready, match entry and return without zooming to find the next control. Using the named screen reader, navigate the roster, readiness and results without relying on color; note lost focus, unreadable labels or silent state changes. A desktop keyboard check is valuable but is not a screen-reader result.

**Evidence record:** fill one row per check. `not run` or `blocked` is never a pass.

| Field | Record |
| --- | --- |
| Candidate / scope | Source SHA, artifact/version, local / synthetic staging / human, flags by **name and enabled state only** |
| Environment | Date/time and timezone, browser/OS/device, assistive tech, staging operator and observer roles |
| Observation | Step number, role, expected state, actual state, pass / fail / blocked / not run |
| Recovery | Before/after result counts and winner correspondence, denied/allowed roles, restore duration, unchanged source/backup yes/no |
| Decision | Blocker, severity, owner, sanitized evidence reference, rerun needed, approve / hold |

**Hold** for any role leakage, duplicated/lost result, missing restore evidence, or inaccessible critical control. Keep the affected capability off. Same-computer rehearsal remains supported. An independently gated [Omarchy and Tailscale pilot](tailscale-game-night.md) is in development; the real tailnet and human session above have not been verified. Do not request keys or tester credentials in chat.

## December 14 candidate rehearsal

Development runtime [a01798e](https://github.com/peteVo/OpenTaverns/commit/a01798e1088fa95ddf0917dc23244f16cce0da7a) built on the ThinkPad with only the Game Night and Tailscale front-end preview flags. The read-only setup check left synthetic pilot storage empty. Chromium at 320px used a disposable local HTTPS proxy to the real Unix-socket listener, opened and hosted a party by touch, received a secure HttpOnly guest cookie, and returned to the same party on reload without horizontal overflow. The fixture stopped and removed its socket. This used synthetic headers and no real Tailscale connection. A separate local status query confirmed the neutral DNS name, an HTTPS domain available, zero connected peers, and no Serve or Funnel mounts. No certificate was requested, access rules changed, or invitation sent.
