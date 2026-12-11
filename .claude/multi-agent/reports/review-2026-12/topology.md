# Topology lane review — 2026-12-11

Reviewed `main` at `dfa261332427b4d0c5cafdd7a033551d7ea59610` (PR #1, topology P0-04..08). Historical QA reports were used only as a checklist. Every row below was checked against the current source, with a reproduction where the claim is about invariants or classification.

Branch: `cursor/topology-isolated-vertices-cff5`. No thermal files, configs, or lockfiles were edited. No merge and no deploy.

## Findings

| ID | Description | Status | Evidence |
| --- | --- | --- | --- |
| TOPO-ISO-01 | Canonical vertices that lie on no surviving face were omitted from `components` and from the vertex-link test. A tetrahedron plus one disjoint point was reported as one closed orientable component with χ = 3, then declared **not homeomorphic** to the tetrahedron and **homeomorphic** to a copy of itself. Two disjoint points produced χ = 4 and **genus −1**, and the same false homeomorphism. A weld-collapsed sliver that introduces a new cell hits the same hole. A triangle plus a point was counted as 1 component instead of 2. | **FIXED** | Before: `comp=1 closed=true link=true orient=true`; verdicts `not_homeomorphic` (χ 3 vs 2) and `homeomorphic` (χ = 3, and χ = 4). After: `comp=2` / `comp=3`, `closed=false`, `link=false`, `genus=null`, verdict `cannot_classify` with an isolated-vertex reason. Tests in `invariants.test.ts` and `adversarial.test.ts`. |
| TOPO-ORIENT-CLOSED | On a closed edge-manifold, `orientable` is the given winding: every undirected edge is traversed once each way. Sphere, torus, fully reversed tetrahedron, and the 2-triangle pillow are orientable. A Klein bottle (grid quotient, n = 3 and n = 4) is a closed manifold with χ = 0 and `orientable=false`, matching an independent flip-propagation. It is **not** declared homeomorphic to the torus. | **NOT_REPRODUCED** | Klein n=3: V=9 E=27 F=18 χ=0 closed=true orient=false. `homeomorphicMeshes(klein, torus)` → `cannot_classify`, reason “it is not orientable”. Catalog sphere/torus stay orientable across the sweep below. |
| TOPO-ORIENT-WINDING | One flipped triangle on an otherwise coherent torus or tetrahedron is reported `orientable=false` even though a coherent orientation exists (flip that face back). This is the P0-05 “contradictory winding” check, and the existing tests require it. It does not emit `not_homeomorphic`. | **NOT_REPRODUCED** | `invariants.test.ts` “flipping one triangle of the torus…”. Propagation on that mesh would return true; the engine correctly refuses to repair the submitted winding. |
| TOPO-ORIENT-BOUNDARY | `orientable` is forced false for every non-closed mesh. A disk (χ = 1) and an annulus (χ = 0, boundary) are orientable and are reported false. A Möbius band (χ = 0, boundary, truly non-orientable) is also false, so the flag does not separate Möbius from an annulus. The closed-surface theorem is not applied: both fail `closedManifold` because of boundary edges. The P0 tests lock “boundary ⇒ orientable false”, and P0-05 allowed documenting that check instead of a full orientation assignment. | **DEFERRED_P1** | Annulus n=3: χ=0, boundaryEdges=6, product `orientable=false`, propagation `true`. Disk n=3: χ=1, boundaryEdges=12, product `orientable=false`, propagation `true`. Möbius n=3: χ=0, boundaryEdges=6, both false. P1 item “more robust geometric topology”. |
| TOPO-NONORIENT-CLASS | Non-orientable closed surfaces are not put through the classification theorem. Klein vs torus (both χ = 0) and RP² vs RP² (both χ = 1) return `cannot_classify`, not a boolean. That matches P0-05: apply the theorem only when the surface is closed, connected, and orientable. Extending it (Klein ≇ torus, RP² ≅ RP²) is the non-orientable half of the classification theorem. | **DEFERRED_P1** | RP² is the antipodal quotient of the icosahedron: V=6 E=15 F=10 χ=1, closed=true, link=true, orient=false. Klein vs torus reason: “it is not orientable”. |
| TOPO-COMP-DISJOINT | Disjoint union of two closed surfaces: `components=2`, `closedManifold=true`, genus null, verdict `cannot_classify`. | **NOT_REPRODUCED** | Two tetrahedra offset by 10: χ=4, comp=2. Existing sphere-union tests agree. |
| TOPO-NONMANIFOLD-EDGE | An edge in three faces is not an edge-manifold. | **NOT_REPRODUCED** | Open book of three triangles on one edge: maxEdgeMultiplicity=3, boundaryEdges=6, edgeManifold=false, closed=false. |
| TOPO-NONMANIFOLD-VERTEX | A wedge of two tetrahedra (all edges ×2, link of the shared vertex is two cycles) is not a closed manifold and is not classified. | **NOT_REPRODUCED** | Existing tests; reason still matches `/manifold/`. |
| TOPO-DEGENERATE | A face that repeats an index is `valid:false` with an explicit reason, not a weld warning. | **NOT_REPRODUCED** | Existing test and probe on indices `(0,0,1)`. |
| TOPO-DUP-FACE | Two faces on the same three vertices with **opposite** windings are a combinatorial sphere (pillow): χ=2, genus 0, orientable. The **same** winding is a closed pseudomanifold with an incoherent orientation, so the classifier abstains. It is not rejected as invalid input. Rejecting every repeated vertex-triple would also reject the pillow. | **DEFERRED_P1** | Same winding: V=3 E=3 F=2 χ=2 closed=true orient=false genus=null. Pillow: genus 0, orientable true. |
| TOPO-ZERO-AREA | Three distinct non-welded collinear vertices are accepted as a combinatorial triangle (χ=1, 3 boundary edges). Geometric area is outside the documented weld contract. | **DEFERRED_P1** | Probe “collinear zero-area”. P1 “validación de embeddings”. |
| TOPO-EULER-CATALOG | Every catalog surface keeps its declared χ and genus, one component, closed and orientable, at resolutions 4, 5, 6, 7, 8, 9, 12, 15, 16, 24, 32, and 40. | **NOT_REPRODUCED** | Sweep printed `all catalog surfaces stable` before and after the fix. |
| TOPO-GENUS | For a closed, connected, orientable manifold, genus is `(2−χ)/2` only when that value is an integer ≥ 0. Sphere g=0, torus g=1, connected sum of two tori g=2 (χ=−2). Genus −1 is no longer emitted. | **NOT_REPRODUCED** | Genus-2 mesh: V=15 E=51 F=34 χ=−2 g=2 closed orientable connected. The −1 value was TOPO-ISO-01. |
| TOPO-BOUNDARY | Boundary edges are those with multiplicity 1. A single triangle has 3. Removing one face of a closed mesh opens 3. Möbius and annulus (n=3) each have 6. | **NOT_REPRODUCED** | Probes plus the existing torn-torus test (`boundaryEdges=3`). |
| TOPO-WELD | Vertex merge stays the documented cell test (`round(x/tol)`). Pole/seam slivers of catalog meshes stay warnings and do not change χ. Coincident extra vertices weld into one isolated component. | **NOT_REPRODUCED** | Catalog sweep; new test “coincident extra vertices weld into one isolated component”. |
| TOPO-CACHE | `classifySurface` is keyed by `id@res`. Unknown ids and non-integer resolutions return `valid:false`. | **NOT_REPRODUCED** | Existing tests, included in the 1817 run. |
| TOPO-FINITE-04 | Finite-space validation matches P0-04: typed keys (`1` ≠ `"1"`), duplicate points, opens ⊆ X, ∅ and X, pairwise unions and intersections, total unambiguous maps, homeomorphism preflight with explanatory `invalid input`. | **NOT_REPRODUCED** | Read `core/finiteSpace.ts`. The suite that contains `finiteSpace.test.ts` and the finite-space cases in `adversarial.test.ts` passed. |
| TOPO-P0-06-UI | Geometric / Abstract tabs, source and target invariants, hypothesis text, `verdict.reason`, morph disclaimer, and `FiniteSpacePanel` are present. Isolated-vertex warnings render through the existing warning list. No UI file was edited. | **NOT_REPRODUCED** | Read `TopoView.tsx`, `TopoSurface.tsx`, `FiniteSpacePanel.tsx`. Playwright was not re-run. |
| TOPO-P0-08 | Index fallback converts to `Uint16Array` only when `maxIndex ≤ 65535`, and picking requires a pixel threshold plus clip-space z. | **NOT_REPRODUCED** | Read `indexBuffers.ts` and `selectVertex` in `TopoSurface.tsx`. Their unit tests passed. WebGL e2e was not re-run. |
| FINDING-017 | `typescript.ignoreBuildErrors` is still true. The production build logs “Skipping validation of types”. | **DEFERRED_P1** | `pnpm build` this session. Shared `next.config.ts` was not touched. Full `tsc` / repo `eslint` were not re-counted. |
| FINDING-018 | README / catalog drift. | **DEFERRED_P1** | Left as the plan’s P1 documentation item. |

## What changed

`meshInvariants` now counts a canonical vertex that lies on no surviving face as its own connected component, and the vertex-link test walks every canonical id (an empty link is not a cycle). `closedManifold` is therefore false for a surface disjoint from a point. Genus is stored only for an integer g ≥ 0. The classifier applies the theorem only when that genus is defined, and the reason names isolated vertices instead of calling the complex non-orientable merely because it is not closed.

χ still counts those vertices (χ(S² ⊔ {pt}) = 3). They are not deleted from V.

## Files changed

- `src/simulator/topo/invariants.ts`
- `src/simulator/topo/topology.ts`
- `src/simulator/topo/invariants.test.ts`
- `src/simulator/topo/topology.test.ts` (UI resolutions 16 and 60)
- `src/simulator/topo/adversarial.test.ts`
- `e2e/topology-p0-08.spec.ts` (surface switch, genus mismatch, orbit, wireframe, resolution, picking)
- `.claude/multi-agent/reports/review-2026-12/topology.md` (this report)

No shared file with the thermal lane.

## Commands and counts

Toolchain: Node v22.24.0, `pnpm install --frozen-lockfile` (907 packages), Vitest 3.2.7, Next.js 16.3.5. Commands used the local binaries. Summaries are the Vitest reporter lines. Pipes to `tail` were used for display; the counts below are those reporter lines, not an inferred exit code.

| When | Command | Result |
| --- | --- | --- |
| Before any edit | `./node_modules/.bin/vitest run --reporter=dot` | **141 files, 1809 passed, 0 failed** (12.80s) |
| New tests, before the fix | `./node_modules/.bin/vitest run src/simulator/topo/invariants.test.ts src/simulator/topo/adversarial.test.ts --reporter=verbose` | **2 files failed, 8 failed, 67 passed** (75). Failures: `isolatedVertices` undefined; `S² ⊔ {pt, pt}` status `homeomorphic` instead of `cannot_classify`. |
| After the fix | `./node_modules/.bin/eslint src/simulator/topo/invariants.ts src/simulator/topo/topology.ts src/simulator/topo/invariants.test.ts src/simulator/topo/adversarial.test.ts` | exit 0, no findings |
| After the fix | `./node_modules/.bin/vitest run --reporter=dot` | **141 files, 1817 passed, 0 failed** (12.54s). 1817 = 1809 + 8 new tests. |
| After the fix | `pnpm build` (`prisma generate && next build &&` standalone copy) | **exit 0**. Turbopack compiled successfully in 7.8s. Log: “Skipping validation of types”. 22/22 static pages. |
| P0-08 follow-up | `./node_modules/.bin/vitest run --reporter=dot` | **141 files, 1819 passed, 0 failed** (17.54s). 1819 = 1817 + 2 resolution/genus tests. |
| P0-08 follow-up | `./node_modules/.bin/playwright test --reporter=list` | **8 passed, 0 failed** (18.5s). 3 in `e2e/p0-recovery.spec.ts`, 5 in `e2e/topology-p0-08.spec.ts`. |

Reproduction probes (not part of the suite) were `node --experimental-strip-types` scripts that import `meshInvariants`, `homeomorphicMeshes`, and `buildTopoMesh`. They were run before the fix and again after it. Catalog sweep, Klein, RP², Möbius, annulus, disk, genus-2 connected sum, pillow, open book, and the isolated-vertex cases are the evidence in the table.

## Plan items

| ID | Status | Note |
| --- | --- | --- |
| P0-04 Finite spaces | **DONE** | `finiteSpace.ts` matches the plan. Unit tests are in the 1819 run. Browser: `p0-recovery` “validates finite spaces” passed (invalid topology → Topology of X “no”; discrete rename → homeomorphism). |
| P0-05 Invariants and classification | **DONE** | TOPO-ISO-01 fixed. At the UI resolutions, `topology.test.ts` locks torus res 16 (V=256, χ=0, g=1) and res 60 (V=3600), and cup vs torus is `not_homeomorphic` (g 0 vs 1). Boundary orientability and non-orientable classification stay P1, as the P0 text allowed. |
| P0-06 Honest UI and abstract topology | **DONE** | Browser: both genus columns, “✗ Not homeomorphic” with χ 2 vs 0, morph only for Cup ↔ Ball, no morph across domains, hypothesis text visible. Abstract tab covered by the passing recovery spec. |
| P0-08 WebGL, interaction, picking | **DONE** | Flows exercised on the built app in Chromium + SwiftShader. No product defect reproduced. Index-type selection remains the existing unit tests (in the 1819 run); the plan allows that in place of a missing-extension browser mock. |
| P0-09 Quality gate | **PARTIAL** | Unit suite and production build passed here. Typecheck is still skipped inside `next build` (FINDING-017). Full `tsc` and repo `eslint` were not re-run. |
| P0-01, P0-02, P0-03, P0-07 (thermal) | not assessed | Thermal lane. This review did not open those files and does not stamp them. |
| P1 geometric topology (higher genus in the catalog, embeddings, deformations, boundary orientability, non-orientable classification, duplicate co-oriented faces) | **NOT_STARTED** | Recorded above. Not implemented. |
| P1 abstract topology beyond finite spaces, math-core contracts, README/catalog (FINDING-018), ternary persistence, quantum regression | **NOT_STARTED** | Out of this lane’s P0 scope. |
| P2 (unified PDE lab, homology, qutrit, experiment system, GPU) | **NOT_STARTED** | Not started. |

## P0-08 UI follow-up (same branch)

Checked on the standalone server from the previous production build (`node .next/standalone/server.js`), Chromium with SwiftShader, via `e2e/topology-p0-08.spec.ts`. `e2e/p0-recovery.spec.ts` was not edited. No thermal spec was edited. No product defect reproduced, so no engine change was made in this pass.

| Flow | Result |
| --- | --- |
| Surface switch torus → sphere → torus | HUD, χ, and genus follow the mesh. The framebuffer changes. Declared option “genus 0” matches the computed column. |
| Same domain (Cup ↔ Ball) | Both genus 0, χ = 2, “✓ Homeomorphic”, morph control present. |
| Genus mismatch (cup → torus) | Source genus 0 / target genus 1, χ 2 vs 0, “✗ Not homeomorphic”, morph absent. Closed and orientable stay “yes” on both. |
| Orbit | Deform then orbit updates the HUD (“drag to rotate”). A canvas drag changes the frame. Orbit does not record a pick. |
| Wireframe | Off: fewer than 20 line-colored samples. On: more than 100. Off again returns under 20. |
| Resolution 60 → 16 | V goes from 3600 to 256 on source and target, genus stays 1, χ stays 0. The mesh is visibly coarser. |
| Picking after resolution and after switching to the sphere | Empty corner stays a miss. A hit index is inside the new grid (`< 17²`). A fine-grid pixel may miss on the coarse mesh because vertices are farther apart than the 14px threshold; that miss is not a stale high-resolution index. A nearby click still hits. |

One full `playwright test` run that overlapped the unit suite failed the landing test with `EAGAIN: resource temporarily unavailable, close` before any assertion. Re-running the suite alone: **8 passed, 0 failed**.

## Limitations left in the engine

- `orientable === false` on a mesh with boundary means “not a closed coherently oriented manifold”, not “non-orientable surface”. Disks and annuli are marked false. Möbius is not distinguished from an annulus.
- A single flipped face is reported non-orientable; the engine does not search for a coherent reorientation.
- Klein and RP² are detected as non-orientable and then left unclassified. They are not in the surface catalog.
- Same-winding duplicate faces and zero-area triangles with distinct vertices are not invalid input.
- The production build still skips TypeScript validation.
