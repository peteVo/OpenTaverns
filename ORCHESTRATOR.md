# OpenTaverns 2.0 — Orchestrator protocol

## Strict runtime-specific model policy

Use exactly one of these user-selected execution profiles for a session:

| Runtime | Orchestrator | Every subagent / executor |
| --- | --- | --- |
| Codex | GPT-6.3 Astra — High | GPT-6 Luna — XHigh |
| Antigravity | Gemini Neon — High | Gemini Hydrogen — High |

- Identify the actual host (Codex or Antigravity) from the user's selected development environment. Never infer a profile solely from the OS or branch. Both hosts use the same roadmap, acceptance criteria, source tree and ledger; switching hosts does not restart the roadmap.
- Configure the orchestrator model and reasoning effort explicitly in the host's model selector/settings. Verify the actual runtime-advertised model identifier and effort, including the executor/subagent setting. Do not invent model IDs, assume a display alias maps to another model, or assume instructions can change runtime settings. Record the profile, actual identifiers/effort and verification source in the ledger. If the orchestrator selection is wrong, request correction before model-dependent implementation; if the host does not expose a root-model readout, record the user's confirmed selection and the verification limitation, not a fabricated confirmation.
- Every delegation (implementation, research, review, testing, browser QA, nested delegation or fallback) must use only the designated subagent/executor model and effort for the active profile. No cross-profile delegation, automatic model selection, lower reasoning effort or substitute model. For Codex, Luna at XHigh is required; for Antigravity, Hydrogen at High is required.
- If the specified subagent model or effort is unavailable, quota-limited or cannot be verified/enforced, do not launch that agent or allow a silent fallback. The correctly selected orchestrator performs the task directly, or records an exact blocker and continues independent work. Do not silently switch the orchestrator either. Never change global settings or authorize extra spending.
- The orchestrator owns architectural decisions, integration, review, final tests and truthful completion reporting. A delegated agent's assertion is not evidence by itself.

## Startup
1. Verify the actual repository root (`E:\Programs\OpenTaverns` is a Windows example; on Linux discover the existing checkout), branch, upstream, worktree status and existing local work. Fetch; use safe fast-forward pull from the verified upstream if possible. No reset/clean/force; preserve local changes and report conflicts/auth failures. Do not start implementation on an unverified stale base unless the user approves an offline approach.
2. Read AGENTS.md, GOAL.md, PLANS.md, ORCHESTRATOR.md, APPLY.md, README.md and relevant instructions, plus docs/development-progress.md, docs/roadmap-execution.md and docs/release-checkpoint.md. Reconcile actual implementation and the last pushed checkpoint. Do not restart M00 or overwrite the ledger when switching tools.
3. Verify the active model profile, then check installed Impeccable skill and runtime capabilities (browser, tests, agent selection). Record missing capabilities and use sensible manual design checks without claiming Impeccable ran.
4. Reuse valid recorded baseline commands and results (unit, integration, E2E, lint, typecheck, build); run fresh checks appropriate to the changed runtime or next task. Record commit, tool versions, failures and limitations in a persistent progress ledger.
5. Follow the dependencies and local-first priority in docs/roadmap-execution.md; prioritize finishing and safely enabling usable features. Use feature flags and reversible migrations for risky work. Preserve all release gates and keep externally blocked work separate.

## Delegation and coordination
- Keep independent profile-compliant subagents productive on genuinely independent tasks: game inventory/test matrices, visual assets/design audit, isolated game engine work, tutorial fixtures, security review, localization and QA. Do not manufacture busywork or duplicate investigations.
- Assign each task a milestone, goal, exact writable paths, explicit forbidden paths, API contract, acceptance tests, expected evidence and return format. Agents must inspect existing patterns before editing.
- Never allow overlapping writable scopes. Use isolated branches/worktrees or serial integration. Shared schema, routing, auth, migrations, engine contracts and design tokens have a single owner at a time.
- Orchestrator reviews diffs, independently reruns critical checks, verifies privacy and multiplayer contracts, resolves merge conflicts and integrates each accepted change. No blind merging, auto-approval of failures or destructive conflict resolution.
- Use bounded delegation; avoid unnecessary agents and repeated full-suite tests when a targeted test is enough. Run full release gates at designated checkpoints. When a host or quota changes, persist work and resume from the same ledger and verified Git revision; do not reset completed tasks or duplicate an active writable scope in the other host.

## Persistent execution ledger
Use existing progress tracking or create `docs/development-progress.md`. For every milestone record: ID; status (pending/active/blocked/verified); prerequisites; owner/model verification; scoped tasks; changed paths; commit; exact commands/results; screenshot locations; outstanding risks; next action. Record date and environment. Mark verified only after acceptance evidence is inspected. Update ledger before context reset or session end. On resumption read ledger and git diff, reconcile reality, and resume the next unblocked milestone. No claims of work occurring while the session is not running.

## Quality and change management
- Keep pure rules and domain logic independent of rendering; server owns all authoritative state and validation. Every game-specific rule has a single source of truth.
- Do not silently change existing game rules to fit the redesign. Document intentional balance changes separately and test them.
- Use actual browser rendering and representative phone/desktop gameplay states. Capture before/after screenshots, critique, fix, rerender; at least two meaningful passes for major UI surfaces. Report missing browser coverage.
- Require negative and adversarial tests for hidden-information projections, duplicate actions, invalid moves, team channels, replays, access control, guest migration, async deadlines and matchmaking.
- Never commit secrets, private logs, user data or third-party assets without rights. Keep migration backups/rollback procedures documented. Commit and push completed, verified slices as required by the standing project policy below; manual production deployment and other external publication remain separate.
- If genuinely blocked, record exact blocker, preserve work, continue unrelated safe milestones, and do not mark blocked work complete.

## Required commit and push policy

The user has explicitly authorized and requires regular Git commits and remote pushes of completed, verified OpenTaverns work. This is standing authorization for this project: do not wait for separate approval to commit and push normal completed implementation milestones.

- At session start, fetch and safely pull the verified upstream; preserve unrelated local work. Never use destructive reset/clean or force-push.
- At each completed, reviewable implementation slice or milestone, the active orchestrator inspects the diff, runs relevant tests, updates documentation and the progress ledger, and stages only intended files. Commit with a descriptive message and push to the verified appropriate remote branch. This applies to documentation changes too. Delegate no publishing authority to agents; orchestrator owns integration and push.
- Respect branch protection and the repository's actual branch/PR workflow; use an appropriate feature branch if direct updates are restricted. Never bypass checks, rewrite published history or push credentials, private data, generated junk or unrelated user modifications.
- If the remote advanced, fetch and safely reconcile before pushing; run relevant tests again. Verify the pushed commit is reachable from the intended remote branch. Inspect remote CI/check results when configured; distinguish passed, pending, failed and unavailable. Address failures before marking the relevant milestone verified; record exact local and remote SHAs.
- If push is blocked by authentication, conflicts, protections or connectivity, preserve the local commit, document the blocker, and retry safely when possible. Do not claim a push succeeded or mark delivery complete if it did not.
- Pushing completed work is required; manual production deployment, release publication, paid infrastructure changes and destructive migrations are separate decisions. Respect existing automatic CI/deployment behavior and report it; do not trigger additional manual deployments without authorization.

## Current release boundary and stop condition

Follow [docs/release-scope.md](docs/release-scope.md) for the approved 2.0 L01–L08 sequence and 2.1 deferrals. Continue actual implementation of the next unblocked local slice. Existing default-off preview evidence is a baseline, not a completion criterion. Do not use blanket flag promotion or relax private route protections. Stop the local session only when the L slices are verified or specifically blocked with evidence and no independent local tasks remain. Keep owner/device/hosting approvals separate and do not start 2.1 prototypes as a substitute for integrating 2.0. Do not repeat full audits after tool changes. Mandatory commit/push and model policies remain unchanged.

## Session start instruction
Safely sync upstream, inspect real implementation, reconcile the roadmap, verify the strict model and effort policy for the selected host, then proceed through unblocked milestones. Do not stop after producing a plan once implementation has been explicitly authorized. Review all delegated work and maintain the ledger. Finish with exact local and remote commit SHAs, push/CI results, tests, QA evidence, completed/blocked milestones and remaining risks.
