# Thermal lane review — 2026-12-11

Reviewed `main` at `dfa2613` (merge of PR #1). Historical QA reports were used only as a checklist. Every status below was re-checked against the current tree and, where it claims a pass or a failure, against a command run in this session.

Scope of the edit: thermal workspace, its unit tests, `derivedFields` tests, two thermal-only Playwright specs (`thermal-probe-mapping.spec.ts`, `thermal-p0-07.spec.ts`), and this report. `e2e/p0-recovery.spec.ts` was not modified (shared with the topology lane). No topology source was touched. The P0-07 follow-up did not change product code.

## Findings

| ID | Description | Status | Evidence |
|---|---|---|---|
| TH-MAP | Probe index was `floor(u*(n-1))` while the bitmap painted equal bins `floor(u*n)`, and neither was the nearest node at `k/(n-1)` (the axis placement). On a 1000px, n=50 canvas, 500/1000 pixel centers disagreed with the painted cell and 500/1000 disagreed with the nearest node. The last node was selected only at `u=1`. `floor((k/(n-1))*(n-1))` also drops some exact nodes (k=1 returned 0) because the product lands a ulp under the integer. A click in the uniform field's right-hand cell therefore reported the interior node (T=1, x≈4.80) instead of the Dirichlet node (T=0, x=5). | FIXED | Red: `vitest run src/simulator/components/thermal/ThermalWorkspace.test.ts` → 4 failed, 29 passed (33). Green: same file plus `derivedFields.test.ts` → 70 passed. Browser: `e2e/thermal-probe-mapping.spec.ts` reads Position (5.00, -0.92), T=0.0000, ∇T=(-7.3500, 0.0000), q=(7.3500, 0.0000). |
| TH-DPR | Device-pixel ratio does not shift the probed node. The backing store is set to CSS pixels, and the index is a fraction of the content box, so `devicePixelRatio` cancels. High-DPR canvases stay soft. | NOT_REPRODUCED as a wrong probe. Softness is DEFERRED_P2 | Code: resize sets `canvas.width = floor(rect.width)`; click uses `offsetX / clientWidth`. |
| TH-OFFSET | Border box vs content box. A 1px border moves the fraction by about one CSS pixel, enough to flip a node only inside that pixel of a cell edge. The click path now uses the content box (`offsetX`, `clientWidth`), which is the box the bitmap is stretched into. | FIXED (with TH-MAP) | `normalizedCanvasCoord` unit tests; E2E clicks the content box. |
| TH-GRAD | One-sided boundary derivatives. Interior is central `(u[i+1]-u[i-1])/(2h)` and `(u[i+1]-2u[i]+u[i-1])/h²`. Ends with n≥3 use the standard second-order one-sided first derivative; n≥4 uses `(2u₀-5u₁+4u₂-u₃)/h²` and the mirrored right stencil. On `T=x⁴+y⁴` the boundary error scales as h² (laplacian ratio exactly 4 when h halves: 44, 11, 2.75, 0.6875). Quadratic tests alone cannot see this, because every consistent second-derivative stencil is exact on `x²`. | NOT_REPRODUCED | `derivedFields.test.ts` quartic order test, plus the existing linear/quadratic/constant/functional-boundary tests. No formula change. |
| TH-FLUX | `q = -∇T` with the documented k=1 simplification. Sign and magnitude match on linear, constant, and quartic fields, and in the browser on the uniform Dirichlet edge (`q_x = +7.35 = -∇T_x`). Arrow Y uses the same screen axis as the paint (positive physical Y is downward), so the direction matches the field. On-screen arrow length is `0.1 * component` pixels, so an O(1) gradient is sub-pixel. | Formula NOT_REPRODUCED. Arrow length DEFERRED_P2 | Unit tests; E2E flux assertion; draw loop `canvasY2 = canvasY1 + scaledVecY` with `scale = 0.1`. |
| TH-CFL | FTCS refuses `rx+ry > 0.5`, allows equality, and the toolbar limit is `dt ≤ 0.5 / (α(1/dx²+1/dy²))`. Default dt is 80% of that. In the browser, dt=0.01 on the default grid stays up with `rx+ry: 0.2401 (stable)`. dt=0.1 (`rx+ry=2.401e+0`) unmounts the canvas and the probe and shows "Numerical instability" plus `FTCS requires: rx + ry ≤ 0.5`. Restoring the stable dt brings the field back. The solver is not clamped; it refuses. | NOT_REPRODUCED | `e2e/thermal-p0-07.spec.ts` unstable-dt test. Screenshot `thermal-p0-07-unstable-dt.png`. Solver not modified. |
| TH-Y | Y increases downward. Axis tick i=0 is `yMin` at the top; paint and probe use the same orientation; vector Y is not flipped. The axis numbers show the convention. FINDING-005 was LOW and asked for an explicit consistent contract, which is what the code has. Cartesian Y-up was not applied. | NOT_REPRODUCED as an inconsistency. Y-up DEFERRED (convention, not a defect) | `indexToCanvasPoint` comment; paint via `nodeSpan`; probe uses the same normalized Y. Screenshot shows y=-0.92 above the midline. |
| TH-E2E | The recovery spec only checked that some finite probe appeared, so it stayed green while TH-MAP was wrong. Follow-up coverage now locks the node, the one-sided flux, a valid dt, an unstable dt, a 30×30 grid edit, viewport resize, visualization-mode blur/switch, and a time step on the open probe. No further product defect turned up: the workspace already refused, resized, and kept mode state. | FIXED (coverage). No new product defect | `pnpm e2e`: 9 passed (19.2s). Specs: `e2e/p0-recovery.spec.ts`, `e2e/thermal-probe-mapping.spec.ts`, `e2e/thermal-p0-07.spec.ts`. |
| TH-LEGEND | Color bar is red at the top for the max and blue at the bottom for the min, same mapping as `temperatureColor`. It is drawn over the right edge of the field; a thin cold strip remains visible beside it. | NOT_REPRODUCED (legend orientation). Overlap DEFERRED_P2 | Screenshot `thermal-probe-boundary.png`. |

## What changed

Paint and probe now share one nodal map:

- Node k is at `k/(n-1)` of the canvas (already true for axes and for `indexToCanvasPoint`).
- `computeGridIndex` returns the nearest node. An exact midpoint goes to the higher index, matching the cell edge.
- `nodeSpan` is the Voronoi cell of that node. Endpoint cells are half a spacing wide. The bitmap fills those cells, and the grid lines follow the same edges.
- A zero-area canvas or a non-finite pointer does not probe. The old path clamped an invalid index onto node 0.
- Pointer fraction is `offsetX / clientWidth` (content box), not the border box.

`derivedFields.ts` and `heat2d.ts` were not modified. The P0-07 follow-up added `e2e/thermal-p0-07.spec.ts` only. Those five tests passed on the first run, so nothing in the workspace was changed to make them pass.

What that spec locks:

- dt=0.01 stays stable (`rx+ry: 0.2401`). dt=0.1 (`rx+ry=2.401e+0 > 0.5`) replaces the canvas with "Numerical instability" / `FTCS requires: rx + ry ≤ 0.5`, and the open probe is unmounted so the old temperature is not left on screen. Restoring the stable dt brings the field back and leaves Heat flux mode pressed.
- Grid 50×50 → 30×30 stays stable (`rx+ry: 0.1401`) and a click at node 15 reads Position (0.17, 0.17), Temperature 1.0000.
- After a viewport change from the default 1280×800 to 1024×640, the bitmap size changes, the open probe still reads (1.12, -0.92), and a new click at the same content-box fraction reads that same node.
- Gradient mode stays pressed after blur. Heat flux stays pressed after blur and after alpha is set to 0.25. The preset stays hot-center.
- ArrowRight on the uniform field moves the open probe from Temperature 1.0000 at step 1 to 0.8000 at step 2 (node 48, rx=0.2) without moving the position. ArrowLeft restores 1.0000.

## Commands

Baseline, before any edit, `pnpm exec vitest run`:

- Test Files 141 passed (141)
- Tests 1809 passed (1809)
- Duration 13.28s

Red, after the nearest-node assertions and before the fix, `pnpm exec vitest run src/simulator/components/thermal/ThermalWorkspace.test.ts`:

- Test Files 1 failed (1)
- Tests 4 failed | 29 passed (33)
- Failures: last-node cell returned 48 instead of 49; `u=0.015` returned 0 instead of 1; `indexToCanvasPoint(1, 50)` returned 0; midpoint 0.5 returned 24 instead of 25.

Green, `pnpm exec vitest run`:

- Test Files 141 passed (141)
- Tests 1819 passed (1819)
- Duration 14.05s
- The +10 tests are 8 mapping/span/pointer tests and 2 quartic order tests.

`pnpm exec eslint` on the four touched TS/TSX files and the new spec: exit 0.

`pnpm build` (Next.js 16.3.5 Turbopack): compiled successfully in 8.1s. Log line: "Skipping validation of types" (`typescript.ignoreBuildErrors` is still true; not changed). Standalone copy completed, exit 0.

`pnpm exec tsc --noEmit --incremental false`: exit 2, 1262 errors (931 TS5097, 288 TS2737, 41 TS2345, 2 TS2307). Same total as the integration note. `ThermalWorkspace.tsx` still has only the four pre-existing TS5097 import-extension errors. `derivedFields.ts` and the thermal test file are clean. `e2e/` is excluded from this tsconfig.

`pnpm e2e` (Playwright 1.65.2, Chromium 159.0.8154.6, SwiftShader flags from `playwright.config.ts`):

- 4 passed (12.3s) on the first E2E run (recovery 3 + probe mapping 1)
- Screenshot: `/opt/cursor/artifacts/thermal-probe-boundary.png`

The mapping E2E was not executed against the unfixed build. The red result above is the unit test.

P0-07 follow-up, product code unchanged, `pnpm e2e`:

- 9 passed (19.2s)
- recovery 3, probe mapping 1, `e2e/thermal-p0-07.spec.ts` 5
- The five new tests passed on the first run (8.3s for that file alone, before the valid-dt assertion was added to the unstable-dt test). The full suite above includes that assertion.
- Screenshots: `/opt/cursor/artifacts/thermal-p0-07-unstable-dt.png`, `/opt/cursor/artifacts/thermal-p0-07-resize.png`
- Unit suite was not re-run for this follow-up. The last `pnpm exec vitest run` on this branch, before this test-only commit, was 141 files / 1819 passed. No unit test or product file changed after that.

## Plan items

| Item | Status | Note |
|---|---|---|
| P0-00 Snapshot | DONE (pre-existing) | This lane branched from `dfa2613` and recorded a fresh 1809 baseline. No product config change. |
| P0-01 Probe callback and mapping | DONE | Callback was already wired. The remaining defect was the index map (TH-MAP), now fixed and browser-checked. |
| P0-02 Boundary derivatives | DONE | Re-verified. Stencils are the documented one-sided formulas. Quartic test locks the order. Solver untouched. |
| P0-03 Controls, state, coordinates | DONE | One physical-to-canvas map for paint, probe, axes, and vectors. Visualization mode is explicit state (no `onBlur`). Reset restores preset and mode. Legend matches `temperatureColor`. Y is the documented screen convention, consistent across paint, probe, labels, and arrows. |
| P0-04 Finite spaces | NOT_STARTED | Topology lane. Not inspected or edited. |
| P0-05 Mesh invariants | NOT_STARTED | Topology lane. |
| P0-06 Topology UI | NOT_STARTED | Topology lane. |
| P0-07 Thermal E2E | DONE | Browser coverage now includes navigation, canvas, interior probe, time step (1.0000 → 0.8000 → 1.0000), valid preset/alpha/dt/grid, unstable dt refusal and recovery, visualization mode across blur and a parameter edit, reset (recovery spec), and viewport resize with the same node before and after the click. No console/page errors in those tests. |
| P0-08 Topology E2E / WebGL | NOT_STARTED | Topology lane. The existing recovery spec still passes (1 topology test inside the 9). |
| P0-09 Quality gate | BLOCKED | `tsc` 1262 and `ignoreBuildErrors` are unchanged and out of this lane. Unit tests, eslint on the touched files, production build, and E2E are green. |

## Not changed, on purpose

- `heat2d.ts` and `derivedFields.ts` formulas.
- Cartesian Y-up. Flipping a consistent, labeled convention would desynchronize the axis, the field, and the arrows together. It is not a numerical error.
- Arrow scale `0.1` px per gradient unit (P2).
- Backing-store device-pixel ratio (P2 sharpness).
- `e2e/p0-recovery.spec.ts`.
