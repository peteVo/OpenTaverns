# Resume OpenTaverns 2.0 locally — Codex or Antigravity

The roadmap is shared across both development tools. Open the actual repository root (Windows commonly `E:\Programs\OpenTaverns`; on Linux use the existing checkout, not a hardcoded path). These documents describe required execution, not proof of completed milestones.

| Runtime | Orchestrator | Every subagent / executor |
| --- | --- | --- |
| Codex | GPT-6.3 Astra — High | GPT-6 Luna — XHigh |
| Antigravity | Gemini Neon — High | Gemini Hydrogen — High |

1. Select the appropriate profile in your tool's runtime settings before starting. Explicitly verify the advertised model and effort, including subagents/executors. If the required delegated model/effort cannot be guaranteed, work directly with the selected orchestrator; never substitute a different model.
2. Check branch, upstream and local work; fetch and safely pull the appropriate remote branch. Ongoing 2.0 development uses `opentaverns-2.0/implementation` unless repository history or the owner specifies otherwise. Preserve unrelated work and never force-push or destructively reset.
3. Read AGENTS.md, GOAL.md, PLANS.md, ORCHESTRATOR.md, README.md, PRODUCT.md, DESIGN.md, docs/design-system.md, docs/new-games.md, docs/release-scope.md, docs/roadmap-execution.md and the latest docs/development-progress.md and docs/release-checkpoint.md. Reconcile actual code and evidence; resume the next unblocked task, not M00 from scratch.
4. Finish and integrate usable local features first, without bypassing release, privacy or safety gates. Review every delegated contribution and keep one shared ledger. Use targeted tests per slice and the appropriate full gates before integration/release. Do not repeat prior audits merely because the development tool changed.
5. Commit and push each completed, verified slice to the correct remote branch. Confirm the remote SHA and CI results where configured. Do not wait for separate push authorization. Manual deployment, public exposure, paid services and release approvals remain separate.

## Codex startup prompt

Resume OpenTaverns 2.0 using the Codex profile: **GPT-6.3 Astra High** as orchestrator; **GPT-6 Luna XHigh** exclusively for every subagent. Follow the shared startup and execution instructions below and ORCHESTRATOR.md. No other model or effort for delegation; if unavailable or unverifiable, work directly without delegation.

## Antigravity startup prompt

Resume OpenTaverns 2.0 using the Antigravity profile: **Gemini Neon High** as orchestrator; **Gemini Hydrogen High** exclusively for every subagent/executor. Follow the shared startup and execution instructions below and ORCHESTRATOR.md. No other model or effort for delegation; if unavailable or unverifiable, work directly without delegation.

## Shared execution prompt (both tools)

Safely fetch and pull first, protect unrelated work, read the documents listed above, verify the selected runtime profile and reconcile the latest progress ledger and actual code. Continue from the next unblocked L01–L08 slice in docs/release-scope.md. Finish the normal private 2.0 product; defer externally dependent online work to 2.1. Prioritize integrating playable features and the retro UI over more isolated prototypes. Keep existing security-sensitive previews gated until their specific acceptance criteria are met. Use Impeccable if installed; preserve all existing games, authorization and hidden-information boundaries. Review and test each completed slice, update the shared ledger, commit and push, verify the remote commit and available CI results, then continue. Consolidate real owner/infrastructure blockers without repeatedly rechecking them or stopping independent local work. Do not mark incomplete or unverified features done. Do not manually deploy or expose services without separate authorization.
