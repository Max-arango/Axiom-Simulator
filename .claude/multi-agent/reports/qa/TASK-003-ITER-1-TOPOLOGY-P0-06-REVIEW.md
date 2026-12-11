# QA TASK-003 ITER-1 — Topology P0-06 (REVIEW re-auditoría)

Worktree auditado: `../Axiom-Simulator-topology` (branch `fix/topology-p0`).
Alcance: solo lectura/ejecución no destructiva. Única escritura: este reporte.
Nota: esta re-auditoría corrige la QA anterior (rechazada por auditar el repo principal:
75 tests pre-P0-06 y "no tabs/parser"), contrastando el estado REAL del worktree.

## Veredicto por criterio (evidencia de lectura directa del código actual)

| # | Criterio | Resultado | Evidencia |
|---|----------|-----------|-----------|
| 1 | Tabs locales Geometric/Abstract | ✅ PRESENTE | TopoView.tsx:48-58 (botones map), :60-64 (`tab==="abstract"` → `<FiniteSpacePanel/>`) |
| 2 | verdict = engine con res | ✅ | TopoView.tsx:32 `homeomorphicSurfaces(s.sourceId, s.targetId, s.res)` |
| 3 | status/reason por estado, nunca por truthiness | ✅ | :13-24 `STATUS_STYLE`/`STATUS_LABEL` = `Record<HomeoStatus,...>` (4 estados); :89-93 render por `verdict.status`, `verdict.reason` SIEMPRE visible |
| 4 | null/cannot_classify/invalid_input ≠ not_homeomorphic | ✅ | topology.ts:70-97: `invalid_input` y `cannot_classify` devuelven `homeomorphic:null`; solo χ iguales/distintos sobre clasificables producen true/false. UI sin coerción booleana |
| 5 | morph solo homeomorphic + mismo dominio | ✅ | TopoView.tsx:38 `verdict.status==="homeomorphic" && src.domain===dst.domain`; :95-123 texto explícito "no morph is built here" para dominios distintos |
| 6 | Invariantes fuente+destino, razones, warnings | ✅ | :126-133 y tabla :197-243 (columnas source/target desde verdict.a/b; invalid_reason + warnings :231-240) |
| 7 | Sin sobreafirmación de isotopía | ✅ | :103-107 "NOT a proof of an embedding, an isotopy, or of the homeomorphism itself… proof is the computed invariants"; :144-148 deform-mode |
| 8 | Abstract no monta TopoSurface / sin WebGL | ✅ | :180-192 rama abstract = panel de texto "No 3D scene is mounted in this tab"; FiniteSpacePanel sin canvas; test afirma `not.toMatch(/canvas/i)` |
| 9 | Parser JSON: puntos string/number, opens, FMap/U, errores claros | ✅ | FiniteSpacePanel.tsx:64-103 con rutas de error (`X.points[i]`, `X.opens[i][j]`, `F["k"]`, `U[i]`); JSON.parse (sin eval, sin console); claves F via `Object.defineProperty` (protege `__proto__`) |
| 10 | Claves tipadas vs legacy no se confunden | ✅ | finiteSpace.ts:42-62 `typedKey` (n:/s: JSON), `apply` resuelve tipada→legacy→throw; `validateMap` :128-164 rechaza mezclas ambiguas |
| 11 | Panel: continuidad, homeomorfismo/inversa, invalid_input, preimage | ✅ | FiniteSpacePanel.tsx:171-191 (isTopology/isContinuous/isHomeomorphism/preimage con try/catch); :253-275 rama `invalid_input` (ámbar, "no verdict is asserted") ANTES de las ramas booleanas; :277-294 preimage |
| 12 | Ejemplo por defecto continuo NO homeomorfo; ejemplos válidos/inválidos | ✅ | EXAMPLES[0] :107-116 "Continuous, not a homeomorphism" (biyectiva+continua, inversa NO continua); 6 ejemplos incluyen inválidos |
| 13 | Tests importan producción; 17 casos; SSR ≠ browser | ✅ | FiniteSpacePanel.test.ts:5-12 importa `parseTopoScenario/EXAMPLES/FiniteSpacePanel` + engine; 17 tests; describe "static markup, not a browser test"; vitest `environment: "node"` |
| 14 | Cobertura de los 4 estados en tests | ✅ | topology.test.ts:41-44 (invalid_input), adversarial.test.ts:351,402-440 (not_homeomorphic; cannot_classify: toro roto, vértice pinzado, orientación) |

## Ejecución real (worktree)

1. `./node_modules/.bin/vitest run src/simulator/components/topo src/simulator/topo`
   → **5 archivos PASS / 132 tests** (finiteSpace 27, topo 24, topology 21, adversarial 43,
   FiniteSpacePanel 17) + **1 suite FAILS TO LOAD**: `invariants.test.ts`.
2. `./node_modules/.bin/tsc --noEmit` → **exit 1, 73 errores, 100% en
   `src/simulator/topo/invariants.test.ts`**; cero errores en el resto de `src/`
   (salida IDÉNTICA al snapshot `tsc-before-topology.txt`).
3. `./node_modules/.bin/eslint` TopoView.tsx + FiniteSpacePanel.tsx + FiniteSpacePanel.test.ts
   → **exit 0, limpio**.
4. `git diff --check` → **exit 0, limpio**.

## Por qué NO se confirman los 156 tests en 6 archivos (investigación)

- `src/simulator/topo/invariants.test.ts` fue **sobrescrito con un shim de pnpm**
  (`#!/bin/sh`, 111 líneas, contenido de un bin de node_modules) y su modo cambió
  100644→100755. Contiene 0 tests → la suite muere al cargarlo (esbuild: `Syntax error " "`).
- HEAD tenía 5 tests (53 líneas). La versión del Builder tenía **24 tests (251 líneas)** —
  confirmado en `/tmp/opencode/TASK-003-P0-06-baseline/src/simulator/topo/invariants.test.ts`.
  132 + 24 = **156** (cifra del Builder en agent-state.md). Ni restaurando HEAD se llega a 156.
- Contaminación recurrente ya respaldada:
  `/tmp/opencode/task-003-recovery-backups/invariants.test.ts.contaminated.20261207T202852.sh`
  (mismo incidente que `ThermalWorkspace.test.ts.contaminated`).
- El resto del entregable P0-06 (TopoView, FiniteSpacePanel, topology.ts, finiteSpace.ts,
  invariants.ts) **no introduce errores de tsc** y pasa eslint + 132 tests: el único
  bloqueo es el archivo destruido.

## Findings

- **qa-topology-p06-1 (HIGH)** — `src/simulator/topo/invariants.test.ts` destruido
  (shim pnpm). 24 tests perdidos; vitest no puede confirmar 156/6; suite con 1 fallo de carga.
  Origen de restauración sugerido: snapshot `TASK-003-P0-06-baseline` (24 it(), 251 líneas).
- **qa-topology-p06-2 (HIGH, misma causa raíz)** — `tsc --noEmit` exit 1 con 73 errores,
  todos del archivo contaminado; cero errores nuevos de P0-06.

## Estado: FAILED

El código funcional de P0-06 cumple todos los criterios verificables (estático + 132 tests +
eslint limpio), pero el estado entregado no reproduce la afirmación del Builder (156/6) y el
gate de typecheck está en rojo por el archivo destruido. No es apto para gate hasta restaurar.
