# Night Transit browser evidence

Actual local Chromium captures from the corrected role/state matrix, 2026-11-22. These are browser screenshots, not generated artwork or production assets.

- `pursuit-desktop.png`: Detective response,1440px.
- `phone-double-preview.png`: actual390px viewport, private Shadow two-leg preview.
- `phone-sighting.png`: public scheduled sighting,390px full page.
- `phone-capture.png`: shared Detective victory and full pursuit,390px full page.
- `phone-daylight.png`: Detective daylight map,390px full page.

Source: `tests/e2e/night-transit.spec.ts`, Impeccable matrix, `NIGHT_TRANSIT_QA_PASS=pass2 OPENTAVERNS_BROWSER_PATH=/usr/bin/chromium node scripts/test-e2e.mjs --development night-transit --grep Impeccable`. The complete189 captures and logs stay in ignored `.test-data/night-transit/`; six required finish-review images are in ignored `.impeccable/review/night-transit/`.
