# OpenTaverns product

OpenTaverns is one browser-based multiplayer table for friends, with ten distinct games and no accounts. A host creates a table; friends join by code, invitation link or QR code and choose display names. One persistent Node.js server owns each live table, validates game actions, and saves room snapshots locally so the same host can restore tables after restart. Keep that data on persistent storage. This deployment is single-instance: rooms and action ordering are process-local, so multiple server instances sharing one data directory are not supported. Play requires a live connection; offline play is not provided.

The collection includes Hearthlands, Saigon Grid, Blackout, Tidecall, Werewolf, Mosaic, Wildways, Clockwork Couriers, Starloom and Night Transit. Each game has its own headless rules package and renderer, while the shared table provides invitations, sessions, reconnects, spectators, bots, timed pacing, rematches and host management. The server sends only each viewer's permitted state; hands, roles, choices and future random supply remain private where the rules require it.

The creator may host and play, or select Host only before creating a table. A nonplaying host manages setup, invitations, bots, starts and supported rematches, while players join separately. This screen receives the public spectator view and does not consume a player seat. Its cookie retains table ownership through disconnect and restart; it has no server-wide deletion privilege.

Wildways is a 2–5 player public-information tile game about shared habitats, route networks and influence. On a turn, choose one of three public tiles, rotate it, place it beside the growing map, optionally add a permanent Survey Marker, preview the score and confirm the whole turn. Matching route ports connect Trail or Stream networks; same-habitat tiles form regions. Control and scoring can change as networks grow. Players compete over two public Milestones.

The homepage pairs an illustrated Game Shelf with guest Host and Join forms in English, German and Vietnamese. The shelf filters by group size and gives each game its own Rules link. After Hours is a persistent charcoal and amber theme for the collection. Fraunces and DM Sans are the shared typefaces. Games have their own visual and interaction systems.

Game Night is an opt-in local preview. Guests can form a party by invitation code, choose a role, mark readiness and vote on games that fit the roster. Each guest sees their own vote and the shared counts. The host can replace an invitation, hand over hosting or close the party. Linked matches reserve the party’s roles and reopen the same roster after play. The latest 20 results are shared with party members. Team games record a team outcome.

The Wildways renderer centers the map and draft, with legal-placement cues, network inspection and projected scores. Its nature-atlas surface has local light and dark themes and English, German and Vietnamese rules and controls. Patterns, silhouettes and player sigils accompany color.

The opt-in Wildways practice match uses the same table controls against one local bot. It runs all eighteen rounds in the page and shows the engine’s final standings.

Clockwork Couriers is the eighth game: a competitive simultaneous programming delivery race for 2–5 players. Players secretly lock three absolute commands each round, then reveal and resolve them together across a 7×7 miniature mechanical city. Four public contracts offer parcel pickups and fixed delivery values; two Priority Passes per robot can break a destination contest but do not override blocked streets, occupied cells or direct swaps. Eight rounds give 24 ticks; only completed deliveries score. The 20–30 minute duration is a target, with human balance and playtime still requiring playtesting.

Its code-first renderer uses original React/CSS/SVG city blocks, twelve depot signs and five numbered robot silhouettes. The city leads the desktop and phone play area; a three-slot programmer, route preview, visible traffic explanations and public ledger support decisions. Local light/dark themes and English, German and Vietnamese controls and Rules follow the existing game-local pattern. It reuses the shared table, invitations, sessions, bots, reconnects, persistence and rematch lifecycle. No generated raster assets ship with this game. Physical phone interaction and screen-reader speech remain unverified.

Clockwork Couriers also offers an opt-in eight-round solo practice match. It keeps both programs hidden until the round locks, uses the same traffic and delivery rules, and shows all 24 ticks in the local ledger.

OpenTaverns is for real-time play around one table, whether friends are together or joining remotely. The host computer must stay available for the match. Saved tables require the same persistent data directory after restart; an ephemeral host filesystem can lose them.

## Starloom

A competitive 2–5-player dice-drafting observatory game over six rounds. Players draft twice in rotating snake order, activate Observation/Research/Transmission, install up to six instruments from sixteen types, and race for three public Discoveries from nine candidates. Two-stage additive activation prevents recursive chains. Exact shared-engine previews, patterned dice, limited Focus, public opponent inspection, bots, spectators, reconnect, fresh rematches, EN/DE/VI Rules and UI, and light/dark observatory themes serve the existing shared table.

## Night Transit

An original asymmetric hidden-movement game for2–6 seats: one Shadow versus a single cooperative Detective team controlling exactly five agents. Agent ownership is evenly assigned and visible before play; every Detective shares victory or defeat, with no individual scoring. The fictional100-station transit atlas uses Street, Tram and Metro routes, limited agent tickets, four Veils, two atomic Double Moves, sightings at3/8/13/18, and a20-step limit followed by a final response. Secure role projections withhold Shadow truth and Detective coordination. Private notes, team pings, public-only deduction, legal-move lists, pan/zoom/search, bots, practice, reconnect, rematch and final truth replay reuse the table. Local EN/DE/VI and light/dark themes accompany the original SVG map. Physical-device and human balance/playtime verification remain separate.
