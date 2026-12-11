# 02 — Paquete Topology Specialist (reconstrucción 2026-12-07)

> **AVISO DE RECUPERACIÓN.** Versión original (156 líneas) perdida por fsck. Reconstrucción
> concisa desde el plan definitivo y el estado real. Comandos/resultados no verificados aquí
> se etiquetan REPORTED/HISTORICAL.

## Objetivo

Reparar el Topology Lab en el worktree `/mnt/data/Proyectos/Axiom-Simulator-topology` (rama `fix/topology-p0`, base `94965f6`), en orden P0-04 {F009→F008→F010}→P0-05 {F012→F011→F007→F013engine}→P0-06 {F013UI→F016}→P0-08 {F015→F014}:

1. **P0-04 — Espacios finitos sin colisiones** (F009 identidad tipada sin colisión number/string; F008 validación integral de `FiniteSpace`: unicidad, abiertos ⊆ X, ∅/X, cierre por pares; F010 prevalidación de `FMap`/homeomorfismo antes de evaluar). Estado: **RESOLVED (105 tests observados por Orq, REPORTED).**
2. **P0-05 — Clasificación e invariantes de mallas** (F012 tolerancia de fusión probada/documentada; F011 validez de malla: índices inválidos, degeneradas, multiplicidad de aristas, link por vértice/manifoldness, orientabilidad explícita; F007 caché de `classifySurface` con `res` en la clave; F013-engine `unclassified`/error explicado, nunca `homeomorphic:false` forzado). Estado: **RESOLVED engine (139 tests observados por Orq, REPORTED).**
3. **P0-06 — Interfaz honesta + Abstract Topology** (F013-UI: el morph es visual, no prueba; textos condicionados a hipótesis del teorema; F016: invariantes de fuente y destino, hipótesis y validez visibles; tabs/paneles Geometric/Abstract; integración mínima de `finiteSpace.ts` con casos válido/inválido sin consola). Estado: **IMPLEMENTED/PARTIAL — Builder reportó 156 tests (REPORTED); QA independiente 2026-12-07 PASSED_WITH_WARNINGS con 75/75 tests en `src/simulator/components/topo` + `src/simulator/topo` (reportes en disco); cierre formal pendiente del Orchestrator.**
4. **P0-08 — E2E y WebGL** (F015 fallback de índices: buffer `Uint16Array` cuando se dibuja con `UNSIGNED_SHORT`, comprobar `maxIndex` antes de convertir; F014 picking con threshold/profundidad). Estado: **pendiente — BLOQUEADO (navegador ausente; `node_modules` del worktree corrupto, reparación por Orchestrator).**

## Archivos permitidos

- `src/simulator/topo/**` (topology.ts, invariants.ts, mesh.ts, surfaces.ts, core/finiteSpace.ts) y sus tests.
- `src/simulator/components/topo/**` (TopoView.tsx, TopoSurface.tsx, FiniteSpacePanel.tsx + test).
- `topoStore` restringido según plan; tests colocados junto al código.

## Archivos restringidos (no tocar sin autorización)

- `src/simulator/mathlab/**` y motores de otros laboratorios.
- Configs globales: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `package.json`, lockfiles.
- Nada fuera del worktree Topology; sin merges ni commits no autorizados.

## Pruebas obligatorias (resumen del plan)

- Adversariales P0-04: `1` vs `"1"` distinguibles; punto duplicado; abierto con punto fuera de X; sin ∅; sin X; sin cierre por intersección/unión; mapa incompleto; mapa fuera de Y; no inyectivo/no sobreyectivo; continuidad en ambas direcciones; homeomorfismo y no-homeomorfismo conocidos.
- P0-05: caché por resolución en ambas órdenes; esfera/toro con invariantes conocidos; arista abierta; arista con 3 caras; bow-tie/link no-manifold; caras degeneradas; unión disjunta; no orientable; clasificación no aplicable.
- P0-06: tabs/paneles montan; topología finita válida se valida; entrada inválida muestra motivo; mapa continuo sin inversa continua se reporta; malla sin hipótesis ⇒ "no clasificable".
- P0-08: 10 flujos E2E del plan + fallback WebGL unitario/mock sin `OES_element_index_uint`.

## Ejecución

- Solo `./node_modules/.bin/vitest|tsc|eslint`; **nunca `pnpm exec`**.
- `node_modules` por symlink a la raíz; **actualmente corrupto en este worktree — no ejecutar tests hasta que el Orchestrator lo repare.**
- Sin navegador: los criterios de UI se verifican por inspección + tests node; E2E queda para P0-08.

## Condiciones de finalización (actuales)

- P0-04/P0-05 engine: RESOLVED; re-verificar al re-ejecutar suite completa cuando el entorno lo permita.
- P0-06: con QA PASSED_WITH_WARNINGS en disco; faltan decisión del Orchestrator, cierre de F013-UI y retest documental.
- P0-08: bloqueado por entorno; sin fecha.
- Handoff Builder→Orchestrator con comandos y salidas reales; QA escribe solo su reporte.
