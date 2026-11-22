# Night Transit design review

Independent Impeccable finish review, 2026-11-22. The reviewer received a fresh context, read the supplied source and actual Chromium captures, and did not run a browser or edit the application. The user selected direct code implementation; no approved raster comp or generated artwork applies. The direction contract is [the local surface brief](../apps/web/.impeccable/surfaces/apps-web-src-nighttransit-tsx.md).

## Evidence

Required captures were desktop 1440, portrait 390, portrait 320/360, tablet 768 and landscape 844. The complete189-file browser matrix in ignored `.test-data/night-transit/pass2/` covers the collection, lobby, both roles, private Double preview, Veil, scheduled sightings, capture, trap, escape, team notes, possible locations, spectator, replay, reconnect, themes and localized Rules. Matching required files live in `.impeccable/review/night-transit/`; `captures.json` inventories the full set. Browser source and capture checks passed before the handoff. Small retained copies are linked from the release record.

The source detector ran once over the Night renderer, map, CSS and text: zero primary findings,27 design-system advisories concerning intentional new type sizes, colors and radii. The documenter registers the new local world. The existing narrow Fraunces suppression is intentional platform typography and predates Night Transit; no new suppression was added.

The direction seed `2d245267` was issued and recorded before implementation. Its temporary stdout was lost on machine resume; the surface contract preserves the seed and ordered candidate. The reviewer disclosed that limitation. No external QUALITY BAR card was selected for the explicit user-pinned noir cartography.

## Initial disposition: fix

The reviewer confirmed all six required captures were valid. It sampled collection/lobby, sightings, Double Move, both outcomes, spectator, coordination, deduction, daylight and Vietnamese Rules. Other captures and unsampled source were explicitly outside its review.

| Contract element | Review finding |
|---|---|
| Type | Match: inherited Fraunces/DM Sans with operational route labels and numerals. |
| Material | Match: original geometric SVG transit network, river, patterns, station rings and role furniture. |
| Ground | Match: midnight blue with ivory/amber/blue grammar; pale ink chart in daylight. |
| Thesis / own-world | Match: atlas and case record dominate; collective Detective results are explicit. |
| Story | Match: preview/confirm, private two-leg routes, sightings and separate coordination. |
| First viewport | Match: broad city/action rail on desktop; map and collapsible movement dock on phones. |
| Form | Match: recorded seed and code-led transit atlas. |
| Ticket contrast | Contradicted: Street numerals approximately 3.96:1 dark,4.01:1 light. |
| Duration truth | Contradicted: lobby duration was not labeled as an unverified estimate. |
| Localized copy | Contradicted: sighting sentences joined words directly to numbers. |

The reviewer found the pinned world's finish ceiling reached through transport patterns, interchange rings, district lettering, role silhouettes and sighting emphasis. Its keep instruction: retain map-led composition, patterned transport, numbered agents, collective results and separate role/coordination surfaces.

## Requested corrections

1. Give small Street transport labels and ticket numerals accessible text colors in both themes; retain the quieter map-edge stroke independently.
2. Label the 25–45-minute duration as a target or estimate in EN/DE/VI.
3. Repair word/number joins in sighting schedules and corresponding Rules.
4. Complete DESIGN.md and sidecar registration for Night Transit's intentional palette, type sizes, radii and responsive behavior.

The application fixes use muted foreground for Street text and primary ink for ticket numerals, localized estimated duration, and ordinary spacing in controls/Rules. Cartographic edge strokes retain their existing dedicated color. Matching recaptures and the independent scored verdict follow below after verification.

## Scored verdict: ship

The same independent reviewer re-read the matching corrected captures and the merged design files. All six required recaptures were valid. Its verdict:

1. **Resolved—contrast:** Street labels use readable muted text; ticket counts use main ink. Quieter map-edge strokes remain.
2. **Resolved—duration:** lobby identifies the estimate; German and Vietnamese source strings do as well.
3. **Resolved—copy:** sighting schedules and Vietnamese Rules visibly separate words and step numbers.
4. **Resolved—persistence:** DESIGN.md, `.impeccable/design.json` and `docs/design-system.md` register the local tokens, components and responsive behavior.

No regressions attributable to that correction batch were observed. `disposition: ship` covers these four scored fixes, **not a new whole-surface approval**. Actual assistive-technology speech, physical phones and human playtests remain unverified.

The independent documenter preserved earlier game records and reported one pre-existing discrepancy: Starloom sidecar breakpoint metadata mentions359px while title prose mentions420px. It was left standing because Night Transit does not authorize a Starloom design-system repair.
