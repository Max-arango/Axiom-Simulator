# FINDING-018 — README/catálogo público desincronizados

- **id:** FINDING-018
- **severity:** MEDIUM (documental; **clasificado P1 por el Orchestrator**)
- **status:** CLOSED
- **área:** Documentación producto — README/páginas públicas/rutas
- **signature:** `docs-catalog-workspaces-desync`
- **origen:** Contexto histórico + inventario TASK-002

## Descripción
El README declara diez workspaces y omite Quantum Lab, Dynamics 3D y Thermal Lab; el `AppMode` real (`src/simulator/store.ts:21`) incluye 13 workspaces + home. El catálogo público necesita sincronización. Incluye añadir scripts explícitos `typecheck`/`test`/`lint`/`build` y resolver la ambigüedad de gestores de paquetes (bun.lock + pnpm-lock.yaml, sin campo `packageManager`).

## Método de verificación
Contrastar README, páginas públicas, `routes.ts` y `store.ts` con la lista real de laboratorios y comandos.

## Historial
- 2026-12-06: abierto como P1 en el contexto; el plan definitivo lo mantiene P1 (configs globales/documentación restringidas durante el P0).
- 2026-12-07: OPEN/P1; no se toca en TASK-003.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
- 2026-12-11: CLOSED. The public catalog, home grid, landing copy, Open Graph chips, sitemap, Docs overview, and README now name the same 13 workspaces as `APP_MODES` in `src/simulator/store.ts` and `src/simulator/routes.ts`.

## Close evidence (2026-12-11)

Inventory, in `ModeNav` / `APP_MODES` order (home excluded):

| # | Workspace | Route |
|---|-----------|-------|
| 01 | Calculator | `/simulator/calculator` |
| 02 | Fractal Lab | `/simulator/fractal` |
| 03 | Bloch Sphere | `/simulator/bloch` |
| 04 | Quantum Lab | `/simulator/quantum` |
| 05 | 4D | `/simulator/4d` |
| 06 | Topology | `/simulator/topology` |
| 07 | Dynamics | `/simulator/dynamics` |
| 08 | Dynamics 3D | `/simulator/dynamics-3d` |
| 09 | Game of Life | `/simulator/life` |
| 10 | Inspector | `/simulator/inspector` |
| 11 | Notebook | `/simulator/notebook` |
| 12 | Docs | `/simulator/docs` |
| 13 | Thermal Lab | `/simulator/thermal` |

`src/simulator/workspaceCatalog.test.ts` fails if `workspaceMetadata`, `HomeView`, `ModeNav`, or the sitemap drift from that list. `e2e/workspace-catalog.spec.ts` checks the landing cards and the home grid, then opens Thermal Lab, Quantum Lab, and Dynamics 3D.

README development commands are `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm build`, and `pnpm e2e`. The Vitest line is 1839 tests, from the run below (the previous README figure was 1627). Home search includes a workspace entry for every routed mode, including Dynamics, Docs, and Thermal Lab.

Commands on this change, in order:

| Command | Result |
| --- | --- |
| `pnpm exec eslint` on the touched TS/TSX files | exit 0 |
| `pnpm exec vitest run` | exit 0. 142 files, 1839 passed, 0 failed |
| `pnpm build` | exit 0. 22/22 pages. Log still contains `Skipping validation of types` (`ignoreBuildErrors` is FINDING-017, not edited here) |
| `pnpm e2e` | exit 0. 15 passed |

`package.json`, lockfiles, `tsconfig.json`, `next.config.ts`, and `.github/` were not edited. Choosing one lockfile and adding a `typecheck` script stay with the P1 tooling lane.
