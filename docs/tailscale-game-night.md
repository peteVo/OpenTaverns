# Private Game Night on Omarchy and Tailscale

This is an experimental, opt-in mode for an invited group, not a public release or a replacement for same-computer play. It runs only on Linux and requires a separately approved tailnet policy. Do not start with live OpenTaverns state or publish an invite until the checks below pass.

## Boundaries

- The backend listens on a Unix socket under a private directory, not on TCP, LAN, or Tailscale addresses. Run the app unprivileged; trust the local app account and system administrator. Use a dedicated local account and a directory under its home that other users cannot modify.
- Tailscale Serve terminates HTTPS. On the Unix socket, OpenTaverns requires Serve's localhost backend Host, the exact forwarded .ts.net host, HTTPS forwarding and an individually allowed Tailscale login. POST and WebSocket requests also require the exact HTTPS origin. The application does not persist the Tailscale login. Tailnet admission does not grant a Game Night seat; existing invitation, membership, cookie and role checks still apply.
- The pilot opens only Game Night and linked game tables. It does not expose ordinary room creation, admin/debug APIs, club accounts, public matchmaking, replay history or async queues. Do not mount another reverse proxy, the development server, or the ordinary OpenTaverns backend here. Never use Funnel.

## Owner setup, before serving

1. Install Tailscale on Omarchy and sign in to a Tailscale Personal tailnet. Use the latest signed Arch package; the [Tailscale security bulletin](https://tailscale.com/security-bulletins) requires at least **1.104.4** for a Serve Unix backend. Do not enable subnet routing, exit-node routing, SSH or other services for this pilot. The [Personal plan](https://tailscale.com/docs/account/manage-plans/free-plans-discounts) is free for up to six users.
2. Choose a neutral device name before enabling HTTPS: the machine and tailnet DNS names can appear in [public certificate-transparency logs](https://tailscale.com/docs/how-to/set-up-https-certificates). Confirm TCP 443 is unused by Serve/Funnel on this node. Use [tailnet access rules](https://tailscale.com/docs/features/tailscale-serve) to allow only the named participants to reach this node on TCP 443. Review existing broad rules too; a broad allow is not overridden by adding a narrow rule. Confirm the named participants do not gain any access to other ports or devices through this setup.
3. Build from the reviewed checkout with only the two Game Night front-end flags: `VITE_GAME_NIGHT_PREVIEW=1 VITE_GAME_NIGHT_TAILNET=1 npm run build`. Do not add `--development`. Use a fresh, empty 0700 directory for `OPENTAVERNS_TAILNET_DIR` under the dedicated unprivileged home. Use a short canonical absolute path; the full socket path must be at most 103 bytes. Keep the directory out of the repo. Use a separate persistent random 32-byte base64url party identity key from private local storage, not a key from the ordinary app, and don't print or paste it into chat. Before launch, set:
   - `OPENTAVERNS_TAILNET_PILOT=1`
   - `OPENTAVERNS_TAILNET_HOST` to the exact lower-case device name from Tailscale, in the form `machine.network.ts.net` with no scheme, port or trailing dot.
   - `OPENTAVERNS_TAILNET_LOGINS` to one to six allowed login names, comma-separated without spaces; start with only the operator.
   - `OPENTAVERNS_TAILNET_DIR` to the empty dedicated directory and `OPENTAVERNS_PARTY_IDENTITY_KEY` to the persistent key.
4. **Check the prepared environment without opening it.** Run `npm start -w @opentaverns/server -- --check-tailnet-pilot`. This validates the production-only flags, exact hostname and login list, key format, and owner-only pilot directories. It does not initialize storage, remove a lock, start a listener, or print setting values. If a socket or lock already exists, verify that the previous pilot stopped; the check will not clear it. A pass is not proof of tailnet policy, identity, HTTPS, a valid backup, or device access.
5. Start `npm start -w @opentaverns/server` as that unprivileged account. Do not set other feature previews, `OPENTAVERNS_DATA_DIR`, or `OPENTAVERNS_ADMIN_KEY` for the pilot. Verify it prints a Unix-socket startup message and opens no TCP port. In a separate terminal, after confirming the tailnet rules and no conflicting mounts, run the following in the foreground with the actual absolute socket path:

   ```sh
   sudo tailscale serve --https=443 unix:/absolute/pilot/serve.sock
   ```

   The Unix syntax is documented in the [Serve CLI source](https://github.com/tailscale/tailscale/blob/v1.104.4/cmd/tailscale/cli/serve_v2.go); [Serve's identity-header documentation](https://tailscale.com/docs/features/tailscale-serve#identity-headers) explains the trust boundary. The serving account must have already approved HTTPS in its tailnet. Use `https://machine.network.ts.net/game-night`, not a LAN address. Keep the laptop awake only during the attended rehearsal.

## Before anybody plays

- From an allowed real device, test the entry page and a separate browser's invite/join. From an unlisted identity, from outside the tailnet, and from LAN without Tailscale, verify access is denied. Test direct backend TCP, ordinary table creation, admin/debug routes, an uninvited room, a restarted connection and an unapproved seat. Check both HTTPS and the actual WebSocket before trusting gameplay.
- Back up the entire pilot directory with the writer stopped, excluding `serve.sock` and the runtime lock. Store the identity key separately in approved private storage. Restore to a new private directory and verify both Game Night results and the same authorized seats. Do not copy ordinary user data into this environment. See the [pilot session card](private-game-night-pilot.md) for human, phone and assistive-technology checks.
- To stop, end the foreground Serve session and verify its mount disappears with `tailscale serve status`. Then stop the app normally; the Unix socket is removed on clean shutdown. Closing Serve does not delete match data. If a stale socket remains after a crash, verify the original process is gone and the path is truly its socket before clearing it. Never reset unrelated Serve settings.

## Verification so far

`npm test -- apps/server/src/tailnet-pilot.test.ts apps/server/src/party-room.test.ts --maxWorkers=1` runs the real app over a private Unix socket with **synthetic** Serve headers and separately exercises a complete two-game local backup/restore. It does not join a tailnet or verify Tailscale on a real device. Live Serve, a second device, and a real private pilot remain separate acceptance checks.

### Repeatable browser rehearsal without Serve

On Linux, build the private preview and run the opt-in Playwright fixture (it also needs OpenSSL and an installed browser configured for the repository):

```sh
VITE_GAME_NIGHT_PREVIEW=1 VITE_GAME_NIGHT_TAILNET=1 npm run build
VITE_GAME_NIGHT_PREVIEW=1 VITE_GAME_NIGHT_TAILNET=1 \
  OPENTAVERNS_TAILNET_BROWSER_FIXTURE=1 \
  node node_modules/playwright/cli.js test tests/e2e/tailnet-game-night-https.spec.ts --workers=1
```

The test starts no external deployment and uses no tailnet settings, real login names, credentials, or user data. Three independent browser contexts use a disposable loopback HTTPS and WebSocket proxy to the real Unix-socket backend. The test verifies a secure host cookie and invite boundary, denies an unlisted identity even with the synthetic invite, and keeps ordinary room creation and Blackout recaps off. The two admitted players finish all 20 real Mosaic turns, then both party membership and the single correct result survive a normal restart and a stopped backup restored to a fresh directory. A readiness update on the restored copy cannot change either the source or backup, verified by hashing every synthetic file. It stops both listeners. It does not test native Tailscale Serve routing, actual certificate issuance, or remote devices.

The separate owner-only variant admits a single synthetic login shared by two different browsers. The second browser joins through the normal invitation form, both browsers receive distinct seats, and the second browser makes a real move and reconnects to the same seat without replaying it. Use the [short owner-only second-device check](private-game-night-pilot.md#short-owner-only-second-device-check-not-yet-run) on real devices only after the owner confirms the access boundary. The synthetic variant is not evidence that real HTTPS, routing or assistive technology worked.
