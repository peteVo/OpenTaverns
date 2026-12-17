# OpenTaverns 2.0 — Implementation roadmap

This is the proposed release scope; actual status is **unverified** until repository inspection. Do not treat old conversations as proof of implementation. Merge with the existing roadmap rather than deleting unfinished commitments. Use `GOAL.md`, `ORCHESTRATOR.md`, `docs/design-system.md` and `docs/new-games.md` together. All milestones initially pending unless actual evidence supports a different status.

See [the remaining execution checklist](docs/roadmap-execution.md) for recent evidence, the next development slices and the live acceptance gates.

## Approved release split (2026-12-17)

[Release scope and execution contract](docs/release-scope.md) is the authoritative immediate backlog: L01–L08 finish the usable private 2.0 product. Preserve M00–M13 as original requirement IDs; M08, hosted parts of M10–M11, M12, and account-linked portions of M09 are deferred to 2.1 rather than marked done. M09 local history/achievements and M10 local PWA belong in 2.0; M13 has separate local and online release gates. Old all-milestones acceptance applies to the combined scope, not as a requirement to configure external services before finishing 2.0. Human/device/real network acceptance relevant to the private release remains open until verified. The current task is implementation and integration, not more planning.

## Sequencing and release slices
Codex and Antigravity share this roadmap; use the active model profile in `ORCHESTRATOR.md` and the local-first priorities in `docs/roadmap-execution.md`. Resume from the latest evidence-backed ledger rather than starting over. External acceptance blockers do not stop independent local work.

M00 → M01 → M02 → M03 → M04 → M05 form the stable foundation. M06–M07 (new games) may run in independent scopes once shared contracts are stable. M08–M12 extend the platform on tested identity/event interfaces. M13 validates the complete release. Roll out feature-flagged vertical slices; do not make all features wait for one enormous merge. Existing games must remain usable between milestones.

| ID | Deliverable | Dependencies |
|---|---|---|
| M00 | Remote sync, inventory, baseline and scope reconciliation | — |
| M01 | Reliability and shared engine/platform hardening | M00 |
| M02 | Retro identity, design system and platform shell | M00–01 |
| M03 | Every existing game visually reworked and mobile-tested | M02 |
| M04 | Interactive tutorials and solo practice | M01–03 |
| M05 | Persistent Game Night parties | M01–02 |
| M06 | Cipher | M01–04 |
| M07 | Guildforge | M01–04 |
| M08 | Optional accounts, friends, profiles | M01–02 |
| M09 | History, statistics, achievements and replay | M01, M08 |
| M10 | PWA, installability and notifications | M02, M08 where account-specific |
| M11 | Asynchronous multiplayer | M01, M08–10 |
| M12 | Public matchmaking and moderation | M05, M08, M11 where async queues used |
| M13 | Full QA, balance, deployment-readiness and release review | M00–12 |

## M00 — Baseline and architecture inventory
- Safely fetch and pull verified upstream before editing; record branch, commit and dirty state. Preserve all user work. Inspect actual games, features, routes, engines, runtime, hosting and storage. Inventory previous proposed games by real status (implemented/partial/absent), including Hearthlands, Saigon Grid, Blackout, Werewolf, Tidecall, Mosaic, Wildways, Clockwork Couriers, Starloom and Night Transit; include any additional real titles.
- Identify actual test/build commands, current failures, existing docs and architecture constraints. Capture baseline desktop/mobile screenshots (home, lobby, at least one active state per game) where possible. Record critical UX issues.
- Audit account/guest, storage, hosting costs, supported browsers, event logs, moderation, telemetry, offline behavior and accessibility. Confirm Impeccable and the active host's exact model/effort profile in ORCHESTRATOR.md.
- **Acceptance:** inventory with evidence and priorities; baseline tests recorded; dependency graph and ledger reconciled; no fabricated status, no source changes except authorized planning updates.

## M01 — Reliability and shared contracts
- Fix reproducible existing-game bugs and blockers before new functionality. Inspect server authority, validation, turn/order/phase invariants, timeouts, idempotency, multi-tab, rematch, spectator projections, bot behavior, reconnect/session recovery and disconnect takeover.
- Ensure hidden information is filtered server-side in snapshots, events, logs, debug tools and bot input. Use deterministic randomness and reproducible test seeds; do not expose RNG secrets during games.
- Standardize existing interfaces only where needed for reusable game registry, rules, tutorial fixtures, event history and party transitions. No new universal rules engine.
- Add actual multi-client tests, adversarial actions, round-trip serialization, state invariants, bot smoke matches and critical cross-game regression coverage. Establish a budget for frontend bundle, startup and mobile interaction latency relative to baseline.
- **Acceptance:** no known release-blocking core regression; existing games can complete valid matches; reconnect, duplicate action and privacy cases pass; full baseline suite/build rerun with pre-existing failures explicitly tracked.

## M02 — Retro Board Game Club design foundation
- Follow `docs/design-system.md`; use installed Impeccable as primary skill. Establish logo/wordmark direction, typography, tokens, accessible semantic colors, spacing, controls, focus, forms, sheets, navigation, loading/error states, reduced motion and artwork system.
- Rebuild homepage as a board game catalogue rather than SaaS hero + identical card grid. Game Shelf has original covers, useful metadata, game discovery and filtering. Make Host / Join primary. Improve room creation, invite links, lobby, settings, Rules access and reconnect states. Keep simple guest-first entry.
- Introduce intentional light and After Hours themes, original retro graphic assets with provenance, font checks for EN/DE/VI. Preserve existing URLs/links or provide safe redirects.
- **Acceptance:** coherent system documented and implemented; contrast checks; real browser screenshots at 320/360/390px and desktop; two refinement passes; working create/join flows; no generic dashboard appearance or regression.

## M03 — Individual game art direction and gameplay UX
- Inventory every actually implemented title. Develop distinct visual language per title, original covers, components and meaningful motion, while retaining shared controls and consistent game navigation. Replace placeholder artwork as practical. Do not rewrite game rules merely for visual consistency.
- Test real midgame, action previews, scoring, private roles where applicable, final results, errors and reconnect. Design game-specific mobile layout (board pan/zoom, hands, action panels, role secrecy, touch targets, alternatives to drag).
- **Acceptance:** all released games meet per-game visual QA matrix; no clipping or unreachable controls; keyboard path and reduced motion; mobile and desktop playable; full suite/build and critical cross-game tests pass. Document before/after evidence and exceptions.

## M04 — Playable tutorials and solo practice
- Implement shared tutorial contracts: deterministic starting fixtures, objectives tied to legal actions, contextual hints, step completion, scripted opponents, retry/skip/exit, resume locally when appropriate. Keep tutorial state separate from real match statistics and matchmaking. No fake game actions or hardcoded screenshots as a substitute for rules.
- Integrate at least one short, playable tutorial per released game using real engine actions. Existing Rules / How to Play remains accessible; link contextual rules sections. Add solo bot practice with difficulty where supported; team/hidden-role games may use bots for multiple seats if fair and technically feasible. Document game-specific limitations instead of claiming universal solo support falsely.
- **Acceptance:** a new guest can learn and complete representative scenarios; tutorial never changes live state or earns competitive stats; bots complete valid practice matches; EN/DE/VI copy and keyboard/touch flows verified.

## M05 — Game Night persistent parties
- Separate party identity/membership from individual match rooms. Invite links/codes; host permissions and host handover; member ready status; compatible player-count filtering; game voting with deterministic tie policy; launch table without losing party; spectators and seating rules; return to party after a match.
- Track session results in a transparent game-appropriate format (shared team victories count as such, no per-player victory for cooperative teammates; no deceptive cross-genre skill ranking). Guest support; no required account.
- Handle member joins/leaves, stale invitations, disconnect/reconnect, duplicate launch requests, simultaneous votes, party dissolution and canceled matches. Preserve current match rules and room IDs.
- **Acceptance:** real multi-client party can play two different games consecutively, vote, reconnect, change host safely and retain results; incompatible games cannot launch; privacy and authorization tests pass.

## M06 — Cipher (new game)
- Implement the original team word-association design and acceptance conditions in `docs/new-games.md`. Validate full rules before implementation, curated language-specific word packs, safe role projections and clue moderation, bots, cooperative team result, accessible word grid, tutorial and replay.
- **Acceptance:** complete 4–10-player or explicitly validated configured-range games; hidden key never leaks; legal clue/guess and victory logic deterministic; EN/DE/VI original word data; bots/practice where credible; visual QA and regression tests pass.

## M07 — Guildforge (new game)
- Implement original competitive deck-builder in `docs/new-games.md`; central card/effect registry, deterministic bounded effects, deck zones, purchase and scoring rules, public market and hidden hands/decks, bots, tutorial, replay, mobile card interface.
- **Acceptance:** complete 2–4-player games; all card interactions tested; no infinite loops/invalid ownership/double spending; score/terminal timing correct; bot simulations and documented balance findings; no unlicensed copied assets or card text.

## M08 — Optional club accounts, profiles and friends
- Keep guest play fully supported. Prefer existing identity provider/infrastructure if appropriate; do not introduce custom insecure password storage. Define stable user/guest IDs, account linking/migration, duplicate identity policy, session revocation, secure cookies/tokens, data ownership, recovery and deletion/export pathways.
- Profiles: display name, accessible avatar, preferences, optional privacy settings, friend request/accept/remove/block, invite permission. No mandatory exposure of real identity, location or email. Minimize stored data. Implement abuse/rate limits and migration rollback.
- **Acceptance:** guests play without registration; optional accounts work across devices; migration preserves only explicitly authorized records; ownership/access/deletion tests; no account or friendship data leak.

## M09 — Match history, statistics, achievements and replay
- Persist completed-match metadata and authoritative replay events with stable game/ruleset version. Match results include team outcomes and role-specific stats only as permitted. No ranking claims without meaningful data.
- Interactive timeline: scrub/step, inspect prior public state, replay deterministic events. Hidden/private data filtered by role and completion status; live/unfinished matches never expose secret truth. Respect retention/deletion; avoid storing private chat by default. Keep replay backward compatibility or clearly document version limits.
- Player history, per-game statistics, meaningful achievements (first completed match, learn a game, etc.) and optional non-manipulative progression; no streak punishment or monetization traps. Exclude tutorials and unranked practice from competitive stats unless labeled.
- **Acceptance:** correct result aggregation, duplicate-event prevention, authorized replay visibility, historical rule versions, guest/account migration, data controls, and privacy tests across hidden-info games.

## M10 — PWA, installability and notifications
- Add or repair manifest/icons, service-worker strategy, versioned cache, installation UX and update prompts. Cache static shell and supported local tutorial assets only; do not cache private game data or imply offline multiplayer works. Handle outdated builds and reconnect correctly.
- Opt-in notifications for invitations, asynchronous turns, deadlines and matchmaking when supported. Permission only after clear user action. Unsubscribe/preferences, quiet controls and privacy-preserving lock-screen text. Browser limitations documented; graceful fallback to in-app inbox.
- **Acceptance:** verified installability where supported, offline shell behaves truthfully, safe cache invalidation, no stale private data, subscription lifecycle tests, device/browser limitations recorded.

## M11 — Asynchronous multiplayer
- Select supported turn-based titles by actual rules; exclude or design separately games requiring simultaneous live discussion/realtime play. Do not force async rules onto incompatible games.
- Persist durable match state, turn deadlines and action IDs across server restarts. Explicit deadline/timezone behavior, configurable timeout policy, reminders, return-to-game queue and resume. Resolve deadlines server-side using authoritative clock; race-safe action vs timeout; no duplicate reward or missed advancement.
- **Acceptance:** at least one complete async-compatible game through delayed turns, reconnect, server restart and deadline races; supported games listed; privacy and notifications work; tests for clocks, duplicate jobs and failure recovery.

## M12 — Public matchmaking and moderation
- Opt-in public queues filtered by game, player count, supported mode and compatible settings. Keep private tables/parties separate. Clear queue cancellation, reservation expiry, reconnect and abandoned-seat policy. Avoid premature global ELO; only add ratings after meaningful game-specific methodology and sufficient data.
- Define moderation scope before public launch: reporting/blocking, rate limits, display-name/clue/chat policy, privacy defaults, moderation access control, abuse logging with retention limits, clear public/private visibility, no unnecessary personal data. Feature flag until operational moderation and hosting are ready.
- **Acceptance:** multi-client queue makes a valid table exactly once; disconnect/cancel/timeout tested; incompatible parties excluded; report/block/rate limits work; documented moderation and data practices. If operational requirements are unmet, keep public queues disabled and record blocker.

## M13 — Complete release candidate
- Verify all milestones and actual repo status. Run full unit/integration/multiplayer/privacy/reconnect/E2E/typecheck/lint/build suite; run complete bot simulations for both new games and relevant existing titles. Target at least 1,000 seeded matches per new game where runtime permits, record coverage and balance limits.
- Real browser/device QA across phone, tablet and desktop for every released game, game night, tutorial, account, history, replay, matchmaking and async flows. Accessibility check plus manual keyboard/reader smoke tests as available. Inspect screenshots with Impeccable and refine; do not hide defects with snapshot regeneration.
- Document infrastructure needs, database migration/backups/rollback, hosting cost assumptions, notification provider limitations, monitoring and rate limits. No unapproved paid services. Document feature flags and rollback switches. Update README, architecture, privacy and release checklist.
- **Acceptance:** all required milestones verified or specifically blocked with user-visible rationale; no critical security/reliability defects; all released games remain functional; original assets have provenance; no unverified claims; release candidate commit identified. Commit and push the verified release candidate to the appropriate remote branch; verify remote checks when configured. No additional manual production deployment without authorization.

## Per-milestone quality checklist
- Actual feature tested via real actions; no placeholders counted as complete.
- Server validation, authorization, privacy, reconnect and error states addressed as relevant.
- Responsive and accessible UI; localized strings; design-system alignment.
- Unit/integration tests and targeted browser checks with exact evidence.
- No unrelated destructive changes; independent agent diffs reviewed by orchestrator.
- Ledger and docs current; rollback path for risky changes; remaining limitations explicit.
- The active orchestrator reviews, commits and pushes each completed verified slice; records remote SHA and CI/check status where available. Follow `ORCHESTRATOR.md`; a blocked push is not completed remote delivery.
