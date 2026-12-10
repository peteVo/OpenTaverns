# OpenTaverns 2.0 — Orchestrator protocol

## Strict model policy
- Orchestrator: **GPT-6.2 Sol High** (user-selected in the local development environment).
- Every delegated agent: **Luna only**. Use the actual Luna model identifier advertised by the runtime. Do not assume an alias is Luna, and do not select a different family, including for simple tasks, testing, reviews or fallback.
- Inspect available agent configuration and confirm exact model selection before spawning. Record verified selection in the progress ledger. If model identity cannot be guaranteed, do not spawn that agent; do the task in the orchestrator and report the constraint. Do not change global model settings or spend extra credits through another model.
- Sol orchestrator owns architectural decisions, integration, review, final tests and truthful completion reporting. A delegated agent's assertion is not evidence by itself.

## Startup
1. Verify repository root (expected `E:\Programs\OpenTaverns`), branch, upstream, worktree status and existing local work. Fetch; use safe fast-forward pull from the verified upstream if possible. No reset/clean/force; preserve local changes and report conflicts/auth failures. Do not start implementation on an unverified stale base unless the user approves an offline approach.
2. Read existing AGENTS.md, GOAL.md, PLANS.md, ORCHESTRATOR.md, README and relevant instructions. Merge this roadmap without dropping existing constraints. Identify the actual games and implemented features. If files use different conventions, adapt paths and maintain links.
3. Check installed Impeccable skill and runtime capabilities (browser, tests, agent selection). Record missing capabilities and use sensible manual design checks without claiming Impeccable ran.
4. Establish baseline commands and results (unit, integration, E2E, lint, typecheck, build). Record commit, tool versions, failures and limitations in a persistent progress ledger.
5. Implement in milestone order, unless dependencies justify a documented change. Use feature flags and reversible migrations for risky work.

## Delegation and coordination
- Keep independent Luna agents productive on genuinely independent tasks: game inventory/test matrices, visual assets/design audit, isolated game engine work, tutorial fixtures, security review, localization and QA. Do not manufacture busywork or duplicate investigations.
- Assign each task a milestone, goal, exact writable paths, explicit forbidden paths, API contract, acceptance tests, expected evidence and return format. Agents must inspect existing patterns before editing.
- Never allow overlapping writable scopes. Use isolated branches/worktrees or serial integration. Shared schema, routing, auth, migrations, engine contracts and design tokens have a single owner at a time.
- Orchestrator reviews diffs, independently reruns critical checks, verifies privacy and multiplayer contracts, resolves merge conflicts and integrates each accepted change. No blind merging, auto-approval of failures or destructive conflict resolution.
- Use bounded delegation; avoid unnecessary agents and repeated full-suite tests when a targeted test is enough. Run full release gates at designated checkpoints.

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
- At each completed, reviewable implementation slice or milestone, the Sol orchestrator inspects the diff, runs relevant tests, updates documentation and the progress ledger, and stages only intended files. Commit with a descriptive message and push to the verified appropriate remote branch. This applies to documentation changes too. Delegate no publishing authority to agents; orchestrator owns integration and push.
- Respect branch protection and the repository's actual branch/PR workflow; use an appropriate feature branch if direct updates are restricted. Never bypass checks, rewrite published history or push credentials, private data, generated junk or unrelated user modifications.
- If the remote advanced, fetch and safely reconcile before pushing; run relevant tests again. Verify the pushed commit is reachable from the intended remote branch. Inspect remote CI/check results when configured; distinguish passed, pending, failed and unavailable. Address failures before marking the relevant milestone verified; record exact local and remote SHAs.
- If push is blocked by authentication, conflicts, protections or connectivity, preserve the local commit, document the blocker, and retry safely when possible. Do not claim a push succeeded or mark delivery complete if it did not.
- Pushing completed work is required; manual production deployment, release publication, paid infrastructure changes and destructive migrations are separate decisions. Respect existing automatic CI/deployment behavior and report it; do not trigger additional manual deployments without authorization.

## Session start instruction
Safely sync upstream, inspect real implementation, reconcile the roadmap, verify the strict Luna-only policy, then proceed through unblocked milestones. Do not stop after producing a plan once implementation has been explicitly authorized. Review all delegated work and maintain the ledger. Finish with exact local and remote commit SHAs, push/CI results, tests, QA evidence, completed/blocked milestones and remaining risks.
