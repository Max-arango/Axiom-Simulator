# Project-quality review — 2026-12-11

**Lane:** architecture / project quality. Topology and thermal source were not edited. Parallel lanes own those trees.
**Base:** `main` at `dfa261332427b4d0c5cafdd7a033551d7ea59610` (`dfa2613`, merge of PR #1).
**Working branch:** `cursor/project-quality-review-41b2`.
**Working tree before this report:** clean, tracking `origin/main`.
**Plans used, not rewritten:** `reports/planes/00_CONTEXT_AUDITORIA_AXIOM.md`, `reports/planes/01_PLAN_P0_RECUPERACION_AXIOM.md`, `reports/orchestration/PLAN-TASK-002.md`, `DECISION-TASK-003-ITER-1.md`, `DECISION-TASK-003-ITER-2.md`, QA gate `reports/qa/TASK-003-P0-09-GATE.md`, findings FINDING-017 and FINDING-018.

This file records commands run in this checkout on 2026-12-11 (UTC). Historical counts are cited only as comparison. A build with `ignoreBuildErrors: false` was not run.

## Snapshot

```text
dfa2613 Merge pull request #1 from Max-arango/cursor/axiom-p0-integration-039d
dbed32b feat(p0): add Playwright E2E and record the integration gate
d69c437 merge(topology): integrate P0-04..08 and keep both handoff histories
ae50cd2 Merge remote-tracking branch 'origin/fix/thermal-p0' into cursor/axiom-p0-integration-039d
5c90717 fix(topology): P0-04..08 finite-space validation, invariants, UI, picking
```

| Tool | Version |
|---|---|
| Node | v22.24.0 |
| pnpm | 10.33.4 (`package.json` has no `packageManager` field) |
| bun | not installed |
| TypeScript | 5.9.3 |
| ESLint | 9.39.5 |
| Vitest | 3.2.7 |
| Next.js | 16.3.5 |
| Playwright | 1.65.2 (Chrome Headless Shell 159.0.8154.6) |

`node_modules` was absent. Install was `pnpm install --frozen-lockfile` (907 packages, lockfile unchanged, `git status` still clean). There is no `.github/` directory and no CI workflow.

## Measured commands

| Command | Exit | Result |
|---|---|---|
| `./node_modules/.bin/tsc --noEmit --incremental false --pretty false` | **2** | **1262 errors, 315 files.** Codes: 931×TS5097, 288×TS2737, 41×TS2345, 2×TS2307. No TS2304. |
| `./node_modules/.bin/eslint . -f json` | **1** | **100 errors, 0 warnings, 9 files.** |
| `./node_modules/.bin/vitest run` | **0** | **141 files, 1809 tests, 25.96s.** |
| `pnpm build` (`prisma generate && next build &&` standalone copy) | **0** | Turbopack compiled in 7.9s. Log line: `Skipping validation of types`. 22 static pages. Prisma Client 6.19.3 generated. |
| `./node_modules/.bin/playwright install chromium` | **0** | Headless shell downloaded. |
| `./node_modules/.bin/playwright test` | **0** | **3 passed (11.9s).** Chromium, SwiftShader flags from `playwright.config.ts`. |

`next.config.ts` still sets `typescript.ignoreBuildErrors: true` (lines 7–9). The flag was not changed. There is no `typecheck` script. `package.json` scripts that do exist: `dev`, `build`, `start`, `lint`, `test`, `e2e`, plus `db:*`.

### Typecheck by lane

Lane directories, used only for this count:

- **thermal:** `src/simulator/components/thermal/` and `src/simulator/mathlab/pde/` (heat, wave, Laplace, grid, derived fields).
- **topology:** `src/simulator/components/topo/` and `src/simulator/topo/`.
- **elsewhere:** every other path.

| Lane | Errors | Files | Codes |
|---|---:|---:|---|
| thermal | 23 | 10 | 23×TS5097 |
| topology | 26 | 9 | 26×TS5097 |
| elsewhere | 1213 | 296 | 882×TS5097, 288×TS2737, 41×TS2345, 2×TS2307 |
| **total** | **1262** | **315** | 931 / 288 / 41 / 2 |

Thermal and topology have no TS2345, TS2737, TS2307, or TS2304. `derivedFields.ts` is in the thermal tree and contributes **0** errors. The historical `ThermalWorkspace.tsx` TS2304 (`handleCanvasClick`) is absent; that file now has 4×TS5097 only.

Thermal files: `ThermalWorkspace.tsx` 4; `mathlab/pde/laplace2d.ts` 3; `grid.ts`, `heat1d.ts`, `heat1d.test.ts`, `heat2d.ts`, `heat2d.test.ts`, `laplace2d.test.ts`, `wave1d.ts`, `wave1d.test.ts` 2 each.

Topology files: `TopoView.tsx` 5; `adversarial.test.ts` 5; `TopoSurface.tsx` 4; `invariants.test.ts` 3; `topology.ts` 3; `topo.test.ts` 2; `topology.test.ts` 2; `finiteSpace.test.ts` 1; `mesh.ts` 1.

### Typecheck elsewhere, by directory

| Errors | Directory | Codes |
|---:|---|---|
| 299 | `src/simulator/mathlab/numberTheory` | TS2737×288, TS5097×11 |
| 106 | `src/simulator/components/quantum` | TS5097×106 |
| 96 | `src/simulator/inspector/inspect` | TS5097×56, TS2345×40 |
| 86 | `src/simulator/quantum` | TS5097×86 |
| 70 | `src/simulator/mathlab/dynamics` | TS5097×70 |
| 48 | `src/simulator/mathlab/relativity` | TS5097×48 |
| 45 | `src/simulator/mathlab/dynamics3d` | TS5097×45 |
| 38 | `src/simulator/mathlab/linear` | TS5097×38 |
| 34 | `src/simulator` (files in that folder) | TS5097×34 |
| 29 | `src/simulator/components/graph` | TS5097×29 |
| 27 | `src/simulator/mathlab/optimization` | TS5097×27 |
| 23 | `src/simulator/mathlab/units` | TS5097×23 |
| 20 | `src/simulator/components/dynamics3d` | TS5097×19, TS2345×1 |
| 20 | `src/simulator/components/fractal` | TS5097×20 |
| 18 | `src/simulator/components` | TS5097×18 |
| 18 | `src/simulator/inspector` | TS5097×18 |
| 18 | `src/simulator/mathlab/probability` | TS5097×18 |
| 16 | `src/simulator/experiment` | TS5097×16 |
| 15 | `src/simulator/mathlab/calculus` | TS5097×15 |
| 15 | `src/simulator/mathlab/ode` | TS5097×15 |
| 14 | `src/simulator/components/life` | TS5097×14 |
| 14 | `src/simulator/mathlab/relativity/models` | TS5097×14 |
| 14 | `src/simulator/mathlab/statistics` | TS5097×14 |
| 13 | `src/simulator/components/dynamics` | TS5097×13 |
| 13 | `src/simulator/mathlab/complex` | TS5097×13 |
| 11 | `src/lib/ternary` | TS5097×11 |
| 11 | `src/simulator/components/bloch` | TS5097×11 |
| 10 | `src/simulator/mathlab/core` | TS5097×10 |
| 9 | `src/simulator/components/fourd` | TS5097×9 |
| 7 | `src/simulator/fourd` | TS5097×7 |
| 7 | `src/simulator/mathlab` | TS5097×7 |
| 7 | `src/simulator/mathlab/symbolic` | TS5097×7 |
| 6 | `src/simulator/components/notebook` | TS5097×6 |
| 5 | `src/simulator/life` | TS5097×5 |
| 5 | `src/simulator/mathlab/graph` | TS5097×5 |
| 5 | `src/simulator/mathlab/numeric` | TS5097×5 |
| 4 | `src/simulator/mathlab/special` | TS5097×4 |
| 3 | `src/simulator/components/inspector` | TS5097×3 |
| 3 | `src/simulator/graph` | TS5097×3 |
| 3 | `src/simulator/webgl` | TS5097×3 |
| 2 | `examples/websocket` | TS2307×2 |
| 2 | `src/simulator/bloch` | TS5097×2 |
| 1 | `src/simulator/components/docs` | TS5097×1 |
| 1 | `src/simulator/components/workspace` | TS5097×1 |
| 1 | `src/simulator/mathlab/analysis` | TS5097×1 |
| 1 | `src/simulator/search` | TS5097×1 |

What the four codes are:

- **TS5097 (931):** import paths end in `.ts` while `allowImportingTsExtensions` is off. `tsconfig.json` already has `noEmit: true` and `moduleResolution: "bundler"`.
- **TS2737 (288):** BigInt literals under `"target": "ES2017"`. All 288 are in `src/simulator/mathlab/numberTheory`. Message: `BigInt literals are not available when targeting lower than ES2020.`
- **TS2345 (41):** real assignability errors. 40 are `Section` or `Property` not assignable to `never` under `src/simulator/inspector/inspect/` (`dataset.ts`, `distribution.ts`, `dynamicalSystem.ts`, `expression.ts`, `matrix.ts`, `ode.ts`, `timeSeries.ts`). 1 is `Dynamics3DView.tsx:146` (`unknown` not assignable to `number[]`).
- **TS2307 (2):** `examples/websocket/frontend.tsx:4` (`socket.io-client`) and `examples/websocket/server.ts:2` (`socket.io`). Those packages are not in `package.json`. A search of `*.ts`, `*.tsx`, and `*.json` finds those imports only in those two files.

### ESLint

| Rule | Errors |
|---|---:|
| `react-hooks/refs` | 86 |
| `react-hooks/set-state-in-effect` | 9 |
| `react-hooks/set-state-in-render` | 4 |
| `react-hooks/immutability` | 1 |

| Errors | File | Lane |
|---:|---|---|
| 55 | `src/simulator/components/dynamics3d/Dynamics3DView.tsx` | elsewhere |
| 36 | `src/simulator/components/dynamics/DynamicsView.tsx` | elsewhere |
| 2 | `src/components/auth/auth-provider.tsx` | elsewhere |
| 2 | `src/simulator/components/graph/Plot2D.tsx` | elsewhere |
| 1 | `src/components/admin/admin-dashboard.tsx` | elsewhere |
| 1 | `src/components/ternary/circuit/circuit-editor.tsx` | elsewhere |
| 1 | `src/components/ui/carousel.tsx` | elsewhere |
| 1 | `src/hooks/use-mobile.ts` | elsewhere |
| 1 | `src/simulator/components/FractalCanvas.tsx` | elsewhere |

**0 eslint errors in thermal or topology.** FINDING-022 (the old `ThermalWorkspace.tsx` `set-state-in-effect`) does not reappear in this lint run.

### Unit tests that sit in the P0 trees

These passed inside the 1809; they are not an extra suite.

| File | Tests |
|---|---:|
| `src/simulator/mathlab/pde/derivedFields.test.ts` | 31 |
| `src/simulator/components/thermal/ThermalWorkspace.test.ts` | 29 |
| `src/simulator/topo/adversarial.test.ts` | 43 |
| `src/simulator/topo/invariants.test.ts` | 24 |
| `src/simulator/topo/core/finiteSpace.test.ts` | 27 |
| `src/simulator/components/topo/FiniteSpacePanel.test.ts` | 17 |
| `src/simulator/topo/topo.test.ts` | 24 |
| `src/simulator/components/topo/TopoSurface.test.ts` | 13 |
| `src/simulator/components/topo/indexBuffers.test.ts` | 7 |
| `src/simulator/topo/topology.test.ts` | 21 |

### E2E evidence (this run)

`e2e/p0-recovery.spec.ts`, written to `/opt/cursor/artifacts/e2e-evidence.json` by the test:

- Landing title matches `/AXIOM/`, hero opens `/simulator`, heading "What do you want to explore?".
- Thermal canvas 1280×757, 238837 colored samples. Alpha `0.5` → fill `0.25` survives blur. Preset `uniform`. Gradient `aria-pressed=true`. Play moves `Step: 1/` to `Step: 2/`. Reset time returns to step 1. Reset All restores alpha `0.5`, preset `hot-center`, temperature mode.
- Probe readouts were finite: uniform temperature `1.0000` with zero gradient; hot-center `0.3959`, gradient `(-0.1188, 0.5206)`; edge `0.0014`, gradient `(-0.0041, 0.0034)`.
- Topology WebGL context live. Unmasked renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Lit samples 52538 / 242240 on a 1280×757 canvas. Deform-mode pick hit vertex 684; a miss was recorded (`attempts: 4`).
- Abstract tab: default scenario shows "✗ Not a homeomorphism" and "Topology of X" yes; "Invalid topology (open outside X)" shows no; "Homeomorphism (discrete rename)" shows "✓ Homeomorphism".

The spec does **not** cover every flow named in P0-07 and P0-08. See the status table.

## Docs against the real workspace list

`AppMode` in `src/simulator/store.ts` is `home` plus 13 workspaces: calculator, fractal, bloch, quantum, fourd, topo, dynamics, dynamics3d, inspector, notebook, docs, life, thermal.

`src/simulator/routes.ts` maps 13 URL segments (no `home`). `ModeNav` in `src/simulator/App.tsx` lists the same 13, including Quantum Lab, Dynamics 3D, and Thermal Lab.

`HomeView.tsx` cards are 12. **Thermal Lab is missing** from the home grid. The other 12 match `AppMode` minus `home` and `thermal`.

| Surface | Count | Missing relative to the 13 routed workspaces |
|---|---:|---|
| `store.ts` `AppMode` (excluding `home`) | 13 | — |
| `routes.ts` / `ModeNav` | 13 | — |
| `HomeView.tsx` cards | 12 | Thermal Lab |
| `README.md` workspace table | 10 | Quantum Lab, Dynamics 3D, Thermal Lab |
| `src/data/workspaces.ts` (`workspaceMetadata`) | 10 | Quantum Lab, Dynamics 3D, Thermal Lab |
| `src/app/opengraph-image.tsx` chips | 10 | Docs, Dynamics 3D, Thermal Lab. Includes Quantum Lab. Caption still says "10 live workspaces". |

Other mismatches measured, not edited (FINDING-018 is P1):

- `README.md` says "ten live workspaces" and "Vitest 3 (1627 tests)". This run is 1809 tests.
- README development commands are `bun install`, `bun dev`, `bun run sim`, `bun test`. There is no `sim` script. `bun` is not installed here. The simulator is a Next route (`/simulator`, `/simulator/[workspace]`), not a separate Vite app on port 5173. `src/data/workspaces.ts` `stackChips` still lists `Vite`.
- `src/components/landing/engine-section.tsx` says "nine isolated tools" and renders `workspaceMetadata` (10 cards).
- `src/app/layout.tsx` and `src/app/simulator/page.tsx` say "10 interactive workspaces" while the page description mentions quantum circuits.
- Both `bun.lock` and `pnpm-lock.yaml` exist. No `packageManager` field.

**Classification:** FINDING-018 stays P1. `01_PLAN_P0` §12 and PLAN-TASK-002 both keep catalog/README sync out of P0. P0-09 allows a README update **or** a separate P1; that P1 already exists. This lane did not edit README, the catalog, or `HomeView.tsx`.

## What is P0 for this lane

From `01_PLAN_P0_RECUPERACION_AXIOM.md` and PLAN-TASK-002:

| Item | Priority in the plans | This lane |
|---|---|---|
| P0-00 … P0-08 | P0 | Measure and classify. Do not edit thermal or topology source. |
| P0-09 / P0-E / FINDING-017 | P0 | Measure, classify errors, do not flip `ignoreBuildErrors` while `tsc` exits 2. Document the removal path. |
| FINDING-018, catalog/README, `typecheck` script, lockfile choice | **P1** | Not fixed. |
| §12 P1 and P2 bullets | P1 / P2 | Not started by this lane. |

No product file, config, rule, or ignore was changed. Clearing 1262 errors would be a mass cleanup, and turning the flag off while `tsc` exits 2 would make `next build` stop skipping type validation and fail. That build was not attempted.

## Status of every plan item

Statuses are against `01_PLAN_P0_RECUPERACION_AXIOM.md` (P0-00–P0-09 and §12) plus the context-audit bullets that the later plan did not drop. Evidence is from this run unless a line says the check was source inspection.

### P0

| ID | Plan item | Status | Evidence |
|---|---|---|---|
| P0-00 | Snapshot, environment, baseline | **DONE** | Clean `main` at `dfa2613`. This branch records the baseline. No product code or config changed. Install used the frozen lockfile. |
| P0-A / P0-01 | Thermal probe callback | **DONE** | `handleCanvasClick` is passed as `onCanvasClick` (`ThermalWorkspace.tsx` around 275, 356, 730). No TS2304. E2E probe readouts are finite. `ThermalWorkspace.test.ts` 29 passed. |
| P0-B / P0-02 | Border derivatives | **DONE** | `derivedFields.ts` documents one-sided stencils. `derivedFields.test.ts` 31 passed, including linear field on borders, quadratic Laplacian 4 including borders, constant field, and functional boundaries. |
| P0-C / P0-03 | Thermal controls, coordinates, state | **PARTIAL** | No `onBlur` in `ThermalWorkspace.tsx`. `visualizationMode` is state. Screen Y-down is documented at lines 38–39 and 305–306. E2E: gradient `aria-pressed`, preset, Reset All. Unit helpers cover grid index, color min=blue/max=red, and rejection of empty/non-finite input. **Not run:** window resize; keyboard-only operation; re-asserting gradient mode after focus leaves the button. |
| P0-D / P0-04 | Finite-space validation | **DONE** | `finiteSpace.test.ts` 27 and the finite-space cases in `adversarial.test.ts` passed (distinct `1` and `"1"`, closure, invalid opens, maps). E2E invalid topology reports "Topology of X" no. |
| P0-D / P0-05 | Mesh invariants and classification | **DONE** | `classifySurface` cache key is `` `${id}@${res}` `` (`topology.ts:24`). `adversarial.test.ts` covers cache order, sphere χ=2, torus χ=0, open edge / pinched vertex / flipped orientation as `cannot_classify` rather than a false not-homeomorphic, and disjoint components. `invariants.test.ts` 24 passed. Surfaces in `surfaces.ts` are genus 0 and 1 only; higher genus is P1, not this item. |
| P0-D / P0-06 | Honest topology UI and abstract panel | **DONE** | E2E mounts Geometric and Abstract tabs, shows invariants and "✓ Homeomorphic", invalid finite space, and a discrete-rename homeomorphism. `FiniteSpacePanel.test.ts` 17 includes continuous-but-not-homeomorphism. `TopoView.tsx` labels `cannot_classify` as "⚠ Cannot classify", always renders `verdict.reason`, and states the morph is not a proof of isotopy or embedding. |
| P0-07 | Thermal E2E | **PARTIAL** | The thermal spec passed with no unexpected page errors. Covered: navigation, canvas, interior probe, alpha, preset, play/step, reset time, Reset All, gradient button pressed. **Not in the spec:** probe reread after the time change, `dt` and grid-size edits, unstable-`dt` message, visualization surviving blur, window resize. |
| P0-08 | Topology E2E and WebGL | **PARTIAL** | Browser: WebGL draw, deform-mode hit vertex 684 and a miss, abstract valid/invalid/homeomorphism. `indexBuffers.test.ts` 7 covers `UNSIGNED_SHORT` vs `UNSIGNED_INT` and rejects max index 65536 before draw (`maxIndex` by value). `TopoSurface.test.ts` 13 rejects a far vertex (`-1`). **Not in the browser spec:** switching surfaces, a different-genus pair, orbit rotate, wireframe, resolution change. |
| P0-E / P0-09 | Quality gate and close | **PARTIAL** | Unit 1809/1809, production build exit 0, E2E 3/3, 0 new tsc/eslint classes versus the 2026-12-11 integration breakdown (still 1262 and 100). `ignoreBuildErrors` remains true, so the build skips type validation. No CI workflow exists, so `tsc --noEmit` is not a required check. FINDING-017 stays **OPEN**. README was left to FINDING-018 (P1), which the plan allows. P0 is not closed. |

### Context bullets later promoted into P0

| Context §2 bullet | Status | Where it lives now |
|---|---|---|
| FiniteSpace validates structure before continuity | **DONE** | P0-04 |
| Stronger mesh invariants (links, degenerates, orientation) | **DONE** | P0-05 |

### P1 (`01_PLAN_P0` §12, plus context items that stayed P1)

| ID | Item | Status | Evidence |
|---|---|---|---|
| P1-thermal-ast | Expressive ThermalField tied to the Axiom AST | **NOT_STARTED** | No `ThermalField` symbol under `src/`. |
| P1-thermal-physics | 3D fields, sources, materials, expanded boundary conditions, physical units | **NOT_STARTED** | P0 heat solver exists. No material, source, or isotherm API in `src/`. |
| P1-thermal-viz | Isotherms, profiles, advanced probes, result comparison | **NOT_STARTED** | P0 probe exists. No isotherm/profile/compare symbols in `src/`. |
| P1-topo-geometry | More genera, embedding validation, richer deformations | **PARTIAL** | `surfaces.ts` has genus 0 and 1 only (`Domain = "sphere" \| "torus"`). P0 manifold checks exist. Genus ≥ 2 is absent. |
| P1-topo-abstract | Bases/subbases, products, subspaces, quotients, general continuity | **NOT_STARTED** | Finite-space checker exists (P0). No subbase, product, or quotient topology symbols in `src/`. |
| P1-math-core | Specify Mathematical Core contracts | **NOT_STARTED** | No contract spec was added. `mathlab/` remains code without that document. |
| P1-docs / FINDING-018 | Sync catalog, README, Docs, and public pages | **NOT_STARTED** | Drift table above. Still OPEN, still P1. |
| P1-tooling | One package manager, and explicit `typecheck` / `test` / `lint` / `build` scripts | **PARTIAL** | `test`, `lint`, `build`, and `e2e` exist. `typecheck` does not. Two lockfiles, no `packageManager`, README still says bun. |
| P1-ternary | Finish verified Ternary Beta gaps, especially persistence and run controls | **PARTIAL** | Ternary engine and circuit editor exist; circuit save is `localStorage` (`circuit-editor.tsx`, comment "DB deferred"). `ternary-beta-iter1-decision.md` still defers resource/save tables. Unit files in the 1809 include `src/lib/admin/ternary.test.ts` (9) and `circuit-editor.test.tsx` (4). No persistence migration was run. |
| P1-quantum-audit | Quantum Lab regression audit | **NOT_STARTED** | Quantum unit files passed inside the 1809. No separate regression audit was run or found closed. |
| P1-ignore-build-errors | Remove `ignoreBuildErrors` after the debt below is actually gone | **NOT_STARTED** | Flag still true. Path is the next section. Blocked on the 1262 tsc errors and, for a full static gate, the 100 eslint errors. |

### P2 (`01_PLAN_P0` §12)

| ID | Item | Status | Evidence |
|---|---|---|---|
| P2-pde-lab | Unified PDE & Fields lab | **NOT_STARTED** | `mathlab/pde` has heat/wave/Laplace modules used by Thermal. No unified lab. |
| P2-homology | Simplicial complexes and homology | **NOT_STARTED** | No homology or simplicial-complex symbols in `src/`. |
| P2-qutrit | Qutrit lab, kept separate from classical ternary | **NOT_STARTED** | No qutrit symbols in `src/`. Classical ternary remains a separate tree. |
| P2-experiments | Reproducible experiment compare/export | **NOT_STARTED** | Notebook workspace and `src/simulator/experiment/` exist as code. No compare/export system was specified or verified as this item. |
| P2-gpu | GPU acceleration where a numerical check justifies it | **NOT_STARTED** | Fractal and topology WebGL already run. No new justified GPU port was in scope or found as a finished P2. |

## Path to removing `ignoreBuildErrors` (P1 — not executed)

Do not set `typescript.ignoreBuildErrors` to `false` until `tsc --noEmit` exits 0. Today's passing `pnpm build` prints `Skipping validation of types` because the flag is true. A build with the flag off was not run. Given exit 2 from `tsc`, that build is expected to fail; that expectation is not a measured build.

Order that removes the flag without hiding errors. Re-run `./node_modules/.bin/tsc --noEmit --incremental false --pretty false` after each step. Do not add `@ts-ignore`, `eslint-disable`, or a looser rule to make the counts drop.

1. **TS5097 (931), config, not an ignore.** In `tsconfig.json` `compilerOptions`, set `allowImportingTsExtensions: true`. `noEmit: true` is already set, which is the condition TypeScript requires for that flag. The repo already imports `.ts` extensions and the bundler accepts them (Vitest and the Turbopack build both succeed). Expected remainder if this only clears TS5097: 331 (288+41+2). Not measured.
2. **TS2737 (288), config.** Raise `target` from `ES2017` to `ES2020` so BigInt literals in `src/simulator/mathlab/numberTheory` typecheck. Do not rewrite the number-theory algorithms in the same change. Expected remainder after steps 1 and 2, if no new errors appear: 43. Not measured.
3. **TS2345 (41), code, all outside thermal/topology.** Fix the `never` accumulator in `src/simulator/inspector/inspect/` (40 errors across `dataset.ts`, `distribution.ts`, `dynamicalSystem.ts`, `expression.ts`, `matrix.ts`, `ode.ts`, `timeSeries.ts`) and the `unknown` → `number[]` call at `src/simulator/components/dynamics3d/Dynamics3DView.tsx:146`.
4. **TS2307 (2), samples.** `socket.io` and `socket.io-client` are imported only by `examples/websocket/server.ts` and `examples/websocket/frontend.tsx`. Either exclude `examples` from the app `tsconfig` `include` or add those dependencies. Excluding them does not suppress a product import; nothing else in the searched sources imports those modules.
5. **Confirm `tsc` exits 0.** Only then set `ignoreBuildErrors` to `false` (or delete the key) and run `pnpm build`. The log must not contain `Skipping validation of types`, and the build must exit 0. If it fails, put the flag back and fix the new errors before trying again.
6. **ESLint is a separate gate.** `pnpm build` does not fail on the 100 `react-hooks` errors. Removing the TypeScript flag does not clear them. Fix the 9 files in the table above without disabling `react-hooks/refs`, `set-state-in-effect`, `set-state-in-render`, or `immutability`. Thermal and topology currently contribute 0 of these.
7. **CI.** There is no `.github/` workflow to extend. After steps 1–6 are green, add a required job that runs `tsc --noEmit` and `eslint .`. Adding that job now would fail on 1262 and 100. Also add a `typecheck` script (`tsc --noEmit`) so the command is not only a one-off; that script is the P1 tooling bullet, not a substitute for the green run.
8. **Then** close FINDING-017. Until step 5 has been run and passed, the finding stays OPEN.

## P1 / P2 backlog

In dependency order for this lane. Topology and thermal product work stays with those lanes.

1. **FINDING-017 follow-through (P1 path above).** Clear TS5097, TS2737, TS2345, and TS2307, then remove `ignoreBuildErrors` and prove `pnpm build` typechecks. Then fix the 100 eslint errors and add CI plus a `typecheck` script.
2. **FINDING-018.** Make README, `src/data/workspaces.ts`, landing copy, Open Graph chips, and `HomeView` list the same 13 workspaces as `routes.ts` (add Thermal Lab to the home grid; add Quantum Lab, Dynamics 3D, and Thermal Lab to the public catalog; stop saying 10 and "nine"). Point the README at the scripts that exist (`pnpm` or the chosen manager, `pnpm dev`, `pnpm test`, `pnpm build`, `pnpm e2e`). Replace the "1627 tests" line only after a fresh count. Choose one lockfile and set `packageManager`.
3. **P0-07 and P0-08 gaps** (owned by the thermal and topology lanes, listed so the gate is not mistaken for complete): unstable `dt`, grid-size edits, resize, visualization-mode blur, surface switching, genus mismatch, orbit, wireframe, resolution.
4. **P1 lab expansion:** ThermalField/AST, materials and sources, isotherms; genus ≥ 2 and embedding checks; abstract bases, products, subspaces, quotients.
5. **Mathematical Core contract** document (types, units, errors, metadata).
6. **Ternary persistence** beyond `localStorage`, plus the run controls the beta decision deferred.
7. **Quantum regression audit** as its own pass, not only the tests already inside the 1809.
8. **P2:** unified PDE lab, homology, qutrit lab (separate from classical ternary), experiment compare/export, GPU work that has a numerical check.

## Files changed by this lane

- `.claude/multi-agent/reports/review-2026-12/project-quality.md` (this file).

No changes under `src/simulator/components/thermal/`, `src/simulator/mathlab/pde/`, `src/simulator/components/topo/`, `src/simulator/topo/`, `next.config.ts`, `tsconfig.json`, `package.json`, or lockfiles.

## Known limitations

- Counts are for `main` at `dfa2613` after a frozen install. Other lanes' uncommitted branches were not measured.
- `ignoreBuildErrors: false` was not built.
- The expected post-fix remainders (331, then 43) were not executed.
- Resize, unstable `dt`, orbit, wireframe, and surface-switching were not run.
- No deploy.
