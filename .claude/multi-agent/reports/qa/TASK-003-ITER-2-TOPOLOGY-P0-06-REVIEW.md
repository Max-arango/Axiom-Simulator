# QA TASK-003 ITER-2 — Topology P0-06 (RETEST tras restauración de invariants.test.ts)

Worktree: `../Axiom-Simulator-topology` (branch `fix/topology-p0`).
Solo lectura/ejecución no destructiva. Única escritura: este reporte.
Predecesor: TASK-003-ITER-1-TOPOLOGY-P0-06-REVIEW.md (FAILED por qa-topology-p06-1/2:
invariants.test.ts sobrescrito con shim pnpm).

## Retest ejecutado (salidas reales)

1. **vitest** `./node_modules/.bin/vitest run src/simulator/components/topo src/simulator/topo`
   → **6 archivos PASS, 156/156 tests** (finiteSpace 27, FiniteSpacePanel 17, topo 24,
   invariants 24, topology 21, adversarial 43). Cifra del Builder confirmada. ✓
2. **tsc --noEmit** → exit 1, 1263 líneas repo-wide. **Errores de parseo del shim: 0**
   (iter-1: 73). Los 29 errores de archivos topo son 100% TS5097 (import-extension,
   patrón preexistente en todo el repo), mismas cantidades que el baseline
   `tsc-after-thermal.txt` (1262 líneas, capturado ANTES del trabajo P0-06), solo
   desplazados de línea/columna. `--incremental false` → idéntico (1263): el cache
   no oculta nada hoy. **Delta vs baseline: +1 error, y NO es de P0-06** (ver qa-topology-p06-3).
3. **eslint** TopoView.tsx + FiniteSpacePanel.tsx + FiniteSpacePanel.test.ts → **exit 0 limpio**. ✓
4. **git diff --check** → **exit 0 limpio**. ✓
5. **Anti-shim**: `grep -rn '#!/bin/sh' src/` → 0 coincidencias. ✓

## Criterios funcionales re-verificados sobre los archivos actuales (no genérico)

- TopoView.tsx: :32 `homeomorphicSurfaces(s.sourceId, s.targetId, s.res)`; :38
  `morphAvailable = verdict.status === "homeomorphic" && … && src.domain === dst.domain`;
  :48-58/:55 tabs Geometric/Abstract; :60 switch a `<FiniteSpacePanel/>`; :89/:92
  status+reason siempre visibles por `verdict.status` (Record de 4 estados);
  :190 "No 3D scene is mounted in this tab" (Abstract sin TopoSurface/WebGL). ✓ (±1 línea vs iter-1)
- FiniteSpacePanel.tsx: :64 `parseTopoScenario`, :67 `JSON.parse` (sin eval/console),
  :179 `isHomeomorphism(f,X,Y)`, :185 `preimage(f,X,U)` con try/catch, :264
  "⚠ Invalid input — no verdict is asserted" (rama previa a las booleanas). ✓
- invariants.test.ts restaurado: TypeScript real, 24 it() en 291 líneas. Los 19
  reconstruidos son tests de CONTRATO del motor (no relleno): tolerancia inválida
  (tol=0, negativa, NaN/±Inf), buffers malformados (%3, vacíos, índice fuera de rango,
  coordenada no finita), cara degenerada (índice repetido), weld-collapse como warning
  (sliver faces; polos de la esfera de producción), manifoldness (tetraedro mínimo,
  vértice pinzado, 2 componentes con genus indefinido, frontera⇒orientable:false),
  contradicción de orientación (triángulo volteado) y V/E/F/χ exactos por resolución
  (torus res 8/12, sphere res 8). ✓

## Aclaración de la discrepancia tsc iter-1 vs iter-2

El tsconfig.json NO cambió (idéntico a HEAD y al snapshot P0-06-baseline) y tiene
`incremental: true` con `tsconfig.tsbuildinfo` root-owned (dic 7 21:42). La salida de 73
líneas de iter-1 fue un artefacto del cache incremental sobre el estado contaminado; el
baseline repo-wide real es 1262 líneas (tsc-after-thermal.txt). Hoy cached y --incremental
false coinciden (1263). Las comparaciones futuras de tsc deben fijar --incremental false
o usar snapshots, para evitar máscaras del cache (ver qa-topology-p06-4).

## Findings (warnings, fuera del alcance P0-06)

- **qa-topology-p06-3 (LOW)** — ThermalWorkspace.tsx(772,16) TS2304 "Cannot find name
  'handleCanvasClick'": preexistente en el código committed (último commit dc95632,
  archivo SIN modificar en este worktree), visible ahora y ausente del snapshot
  tsc-after-thermal.txt. NO es regresión de P0-06 (P0-06 no toca ese archivo). Ruta:
  tarea thermal.
- **qa-topology-p06-4 (LOW)** — `incremental:true` + tsbuildinfo root-owned hace que la
  salida repo-wide de tsc varíe entre runs (73 vs 1262/1263 líneas), lo que puede
  enmascarar errores preexistentes en comparaciones futuras. Sin impacto funcional
  actual (cached ≡ --incremental false hoy). Proceso, no P0-06.

## Estado: PASSED_WITH_WARNINGS

Los tres criterios del retest se cumplen con evidencia ejecutada: 156/156 tests en 6
archivos; cero errores de tsc nuevos de P0-06 (delta vs baseline = shifts TS5097
preexistentes + 1 error thermal preexistente); criterios funcionales de iter-1 intactos.
Sin hallazgos propios de P0-06. Fase se mantiene IMPLEMENTED/PARTIAL (browser/E2E no
disponible en este entorno, sin instalación).
