# FINDING-022 — Lint preexistente en ThermalWorkspace (set-state-in-effect)

- **id:** FINDING-022
- **severity:** LOW (preexistente; no introducido por P0)
- **status:** RESOLVED
- **área:** Thermal Lab — calidad de código
- **signature:** `thermal-lint-set-state-in-effect`
- **origen:** Reporte QA TASK-003-ITER-1-THERMAL-P0-02 (en disco)

## Descripción
`eslint` reporta 1 error preexistente en `ThermalWorkspace.tsx:323` (`set-state-in-effect`). No fue introducido por los cambios P0 y no bloquea P0-02, pero se registra para el gate final: P0-09 exige cero errores de lint NUEVOS y corrección de los existentes según decisión.

## Método de verificación
`./node_modules/.bin/eslint src/simulator/components/thermal/ThermalWorkspace.tsx` (bins directos; nunca `pnpm exec`).

## Historial
- 2026-12-07: registrado por QA P0-02 (evidencia en disco); OPEN.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck; la evidencia de este hallazgo proviene del reporte QA superviviente.
- 2026-12-08 (TASK-003 iter 2): probeData derivado por useMemo; eslint explícito react-hooks/set-state-in-effect EXIT 0. FINDING-022 RESOLVED.
