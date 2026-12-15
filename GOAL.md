# OpenTaverns 2.0 — Goal

## Product north star
Turn OpenTaverns into the retro online board game club friends return to regularly: discover a game, learn by playing, gather a persistent party, play on any device, and revisit memorable matches. Retain the existing platform and all verified working games. Build for guest-first access, low-friction social play, sustainable hosting and English, German and Vietnamese support.

## Release scope
- **Quality first:** inventory and repair every existing title; verify real multiplayer, authoritative actions, hidden information, reconnect, rematch, bots, responsive layout and accessibility.
- **Complete art-direction revamp:** the Retro Board Game Club (1960s–1980s print design), original game covers and individual art directions, shared responsive interaction system, intentional After Hours dark theme. See `docs/design-system.md`.
- **Learn and practice:** shared interactive tutorial framework with a playable tutorial for each released title; solo bot practice wherever the game supports it; existing Rules / How to Play remains the reference.
- **Game Night:** persistent parties, invitations, voting, compatible-game discovery, switching between games, session results, spectator/seat handling.
- **Club:** optional accounts and guest migration, profiles, friends, match history, statistics, achievements and non-manipulative progression.
- **Play anywhere:** installable PWA where supported, safe offline shell/tutorial behavior, notifications with opt-in, asynchronous games where rules permit, public matchmaking with privacy and abuse protections.
- **Archive:** interactive replays with correct role-specific access and embargoes on hidden information until legitimately revealed.
- **Two new titles only:** Cipher (team word association, inspired by Codenames) and Guildforge (competitive deck building, inspired by Dominion). Original names, rules text, illustrations, word/card data and mechanics. See `docs/new-games.md`. Collector, Labyrinth and Deepvault deferred.
- Release documentation, test evidence, deployment readiness and regression verification.

## Non-negotiable constraints
1. Pull the appropriate upstream safely before implementing. Inspect actual repository and merge these documents into existing conventions; no destructive Git commands or overwritten local work. Commit and push each completed, verified slice under the standing project authorization; manual production deployment remains separate.
2. Strict host-specific model policy: **Codex — GPT-6.3 Astra High orchestrator, GPT-6 Luna XHigh subagents only. Antigravity — Gemini Neon High orchestrator, Gemini Hydrogen High subagents/executors only.** Verify the model and effort; no substitutes, lower effort, cross-profile delegation or silent fallback. If delegation cannot be guaranteed, the selected orchestrator works directly and records the limitation. Both hosts share the roadmap and ledger. See `ORCHESTRATOR.md`.
3. Preserve working game mechanics and server authority. Do not equate previous proposals with implemented features. Baseline status must come from actual code, running app and test evidence.
4. No duplicate game infrastructure, fabricated tests, placeholder features counted as complete, or unlicensed assets. Hidden information must be filtered on the server, including replays, logs and bots.
5. Prefer manageable vertical slices, feature flags, small reversible commits, user-controlled notifications, minimal personal data, and a documented affordable hosting path. No surprise paid dependencies.
6. Mobile-first; keyboard and screen-reader access; contrast and non-color signals; reduced motion; guest play remains available.

## Completion standard
A release candidate is complete only when all required milestones in `PLANS.md` have evidence-backed acceptance checks, all existing games remain functional, both new games are playable end-to-end, visual QA covers real gameplay states, and limitations are accurately recorded. Blocked requirements stay blocked, not done. Follow the mandatory commit/push policy in `ORCHESTRATOR.md`. Manual production deployment is a separate user-authorized operation.
