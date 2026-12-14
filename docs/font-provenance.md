# Bundled web fonts

The public shelf and live tables load the same five WOFF2 assets from the OpenTaverns origin. They were copied byte-for-byte from the font stylesheet previously loaded by the app. No glyphs or font names were modified, and no new npm dependency is required.

The original Unicode ranges and weight declarations are kept in [local-fonts.css](../apps/web/src/local-fonts.css). DM Sans has Latin and Latin Extended assets; Fraunces additionally has a Vietnamese subset. Where a character is not present, the existing system fallback still applies. These are ordinary static assets, not additions to the service worker cache.

| Bundled font | Previous asset source | SHA-256 |
|---|---|---|
| `dmsans-v17-latin-ext.woff2` | [Original WOFF2](https://fonts.gstatic.com/s/dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu6-K6h9Q.woff2) | `a5d38fe99f930275684999b462c7123faa063d9e44e73b4b241723d884aa0f49` |
| `dmsans-v17-latin.woff2` | [Original WOFF2](https://fonts.gstatic.com/s/dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu0-K4.woff2) | `9fea608a947e67020c33cad9a6fe3d60c54119dfb8cff87768a8117a15ed7543` |
| `fraunces-v40-latin-ext.woff2` | [Original WOFF2](https://fonts.gstatic.com/s/fraunces/v40/6NUI8FyLNQOQZAnv9bYEvCeYdG9Ea92u-l8O_0ikVfM.woff2) | `50703e399aa2c5dad5ea8871a90fc27e500c54b1e5f25d6c944160388e8da77d` |
| `fraunces-v40-latin.woff2` | [Original WOFF2](https://fonts.gstatic.com/s/fraunces/v40/6NUI8FyLNQOQZAnv9bYEvCeYdG9Ea92u-l8O8Uik.woff2) | `77aec7d7e1be8cd18e749468a3c6479840f2d828ab544cd26eadabdc8ddd13e4` |
| `fraunces-v40-vietnamese.woff2` | [Original WOFF2](https://fonts.gstatic.com/s/fraunces/v40/6NUI8FyLNQOQZAnv9bYEvCeYdG9Ea92u-l8O_kikVfM.woff2) | `0c2c08aaa384018ed49204f342c96885df4e40ec1140342056b90c817062b78c` |

## License notices

Upstream notice wording is unchanged; line endings and trailing whitespace are normalized.

- DM Sans: [bundled OFL 1.1 notice](../apps/web/public/fonts/dmsans-OFL.txt) ([upstream copy at `97b86ff`](https://github.com/google/fonts/blob/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/dmsans/OFL.txt)).
- Fraunces: [bundled OFL 1.1 notice](../apps/web/public/fonts/fraunces-OFL.txt) ([upstream copy at `97b86ff`](https://github.com/google/fonts/blob/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/fraunces/OFL.txt)).

Keep both copyright/license notices with the built assets. This inventory does not select a license for OpenTaverns or clear its other dependencies and artwork for distribution.
