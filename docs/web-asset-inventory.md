# OpenTaverns web asset inventory

Checked December 18, 2026 on the OpenTaverns 2.0 default-enabled local release candidate ([`3469d23`](https://github.com/peteVo/OpenTaverns/commit/3469d23f911152c414c76c574ece5a18500debde)). This records the checked-in source and public build (`apps/web/dist`), not a rights clearance or a dependency list.

| Shipped asset | Repository evidence |
| --- | --- |
| App mark | [`icon.svg`](../apps/web/public/icon.svg), first tracked at [4d9c4fd](https://github.com/peteVo/OpenTaverns/commit/4d9c4fd4a5df19a8fe29c9ce9b99db494fcbff33). SHA-256 `1e11485ea022441051ecc42e91f463019d912515e62d4b0c29b04ee169067ac7`. |
| PWA icons | [`club-192.png`](../apps/web/public/pwa/club-192.png) (192×192, `53ca9474c157e685d0b95f9f8e547a489d61c6da3e03aa10ec8f5b24b3d02afa`) and [`club-512.png`](../apps/web/public/pwa/club-512.png) (512×512, `20d0fe6f1b35c9b1328b1113d5e888ea7080016c6da151b4985df4f711007cdf`). Both first tracked at [3d37b6b](https://github.com/peteVo/OpenTaverns/commit/3d37b6bc29560b1fcb5fb0c532d5936df89a3357). The commit establishes when they entered the project, not authorship. |
| Typefaces | Five same-origin WOFF2 subsets and two OFL notices are listed in [Font provenance](font-provenance.md). |
| Shelf covers and game illustrations | The cover SVG components are in [`CatalogueArt.tsx`](../apps/web/src/CatalogueArt.tsx), first tracked at [f83a45a](https://github.com/peteVo/OpenTaverns/commit/f83a45a41dbebb6d2c26011335e336225164d444). Board illustrations are rendered by the code described in the [design system](design-system.md). These do not add separate raster files to the web build. |

The default web bundle contains exactly those two PNGs, one standalone SVG, five WOFF2 fonts and their two OFL notices, in addition to HTML, scripts, styles, the static offline shelf service worker ([`ot-offline-sw.js`](../apps/web/public/ot-offline-sw.js)), and the default-enabled club web manifest ([`club.webmanifest`](../apps/web/public/pwa/club.webmanifest)) alongside [`manifest.webmanifest`](../apps/web/public/manifest.webmanifest). Documentation screenshots stay outside the web bundle (`docs/images/`).

## Dependency and vulnerability audit (2026-12-20)

Checked against `package-lock.json` on 2026-12-20 with owner-selected Apache-2.0 licensing (`LICENSE`, `NOTICE`) and committed `vitest` (`^5.1.2`) metadata:

- **Vulnerability scan:** Both `npm audit --omit=dev` and `npm audit` reported **`found 0 vulnerabilities`**.
- **Runtime (non-dev) third-party packages (10 packages, all MIT or ISC):** `cookie` `1.1.1` (MIT), `jose` `6.3.1` (MIT), `oauth4webapi` `3.8.9` (MIT), `openid-client` `6.9.1` (MIT), `qrcode.react` `4.2.0` (ISC), `react` `19.3.0` (MIT), `react-dom` `19.3.0` (MIT), `scheduler` `0.28.0` (MIT), `ws` `8.23.2` (MIT), `zod` `4.6.7` (MIT).
- **Development/build/test third-party packages (218 packages):** `0BSD` (`1`), `Apache-2.0` (`19`), `BSD-2-Clause` (`6`), `BSD-3-Clause` (`2`), `BlueOak-1.0.0` (`2`), `ISC` (`11`), `MIT` (`176`), `Python-2.0` (`1`). The only `15` entries in `package-lock.json` without a `license` field are the internal `@opentaverns/*` workspace symlinks; zero third-party packages are copyleft or unlicensed.

The repository now includes a top-level [Apache-2.0 LICENSE](../LICENSE) and [NOTICE](../NOTICE) covering the codebase, bundled font OFL 1.1 notices, and third-party dependency inventory. External attribution/rights clearance for any published game adaptations remains a separate owner verification item in [release checkpoint](release-checkpoint.md). No operational hosting or external certification is inferred from this inventory.
