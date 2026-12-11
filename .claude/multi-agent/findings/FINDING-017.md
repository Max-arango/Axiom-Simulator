# FINDING-017 — Validación insuficiente del proyecto (P0-E)

- **id:** FINDING-017
- **severity:** HIGH (bloqueante del gate de calidad; P0-E)
- **status:** OPEN
- **área:** Calidad global — pipeline de validación
- **signature:** `project-insufficient-validation-gate`
- **origen:** Contexto histórico + baseline ejecutado por Orchestrator (TASK-002)

## Descripción
`next.config.ts` configura `typescript.ignoreBuildErrors: true`: un build exitoso no prueba tipado correcto. No existen pruebas de navegador para los flujos interactivos de Thermal y Topology; el registro histórico de 1648 pruebas no prueba que una referencia de evento de React no esté rota. Evidencia REPORTED/HISTORICAL del baseline 2026-12-07 (logs raíz borrados): `vitest` PASS 136 archivos / 1648 tests; `tsc --noEmit` FAIL 1263 errores en 315 archivos (`ThermalWorkspace:772 TS2304` confirmado); `eslint` FAIL 101 errores; `build` timeout 600s y reintento exit 135; E2E BLOQUEADO.

## Método de verificación
Pipeline con `tsc --noEmit` explícito; E2E con navegador cuando el entorno lo permita; fijar/erradicar errores preexistentes antes de retirar la excepción; quality gate final P0-09.

## Historial
- 2026-12-06: abierto (P0-E del contexto; confirmado por baseline).
- 2026-12-07: OPEN — depende de P0-07/P0-08/P0-09 y de decisiones sobre configs globales (restringidas).
- 2026-12-11 (ITER-2): E2E ya existe (`pnpm e2e`, 3/3) y el build Turbopack pasa, pero `ignoreBuildErrors` sigue activo. `tsc --noEmit` exit 2 con 1262 errores (931 TS5097, 288 TS2737, 41 TS2345, 2 TS2307) y `eslint .` exit 1 con 100 errores, todos preexistentes, 0 nuevos. No se retira la excepción. Sigue OPEN.
- 2026-12-11 (independent QA integration, commit `7f693f0`): still OPEN. Re-measured on the merged tree: `pnpm exec tsc --noEmit --incremental false --pretty false` exit 2, 1262 errors (TS5097 931, TS2737 288, TS2345 41, TS2307 2). `pnpm exec eslint . -f json` exit 1, 100 errors, none in the thermal or topology files this integration touched. `pnpm build` exit 0 and still prints `Skipping validation of types`. `ignoreBuildErrors` was not changed. No new error class. P0-09 stays PARTIAL.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck; cifras marcadas REPORTED/HISTORICAL, no logs recuperados.
