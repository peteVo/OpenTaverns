# M03: what the visual QA checks establish

The cross-game matrix in `tests/e2e/m03-visual-matrix.spec.ts` exercises representative live controls for all ten games at narrow and desktop sizes. It is not a two-palette test of every scoring, error, and reconnect state. Pair it with the game-specific scenarios when reviewing M03.

**Saigon Grid result and return to room.** The active-board theme suite exercises both palettes; the late-state suite covers declaration of insolvency. The new `tests/e2e/m03-outcomes.spec.ts` connects these paths: it selects After Hours, declares insolvency in a development-only synthetic scenario, reloads the same room and checks the exact result text, winning seat, and three transferred holdings. The result can be dismissed with Escape and reopened using Enter at both 320 and 1440 CSS pixels without document overflow. The test captures both viewports for inspection.

**Reproduce:** `npm run test:e2e -- --development m03-outcomes.spec.ts`. On the 6ff3d24 source baseline with the new spec, the build and this Chromium check passed (1/1). This does not establish interrupted-network recovery, crash recovery, palette-specific contrast for every result control, or correct functioning on a physical phone or screen reader.

**Remaining review:** map the title-specific evidence for final scoring, rejected actions and reconnects against both palettes before marking their visual QA rows complete. Inspect the captured before/after states for clipping and focus visibility; document any title-specific exceptions. Keep physical-device and assistive-technology observations separate from browser emulation.
