# Findings ledger

The historical records are the files `findings/FINDING-001.md` through `findings/FINDING-022.md`. This ledger does not replace those files. New QA notes are appended here. The 2026-12-11 integration edited a history line on `FINDING-017.md`. A later change in that same day closed `FINDING-018.md` and updated its row below; the integration narrative further down is the record of that pass and still describes FINDING-018 as open at that time.

## Index

Statuses below are the status lines in those files as of this integration. They were not re-adjudicated except where the QA section says so.

| ID | Status in its file | This integration |
| --- | --- | --- |
| FINDING-001 | FIXED — E2E verificado 2026-12-11 | Reconfirmed. Probe callback is wired; thermal E2E passed. |
| FINDING-002 | RESOLVED | Reconfirmed. `derivedFields.ts` was not modified. Boundary stencils still match the documented one-sided formulas. |
| FINDING-003 | FIXED | Reconfirmed. Visualization mode survives blur and a parameter edit in E2E. |
| FINDING-004 | FIXED | Not reopened. No product change in this integration beyond the probe map. |
| FINDING-005 | FIXED | Reconfirmed. Screen Y-down is one map for paint, probe, and axes. |
| FINDING-006 | FIXED | Not reopened. |
| FINDING-007 | RESOLVED | Cache key remains `` `${id}@${res}` ``. Not modified by the topology diff except that classification now also requires a non-negative genus. |
| FINDING-008 | RESOLVED | Finite-space tests passed (27). Source not in this diff. |
| FINDING-009 | RESOLVED | Covered by the existing finite-space tests, which passed. |
| FINDING-010 | RESOLVED | Recovery E2E still validates finite spaces. |
| FINDING-011 | RESOLVED | Extended, not reopened. Empty vertex links now fail the manifold check. See QA section. |
| FINDING-012 | RESOLVED | Weld contract unchanged. Coincident extra vertices still collapse to one isolated component. |
| FINDING-013 | FIXED_ENGINE — pendiente UI/retest formal | Engine refusal reconfirmed, including isolated vertices. UI reconfirmed in `e2e/topology-p0-08.spec.ts` (genus columns, not-homeomorphic, morph only for a homeomorphism). |
| FINDING-014 | FIXED — E2E WebGL verificado 2026-12-11 | Reconfirmed. Picking after resolution change and a surface switch passed. |
| FINDING-015 | FIXED — QA P0-08 PASSED_WITH_WARNINGS; WebGL real pendiente | Unit tests for index buffers passed (7). No browser mock of a missing extension was added. |
| FINDING-016 | FIXED — QA ITER-2 PASSED_WITH_WARNINGS; browser E2E pendiente | Browser flows in the topology spec passed on this run. |
| FINDING-017 | OPEN | Still OPEN. Counts re-measured: tsc 1262, eslint 100, `ignoreBuildErrors` still true. |
| FINDING-018 | CLOSED | Closed after the integration. Catalog, README, landing, Open Graph, sitemap, and the Docs overview match the 13 routed workspaces. See the close section. |
| FINDING-019 | RESOLVED | Not reopened. |
| FINDING-020 | RESOLVED | Not reopened. |
| FINDING-021 | FIXED | Not reopened. |
| FINDING-022 | RESOLVED | Not reopened. `ThermalWorkspace.tsx` has 0 eslint errors in this run. |

## 2026-12-11 — Independent QA integration

Branch `cursor/qa-integration-p0-da89`. Product commit under test: `7f693f03bfce8dfa87da351216f80b8e274b94e4` (merges of PR #2, PR #3, and PR #4 onto `main` at `dfa2613`). Full write-up: `reports/review-2026-12/QA-INTEGRATION-REPORT.md`.

| Lane | Verdict |
| --- | --- |
| PR #2 project-quality | **PASS** |
| PR #3 thermal | **PASS** |
| PR #4 topology | **PASS** |
| Integrated branch | **PASS** |

P0-09 stays **PARTIAL**. FINDING-017 stays **OPEN**. The P0 program is not closed.

No P0 defect was reproduced in the integrated tree. No product code was changed by this QA pass. The sub-ulp Voronoi tie noted in the QA report is not a user-visible miss and was not filed as a finding.

Commands executed on `7f693f0`, then again on `5944122` (docs only on top of that tree). Counts matched. See the report for both tails:

| Command | Result |
| --- | --- |
| `pnpm exec vitest run` | exit 0. 141 files, 1829 passed, 0 failed (12.60s) |
| `pnpm exec eslint` on the 11 touched TS/TSX/spec files | exit 0, no findings |
| `pnpm exec eslint . -f json` | exit 1. 100 errors, 0 warnings. Same four `react-hooks` rules as the recorded baseline. None in the touched thermal or topology files. |
| `pnpm exec tsc --noEmit --incremental false --pretty false` | exit 2. 1262 errors: TS5097 931, TS2737 288, TS2345 41, TS2307 2. No new class. |
| `pnpm build` | exit 0. Compiled in 7.5s. Log contains `Skipping validation of types`. 22/22 pages. |
| `pnpm e2e` | exit 0. 14 passed (26.2s). |

### Still open

- FINDING-017. `typescript.ignoreBuildErrors` remains true. There is no CI job running `tsc --noEmit`. Removing the flag is P1 and is blocked on the 1262 errors.
- P1 and P2 items in `01_PLAN_P0_RECUPERACION_AXIOM.md` §12 were not started by this integration. Boundary orientability (disk vs Möbius) and classification of non-orientable closed surfaces (Klein, RP²) stay deferred. The engine refuses them; it does not classify them.

## 2026-12-11 — FINDING-018 closed

Branch `cursor/finding-018-workspace-catalog-a80f`, from `main` at `2d0eea9`. The catalog desync is closed. FINDING-017 stays OPEN. `package.json`, lockfiles, `tsconfig.json`, `next.config.ts`, and `.github/` were not edited.

The 13 workspaces, in tab order: Calculator, Fractal Lab, Bloch Sphere, Quantum Lab, 4D, Topology, Dynamics, Dynamics 3D, Game of Life, Inspector, Notebook, Docs, Thermal Lab. Routes are `/simulator/<segment>` with segments `calculator`, `fractal`, `bloch`, `quantum`, `4d`, `topology`, `dynamics`, `dynamics-3d`, `life`, `inspector`, `notebook`, `docs`, `thermal`.

| Command | Result |
| --- | --- |
| `pnpm exec eslint` on the touched TS/TSX files | exit 0 |
| `pnpm exec vitest run` | exit 0. 142 files, 1839 passed, 0 failed |
| `pnpm build` | exit 0. 22/22 pages. `Skipping validation of types` remains (FINDING-017) |
| `pnpm e2e` | exit 0. 15 passed |

README now documents those `pnpm` scripts and the measured Vitest count (1839). Drift is guarded by `src/simulator/workspaceCatalog.test.ts` and `e2e/workspace-catalog.spec.ts`. The home search index has one workspace entry per routed mode, and that test requires a search for each catalog name to return that workspace. Lockfile choice and a `typecheck` script remain P1 tooling, outside this close.
