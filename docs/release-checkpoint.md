# OpenTaverns 2.0 release checkpoint

The target is the repository's GitHub default branch, `master`. Development is on `opentaverns-2.0/implementation`. A successful local preview does not authorize public enablement or a manual deployment. Base evidence and per-slice commands are in the [development ledger](development-progress.md); this is the release decision checklist, not a second plan.

| Milestone | Evidence so far | What still gates release |
|---|---|---|
| M00–M02 · Baseline, shared table and shelf | Ordinary Chromium checks exercise existing room entry, reconnect and Rules; the ten-title shelf is still the default. | Verify the final revision on both desktop and the agreed physical device/browser matrix. |
| M03 · Game design and mobile | [Visual case matrix](m03-qa-gaps.md) plus title-specific browser scenarios and verified Saigon Grid and Tidecall terminal/reload cases. | Close the result/error/reconnect rows in both palettes where missing; record manual assistive-technology and real touch results separately from emulation. |
| M04 · Learn and practice | A real starter action for all ten released games and both new previews. Full local matches for Mosaic, Wildways, Clockwork Couriers, Starloom and Tidecall. | Record suitability and limitations for remaining titles and run the complete release-enabled learning flow. Do not equate one lesson with a solo mode. |
| M05 · Game Night | Local two-game party sequence, host handover, spectator restrictions, cancellation, retained results and restart. | Verify a hosted pilot with persistence and real devices before enabling. |
| M06–M07 · Cipher and Guildforge | Complete local loopback previews and first lessons; both engines completed 1,000 seeded bot games. Guildforge completed 2-, 3- and 4-seat browser matches. Current all-human Cipher preview has a review timeline. | Human play and visual checks; Guildforge durable replay and broader replay acceptance. |
| M08 · Club accounts | Pinned OIDC verified against a synthetic issuer. Owner-only identity/session export and revocation also tested. Account routes not mounted. | Approved HTTPS origin and issuer/client, durable backend, private cross-device lifecycle, consented migration, revoke/export/delete and ownership checks. |
| M09 · History and replay | Authorized Mosaic replay/results and current all-human Cipher replay across restart; opt-in Guildforge trace tested for exact terminal replay and private views. | Extend verified viewer-scoped replay and history to the required titles; complete cross-device migration and data controls. |
| M10 · PWA and notices | Inert offline shelf preview; private local inbox with opt-in, quiet hours and expiry. | Verify actual installation/update on supported devices. Keep push disabled absent approved delivery and subscription lifecycle evidence; document the in-app fallback. |
| M11 · Async multiplayer | Both synthetic guest seats finished a real 20-turn match via HTTP, with an unattended restart timeout, a mid-match restart, and duplicate final receipt checked again after restart. | Backed-up durable hosting, bounded scheduling/monitoring and an authorized hosted pilot. |
| M12 · Matchmaking and moderation | Private two-seat Mosaic opening and session-bound resume tested; moderation foundations. No public queue. | Real multi-client room bridge and cancellation/resume checks. Keep public routes disabled until staff, policy, throughput, retention and hosting are ready. |
| M13 · Release | Exact ordinary revision `4de4bedf1069bdfb48ea0ff18eac86677bf82fd2`: 129 Chromium passed, 36 skipped, no failures (synthetic scenarios on, new capabilities off). Preview-enabled checks are tracked separately. | Final exact-revision validation, deployment/rollback rehearsal, acceptance evidence and a verified default-branch merge. |

## Before the merge

- Verify the source SHA, current default branch SHA, branch policy, and whether updating the default branch triggers a hosting deploy. The checked-in Render blueprint names the service and its build/start hooks. It does not show the actual deployed revision, auto-deploy policy, persistent storage, credentials, or backup schedule. A missing GitHub deployment record does not show that hosting is disabled.
- Confirm the release boundary. Preview features remain off unless their acceptance and rollback checks are recorded for that scope. Do not add a hosted deployment, paid service, provider registration or new permissions to the merge.
- Rerun lint, typecheck, unit/integration, build and the ordinary browser suite against the exact release code. Rerun the supported preview matrix separately for flags intended to be enabled. Record skips and evidence from real devices explicitly. Recheck remote CI if configured.
- Document the intended host and writer model, data directory and ownership, privacy/retention responsibilities, and restore procedure. Account secrets go directly into the approved deployment secret store, not issue threads, repo files or chat.
- Rehearse on isolated staging data. Verify a consistent backup and successful restore before changing formats or deployment state. Start with risky capabilities disabled, test guest create/join/play, then enable only the approved feature set.

## Rollback

1. Stop enabling new capabilities. Switch off the affected preview flag on both server and web build as applicable; verify ordinary guest tables, linked-room sealing, private-route denial and client upgrade behavior. Refer to the [ledger](development-progress.md) for exact flag names. Changing a Vite flag needs a rebuilt client.
2. Keep the affected data private and preserve a diagnostic snapshot only through the approved backup path. Do not assume disabling a feature deletes data, makes it safe to share, or rolls back a migration.
3. For an incompatible deployed revision, revert through a normal reviewed commit or restore the previously verified deploy artifact under the hosting runbook; never force-push. Restore backed-up data only after validating lineage, compatibility and consistency with the intended rollback revision.
4. Verify guest create/join/reconnect and health, expected privacy denial, and backups after recovery. Record the deployed revision and recovered scope. With no verified hosting configuration, do not claim a production rollback was rehearsed.
