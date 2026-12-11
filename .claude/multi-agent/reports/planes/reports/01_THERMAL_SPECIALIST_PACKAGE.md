# 01 — Paquete Thermal Specialist (reconstrucción 2026-12-07)

> **AVISO DE RECUPERACIÓN.** Versión original (167 líneas) perdida por fsck. Reconstrucción
> concisa desde el plan definitivo y el estado real. Comandos/resultados no verificados aquí
> se etiquetan REPORTED/HISTORICAL.

## Objetivo

Reparar el Thermal Lab en el worktree `/mnt/data/Proyectos/Axiom-Simulator-thermal` (rama `fix/thermal-p0`, base `94965f6`), en orden P0-01→P0-02→P0-03→P0-07:

1. **P0-01 — Callback y probe** (F001): pasar callback tipado `onCanvasClick` de `ThermalWorkspace` a `ThermalCanvas`; mapeo correcto CSS↔canvas↔grilla↔físicas; índice temporal clamped; casos borde (canvas 0, sin resultado, índice inválido); reset coherente. Estado: **IMPLEMENTED/PARTIAL — F001 FIXED; QA PASSED_WITH_WARNINGS (REPORTED); E2E pendiente.**
2. **P0-02 — Derivadas en bordes** (F002): función pura de campos derivados (`mathlab/pde/derivedFields.ts`) con diferencias centrales en interior y **estéciles unilaterales explícitos en los cuatro bordes**; Laplaciano de borde con stencil unilateral o marcado no disponible (nunca cero por defecto); flujo `q=-k∇T` con k=1 declarado como simplificación; rechazo/report de NaN/Infinity; nota de método y orden de error. Estado: **implementación presentada (70 tests observados por Orq, REPORTED) pero QA 2026-12-07 = FAILED (reporte en disco: bordes siguen a cero) → re-trabajo obligatorio.**
3. **P0-03 — Controles, estado y sistema de coordenadas** (F003, F004–F006): estado explícito de `visualizationMode` (sin `onBlur`); reset que restaura parámetros y preset; una sola transformación física↔canvas para dibujo y probe; orientación Y documentada; leyenda coherente con el mapeo de píxeles; controles numéricos que rechacen vacío/no finito. Estado: **pendiente.**
4. **P0-07 — E2E** (con QA): flujos de navegador en `/simulator/thermal`. Estado: **pendiente — BLOQUEADO (Playwright/browser ausentes).**

## Archivos permitidos

- `src/simulator/components/thermal/ThermalWorkspace.tsx` y componentes bajo `src/simulator/components/thermal/`.
- `src/simulator/mathlab/pde/derivedFields.ts` (+ test) — nueva función pura; ubicada en mathlab por decisión del plan (separación matemática/React).
- Tests colocados junto al código (`*.test.ts`, Vitest, node env).

## Archivos restringidos (no tocar sin autorización)

- `src/simulator/mathlab/pde/heat2d.ts`, `heat1d.ts`, `grid.ts`, `types.ts` (el solver no se reescribe en P0-01/P0-02/P0-03).
- Configs globales: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `package.json`, lockfiles.
- Nada fuera del worktree Thermal; sin merges ni commits no autorizados.

## Pruebas obligatorias (resumen del plan)

- P0-01: render sin ReferenceError; clic interior muestra coordenada/temperatura correcta; cambio de tiempo actualiza probe; parámetros reinician tiempo; clics cerca de bordes sin índices fuera de rango; la prueba falla si se rompe la conexión callback→canvas.
- P0-02 (analíticas): lineal `T=a·x+b·y+c` ⇒ gradiente `(a,b)` también en bordes; cuadrático `x²+y²` ⇒ Laplaciano ≈ 4 donde hay stencil válido; constante ⇒ cero; fronteras funcionales coherentes; grilla uniforme confirmada vía `buildGrid`. No tautológicas.
- P0-03: capa activa se mantiene al perder foco; gradiente↔flujo estable; reset restaura campo y selector; puntos conocidos mapean a píxeles esperados; resize no rompe canvas ni probe.
- P0-07: 9 flujos E2E del plan (navegación, sin errores de consola, probe, presets, dt inestable con mensaje estructurado, capas, reset, resize).

## Ejecución

- Solo `./node_modules/.bin/vitest|tsc|eslint`; **nunca `pnpm exec`**. `node_modules` por symlink a la raíz.
- Sin navegador/jsdom: los criterios dinámicos de UI quedan en IMPLEMENTED/PARTIAL hasta E2E.

## Condiciones de finalización (actuales)

- P0-01: cierre parcial aceptado; **E2E obligatorio antes de DONE-full** (P0-07).
- P0-02: **NO cerrado** — aplicar estéciles unilaterales por el hallazgo `FINDING-qa-thermal-p02-1`, re-ejecutar analíticas y re-encolar QA.
- P0-03: implementar y encolar QA independiente.
- Handoff Builder→Orchestrator con comandos y salidas reales; QA escribe solo su reporte.
