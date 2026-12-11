# PLAN-TASK-002 — Addendum de entorno (reconstrucción 2026-12-07)

> **AVISO DE RECUPERACIÓN.** Anexo operativo del plan definitivo, reconstruido desde el estado
> comunicado por el Orchestrator y la evidencia en disco. Forma parte de PLAN-TASK-002.

## Dependencias y ejecución
- Raíz: `node_modules` presente desde 2026-12-06 12:02 (layout pnpm; bins vitest/tsc/eslint/next/prisma/vite). Actor e integridad: UNVERIFIED. `package.json`/lockfiles sin diff.
- Laterales (thermal/topology): `node_modules` como **symlink a la raíz**.
- ⚠️ **`node_modules` del worktree Topology está corrupto**; el Orchestrator lo repara por separado. No ejecutar tests ahí hasta confirmación.
- Ejecución: **solo binarios directos `./node_modules/.bin/*`. Prohibido `pnpm exec`** (dispara instalación previa). No instalar dependencias ni alterar lockfiles sin autorización.
- Bun: NOT FOUND. Node v26.13.1; pnpm 12.23.0; npm 12.2.3 (REPORTED).

## Navegador / E2E
- Playwright/Cypress y jsdom/Testing Library: **ausentes**. E2E BLOQUEADO.
- Ninguna fase se marca DONE-full si un criterio obligatorio exige navegador; se registra IMPLEMENTED/PARTIAL.

## Git / worktrees
- Raíz `recovery/axiom-p0` @ `94965f6`; laterales `fix/thermal-p0` y `fix/topology-p0` @ `94965f6`.
- Sin git mutations por parte de subagentes sin autorización; commits/merges los decide el humano/Orchestrator.
- Corrupción fsck confirmada: handoffs TASK-003 y varios archivos de reportes sobreescritos con contenido de `node_modules`; documentación reconstruida el 2026-12-07.

## Restricciones de configuración
- Sin cambios en `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `package.json`, lockfiles sin decisión humana (configs globales restringidas).

## Corrupción conocida a vigilar
- Archivos corruptos detectados en el worktree Topology: `reports/builder` y `.claude/multi-agent/reports` (contienen shims/bundles de node_modules). Fuera del alcance de la reconstrucción documental; el Orchestrator decide su limpieza.
