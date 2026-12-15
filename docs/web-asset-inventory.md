# OpenTaverns web asset inventory

Checked December 15, 2026 on the Omarchy development candidate. This records the checked-in source and public build, not a rights clearance or a dependency list.

| Shipped asset | Repository evidence |
| --- | --- |
| App mark | [`icon.svg`](../apps/web/public/icon.svg), first tracked at [4d9c4fd](https://github.com/peteVo/OpenTaverns/commit/4d9c4fd4a5df19a8fe29c9ce9b99db494fcbff33). SHA-256 `1e11485ea022441051ecc42e91f463019d912515e62d4b0c29b04ee169067ac7`. |
| PWA icons | [`club-192.png`](../apps/web/public/pwa/club-192.png) (192×192, `53ca9474c157e685d0b95f9f8e547a489d61c6da3e03aa10ec8f5b24b3d02afa`) and [`club-512.png`](../apps/web/public/pwa/club-512.png) (512×512, `20d0fe6f1b35c9b1328b1113d5e888ea7080016c6da151b4985df4f711007cdf`). Both first tracked at [3d37b6b](https://github.com/peteVo/OpenTaverns/commit/3d37b6bc29560b1fcb5fb0c532d5936df89a3357). The commit establishes when they entered the project, not authorship. |
| Typefaces | Five same-origin WOFF2 subsets and two OFL notices are listed in [Font provenance](font-provenance.md). |
| Shelf covers and game illustrations | The cover SVG components are in [`CatalogueArt.tsx`](../apps/web/src/CatalogueArt.tsx), first tracked at [f83a45a](https://github.com/peteVo/OpenTaverns/commit/f83a45a41dbebb6d2c26011335e336225164d444). Board illustrations are rendered by the code described in the [design system](design-system.md). These do not add separate raster files to the web build. |

The default web bundle contains exactly those two PNGs, one standalone SVG, five fonts and their two notices, in addition to HTML, scripts, styles and web manifests. Documentation screenshots are outside the web bundle. The [release checklist](release-checkpoint.md) still requires confirmation of project license/notice terms, rights and attribution for externally published game adaptations and artwork, and a separate dependency review. No permission or release decision is inferred from this inventory.
