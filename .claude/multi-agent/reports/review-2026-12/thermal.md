# Thermal lane review — 2026-12-11

Reviewed `main` at `dfa2613` (merge of PR #1). Historical QA reports were used only as a checklist. Every status below was re-checked against the current tree and, where it claims a pass or a failure, against a command run in this session.

Scope of the edit: thermal workspace, its unit tests, `derivedFields` tests, a new thermal-only Playwright spec, and this report. `e2e/p0-recovery.spec.ts` was not modified (shared with the topology lane). No topology source was touched.

## Findings

| ID | Description | Status | Evidence |
|---|---|---|---|
| TH-MAP | Probe index was `floor(u*(n-1))` while the bitmap painted equal bins `floor(u*n)`, and neither was the nearest node at `k/(n-1)` (the axis placement). On a 1000px, n=50 canvas, 500/1000 pixel centers disagreed with the painted cell and 500/1000 disagreed with the nearest node. The last node was selected only at `u=1`. `floor((k/(n-1))*(n-1))` also drops some exact nodes (k=1 returned 0) because the product lands a ulp under the integer. A click in the uniform field's right-hand cell therefore reported the interior node (T=1, x≈4.80) instead of the Dirichlet node (T=0, x=5). | FIXED | Red: `vitest run src/simulator/components/thermal/ThermalWorkspace.test.ts` → 4 failed, 29 passed (33). Green: same file plus `derivedFields.test.ts` → 70 passed. Browser: `e2e/thermal-probe-mapping.spec.ts` reads Position (5.00, -0.92), T=0.0000, ∇T=(-7.3500, 0.0000), q=(7.3500, 0.0000). |
| TH-DPR | Device-pixel ratio does not shift the probed node. The backing store is set to CSS pixels, and the index is a fraction of the content box, so `devicePixelRatio` cancels. High-DPR canvases stay soft. | NOT_REPRODUCED as a wrong probe. Softness is DEFERRED_P2 | Code: resize sets `canvas.width = floor(rect.width)`; click uses `offsetX / clientWidth`. |
| TH-OFFSET | Border box vs content box. A 1px border moves the fraction by about one CSS pixel, enough to flip a node only inside that pixel of a cell edge. The click path now uses the content box (`offsetX`, `clientWidth`), which is the box the bitmap is stretched into. | FIXED (with TH-MAP) | `normalizedCanvasCoord` unit tests; E2E clicks the content box. |
| TH-GRAD | One-sided boundary derivatives. Interior is central `(u[i+1]-u[i-1])/(2h)` and `(u[i+1]-2u[i]+u[i-1])/h²`. Ends with n≥3 use the standard second-order one-sided first derivative; n≥4 uses `(2u₀-5u₁+4u₂-u₃)/h²` and the mirrored right stencil. On `T=x⁴+y⁴` the boundary error scales as h² (laplacian ratio exactly 4 when h halves: 44, 11, 2.75, 0.6875). Quadratic tests alone cannot see this, because every consistent second-derivative stencil is exact on `x²`. | NOT_REPRODUCED | `derivedFields.test.ts` quartic order test, plus the existing linear/quadratic/constant/functional-boundary tests. No formula change. |
| TH-FLUX | `q = -∇T` with the documented k=1 simplification. Sign and magnitude match on linear, constant, and quartic fields, and in the browser on the uniform Dirichlet edge (`q_x = +7.35 = -∇T_x`). Arrow Y uses the same screen axis as the paint (positive physical Y is downward), so the direction matches the field. On-screen arrow length is `0.1 * component` pixels, so an O(1) gradient is sub-pixel. | Formula NOT_REPRODUCED. Arrow length DEFERRED_P2 | Unit tests; E2E flux assertion; draw loop `canvasY2 = canvasY1 + scaledVecY` with `scale = 0.1`. |
| TH-CFL | FTCS refuses `rx+ry > 0.5`, allows equality, and the toolbar limit is `dt ≤ 0.5 / (α(1/dx²+1/dy²))`. Default dt is 80% of that. The browser readout on the default uniform run was `rx+ry: 0.4000 (stable)`. | NOT_REPRODUCED | `heat2d.test.ts` (inside the 1819). Solver not modified. |
| TH-Y | Y increases downward. Axis tick i=0 is `yMin` at the top; paint and probe use the same orientation; vector Y is not flipped. The axis numbers show the convention. FINDING-005 was LOW and asked for an explicit consistent contract, which is what the code has. Cartesian Y-up was not applied. | NOT_REPRODUCED as an inconsistency. Y-up DEFERRED (convention, not a defect) | `indexToCanvasPoint` comment; paint via `nodeSpan`; probe uses the same normalized Y. Screenshot shows y=-0.92 above the midline. |
| TH-E2E | The pre-existing thermal E2E checks that a probe appears, that numbers are finite, and that two temperatures differ. It does not check which node was hit, the gradient, or the flux sign, so it stayed green while TH-MAP was wrong. Unstable-dt and resize are still not browser-tested. The solver's instability path is covered by unit tests; the canvas resizes through a ResizeObserver. | Probe assertion FIXED by the new spec. Remaining browser gaps DEFERRED_P2 | `e2e/p0-recovery.spec.ts` (unchanged, still 1 thermal test, passed). New spec passed. |
| TH-LEGEND | Color bar is red at the top for the max and blue at the bottom for the min, same mapping as `temperatureColor`. It is drawn over the right edge of the field; a thin cold strip remains visible beside it. | NOT_REPRODUCED (legend orientation). Overlap DEFERRED_P2 | Screenshot `thermal-probe-boundary.png`. |

## What changed

Paint and probe now share one nodal map:

- Node k is at `k/(n-1)` of the canvas (already true for axes and for `indexToCanvasPoint`).
- `computeGridIndex` returns the nearest node. An exact midpoint goes to the higher index, matching the cell edge.
- `nodeSpan` is the Voronoi cell of that node. Endpoint cells are half a spacing wide. The bitmap fills those cells, and the grid lines follow the same edges.
- A zero-area canvas or a non-finite pointer does not probe. The old path clamped an invalid index onto node 0.
- Pointer fraction is `offsetX / clientWidth` (content box), not the border box.

`derivedFields.ts` was not modified.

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

- 4 passed (12.3s)
- the previous 3 recovery tests, plus the new thermal probe spec
- Screenshot: `/opt/cursor/artifacts/thermal-probe-boundary.png`

The new E2E was not executed against the unfixed build. The red result above is the unit test.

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
| P0-07 Thermal E2E | PARTIAL | Browser test now asserts the node, the temperature, the one-sided gradient, and `q=-∇T`. Still absent: unstable `dt` in the browser, and a resize pass. Both exist in code; instability is unit-tested. |
| P0-08 Topology E2E / WebGL | NOT_STARTED | Topology lane. The existing recovery spec still passes (1 topology test in the 4). |
| P0-09 Quality gate | BLOCKED | `tsc` 1262 and `ignoreBuildErrors` are unchanged and out of this lane. Unit tests, eslint on the touched files, production build, and E2E are green. |

## Not changed, on purpose

- `heat2d.ts` and `derivedFields.ts` formulas.
- Cartesian Y-up. Flipping a consistent, labeled convention would desynchronize the axis, the field, and the arrows together. It is not a numerical error.
- Arrow scale `0.1` px per gradient unit (P2).
- Backing-store device-pixel ratio (P2 sharpness).
- `e2e/p0-recovery.spec.ts`.
