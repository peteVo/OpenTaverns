# Design system notes

The canonical design reference is [DESIGN.md](../DESIGN.md), with schema extensions and self-contained component previews in [`.impeccable/design.json`](../.impeccable/design.json). The reference preserves the Fraunces/DM Sans pairing, task-first home and ten distinct game identities. The Clockwork Couriers, Starloom and Night Transit additions document the shipped mechanical city, armillary observatory and noir transit atlas as local game extensions.

Shared `--ot-*` foundation tokens live in [`platform.css`](../apps/web/src/platform.css). The asymmetric collection includes Clockwork's teal city volume and Starloom's indigo observatory volume and Night Transit's midnight transit volume alongside the incumbent games. Shared native Rules dialogs and invitation-copy patterns remain in [`Rules.tsx`](../apps/web/src/Rules.tsx), [`rules.css`](../apps/web/src/rules.css) and [`InvitationCopy.tsx`](../apps/web/src/InvitationCopy.tsx). Keep local game button styles from reaching Rules descendants so close, navigation and focus states retain their shared contrast.

Game boards and palettes are owned by their renderers. Tidecall's local tokens remain in root [`tokens.css`](../tokens.css) under `--color-tc-*`, `--font-tc-*` and related names. Wildways owns its `.wy` / `.wy-dark` nature-atlas system and `--w-*` properties. Clockwork owns `.cc` / `.cc-dark` and `--cc-*` properties in [`clockwork-couriers.css`](../apps/web/src/clockwork-couriers.css). DESIGN.md's `cc-*` and `cc-dark-*` frontmatter records those actual local values; it does not promote them to platform globals. Starloom owns `.sl` / `.sl-light` and `--sl-*` properties in [`starloom.css`](../apps/web/src/starloom.css); its dark-default indigo enamel and daylight instrument-paper values, four dice fills/edges, resource colors and collection-cover literals are registered as `sl-*` / `sl-light-*` tokens in DESIGN.md. The other six game identities remain distinct.

The shared catalogue and lobby support English, German and Vietnamese. Wildways, Clockwork, Starloom and Night Transit also supply localized game controls and Rules content. Other Rules bodies use an explicitly marked English fallback. Game theme settings are local to the individual renderers. Preserve longer names, Vietnamese diacritics, text labels, numbered silhouettes and patterned state distinctions.

Clockwork's original SVG city, robots, depots, command icons and route marks are code-native assets; no generated raster art ships. Its desktop city/control columns become a continuous phone flow, with three command slots, five direction/Wait controls and adjacent pass/lock actions. Reduced motion removes robot translation and optional bump/parcel effects. Ordinary buttons support programming without dragging. See [the engine guide](clockwork-couriers-engine.md) for authoritative movement, privacy, timing and UI limitations.

The existing Chromium captures in `.test-data/clockwork/pass2/` and `.impeccable/review/clockwork/` show desktop and narrow layouts, local themes, locales and game phases. The finish verdict for `.impeccable/review/clockwork/fixes/` clears the terminal-copy and Rules-close contrast fixes only; it is not a new approval of the whole surface. These screenshots are browser evidence, not shipping artwork or physical-device, screen-reader speech or human playtesting evidence.

Starloom inherits Fraunces and DM Sans. Its original [`StarloomArt.tsx`](../apps/web/src/StarloomArt.tsx) geometry combines armillary ellipses and measurement ticks, telescope/orbit/signal track glyphs and dice with Azure circle, Violet diamond, Amber triangle and Teal cross pips. Resource glyphs, numbered/varied seat outlines, text alternatives, pressed states, visible focus and native disclosures accompany color. No raster artwork ships. The separate EN/DE/VI and dark/light choices persist locally; shared Rules controls retain their own styles.

The observatory uses a broad workbench and public Discovery/standings rail, stacked tracks at 1050px and one-column phone flow at 740px. Phone dice use a six-column grid with 44px minimum-width buttons; draft confirm and the purchase Pass/Confirm row stay available in fixed action surfaces in their respective phases, with reserved content clearance. At 420px the header and projected-score heading become more compact to preserve their one-row fit. The purchase market moves before the workbench and contracts from five to three, two, then one column at 1050/740/359px. Exact previews remain static; accepted activation rows show a skippable 650ms reveal, staggered 100ms, with written Base/Primary/Linked stages. Reduced motion disables local animation and transitions. Source documentation records these patterns; physical phones and screen-reader speech require separate verification.

Night Transit owns `.nt` / `.nt-light` and `--nt-*` in [`night-transit.css`](../apps/web/src/night-transit.css). The canonical `nt-*` / `nt-light-*` frontmatter registers the actual midnight/daylight palette, map water and numbered nodes, transport colors, error/QR/collection literals and structural shadow tints. It also registers the deliberate local Fraunces/DM Sans/Georgia roles, compact metadata sizes and 4/5/6/7/8/14px shape roles. These remain game-local; the preceding nine game records and platform foundation are preserved. Sidecar tonal ramps are synthesized previews, while normative colors remain the source literals in DESIGN.md.

Its original [`NightMap.tsx`](../apps/web/src/NightMap.tsx) SVG uses a fictional 1100×820 city with a river, district lettering, numbered interchange rings, thin solid Street links, amber dashed Tram links and blue patterned Metro links. Numbered shields, a geometric Shadow silhouette, legal/possible outlines, dashed historical sightings and diamond team pings accompany color. Street text uses the muted-text role for legibility; ticket counts retain main ink. No commercial map, map SDK or raster artwork ships.

The broad atlas and 320px case rail contract at 1050px, then stack at 740px. The phone Movement/Notebook dock preserves 44px actions; its collapsible tray scrolls within 44svh and page-bottom clearance reserves the tab row. Route choices use three columns on phones and two at 370px; narrow search results use one column. Explicit route preview/confirmation, search, fit and centering complement map gestures. Notebook/team disclosures preserve permitted history, notes and pings; the finale retains truth replay. Local EN/DE/VI and dark/light preferences reuse the shared Rules presentation without restyling its controls. The sidecar captures the map, route, confirmation and notebook primitives, 180ms control response, 750ms sighting response and reduced-motion suppression.

Browser review evidence is in `.impeccable/review/night-transit/`: desktop, mobile, 320px, 360px, tablet and landscape summaries plus `captures.json` for the broader state/locale/theme manifest. The matching 189-capture pass includes the Street-text/ticket-numeral and translated duration/sighting-copy finish fixes. Captures establish browser rendering only. Physical-device gestures, screen-reader speech and human balance/playtime remain separate verification.

---

## Shared club surfaces

The catalogue, guest entry, lobby and shared Rules sheet use the same Fraunces and DM Sans pairing, wordmark, focus and control treatments. The language and theme preferences persist in the current browser. The cover geometry is original to [CatalogueArt.tsx](../apps/web/src/CatalogueArt.tsx).

| Semantic role | Daylight | After Hours |
|---|---|---|
| Page paper | `#f3e8d0` | `#292923` |
| Counter and invitation ticket | `#e9d8b8` | `#39392f` |
| Fields and secondary actions | `#fcf4e3` | `#272722` |
| Ink | `#292923` | `#f3e8d0` |
| Supporting text | `#4d5837` | `#cac0a9` |
| Rules and dividers | `#9c8565` | `#a19475` |
| Control outlines | `#806949` | `#a19475` |
| Accent | `#993b25` | `#d9ad42` |
| Text on accent | `#fff1d2` | `#292923` |
| Focus outline | `#7b351e` | `#efc96a` |

Primary controls, fields, nav controls and the QR disclosure have at least 44px target height. The lobby ticket follows the title in reading order and moves beside the roster at desktop widths. The room code is always visible. A native disclosure shows the invitation QR and copy falls back to a focused, selected input if clipboard access fails. Game-specific setup retains the host and readiness checks. The shared status region announces connection recovery without moving focus.

The lobby styles and shared palette live in [club-lobby.css](../apps/web/src/club-lobby.css) and [catalogue.css](../apps/web/src/catalogue.css). The browser QA checks text and border contrast, focus return, keyboard access, overflow, and 320/360/390px and desktop renders. See [the development ledger](development-progress.md) for run results and limitations.

## OpenTaverns 2.0 art direction

The roadmap specifies the direction below for M02 and M03. Update DESIGN.md, PRODUCT.md, the Impeccable sidecar and code tokens coherently as each design slice lands.

The homepage implementation is in [Home](../apps/web/src/Home.tsx) and [the catalogue stylesheet](../apps/web/src/catalogue.css). The original geometric covers were drawn for OpenTaverns in [CatalogueArt](../apps/web/src/CatalogueArt.tsx). The light homepage uses cream `#F3E8D0`, ink `#292923` and rust `#993B25`. After Hours uses charcoal `#292923`, ivory `#F3E8D0` and amber `#D9AD42`. Shared table and game surface work follows the M02 and M03 status in the [development ledger](development-progress.md).

## Creative direction
A 1960s–1980s independent board game shop: screen-printed covers, big expressive lettering, playful geometric layouts, warm ink and paper, tactile pieces. The website is a curated game catalogue and social gathering place, not a software dashboard or a medieval fantasy tavern. Borrow from vintage packaging and print composition without copying identifiable logos, posters or commercial game artwork.

## Starting palette (validate contrast before implementation)
| Token inspiration | Light | After Hours |
|---|---|---|
| Background | Cream `#F3E8D0` | Warm charcoal `#292923` |
| Ink/text | `#292923` | Ivory `#F3E8D0` |
| Accent | Burnt orange `#D05A32` | Amber `#D9AD42` |
| Secondary | Avocado `#77834B` | Muted olive `#596445` |
| Additional | Mustard `#D9AD42` | Brick `#BD634F` |

Treat these as art-direction swatches, not automatically accessible text/background pairs. Derive tested semantic tokens for focus, links, destructive actions, disabled states and status. Target WCAG 2.2 AA contrast; never depend on color alone. After Hours is an intentional dark composition, not inverted artwork.

## Typography and components
Use a chunky retro display face for headings/wordmark, legible sans for body and tabular digits for scores. Candidates: Fraunces (display), DM Sans (body), IBM Plex Mono (numbers), or better locally available licensed alternatives. Verify glyphs for English, German and Vietnamese, font weights, fallback and loading. Avoid fake retro readability loss. Use strong hierarchy, generous whitespace, subtle or square corners, thin printed rules, occasional offset shadows and restrained tactile depth. Texture should be subtle and nonessential to reading.

## Layout
- Home / Lobby: immediate Host and Join actions; short human copy; game shelf feels like a curated retail catalogue, not a marketing dashboard.
- Game Shelf: distinctive covers, player counts, play time, genre, quick rules, compatible-group filtering. Let artwork do the storytelling.
- Game Night: persistent social table with votes and current activity; no needless panels.
- Workshop: tutorials and solo practice, contextual instructions.
- My Club: optional profile/friends/stats, not a compulsory login wall.
- Archive: clear match timelines and results.
- Active games: board/table dominates. Shared interaction conventions, game-specific composition. Responsive sheets for secondary info, reachable controls, accessible station/tile/card selection, no drag-only essential actions.

## Game art direction (apply only to titles actually present)
| Game | Art direction |
|---|---|
| Hearthlands | Vintage landscape atlas, woodcut geography, natural pigments |
| Wildways | National-park printmaking, illustrated habitats, tactile survey markers |
| Saigon Grid | Vietnamese urban modernism, original architectural motifs and street signage |
| Blackout | Retro industrial technical manual, schematics, emergency signage |
| Werewolf | European folklore linocuts, distinct role illustrations, day/night drama |
| Tidecall | Maritime printmaking, elegant original playing cards |
| Mosaic | Bauhaus ceramic patterns and bold pigments |
| Clockwork Couriers | Vintage tin toys and miniature mechanical city |
| Starloom | Engraved celestial atlas and precision instruments |
| Night Transit | Mid-century detective noir and fictional transit map |
| Cipher | Retro spy dossiers, typographic word tiles and coded print graphics |
| Guildforge | Vintage guild insignia, hand-printed heraldry, illustrated trading cards |

Give every released game original box-cover artwork with consistent cover framing/metadata, not identical layouts recolored. Assets must have documented origin/licensing; no copied game logos, copyrighted card art or random scraped images. Prefer efficient original vector/illustration assets; optimize raster art, avoid excessive dependencies.

## Anti-slop rules
No generic blue/purple gradients, glassmorphism, gratuitous glows, floating ornaments, repetitive card-within-card dashboards, excessive pills, emoji as a visual identity, generic icon-only game artwork, bloated hero copy or motion for decoration. Avoid nostalgia gimmicks such as constant scanlines, unreadable pixel fonts, excessive grain. Use real layout composition, artwork, contrast and type instead. Do not remove useful controls for aesthetics.

## Verification
Read installed Impeccable instructions and invoke only supported workflows. Baseline screenshots, implement, render actual gameplay, critique, fix, rerender; at least two meaningful passes for major surfaces. Test 320/360/390px phones, tablet, laptop, wide desktop, portrait/landscape where meaningful; EN/DE/VI, keyboard, screen reader smoke tests, reduced motion, light/dark, loading/error/reconnect, hidden-role states. Capture evidence and note actual limitations. No claim of visual QA without browser inspection.
