# QA Report — TASK-003 ITER-1 — Thermal P0-03 (FINDING-003/004/005/006/022)

**Fecha:** 2026-12-08 · **Agente:** qa · **Worktree:** `../Axiom-Simulator-thermal` (rama `fix/thermal-p0`)
**Modo:** auditoría independiente, solo lectura/ejecución no destructiva. Sin confianza en handoffs del Builder; todo verificado con ejecución real.
**Alcance de escritura:** este reporte (ver nota de entorno sobre `tsconfig.tsbuildinfo` al final).

```yaml
task_id: TASK-003
iteration: 1
scope: P0-03 — Thermal Lab (FINDING-003/004/005/006/022)
status: FAILED
severity: HIGH
```

## 1. Veredicto por criterio de aceptación

| # | Criterio | Veredicto | Evidencia |
|---|----------|-----------|-----------|
| 1 | `visualizationMode` único `temperature\|gradient\|heatFlux`, sin `showGradient`/`showHeatFlux`/`onBlur`, selección persistente, `aria-pressed` coherente | **FALLIDO funcional** (estructura ✓, wiring ✗) | Estado único en `ThermalWorkspace.tsx:190`; 0 ocurrencias de `onBlur`/`showGradient`/`showHeatFlux` (grep); `aria-pressed` en los 3 botones (948/956/964). PERO los 4 sitios que mutan el modo (845, 946, 954, 962) llaman `setVisualizationMode` **fuera de scope** en `ThermalToolbar` (el setter nunca se pasa como prop: props en 433-444 y 801-822 no lo incluyen) → 4× TS2552 + `ReferenceError` en cada clic. **Regresión vs HEAD**: HEAD pasaba `setShowGradient`/`setShowHeatFlux` como props (HEAD:791/793,805/807) y los botones funcionaban (con el bug onBlur); el diff eliminó onBlur pero también el wiring → los botones ahora lanzan excepción y el modo es inmodificable. |
| 2 | `initialPreset` elevado; `ThermalPanel` sin estado local; Reset All restaura simParams + hot-center + tiempo + playing + mode='temperature' | **PARCIAL** | Elevado ✓ (estado en :191, props :449-450); `ThermalPanel` sin `useState` ✓ (984-1071). Reset All (842-849): simParams ✓ (`defaultSimParams` vía `handleParamsChange`, que además resetea tiempo :403 y playing :405), tiempo ✓ (`onResetTime`), playing ✓ — pero **NO restaura `initialPreset='hot-center'`** (`setInitialPreset` no se pasa al toolbar ni se llama) y `setVisualizationMode('temperature')` (845) **lanza ReferenceError** antes de completar el handler. Además el select de preset **nunca aplica `simParams.initial`** (995-998 solo eleva el estado) → desincronización select↔parámetros (candidata F004/F006) persistente. |
| 3 | `probeData=useMemo` sin `setProbeData`/`useEffect`; handler conecta prop requerida; `computeGridIndex` + `clampedTimeIndex` + guardas; sin regresión `u[currentTimeIndex]` | **PARCIAL** | `probeData` useMemo (251-286) ✓, 0 ocurrencias de `setProbeData` (grep) ✓, guardas de position/result/derivedFields/slice (252, 264) ✓, índices clampeados (259-260) ✓. Handler usa `computeGridIndex` (355-356) y `clampedTimeIndex` (368) ✓; **sin regresión `u[currentTimeIndex]`** (único acceso con corchetes: `result.t[currentTimeIndex]` en :930, y ese prop ES el índice clampeado :436) ✓. PERO el handler **no está conectado**: `ThermalCanvas` línea 792 `onClick={handleCanvasClick}` referencia un identificador que no existe en su scope (no es prop ni local) → TS2304 + `ReferenceError` en render de `ThermalCanvas` → **el workspace completo crashea en browser y el probe queda muerto**. Preexistente en HEAD:772, pero el criterio P0-03 exigía "handler conecta prop requerida" → **no cumplido**. El handler además carece de guarda de slice (368→371; mitigado por invariante `u.length===t.length` de heat2d) y tiene código muerto (ver qa-thermal-p03-6). Edge `nx=1` del memo (división por cero → NaN → TypeError potencial) es **inalcanzable**: `buildGrid` exige nx entero ≥3 (`grid.ts:22`). |
| 4 | `temperatureColor` compartida mapa+leyenda; stop0=globalMax arriba, stop1=globalMin abajo; comentarios Red for max / Blue for min; cero rango finito | **CUMPLE** | `getColor = temperatureColor(value, globalMin, globalMax)` compartido (:580); leyenda `addColorStop(0, temperatureColor(globalMax,…))` **// Red for max (top)** (:763) y `addColorStop(1, temperatureColor(globalMin,…))` **// Blue for min (bottom)** (:764); etiqueta `globalMax` arriba (783, baseline top) y `globalMin` abajo (779); cero rango → `rgb(128,0,128)` testeado; clamp fuera de rango testeado. Nota: el texto del handoff `p003b` describía los stops invertidos ("blue/top"), pero **el código coincide con el criterio** (el código manda). |
| 5 | `indexToCanvasPoint=index/(gridSize-1)` en [0,1]; usado en ejes/vectores; raster de celdas ≠ posición de nodos; sin self-import ni `normX/normY` | **CUMPLE** (nota LOW doc) | Fórmula exacta (:40, gridSize=1→0), testeada (0→0, 49→1, gridSize1→0, NaN inválidos); usada para vectores (720-721); celdas raster con `i*cellWidth` (594-599) — usos distintos y documentados; imports limpios (1-7), 0 self-import (grep); 0 `normX/normY` (grep). Los ticks de eje usan interpolación lineal del dominio (634-660), correcto para posiciones de dominio. **Nota**: comentario doc línea 34 autocontradictorio ("0 = left/bottom … Y increases downward" — para Y-down, 0=top); el código en sí es consistente (render y probe comparten transformación; `yMin` arriba verificado en ticks Y). |
| 6 | `parseFiniteInput` en alpha/dt/steps/gridX/gridY: blank/NaN/Infinity→null y no actualiza; válidos siguen | **CUMPLE** | Integrado en los 5 controles (823-840 toolbar; 1000-1016 panel), early-return sin mutar `simParams`; 9 tests (blank/whitespace/NaN/±Infinity/no-numérico→null; válidos pasan) — ejecutados green. |
| 7 | `SimulationErrorDisplay` definido; `derivedFields` importado; contrato P0-02 intacto; TS sin errores nuevos; ESLint cero | **FALLIDO** (2 de 5 sub-partes) | `SimulationErrorDisplay` ✓ (485-506, usado en 414). ESLint cero ✓ (exit 0 en ambos archivos). PERO: (a) **`derivedFields` NO se importa** — el archivo actual re-introdujo una copia local divergente `computeDerivedFields` (105-178: bordes=0, sin validación, dif. centrales planas) y eliminó el import que la revisión P0-02 verificó presente (`ThermalWorkspace.tsx:8` según `TASK-003-ITER-1-THERMAL-P0-02-REVIEW.md:10-12`, donde además la función local estaba eliminada) → **regresión de la integración P0-02**; canvas/probe consumen matemática no canónica. El módulo y sus 31 tests siguen intactos. (b) **TS con errores nuevos**: 4× TS2552 (845/946/954/962, no existen en HEAD — grep=0) + 2× TS2345 en el test nuevo (131/135: `parseFiniteInput(undefined/null)` contra firma `(raw: string)`). |
| 8 | Diff limitado a los 2 archivos; `git diff --check` | **CUMPLE** | `git diff --stat`: solo `ThermalWorkspace.tsx` (código) + 2 handoff YAML (estado, no código); untracked: `ThermalWorkspace.test.ts` (nuevo, P0-03) y `derivedFields.ts`/`derivedFields.test.ts` (entregables P0-02 previos, documentados en el reporte P0-02). `git diff --check` → exit 0. |

## 2. Ejecución real (evidencia)

```
$ ./node_modules/.bin/vitest run src/simulator/components/thermal/ThermalWorkspace.test.ts \
    src/simulator/mathlab/pde/derivedFields.test.ts src/simulator/mathlab/pde/heat1d.test.ts \
    src/simulator/mathlab/pde/heat2d.test.ts
 Test Files  4 passed (4)
      Tests  90 passed (90)        # 29 ThermalWorkspace + 31 derivedFields + 11 heat1d + 19 heat2d ✓ (esperado 90)

$ ./node_modules/.bin/vitest run src/simulator        # regresión completa
 Test Files  129 passed (129)
      Tests  1616 passed (1616)    # 0 fallos

$ ./node_modules/.bin/tsc --noEmit --incremental false
  TOTAL: 1269 errores repo-wide (patrón preexistente TS5097/alias/config, fuera de gate)
  --- archivos tocados ---
  ThermalWorkspace.test.ts(131,29): error TS2345: Argument of type 'undefined' is not assignable to parameter of type 'string'.
  ThermalWorkspace.test.ts(135,29): error TS2345: Argument of type 'null' is not assignable to parameter of type 'string'.
  ThermalWorkspace.tsx(2,32)/(3,24)/(5,27)/(7,82): error TS5097   [preexistentes: imports byte-idénticos a HEAD]
  ThermalWorkspace.tsx(792,16): error TS2304: Cannot find name 'handleCanvasClick'.   [preexistente: HEAD:772]
  ThermalWorkspace.tsx(845,5)/(946,30)/(954,30)/(962,30): error TS2552: Cannot find name 'setVisualizationMode'.
      → NUEVOS: HEAD contiene 0 ocurrencias de setVisualizationMode (grep verificado)

$ ./node_modules/.bin/tsc --noEmit        # corrida por defecto (tsconfig incremental:true)
  40 errores, 0 en archivos tocados — ENMASCARADO por tsconfig.tsbuildinfo (caché de la corrida del Builder).
  Esto explica el falso "type-check PASSED" del handoff p003b.

$ ./node_modules/.bin/eslint src/simulator/components/thermal/ThermalWorkspace.tsx \
    src/simulator/components/thermal/ThermalWorkspace.test.ts
  (sin salida) EXIT: 0      → cero errores

$ ./node_modules/.bin/eslint --rule '{"react-hooks/set-state-in-effect":"error"}' \
    src/simulator/components/thermal/ThermalWorkspace.tsx
  EXIT: 0                   → FINDING-022 ya no dispara (clampedTimeIndex derivado en render :237-239, sin setProbeData)

$ git diff --check   → exit 0
```

Baseline de errores de los archivos tocados (verificado por código, no estimado): HEAD tenía TS5097×4 (mismo bloque de imports, byte-idéntico) + TS2304×1 (HEAD:772, misma referencia suelta) = 5. Actual: 9 (+2 en test nuevo). **Nuevos: 4× TS2552 + 2× TS2345.**

## 3. Problemas (local_ref — pendiente de asignación canónica por Orchestrator)

| local_ref | Qué | Dónde | Severidad |
|-----------|-----|-------|-----------|
| qa-thermal-p03-1 | `setVisualizationMode` no resuelto en `ThermalToolbar` (setter nunca pasado como prop): 4× TS2552 **nuevos** + `ReferenceError` al clicar los 3 botones de capa y Reset All → el modo de visualización es inmodificable. Regresión funcional **nueva** vs HEAD (que pasaba los setters como props). Impacta directamente el fix de FINDING-003. | ThermalWorkspace.tsx:845,946,954,962; props 433-444 y 801-822 | HIGH |
| qa-thermal-p03-2 | `handleCanvasClick` referenciado fuera de scope en `ThermalCanvas` (no es prop ni local): TS2304 + `ReferenceError` **en render** → el workspace no renderiza en browser y el probe queda desconectado. Preexistente (HEAD:772) pero el criterio P0-03-3 exigía conectarlo vía prop requerida → no cumplido. | ThermalWorkspace.tsx:792 (def en 337-396) | HIGH |
| qa-thermal-p03-3 | Reset All no restaura `initialPreset='hot-center'` (`setInitialPreset` inaccesible en el toolbar) y el select de preset nunca aplica `simParams.initial` → desincronización select↔simulación persistente (candidata F004/F006). Además 845 lanza antes de completar el handler. | ThermalWorkspace.tsx:842-849, 995-998 | MEDIUM |
| qa-thermal-p03-4 | Integración P0-02 **regredida**: import de `mathlab/pde/derivedFields` eliminado y copia local divergente re-introducida (bordes=0, sin validación) → canvas/probe usan matemática no canónica; criterio "derivedFields importado y contrato P0-02 intacto" no cumplido (el módulo y sus 31 tests sí están intactos). | ThermalWorkspace.tsx:105-178, 242-247; imports 1-7 | MEDIUM |
| qa-thermal-p03-5 | TypeScript no limpio: 4× TS2552 nuevos + 2× TS2345 nuevos en test (firma `(raw: string)` vs `undefined/null` en tests). El "type-check PASSED" del Builder es artefacto del caché incremental: con `--incremental false` se reproducen. | ThermalWorkspace.tsx:845,946,954,962; ThermalWorkspace.test.ts:131,135 | MEDIUM |
| qa-thermal-p03-6 | Menores: handler con código muerto (temperature/grad*/heatFlux* calculados sin uso 370-392; `x,y` destructurados sin uso 367), `temperatureSlice` sin guarda en el handler (371; mitigado por invariante `u.length===t.length`), comentario doc de `indexToCanvasPoint` línea 34 autocontradictorio (respecto a FINDING-005). | ThermalWorkspace.tsx:34, 367-392 | LOW |

## 4. Lo que SÍ está logrado (no re-trabajar)

- Leyenda/color compartida orientación correcta (criterio 4) — completo y testeado.
- `indexToCanvasPoint` vértice + usos (criterio 5) — completo y testeado.
- `parseFiniteInput` en los 5 controles (criterio 6) — completo y testeado.
- Estructura de criterio 1: estado único, sin onBlur/showGradient/showHeatFlux, aria-pressed coherente (falta solo el wiring del setter).
- Estructura de criterio 3: `probeData=useMemo` con guardas, `computeGridIndex`+`clampedTimeIndex`, sin regresión `u[currentTimeIndex]`.
- ESLint cero errores; `set-state-in-effect` (FINDING-022) eliminado; `git diff --check` limpio; vitest 90/90 y regresión 1616/1616 green.
- Diff de código limitado a los 2 archivos (criterio 8).

## 5. Entorno y limitaciones

- Browser/E2E y jsdom no disponibles (no instalados, por mandato): el crash de render de `ThermalCanvas` (qa-thermal-p03-2) está probado por TS2304 + mecánica de evaluación de JSX props (`ReferenceError` determinista al evaluar identificador no ligado); no se ejecutó render real.
- `tsc` con tsconfig `incremental:true` regenera `tsconfig.tsbuildinfo` (artefacto gitignored — `git status` no lo lista). Mi primera corrida del comando mandado actualizó ese caché; verificaciones autoritativas posteriores usaron `--incremental false` (no escribe). Ningún archivo de código/test/config/estado/findings fue modificado.
- Fase verificable: **PARTIAL** (no IMPLEMENTED).

## 6. Conclusión

P0-03 **no alcanza su objetivo**: los botones de visualización y Reset All lanzan `ReferenceError` (regresión nueva vs HEAD), el probe sigue desconectado (crashea el render del canvas), Reset All no restaura el preset, y la integración canónica de `derivedFields` de P0-02 fue revertida a una copia local divergente. Los sub-sistemas puros (colores, leyenda, mapeos, parseo) están sólidos y testeados. **FINDING-003/004/005/006/022 no se marcan RESOLVED desde QA** (FINDING-022 tiene evidencia de que la regla ya no dispara; la decisión de estado es del Orchestrator).
