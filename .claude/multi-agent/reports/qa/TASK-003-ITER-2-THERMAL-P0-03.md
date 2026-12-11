# QA Report — TASK-003 ITER-2 — Thermal P0-03 RETEST (tras qa-thermal-p03-1..6)

**Fecha:** 2026-12-08 · **Agente:** qa · **Worktree:** `../Axiom-Simulator-thermal` (rama `fix/thermal-p0`)
**Modo:** retest independiente, solo lectura/ejecución no destructiva. Sin confianza en el Builder; todo verificado con ejecución real y lectura de código.
**Reporte anterior:** `TASK-003-ITER-1-THERMAL-P0-03.md` (FAILED, 6 hallazgos con local_ref qa-thermal-p03-1..6). Nueva iteración = nuevo archivo; no se sobrescribe.

```yaml
task_id: TASK-003
iteration: 2
scope: P0-03 RETEST — wiring setter/reset/preset/probe/derivedFields/tipos
status: PASSED
severity: NONE
```

## 1. Verificación de las correcciones (los 6 hallazgos de ITER-1)

| Hallazgo ITER-1 | Corrección verificada (código + ejecución) | Estado |
|---|---|---|
| qa-thermal-p03-1 (HIGH: setter huérfano en toolbar, 4× TS2552 + ReferenceError) | `onVisualizationModeChange` es prop **requerida** de `ThermalToolbar` (tipada sin `?` en :760, destruida :748), pasada desde el workspace (:378 `onVisualizationModeChange={setVisualizationMode}`) y usada por los 3 botones (:876, :884, :892). Reset All usa `onResetAll` (:851), prop del workspace (:374→`handleResetAll` :335-341). Grep: `setVisualizationMode` solo en :120 (useState), :340 (handleResetAll) y :378 (prop pass) — **todo en scope del workspace; 0 huérfanos**. tsc: **0 TS2552**. | ✓ CORREGIDO |
| qa-thermal-p03-2 (HIGH: `handleCanvasClick` suelto en ThermalCanvas → crash de render) | `onCanvasClick` es prop **requerida** de `ThermalCanvas` (:468, sin `?`), pasada (:356) y usada (:729 `onClick={onCanvasClick}`). Handler limpio (:275-308): usa `computeGridIndex` (:293-294) y `clampedTimeIndex` (:301) con guardas de result/derivedFields (:276), slice (:301-302) y clamps de índice (:297-298); sin código muerto. tsc: **0 TS2304**. | ✓ CORREGIDO |
| qa-thermal-p03-3 (MEDIUM: Reset All no restauraba preset; select desincronizado) | `handleResetAll` (:335-341) restaura los 5 átomos: `setSimParams(defaultSimParams)` + `setInitialPreset('hot-center')` + `setCurrentTimeIndex(0)` + `setPlaying(false)` + `setVisualizationMode('temperature')`. `defaultSimParams.initial = initialPresetFns['hot-center']` (:101). `handleInitialPresetChange` (:324-330) actualiza `initialPreset` **Y** `simParams.initial` vía `handleParamsChange` (que resetea tiempo+playback :313-317). Select controlado por el estado elevado (:990) → sincronizado en ambas direcciones (cambio de usuario y Reset All). | ✓ CORREGIDO |
| qa-thermal-p03-4 (MEDIUM: copia local divergente; import P0-02 eliminado) | Copia local `computeDerivedFields` **eliminada** (grep `function computeDerivedFields` en el archivo: 0). Import canónico restaurado (:7 `from "@/simulator/mathlab/pde/derivedFields"` — sin extensión, 0 errores TS). Memo `derivedFields` (:175-185) llama al canónico con guarda de slice (:179) y **try/catch** que degrada a `null` (:180-184) en vez de crashear el render. Contrato verificado: firma `(temperatureSlice, xGrid, yGrid)` y los 6 campos coinciden con el consumo de canvas/probe. Módulo intacto: derivedFields 31/31 tests green, 0 errores TS. | ✓ CORREGIDO |
| qa-thermal-p03-5 (MEDIUM: TS con errores nuevos; buildinfo enmascaraba) | Firma ampliada `parseFiniteInput(raw: string \| null \| undefined)` (:59) → **0 TS2345** en el test. `tsc --noEmit --incremental false`: TOTAL **1262** = baseline original 1263 − 1 (el TS2304 preexistente, corregido como parte del hallazgo). Desde mi medición ITER-1 (1269): delta **exactamente −7** (4× TS2552 + 1× TS2304 + 2× TS2345) → **0 errores nuevos**. Distribución por archivo idéntica a ITER-1 en el top; `ThermalWorkspace.tsx` conserva solo 4× TS5097 preexistentes (líneas 2/3/5/8; el import de derivedFields sin extensión en :7 es limpio); `ThermalWorkspace.test.ts`: 0; `derivedFields.ts/.test.ts`: 0. | ✓ CORREGIDO |
| qa-thermal-p03-6 (LOW: código muerto en handler, slice sin guarda, comentario Y contradictorio) | Handler sin código muerto (solo `setProbePosition`; :304-307); guarda de slice añadida (:301-302); comentario Y-down coherente (:38-39 "0 = left/top … Y increases downward" y :304-306). | ✓ CORREGIDO |

## 2. Criterios del retest (1-7 del mandato) — todos verificados

1. **Setter/reset**: ✓ (ver §1, filas 1-2). `aria-pressed` coherente en los 3 botones (:878/:886/:894); sin `onBlur`/`showGradient`/`showHeatFlux` (grep 0).
2. **Reset All + defaultSimParams.initial**: ✓ (ver §1, fila 3; :101).
3. **Preset sincronizado**: ✓ (ver §1, fila 3; :324-330).
4. **onCanvasClick requerida + handler con guardas**: ✓ (ver §1, fila 2).
5. **Canónico P0-02 + guarda/try-catch**: ✓ (ver §1, fila 4).
6. **parseFiniteInput tipado + handler limpio + comentario Y**: ✓ (ver §1, filas 5-6; :59).
7. **Intactos + ESLint cero**: `visualizationMode` estado único (:120); `probeData=useMemo` (:189-224, 0 `setProbeData`); `temperatureColor` compartida mapa (:517) y leyenda (:700-701, stop0=globalMax arriba "Red for max (top)", stop1=globalMin abajo "Blue for min (bottom)"); `SimulationErrorDisplay` (:420-441, usado :347); `indexToCanvasPoint` vértice (:45) usado en vectores (:657-658); sin regresión `u[currentTimeIndex]` (grep 0; `result.t[currentTimeIndex]` :860 recibe índice clampeado :370). ESLint ambos archivos: **exit 0**; regla `react-hooks/set-state-in-effect` explícita: **exit 0**.

## 3. Ejecución real (evidencia)

```
$ ./node_modules/.bin/vitest run src/simulator/components/thermal/ThermalWorkspace.test.ts \
    src/simulator/mathlab/pde/derivedFields.test.ts src/simulator/mathlab/pde/heat1d.test.ts \
    src/simulator/mathlab/pde/heat2d.test.ts
 Test Files  4 passed (4)
      Tests  90 passed (90)        # 29 + 31 + 11 + 19 ✓ (confirma 90)

$ ./node_modules/.bin/tsc --noEmit --incremental false
  TOTAL: 1262  (baseline original 1263 − 1 TS2304 corregido; desde ITER-1: 1269 − 7 exactos, 0 nuevos)
  ThermalWorkspace.tsx: solo 4× TS5097 preexistentes (2,32 / 3,24 / 5,27 / 8,82)
  ThermalWorkspace.test.ts: 0 errores; derivedFields: 0; TS2552/TS2304: 0 en todo el repo

$ ./node_modules/.bin/eslint src/simulator/components/thermal/ThermalWorkspace.tsx \
    src/simulator/components/thermal/ThermalWorkspace.test.ts
  (sin salida) EXIT: 0

$ ./node_modules/.bin/eslint --rule '{"react-hooks/set-state-in-effect":"error"}' ThermalWorkspace.tsx
  EXIT: 0

$ git diff --check   → exit 0

$ ./node_modules/.bin/vitest run src/simulator        # regresión completa
 Test Files  129 passed (129)
      Tests  1616 passed (1616)    # idéntico a ITER-1; 0 roturas

$ node /tmp/opencode/preset-smoke-entry.mjs    # smoke runtime real (type-stripping Node 26, sin installs):
  hot-center: stable=true finite=true t0max=0.9896 @ (-0.10,-0.10) -> OK   # nodo más próximo al centro (nx par, dx=0.204); = exp(-dx²·2/2·(0.999))✓
  hot-edge:   stable=true finite=true t0max=0.9794 @ (-4.80,-4.80) -> OK   # hotspot junto al borde izquierdo, como documenta :91
  uniform:    stable=true finite=true t0max=1.0000 @ (-4.80,-4.80) -> OK   # interior plano=1, Dirichlet 0
  PRESET-SMOKE: 3/3 OK
  (ejecuta heat2d real con las 3 funciones de preset del componente —ThermalWorkspace.tsx:89-93—: prueba el destino final del wiring del select)
```

## 4. Observaciones (preexistentes, no bloqueantes, fuera del alcance de aceptación)

- **Cosmético**: `range`/`epsilon` locales sin uso en el effect de render de `ThermalCanvas` (:514-515) — presentes ya en HEAD/ITER-1; `no-unused-vars` está off en la config; `temperatureColor` gestiona el rango internamente. Ídem `if (derivedFields)` redundante (:214, ya null-checked :190) y `if (result)` siempre-verdadero (:688).
- **Entradas de grid no enteras** (p.ej. 10.5): `parseFiniteInput` las acepta (son finitas, per criterio) y `buildGrid` lanza `InvalidInputError` → `SimulationErrorDisplay` muestra "Invalid input" con recuperación vía Reset All. Comportamiento preexistente, degradación correcta, fuera del criterio 6 del mandato.
- **Alcance de verificación**: browser/E2E y jsdom no disponibles (mandato: no instalar). El render-level queda probado por: tsc 0 identificadores no ligados (TS2304/TS2552 = 0), wiring estático completo (props requeridas tipadas sin `?` y conectadas), 1616 tests green y smoke runtime real de heat2d×presets.
- `ThermalWorkspace.test.ts` sin cambios respecto a ITER-1 (mismo md5 de contenido, 29 tests) — los comportamientos nuevos de wiring no tienen test unitario dedicado; dado que jsdom no está disponible y el mandato no lo exige, se registra como limitación, no como defecto.

## 5. Conclusión

Las 6 correcciones de ITER-1 están implementadas y verificadas con ejecución real; los 7 errores TypeScript relacionados desaparecieron (delta exacto −7, 0 nuevos contra baseline 1263), ESLint está en cero, los 90 tests objetivo y la regresión completa (1616) están en verde, y un smoke runtime real confirma que los tres presets alimentan `heat2d` correctamente. El criterio de fase P0-03 queda **IMPLEMENTED** a nivel estático+tests (la verificación visual final en browser sigue pendiente del entorno y corresponde a la fase de decisión). **Los estados de FINDING-003/004/005/006/022 los asigna el Orchestrator** — QA no marca RESOLVED (para FINDING-022, evidencia: la regla `set-state-in-effect` ya no dispara).
