# 00 — Informe de auditoría inicial del enjambre (AXIOM Simulator)

> **AVISO DE RECUPERACIÓN (2026-12-07).** La versión original de este informe (437 líneas,
> cerrada en TASK-002 iteración 1 con QA de artefactos PASSED_WITH_WARNINGS) se perdió por
> corrupción del sistema de archivos (fsck). Este documento es una **reconstrucción concisa**
> con las 20 secciones requeridas, fiel a las fuentes supervivientes. La estructura de
> secciones es reconstruida; las secciones 7–11 conservan el anclaje documentado en AC3 de
> TASK-002 (inventario: laboratorios, Mathematical Core, Thermal, Topology, Quantum y Ternary).
> **No se inventaron comandos ni resultados:** todo dato se etiqueta VERIFICADO_EN_DISCO o
> REPORTED/HISTORICAL (observado por el Orchestrator antes de la pérdida de logs).

**Fuentes supervivientes usadas:** `planes/00_CONTEXT_AUDITORIA_AXIOM.md`,
`planes/01_PLAN_P0_RECUPERACION_AXIOM.md`, `tasks/TASK-002.md`, handoffs TASK-002-ITER-1
(7 archivos íntegros), reportes QA TASK-003 (P0-02 y P0-06 en disco), `state.md`,
`state/project-state.md` (parcial), y el estado comunicado por el Orchestrator.

---

## 1. Snapshot del repositorio

- Rama raíz: `recovery/axiom-p0` — HEAD `94965f6b0c720799657a3ab8d7a9925237123da7` (`94965f6`, ".gitignore Changed", 2026-11-25). VERIFICADO_EN_DISCO 2026-12-07.
- Worktrees (VERIFICADO_EN_DISCO): raíz `/mnt/data/Proyectos/Axiom-Simulator` [recovery/axiom-p0], `/mnt/data/Proyectos/Axiom-Simulator-thermal` [fix/thermal-p0], `/mnt/data/Proyectos/Axiom-Simulator-topology` [fix/topology-p0]; los tres en `94965f6`.
- En el bootstrap de TASK-002 (2026-12-06) los tres árboles estaban limpios (REPORTED/HISTORICAL).
- Estado actual (VERIFICADO_EN_DISCO): cambios sin commitear en worktree Thermal (P0-01/P0-02: `ThermalWorkspace.tsx` modificado; `derivedFields.ts`, `derivedFields.test.ts`, `ThermalWorkspace.test.ts` nuevos) y worktree Topology (P0-04/05/06: 8 archivos modificados + `FiniteSpacePanel.tsx/.test.ts` nuevos; ~1014 inserciones).
- `git fsck` ejecutado por el Operador humano: sin salida/error. Archivos de documentación y handoffs fueron sobreescritos con contenido de `node_modules` (shims/bundles) — corrupción confirmada en handoffs TASK-003 y en `reports/builder` del worktree Topology.

## 2. Metodología y regla de evidencia

Categorías de la auditoría histórica (`planes/00_CONTEXT_AUDITORIA_AXIOM.md`): VERIFICADO_EN_CÓDIGO, VERIFICADO_POR_PRUEBA, DOCUMENTADO_HISTÓRICAMENTE, HIPÓTESIS, NO_VERIFICADO. Regla: no declarar "arreglado/funcional/aprobado" sin la evidencia correspondiente. La auditoría original fue de inspección estática + baseline permitido en raíz; ninguna fase se cierra por inspección sola cuando hay criterio dinámico.

## 3. Estado del entorno y toolchain

- Binarios disponibles (REPORTED/HISTORICAL, re-verificado parcialmente en disco): node v26.13.1; pnpm 12.23.0; npm 12.2.3; **bun NOT FOUND**.
- `node_modules` raíz: presente desde 2026-12-06 12:02 (pnpm layout, bins vitest/tsc/eslint/next/prisma/vite). **Actor e integridad de la instalación: UNVERIFIED.** `package.json` y lockfiles sin diff (REPORTED).
- Worktrees laterales: `node_modules` como symlink a la raíz (Thermal creado 2026-12-07 11:41; Topology recreado 2026-12-07 20:12). **El `node_modules` de Topology está corrupto; el Orchestrator lo repara por separado** (fuera de esta reconstrucción).
- Playwright/Cypress y jsdom/Testing Library: ausentes. Navegador/E2E: BLOQUEADO.
- Política de ejecución: solo binarios directos `./node_modules/.bin/*`; **nunca `pnpm exec`** (dispara instalación previa).

## 4. Matriz de hallazgos P0 (estado al 2026-12-07)

| ID | Área | Resumen (reconstruido) | Estado |
|---|---|---|---|
| F001 | Thermal | Callback del probe fuera de ámbito en `ThermalCanvas` | FIXED (pendiente E2E) |
| F002 | Thermal | Derivadas de borde falsificadas a cero en `computeDerivedFields` | OPEN (QA 2026-12-07: FAILED; re-trabajo) |
| F003 | Thermal | Capas de visualización desactivadas por `onBlur` | OPEN |
| F004 | Thermal | Deficiencia secundaria de UI (mapeo exacto perdido; ver archivo) | OPEN |
| F005 | Thermal | Deficiencia secundaria de UI (orientación Y, LOW; ver archivo) | OPEN |
| F006 | Thermal | Deficiencia secundaria de UI (mapeo exacto perdido; ver archivo) | OPEN |
| F007 | Topology | Caché de `classifySurface` sin `res` en la clave | OPEN |
| F008 | Topology | Validación integral de `FiniteSpace` incompleta | RESOLVED |
| F009 | Topology | Colisión de identidad `String(point)` (1 vs "1") | RESOLVED |
| F010 | Topology | `isHomeomorphism` sin prevalidación integral | RESOLVED |
| F011 | Topology | Invariantes de malla incompletos (link/manifoldness) | RESOLVED |
| F012 | Topology | Tolerancia de fusión de vértices no documentada/probada | RESOLVED |
| F013 | Topology | Morph visual presentado como prueba; `unclassified`→`homeomorphic:false` | FIXED_ENGINE (pendiente UI/retest) |
| F014 | Topology | Picking de malla sin validación robusta de distancia/visibilidad | OPEN |
| F015 | Topology | Fallback WebGL: `Uint32Array` con `UNSIGNED_SHORT` | OPEN |
| F016 | Topology | Interfaz limitada: invariantes solo fuente, sobreafirmaciones | IMPLEMENTED/PARTIAL (QA P0-06: PASSED_WITH_WARNINGS; cierre pendiente Orchestrator) |
| F017 | Calidad | Validación insuficiente del proyecto (P0-E) | OPEN |
| F018 | Docs | README/catálogo público desincronizados | OPEN (clasificado **P1** por Orchestrator) |
| F019 | Docs | Ambiente raíz desactualizado (MEDIUM) | RESOLVED |
| F020 | Docs | Conteo mathlab 18→19 (LOW) | RESOLVED |
| F021 | Docs | Corrección documental LOW (qa-retest-1) | FIXED |
| F022 | Thermal | Lint preexistente: `set-state-in-effect` en `ThermalWorkspace.tsx:323` | OPEN |

Detalle por hallazgo: `.claude/multi-agent/findings/FINDING-001.md` … `FINDING-022.md`.

## 5. Hallazgos Thermal (F001–F006)

Proceden de la auditoría estática QA Thermal de TASK-002 (reporte original perdido; handoff superviviente `TASK-002-ITER-1-QA-THERMAL-ORCHESTRATOR.md`). F001–F003 corresponden a P0-A/P0-B/P0-C del contexto histórico. F004–F006 son deficiencias secundarias de UI del grupo P0-C+; la asignación exacta número→defecto se perdió con el fsck y así se declara en cada archivo. Correcciones documentadas del Orchestrator: el callback queda fuera de ámbito (no solo falta la prop); la leyenda presenta inversión estática de min/max; la orientación Y se clasifica LOW como contrato/convención.

## 6. Hallazgos Topology (F007–F016)

Proceden de la auditoría estática de los diez defectos históricos (`planes/00_CONTEXT_AUDITORIA_AXIOM.md` §4, handoff superviviente `TASK-002-ITER-1-QA-TOPOLOGY-ORCHESTRATOR.md`). El mapeo F007→F016 sigue el orden de la lista de defectos y es coherente con el grafo de dependencias del plan (P0-04 {009→008→010}; P0-05 {012→011→007→013engine}; P0-06 {013UI→016}; P0-08 {015→014}). Correcciones del Orchestrator: el conteo de aristas sí rechaza abiertas y >2 (lo faltante es link/validez y degeneradas); `TopoView:59` ya advierte que la animación no es prueba; la conversión WebGL debe comprobar `maxIndex`, no el número de índices.

## 7. Inventario: laboratorios

VERIFICADO_EN_DISCO (`src/simulator/store.ts:21`): `AppMode` = home + 13 workspaces: Calculator, Fractal Lab, Bloch Sphere, Quantum Lab, 4D, Topology, Dynamics, Dynamics 3D, Game of Life, Inspector, Notebook, Docs, Thermal Lab. Rutas en `src/simulator/routes.ts`. Diferencia documental vigente: el README declara diez workspaces y omite Quantum Lab, Dynamics 3D y Thermal Lab (→ F018, P1).

## 8. Mathematical Core / mathlab

VERIFICADO_EN_DISCO: `src/simulator/mathlab/` contiene 19 subsistemas: analysis, calculus, complex, core, dynamics, dynamics3d, graph, linear, numberTheory, numeric, ode, optimization, pde, probability, relativity, special, statistics, symbolic, units. El conteo correcto es 19 (corrección F020, RESOLVED). Principio arquitectónico: un motor matemático compartido, múltiples superficies; los laboratorios no duplican kernels (p. ej. Quantum reutiliza `mathlab/complex`).

## 9. Thermal Lab: estado detallado

- Código: `src/simulator/mathlab/pde/` (heat1d, heat2d, grid, types) + `src/simulator/components/thermal/ThermalWorkspace.tsx`. Solver FTCS explícito con condición de estabilidad r_x+r_y ≤ 1/2 (DOCUMENTADO_HISTÓRICAMENTE).
- Defectos históricos: F001 (callback probe), F002 (derivadas de borde a cero), F003 (onBlur), F004–F006 (secundarias), F022 (lint preexistente, VERIFICADO_EN_DISCO en reporte QA P0-02).
- Ejecución actual (TASK-003 iter 1): P0-01 IMPLEMENTED/PARTIAL (F001 FIXED; QA PASSED_WITH_WARNINGS REPORTED; E2E bloqueado). P0-02: Builder implementó extracción de `derivedFields` (70 tests observados por Orq, REPORTED); **QA 2026-12-07: FAILED — bordes siguen a cero, se exigen estéciles unilaterales** (reporte en disco). P0-03/P0-07 pendientes.
- Estado en disco (VERIFICADO_EN_DISCO): `ThermalWorkspace.tsx` modificado (+52/−99) y `mathlab/pde/derivedFields.ts` + tests nuevos, sin commitear, en worktree `fix/thermal-p0`.

## 10. Topology Lab: estado detallado

- Código: `src/simulator/components/topo/` (TopoView, TopoSurface, FiniteSpacePanel nuevo), `src/simulator/topo/` (surfaces, mesh, invariants, topology, core/finiteSpace).
- Capacidades: superficies paramétricas géneros 0/1, mallas, deformación, invariantes V/E/F/χ/género/componentes/orientabilidad, clasificación por χ bajo hipótesis, motor de espacios finitos con continuidad por preimágenes (DOCUMENTADO_HISTÓRICAMENTE).
- Defectos: F007–F016 (ver §6). F013 dividido en engine (`unclassified` no debe publicarse como `homeomorphic:false`) y UI (frases que sobreafirman).
- Ejecución actual (TASK-003 iter 1): P0-04 RESOLVED (105 tests REPORTED); P0-05 RESOLVED engine (139 tests REPORTED); P0-06 IMPLEMENTED/PARTIAL — Builder reportó 156 tests (REPORTED); **QA independiente 2026-12-07: PASSED_WITH_WARNINGS, 75/75 tests en `src/simulator/components/topo` + `src/simulator/topo`** (VERIFICADO_EN_DISCO, reportes en disco); decisión de cierre pendiente del Orchestrator. P0-08 pendiente.
- Nota QA (en disco): advertía que `FINDING-013.md`/`FINDING-016.md` no existían; esta reconstrucción los restaura bajo `.claude/multi-agent/findings/`.

## 11. Quantum y Ternary: estado observado

- Quantum Lab: completo según `state.md` (engine 117 tests + UI + verificación Playwright 12/12 REPORTED/HISTORICAL; gates cerrados). No forma parte del P0 actual.
- Ternary: documentos beta supervivientes en disco: `state.md` (referencia), `.claude/multi-agent/ternary-beta-iter1-plan.md` y `ternary-beta-iter1-decision.md`. Sin acciones P0.

## 12. Baseline de calidad (REPORTED/HISTORICAL — logs raíz borrados)

Observado por el Orchestrator el 2026-12-07 antes de la pérdida; **los logs raíz fueron borrados: estos resultados son REPORTED/HISTORICAL, no logs recuperados**:

- `vitest run`: PASS — 136 archivos, 1648/1648 tests, 59.55s.
- `tsc --noEmit`: FAIL — exit 2, 1263 errores en 315 archivos; `ThermalWorkspace:772 TS2304` confirmado.
- `eslint .`: FAIL — 101 errores, 0 warnings.
- `build` (`pnpm build`): timeout a 600s; reintento terminó exit 135. **No hay build verde.**
- E2E: BLOQUEADO (Playwright/browser ausentes).

Re-ejecuciones nuevas de baseline NO se afirman en esta reconstrucción.

## 13. Gestores de paquetes y dependencias

Existen `bun.lock` y `pnpm-lock.yaml`; sin campo `packageManager` ni workflows (REPORTED). Comandos de `package.json`: test→vitest run, lint→eslint ., build→prisma generate && next build && copias standalone; sin script typecheck ni e2e declarado. Gestor oficial UNVERIFIED; ejecución solo con bins directos. `planes/` está gitignored (por eso estos documentos no aparecen en `git status`).

## 14. Plan definitivo (resumen)

Plan definitivo: **PLAN-TASK-002** (`.claude/multi-agent/reports/orchestration/PLAN-TASK-002.md`) + addendum de entorno. Dependencias: P0-01→P0-02→P0-03→P0-07; P0-04 {009→008→010}→P0-05 {012→011→007→013engine}→P0-06 {013UI→016}→P0-08 {015→014}→P0-09. P0-01 y P0-04 paralelizables en lanes separados. Configs globales restringidas; **F018 permanece P1**. Decisiones de entorno en el addendum: instalación autorizada solo por Orchestrator, symlink de `node_modules`, bins directos, prohibido `pnpm exec`.

## 15. Paquete Thermal Specialist

Ver `planes/reports/01_THERMAL_SPECIALIST_PACKAGE.md`: objetivos (P0-01/02/03/07), archivos permitidos/restringidos, pruebas obligatorias y condiciones de finalización actuales.

## 16. Paquete Topology Specialist

Ver `planes/reports/02_TOPOLOGY_SPECIALIST_PACKAGE.md`: objetivos (P0-04/05/06/08), archivos permitidos/restringidos, pruebas obligatorias y condiciones de finalización actuales.

## 17. Paquete QA Verification

Ver `planes/reports/03_QA_VERIFICATION_PACKAGE.md`: alcance de verificación independiente, comandos permitidos y condiciones de cierre.

## 18. Riesgos, restricciones y decisiones pendientes

- Sin navegador/jsdom/Playwright: ninguna fase se marca DONE-full si exige E2E; se usa IMPLEMENTED/PARTIAL.
- Prohibido `pnpm exec` (instala dependencias); solo `./node_modules/.bin/*`.
- `node_modules` de Topology corrupto — reparación por parte del Orchestrator, no de Builders.
- Configs globales restringidas (`next.config.ts`, tsconfig, eslint config) sin decisión humana.
- Riesgo de escritura concurrente en estado/findings: ownership por archivo (respetado en esta reconstrucción).
- `tsconfig.tsbuildinfo` y `.next/` con propietario root en raíz (efecto de ejecuciones previas; sin acción en P0).

## 19. Decisiones y estado TASK-002

TASK-002 (auditoría y preparación P0) cerró con **Production Decision: HUMAN_REQUIRED** (`.claude/multi-agent/reports/orchestration/DECISION-TASK-002-ITER-1.md`, reconstruido). AC1–AC7 de TASK-002 met=true según el Task Object superviviente; QA de artefactos PASSED_WITH_WARNINGS con F019 (MEDIUM, RESOLVED) y F020 (LOW, RESOLVED). El humano autorizó TASK-003 el 2026-12-07; F019/F020 RESOLVED y F021 corregido quedaron verificados en el retest documental (REPORTED).

## 20. Estado actual de ejecución (TASK-003, iteración 1)

- P0-01 Thermal: IMPLEMENTED/PARTIAL — F001 FIXED, pendiente E2E.
- P0-02 Thermal: implementación con 70 tests observados (REPORTED); QA 2026-12-07 FAILED (en disco) → re-trabajo de bordes pendiente.
- P0-03 Thermal: pendiente. P0-07: pendiente (E2E bloqueado).
- P0-04: RESOLVED (105 tests REPORTED). P0-05: RESOLVED engine (139 tests REPORTED).
- P0-06: IMPLEMENTED/PARTIAL — 156 tests Builder (REPORTED); QA PASSED_WITH_WARNINGS 75/75 (en disco); cierre pendiente Orchestrator.
- P0-08: pendiente (E2E/WebGL bloqueado). P0-09: pendiente (gate final).
- Findings: 001 FIXED; 002 OPEN; 003–007 OPEN; 008/009/010 RESOLVED; 011/012 RESOLVED; 013 FIXED_ENGINE; 014/015 OPEN; 016 IMPLEMENTED/PARTIAL; 017 OPEN; 018 OPEN (P1); 019/020 RESOLVED; 021 FIXED; 022 OPEN.

**Fin del informe reconstruido.** Cualquier dato no listado aquí debe re-verificarse contra el código antes de usarse.
