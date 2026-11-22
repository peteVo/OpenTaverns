# Clockwork Couriers visual review

Actual Chromium screenshots, captured locally 2026-11-06. These are development fixtures using demonstration player names, not real table data or generated artwork. Original shipping board/robot/depot assets are React SVG geometry.

The user chose code-first execution within a pinned miniature mechanical-city direction. The game extends the platform's visual identities with teal city blocks, pale street beds, brass traffic tokens and coral parcel tags. Numbered silhouettes identify robots without color. The three-command strip is the primary interaction; the board remains the main visual object.

Two batched browser rounds covered desktop and phone planning, preview, lock, reveal, traffic conflicts, passes, chains/cycles, pickup, delivery, roadworks, late game, scores, reconnect, spectators, lobby/collection, light/dark and localized Rules at 1440/390/320/360/768 pixels. The first critique identified scores below the fold, traffic explanations too far from the board, an over-tall phone commit area and a collection style-order issue. One batch added score glance, immediate tick explanation/ledger link, a compact phone pass/lock row and the correct teal collection volume. The second round confirmed those changes without horizontal overflow. Programming controls measured at least 44×44 pixels.

The independent Impeccable finish review then found terminal next-round guidance and a Rules hover contrast leak. Both were corrected together. A targeted recapture at 1440/390/320 and en/de/vi hover contrast assertions ≥4.5 verified the changes. The reviewer returned **ship for those two fixes**, with no visible regressions in their recapture scope. This is not a claim of hardware testing or a new complete-surface review. A final five-player layout-stress test then caught repeated Vietnamese points units overflowing at 320px. The compact five-seat strip now hides repeated units at ≤360px while full standings and item titles preserve context. Localized 320/360/390 browser checks and two-digit stress labels pass; the same reviewer scored that single correction resolved. The deterministic detector returned no findings. The direction contract, token-bearing design guide and matching sidecar document the shipped system.

- [Desktop city and programmer](images/clockwork/city-desktop.png)
- [Phone route programmer](images/clockwork/program-phone.png)
- [Dark city on phone](images/clockwork/dark-phone.png)
- [Immediate traffic explanation](images/clockwork/traffic-phone.png)
- [Corrected final result](images/clockwork/results-phone.png)
- [Corrected German Rules at 320px](images/clockwork/rules-german-320.png)

Static captures do not prove simultaneous motion timing; source and real multiplayer checks validate that all robot groups animate from the same authoritative tick, with reduced-motion support. Physical phones, screen-reader speech and Windows high-contrast mode remain unverified. No image concept comp or catalog QUALITY BAR card was approved; review used the supplied city brief and committed code-led contract.
