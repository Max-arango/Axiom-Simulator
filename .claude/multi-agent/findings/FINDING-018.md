# FINDING-018 — README/catálogo público desincronizados

- **id:** FINDING-018
- **severity:** MEDIUM (documental; **clasificado P1 por el Orchestrator**)
- **status:** OPEN (P1 — fuera del P0 actual)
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
