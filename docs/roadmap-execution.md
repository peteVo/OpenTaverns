# OpenTaverns 2.0: remaining execution checklist

Updated December 12, 2026. [PLANS.md](../PLANS.md) defines acceptance; this page tells the next developer what to do. A local fixture, a live private pilot and a public rollout are separate checkpoints. Features under preview flags stay off by default. Keep each independently tested improvement on the development branch until release approval.

| Milestone | Evidence already in the repository | Next acceptance work |
|---|---|---|
| M00–M02 · Baseline, reliability, design | Ten-game baseline, authoritative game engines and shared guest, Rules, and theme surfaces. | Keep baseline gates green as later milestones change. Do not equate older baseline checks with exact release-candidate checks. |
| M03 · Gameplay UX | All ten titles have representative real browser layout checks; terminal and reconnect slices are in [visual QA notes](m03-qa-gaps.md). | Add missing localized rejected-action and recovery coverage by title, prioritizing games that conceal hands or roles. Test keyboard and touch before physical-device and screen-reader acceptance. |
| M04 · Learning | [Learning coverage](learning-coverage.md) distinguishes twelve engine-backed first actions from seven full solo modes. | Saigon Grid teaches a two-turn purchase and usage fee; Werewolf compares a private discovery with public dawn; Blackout compares a sealed response with the public work-order result. Evaluate the remaining starter-only lessons and full solo play by title; avoid simulated opponents that read hidden state. Verify route-off and no live state or stats writes. |
| M05 · Game Night | [Two-game local rehearsal](private-game-night-pilot.md) covers invites, roles, host transfer, restart and cold restore. | Run the owner-only [Tailscale pilot](tailscale-game-night.md), then exercise an unlisted identity and a real second device before inviting a group. Keep the staging data isolated. |
| M06–M07 · Cipher and Guildforge | Headless rules, 1,000-match simulations per game, opt-in live rooms, lessons and role-filtered replay. | Verify the human phone workflow and balance separately from bot results. Cipher practice feasibility must respect the clue master's hidden key; Guildforge already has full local practice. |
| M08 · Identity and friends | [Club design](club-identity-design.md) documents the provider, account, profile and consent foundations. | Complete a synthetic end-to-end account lifecycle on an isolated local adapter, including erasure/revocation. Use no real provider or migration until the data and consent boundaries are agreed. |
| M09 · History and replay | Authorized Mosaic and Night Transit Game Night history, plus scoped Cipher/Guildforge replay previews. | Expand only after testing per-role projection and retention. Add account-linked history/stats only after M08 authorizes the correct source records. |
| M10 · PWA and inbox | Default-off install help, neutral offline shell and private in-app inbox. | Verify real-device installation and expiry/cache behavior; keep push off pending consent, subscription cleanup and delivery testing. |
| M11 · Async | Mosaic completes 20 browser turns. A separate local browser rehearsal verifies the returning-player queue across restart and exact timeout. | Run these checks on an approved private host and verify actual inbox delivery before claiming hosted reminders. |
| M12 · Matchmaking | Private Mosaic matcher and moderation rules have local tests. | Exercise private queue admission and cancellation at the app boundary. Public queues require private-pilot evidence, staffed moderation, retention and hosting decisions. Keep public queues off. |
| M13 · Release | [Release checkpoint](release-checkpoint.md) records the last exact browser matrices and rollback notes. | Run clean exact default/preview suites after the next integration checkpoint. Then close human/device/assistive technology and live recovery gates, and record the approved merge candidate. |

## Development order from here

1. Close the next concrete M03 gap using a real two-client or projected-role browser test rather than re-running an earlier fixture unchanged.
2. After the Saigon Grid, Werewolf and Blackout expansions, the combined M11 rehearsal is now recorded. Next, exercise the M08 synthetic account lifecycle across re-open, authenticated export, and revocation without mounting a live provider. Do not build placeholders to mark a milestone complete.
3. Keep evaluating remaining M04 starter-only titles against the actual engine and existing learning coverage. Use real legal sequences, localized keyboard/touch checks, and no live room data.
4. Batch the remaining operator decisions: owner-only Serve setup, narrow tailnet rules before anyone is invited, second-device/accessibility rehearsal, real provider/data policy, and public operations. These are not blockers for continuing local work.

The [development ledger](development-progress.md) is the chronology of concrete commits, tests and limitations. Update this checklist when the next gate actually changes, not for routine test reruns.
