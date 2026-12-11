# Independent QA and integration report — 2026-12-11

Independent review of the December P0 lanes. Base is `main` at `dfa261332427b4d0c5cafdd7a033551d7ea59610`. This agent did not merge to `main`, force-push, or deploy.

Product tree the first command log was executed on: `7f693f03bfce8dfa87da351216f80b8e274b94e4`.

The same six commands were run again on `594412260e8909dc372738f5f7ce885d0a555efe`, which adds only this report, `findings.md`, and a history line on `FINDING-017.md`. Counts matched. The confirmation tails are in the Commands section. Recording that re-run does not change executable files.

That commit is three clean merges onto `dfa2613`:

| Merge | Source | Tip |
| --- | --- | --- |
| PR #2 project-quality | `origin/cursor/project-quality-review-41b2` | `4b9faac` |
| PR #3 thermal | `origin/cursor/thermal-p0-probe-mapping-9e14` | `d48b1b8` |
| PR #4 topology | `origin/cursor/topology-isolated-vertices-cff5` | `7895697` |

All three merge-bases are `dfa2613`. `git merge --no-ff` reported no conflicts. The three diffs are file-disjoint.

Toolchain on this run: Node v22.24.0, pnpm 10.33.4, Vitest 3.2.7, TypeScript 5.9.3, ESLint 9.39.5, Playwright 1.65.2, Next.js 16.3.5. Install was `pnpm install --frozen-lockfile` (907 packages). Playwright Chromium was installed before E2E. Commands were run one at a time. Vitest was not running during Playwright.

## Verdicts

| Lane | Verdict | Why |
| --- | --- | --- |
| PR #2 project-quality | **PASS** | Documentation only (`project-quality.md`). No product file. The counts it recorded for `tsc` (1262) and `eslint` (100) match this run. |
| PR #3 thermal | **PASS** | Nearest-node map, content-box pointer, and zero-area guard hold. `derivedFields.ts` and `heat2d.ts` are unchanged. Unit tests and the thermal Playwright specs passed. No suppression was added. |
| PR #4 topology | **PASS** | Isolated vertices are components, an empty link is not a cycle, genus is stored only for an integer g ≥ 0, and the classifier refuses with a reason instead of a boolean. Edge cases checked below. Topology Playwright passed. |
| Integrated branch | **PASS** | Clean merge, no overlapping files, no P0 defect reproduced, full suite green on `7f693f0`. |

P0 is not closed. P0-09 stays **PARTIAL** and FINDING-017 stays **OPEN** because `typescript.ignoreBuildErrors` is still true and `tsc` still exits 2. That is a remaining gate, not a defect introduced by these three lanes.

No product code was changed in this QA pass. Nothing failed that required a fix.

## What was reviewed

### Topology

`meshInvariants` counts `components = (face-adjacency roots) + (canonical vertices on no surviving face)`. Face roots and isolated vertices are disjoint, so a vertex is not counted twice. χ still includes those vertices: χ(S² ⊔ {pt}) = 3, χ(S² ⊔ {pt, pt}) = 4, χ(S² ⊔ S² ⊔ {pt}) = 5.

An empty link fails `linkIsSingleCycle` (`pairs.length === 0`). The link walk now covers every canonical id `0 .. V-1`, so a sphere disjoint from a point is not a closed manifold even though every face-edge has multiplicity 2. `closedManifold` stays `edgeManifold && vertexLinkManifold`.

Genus is `(2 − χ) / 2` only when the mesh is closed, orientable, and connected, and only when that value is an integer g ≥ 0. Sphere g = 0 and torus g = 1 still classify. A negative or fractional value is stored as `null`, and `classifiable` requires `genus !== null && genus >= 0`.

`whyUnclassifiable` names isolated vertices when the complex is edge-manifold but not pure. It says "not orientable" only when the mesh is a closed manifold with a contradictory winding. A boundary mesh is not described as non-orientable.

Independent probe (temporary `src/simulator/topo/qa-probe.test.ts`, run with `pnpm exec vitest run src/simulator/topo/qa-probe.test.ts --reporter=verbose`, then deleted; not part of the 1829):

| Case | Result |
| --- | --- |
| Empty vertex buffer | `valid: false`, `isolatedVertices = 0`, `components = 0`, `genus = null`. `homeomorphicMeshes` → `invalid_input`, `homeomorphic: null`. |
| Pure point cloud (vertices, `indices.length === 0`) | `valid: false`, reason matches `/no triangles/`. Verdict `invalid_input`. The pre-existing validator rejects this before component counting. |
| Two tetrahedra plus one disjoint point | `isolatedVertices = 1`, `components = 3`, `euler = 5`, `edgeManifold = true`, `vertexLinkManifold = false`, `closedManifold = false`, `genus = null`. Verdict `cannot_classify`. Reason matches `/isolated/` and `3 connected components`, and does not match `/not orientable/`. |
| Klein bottle grid quotient, n = 3 and n = 4 | `V = n²`, `F = 2n²`, `χ = 0`, `components = 1`, `isolatedVertices = 0`, `closedManifold = true`, `orientable = false`, `genus = null`. Versus the catalog torus: `cannot_classify`, reason matches `/not orientable/`, not a χ comparison. |
| RP² (antipodal icosahedron) | `V = 6`, `E = 15`, `F = 10`, `χ = 1`, closed, vertex-link manifold, `orientable = false`, `genus = null`. Two copies are `cannot_classify`, not `homeomorphic`. |
| Single triangle (disk) | `boundaryEdges = 3`, `orientable = false` (the closed-mesh flag), `components = 1`, `genus = null`. Refusal reason matches `/boundary edge/` and does not match `/not orientable/`. |
| Catalog sphere, cup, torus, mug at res 16 | Computed genus equals the declared genus, one component, no isolated vertices. |

The committed suite locks the tetrahedron-plus-points cases, the weld-collapsed extra cell, the triangle plus a point, and the refusal of χ = 3 and χ = 4 as a homeomorphism. Those tests passed inside the 1829.

Left as P1, and reconfirmed rather than "fixed": a mesh with boundary reports `orientable: false` even when it is a disk; Möbius is not distinguished from an annulus; Klein and RP² are refused instead of classified. That matches P0-05 (the theorem is applied only to closed, connected, orientable surfaces).

### Thermal

Node k is at `k / (n − 1)`, the same placement as `indexToCanvasPoint` and the axis. `computeGridIndex` clamps to `[0, 1]`, returns −1 for a non-finite coordinate or a grid smaller than 1, and returns 0 for `gridSize === 1`. `Math.round` is the nearest node. An exact half (`*.5` with no rounding error) goes to the higher index: `computeGridIndex(0.5, 50) = 25` because `0.5 * 49 = 24.5`.

`nodeSpan` is the Voronoi cell of that node. Endpoint cells are half a spacing wide. Adjacent cells share an endpoint, so `fillRect` abuts without a gap. Grid lines use those edges. The click handler uses the same index function as the paint.

`normalizedCanvasCoord(offsetPx, clientSize)` is `offsetPx / clientSize`, or `null` when either value is non-finite or `clientSize <= 0`. The handler returns without probing when either axis is `null`, so a zero-area canvas does not clamp onto node 0. The fraction is the content box (`offsetX`, `clientWidth`), which is the box the bitmap is stretched into. The canvas has a 1px border; the border box is not the denominator. E2E clicks are placed inside that content box.

`git diff origin/main...HEAD -- src/simulator/mathlab/pde/derivedFields.ts src/simulator/mathlab/pde/heat2d.ts` is empty. The quartic test added in `derivedFields.test.ts` locks the existing second-order boundary stencil (error ratio above 3.5 when h halves). It does not change the formula. The independent probe also checked `T = 3x + 4y + 5` on a 9×9 grid: gradient `(3, 4)` and Laplacian `0` at every node, including the boundary, and `q = −∇T`. That check passed. The uniform-field browser assertion `∇T = (−7.3500, 0)` at the Dirichlet edge is the one-sided stencil `(3·0 − 4·1 + 1) / (2h)` with `h = 10/49`, and `q = −∇T`. It passed in `e2e/thermal-probe-mapping.spec.ts`.

Screen Y increases downward. Index 0 is the top of the canvas and `y[0] = yMin`. Paint, probe, and axis ticks use that orientation. A click at node 20 reads y = −0.92, which is `-5 + (20/49)·10`.

### Observation, not a failure

`Math.round` sends a midpoint to the lower index when `u * (n − 1)` lands a ulp under `k − 0.5`. A separate node script (not a committed test) found 77 such exact ties for `n` from 2 to 80, including `n = 12`, `k = 8`, where `(7.5/11) * 11 = 7.499999999999999` and the index is 7 instead of 8. The same script found 0 pixel-center mismatches for `n` from 2 to 80 and canvas widths 1..2000 plus 1280, 1920, 2560, and 3840. The mis-assigned set is about one ulp wide, far below a CSS pixel, so a pointer event does not land in it. The committed pixel-center test (`n = 50`, widths 50, 777, 1280) passed. This was not changed.

### Suppressions

The diff of the three lanes contains no `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `.skip`, `.only`, `xit`, or `xdescribe`. `next.config.ts` still has `ignoreBuildErrors: true`; the flag was not edited. The string `ignoreBuildErrors` appears only inside the lane reports. New `toBeTruthy()` calls are on a canvas bounding box before it is used, not in place of a numeric assertion.

## Commands

Recorded baseline on `dfa2613`, from `project-quality.md` (that lane's run, not re-executed here): Vitest **141 files, 1809 passed, 0 failed**. E2E **3 passed** (`e2e/p0-recovery.spec.ts` only). `tsc` 1262. `eslint` 100.

This run, on `7f693f0`. The midpoint unit test was edited in place, so it is not an added test. The diff adds 20 unit tests and 11 Playwright tests. 1809 + 20 = 1829. 3 + 11 = 14.

### Confirmation on `5944122`

Re-executed after the documentation commit, one command after another. Counts are unchanged from the log below.

| Command | Confirmation |
| --- | --- |
| `pnpm exec vitest run` | exit 0. 141 files, 1829 passed, 0 failed. Duration 13.20s. Start 04:22:35. |
| `pnpm exec eslint` on the 11 touched files | exit 0, no findings |
| `pnpm exec eslint . -f json` | exit 1. 100 errors, 0 warnings. `react-hooks/refs` 86, `set-state-in-effect` 9, `set-state-in-render` 4, `immutability` 1 |
| `pnpm exec tsc --noEmit --incremental false --pretty false` | exit 2. 1262 errors: TS5097 931, TS2737 288, TS2345 41, TS2307 2 |
| `pnpm build` | exit 0. Compiled successfully in 671ms. Log contains `Skipping validation of types`. |
| `pnpm e2e` | exit 0. 14 passed (25.4s). Same 14 specs, all pass. |

### `pnpm exec vitest run`

Exit 0. Tail:

```text
 Test Files  141 passed (141)
      Tests  1829 passed (1829)
   Start at  04:17:45
   Duration  12.60s (transform 2.43s, setup 0ms, collect 6.59s, tests 7.16s, environment 20ms, prepare 7.64s)
```

| File | Recorded on main | Measured here |
| --- | ---: | ---: |
| `src/simulator/mathlab/pde/derivedFields.test.ts` | 31 | 33 |
| `src/simulator/components/thermal/ThermalWorkspace.test.ts` | 29 | 37 |
| `src/simulator/topo/adversarial.test.ts` | 43 | 46 |
| `src/simulator/topo/invariants.test.ts` | 24 | 29 |
| `src/simulator/topo/topology.test.ts` | 21 | 23 |
| `src/simulator/topo/core/finiteSpace.test.ts` | 27 | 27 |
| `src/simulator/components/topo/FiniteSpacePanel.test.ts` | 17 | 17 |
| `src/simulator/topo/topo.test.ts` | 24 | 24 |
| `src/simulator/components/topo/TopoSurface.test.ts` | 13 | 13 |
| `src/simulator/components/topo/indexBuffers.test.ts` | 7 | 7 |
| `src/simulator/mathlab/pde/heat2d.test.ts` | (inside the 1809) | 19 |

### `pnpm exec eslint` on the touched TS/TSX/spec files

Files: `e2e/thermal-p0-07.spec.ts`, `e2e/thermal-probe-mapping.spec.ts`, `e2e/topology-p0-08.spec.ts`, `ThermalWorkspace.tsx`, `ThermalWorkspace.test.ts`, `derivedFields.test.ts`, `invariants.ts`, `invariants.test.ts`, `topology.ts`, `topology.test.ts`, `adversarial.test.ts`.

Exit 0. No findings.

### `pnpm exec eslint . -f json`

Exit 1. 540 files, **100 errors**, 0 warnings, 9 files. No error in the touched thermal or topology files.

| Rule | Errors |
| --- | ---: |
| `react-hooks/refs` | 86 |
| `react-hooks/set-state-in-effect` | 9 |
| `react-hooks/set-state-in-render` | 4 |
| `react-hooks/immutability` | 1 |

Same total and the same rules as the project-quality baseline. Largest files: `Dynamics3DView.tsx` 55, `DynamicsView.tsx` 36.

### `pnpm exec tsc --noEmit --incremental false --pretty false`

Exit 2. **1262** error lines, all of the form `error TSxxxx`. No new class. Touched files that appear do so only as pre-existing TS5097 on `.ts` import specifiers.

| Code | Count |
| --- | ---: |
| TS5097 | 931 |
| TS2737 | 288 |
| TS2345 | 41 |
| TS2307 | 2 |

931 + 288 + 41 + 2 = 1262.

### `pnpm build`

Exit 0. `prisma generate`, then Next.js 16.3.5 Turbopack compiled in 7.5s. The log contains `Skipping validation of types`. Static pages 22/22. The standalone copy completed (the script's `cp` is in the same command, and the command exited 0).

### `pnpm e2e`

Exit 0. 14 passed (26.2s), 1 worker, Chromium + SwiftShader.

| # | Spec | Result |
| --- | --- | --- |
| 1 | `e2e/p0-recovery.spec.ts` landing | pass (4.9s) |
| 2 | `e2e/p0-recovery.spec.ts` thermal controls and probe | pass (2.2s) |
| 3 | `e2e/p0-recovery.spec.ts` topology finite spaces and picking | pass (2.7s) |
| 4 | `e2e/thermal-p0-07.spec.ts` unstable dt | pass (1.4s) |
| 5 | `e2e/thermal-p0-07.spec.ts` grid-size edit | pass (868ms) |
| 6 | `e2e/thermal-p0-07.spec.ts` viewport resize | pass (988ms) |
| 7 | `e2e/thermal-p0-07.spec.ts` visualization mode | pass (1.8s) |
| 8 | `e2e/thermal-p0-07.spec.ts` time step on the open probe | pass (1.0s) |
| 9 | `e2e/thermal-probe-mapping.spec.ts` nearest node and boundary flux | pass (1.0s) |
| 10 | `e2e/topology-p0-08.spec.ts` surface switch and genus columns | pass (1.2s) |
| 11 | `e2e/topology-p0-08.spec.ts` morph vs genus mismatch | pass (1.3s) |
| 12 | `e2e/topology-p0-08.spec.ts` orbit drag | pass (1.9s) |
| 13 | `e2e/topology-p0-08.spec.ts` wireframe | pass (1.2s) |
| 14 | `e2e/topology-p0-08.spec.ts` resolution and picking | pass (2.0s) |

## P0 / P1 / P2

Statuses are against `01_PLAN_P0_RECUPERACION_AXIOM.md`. Evidence is this run unless the row says the item was not started.

### P0

| ID | Item | Status | Evidence |
| --- | --- | --- | --- |
| P0-00 | Snapshot and baseline | **DONE** | Integration branch starts at `dfa2613`. No product config change in the quality lane. |
| P0-01 | Thermal probe callback and mapping | **DONE** | `onCanvasClick` is `handleCanvasClick`. Nearest-node map and content-box fraction verified. E2E reads the Dirichlet node `(5.00, -0.92)`, T = 0, flux 7.35. |
| P0-02 | Boundary derivatives | **DONE** | `derivedFields.ts` unchanged. Quartic order test and the linear probe agree with the documented one-sided stencils. `heat2d.ts` unchanged. |
| P0-03 | Controls, state, coordinates | **DONE** | No `onBlur` mode toggle. Resize, blur, preset, and ArrowRight/ArrowLeft on the open probe passed in E2E. One screen-Y map for paint, probe, and axes. |
| P0-04 | Finite spaces | **DONE** | `finiteSpace.test.ts` 27 passed. Recovery spec: invalid topology and a discrete-rename homeomorphism. Source not in this diff. |
| P0-05 | Invariants and classification | **DONE** | Isolated-vertex component count, empty-link refusal, and genus ≥ 0 verified. Catalog genus at res 16 and the UI resolutions 16 and 60 passed. Non-orientable classification stays P1. |
| P0-06 | Honest topology UI | **DONE** | E2E: both genus columns, "✗ Not homeomorphic" for χ 2 vs 0, morph only for Cup ↔ Ball, no morph across a genus mismatch. |
| P0-07 | Thermal E2E | **DONE** | Navigation, probe, time step (1.0000 → 0.8000 → 1.0000), preset, alpha, dt, grid size, unstable dt and recovery, visualization mode across blur, reset (recovery spec), and resize. 14/14 E2E passed, including the 3 recovery tests. |
| P0-08 | Topology E2E and WebGL | **DONE** | Surface switch, genus mismatch, orbit, wireframe, resolution 60 → 16, and picking after that change passed on Chromium + SwiftShader. Index-type selection remains the unit tests (7 passed). |
| P0-09 | Quality gate | **PARTIAL** | Unit 1829/1829, touched-file eslint clean, production build exit 0, E2E 14/14. `tsc` still 1262. `eslint .` still 100. `ignoreBuildErrors` still true, so the build skips type validation. No CI workflow. FINDING-017 stays OPEN. README left to FINDING-018, which the plan allows as a separate P1. |

### P1 (`01_PLAN_P0` §12)

| ID | Item | Status | Evidence |
| --- | --- | --- | --- |
| P1-thermal-ast | ThermalField tied to the Axiom AST | **NOT_STARTED** | Not in this diff. Quality lane found no `ThermalField` symbol. |
| P1-thermal-physics | 3D fields, sources, materials, units | **NOT_STARTED** | Solver and probe are the P0 heat lab. |
| P1-thermal-viz | Isotherms, profiles, comparison | **NOT_STARTED** | P0 probe only. |
| P1-topo-geometry | More genera, embeddings, deformations; boundary orientability; non-orientable classification | **PARTIAL** | Catalog is genus 0 and 1. Manifold checks exist. Klein and RP² are refused, not classified. Disks are not reported as orientable. |
| P1-topo-abstract | Bases, products, subspaces, quotients | **NOT_STARTED** | Finite-space checker is the P0 piece. |
| P1-math-core | Mathematical Core contracts | **NOT_STARTED** | No contract spec in this diff. |
| P1-docs / FINDING-018 | Catalog, README, public pages | **NOT_STARTED** | Those files were not edited. |
| P1-tooling | One package manager, `typecheck` script, CI | **PARTIAL** | `test`, `lint`, `build`, and `e2e` exist. No `typecheck` script. Two lockfiles. No CI workflow. |
| P1-ternary | Persistence and run controls | **PARTIAL** | Unchanged by this integration. Quality lane: circuit save is `localStorage`. |
| P1-quantum-audit | Quantum regression audit | **NOT_STARTED** | Quantum unit tests passed inside the 1829. No separate audit was run. |
| P1-ignore-build-errors | Remove `ignoreBuildErrors` after `tsc` is clean | **NOT_STARTED** | Flag still true. Blocked on the 1262 errors. |

### P2 (`01_PLAN_P0` §12)

| ID | Item | Status |
| --- | --- | --- |
| P2-pde-lab | Unified PDE and fields lab | **NOT_STARTED** |
| P2-homology | Simplicial complexes and homology | **NOT_STARTED** |
| P2-qutrit | Qutrit lab, separate from classical ternary | **NOT_STARTED** |
| P2-experiments | Compare and export of runs | **NOT_STARTED** |
| P2-gpu | GPU acceleration justified by a numerical check | **NOT_STARTED** |

The sub-ulp midpoint tie is a numerical note on the P0 map. It is not a P2 deliverable and it is not a reason to mark P0-01 partial.

## Files on the integrated branch

Relative to `origin/main` at `dfa2613`, plus this report and the findings update:

| Path | Change |
| --- | --- |
| `.claude/multi-agent/reports/review-2026-12/project-quality.md` | added (PR #2) |
| `.claude/multi-agent/reports/review-2026-12/thermal.md` | added (PR #3) |
| `.claude/multi-agent/reports/review-2026-12/topology.md` | added (PR #4) |
| `.claude/multi-agent/reports/review-2026-12/QA-INTEGRATION-REPORT.md` | added (this report) |
| `.claude/multi-agent/findings.md` | added (ledger; historical `findings/FINDING-*.md` kept) |
| `.claude/multi-agent/findings/FINDING-017.md` | history line appended |
| `e2e/thermal-p0-07.spec.ts` | added |
| `e2e/thermal-probe-mapping.spec.ts` | added |
| `e2e/topology-p0-08.spec.ts` | added |
| `src/simulator/components/thermal/ThermalWorkspace.tsx` | probe map and paint |
| `src/simulator/components/thermal/ThermalWorkspace.test.ts` | nearest-node, `nodeSpan`, content-box guards |
| `src/simulator/mathlab/pde/derivedFields.test.ts` | quartic order and boundary flux |
| `src/simulator/topo/invariants.ts` | isolated components, empty link, genus ≥ 0 |
| `src/simulator/topo/invariants.test.ts` | isolated-vertex cases |
| `src/simulator/topo/topology.ts` | classifier guard and refusal reason |
| `src/simulator/topo/topology.test.ts` | resolutions 16 and 60 |
| `src/simulator/topo/adversarial.test.ts` | refusal of S² ⊔ points |

Not modified: `src/simulator/mathlab/pde/derivedFields.ts`, `src/simulator/mathlab/pde/heat2d.ts`, `next.config.ts`, `tsconfig.json`, `package.json`, lockfiles, `e2e/p0-recovery.spec.ts`.

## Open items and the P0 boundary

In scope for this P0 integration, and done on this branch: the thermal probe must read the node under the cursor, boundary derivatives stay the documented stencils, topology must not certify a complex that has isolated vertices or a negative genus, and the critical Thermal and Topology browser flows must pass together with the existing recovery spec.

Still open inside P0-09, and explicitly not "fixed" here:

- FINDING-017. 1262 TypeScript errors, 100 ESLint errors, `ignoreBuildErrors: true`, no CI gate. The path to remove the flag is already written in `project-quality.md`. It was not executed.
- P0 is not marked closed.

Deferred, and not started as product work by this branch:

- P1 geometry: genus ≥ 2 in the catalog, embedding checks, orientability of surfaces with boundary, classification of Klein and RP².
- P1 thermal expansion, abstract topology beyond finite spaces, Mathematical Core contracts, README/catalog sync (FINDING-018), ternary persistence, a separate quantum audit.
- P2: unified PDE lab, homology, qutrit lab, experiment compare/export, new GPU ports.
- The one-ulp midpoint tie. It does not move a pixel-center probe. It is recorded so a later numerical pass can bias the tie without being mistaken for an open P0 bug.

No deploy. No merge to `main`.
