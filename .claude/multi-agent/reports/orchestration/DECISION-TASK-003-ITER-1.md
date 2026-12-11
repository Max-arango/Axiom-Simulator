# DECISION-TASK-003-ITER-1 — Production Decision (reconstruida 2026-12-10)

> **AVISO DE RECONSTRUCCIÓN.** Este documento era citado por `tasks/TASK-003.md`,
> `state/current-task.md` y `reports/orchestration/ITER-001.md`, pero nunca existió en disco
> (el original, si hubo, se perdió con la corrupción por `fsck` del 2026-12-07).
> Se reconstruye el 2026-12-10 **solo** a partir de evidencia existente en el repo:
> `tasks/TASK-003.md`, `reports/orchestration/ITER-001.md`, `reports/qa/TASK-003-*.md`
> (incl. `TASK-003-P0-09-GATE.md`), `findings/FINDING-001..022.md`, `handoffs/TASK-003-*` y
> `state/run-log.md`. No se ejecutó ningún comando nuevo de test/build para redactarlo, y no se
> introducen cifras que no estén en esas fuentes.
>
> Etiquetas: **VERIFICADO_EN_DISCO** = el reporte/log existe hoy en el repo;
> **REPORTED/HISTORICAL** = cifra citada por un documento pero cuyo log original se perdió o no está en disco.

```yaml
task_id: TASK-003
iteration: 1
decided_by: orchestrator
status: HUMAN_REQUIRED
acceptance_criteria:
  - { id: AC1, met: partial, evidence: "QA Thermal PASSED_WITH_WARNINGS; FINDING-001 FIXED, pendiente E2E (reporte QA P0-01 perdido: REPORTED/HISTORICAL)" }
  - { id: AC2, met: true,    evidence: "QA P0-02 PASSED_WITH_WARNINGS: 70/70 + 28 checks numéricos; FINDING-002 RESOLVED (reports/qa/TASK-003-ITER-1-THERMAL-P0-02*.md, VERIFICADO_EN_DISCO)" }
  - { id: AC3, met: partial, evidence: "QA ITER-2 PASSED: 90 + 1616 tests; browser pendiente (reports/qa/TASK-003-ITER-2-THERMAL-P0-03.md, VERIFICADO_EN_DISCO)" }
  - { id: AC4, met: true,    evidence: "QA P0-04 PASSED, 105 tests; FINDING-008/009/010 RESOLVED (REPORTED/HISTORICAL; reporte QA perdido)" }
  - { id: AC5, met: true,    evidence: "QA P0-05 PASSED engine, 139 tests; FINDING-007/011/012 RESOLVED, FINDING-013 FIXED_ENGINE (REPORTED/HISTORICAL; reporte QA perdido; FINDING-007 además confirmado por código/test en el gate P0-09)" }
  - { id: AC6, met: partial, evidence: "QA ITER-2 PASSED_WITH_WARNINGS, 156 tests; FINDING-016 FIXED, browser pendiente (reports/qa/TASK-003-ITER-2-TOPOLOGY-P0-06-REVIEW.md, VERIFICADO_EN_DISCO)" }
  - { id: AC7, met: false,   evidence: "E2E/WebGL real no ejecutados: Playwright ausente al momento del gate (2026-12-08)" }
  - { id: AC8, met: false,   evidence: "Suites verdes, pero tsc/eslint con deuda preexistente y E2E pendientes (ver abajo)" }
gates:
  qa: PASS_WITH_WARNINGS   # por fase; el gate P0-09 no es verde (E2E + deuda estática)
  red_team: N/A
  appsec: N/A
blockers:
  - { id: P0-07/P0-08-E2E, type: FUNCTIONAL, severity: HIGH, source: "AC7; Playwright/browser ausentes; FINDING-001/013/014/015/016 FIXED pendientes de browser" }
  - { id: FINDING-017, type: FUNCTIONAL, severity: HIGH, source: "findings/FINDING-017.md — next.config.ts typescript.ignoreBuildErrors: true; sin gate estático verde" }
  - { id: INTEGRATION, type: FUNCTIONAL, severity: MEDIUM, source: "merge pendiente; colisión de handoff_builder_thermal_final.yaml entre fix/thermal-p0 y fix/topology-p0" }
  - { id: FINDING-018, type: FUNCTIONAL, severity: "MEDIUM (P1)", source: "findings/FINDING-018.md — README/catálogo desincronizados; fuera del P0 actual" }
overrides: []
required_action: >-
  (Actualizado 2026-12-10) El humano autorizó proceder a instalar Playwright, correr E2E en ambas ramas,
  reconciliar la colisión de handoff_builder_thermal_final.yaml e integrar a `main`.
  Esta decisión sigue en HUMAN_REQUIRED hasta que existan resultados E2E y el merge se verifique;
  la deuda TS/lint (ignoreBuildErrors) y FINDING-017/018 requieren decisión explícita (corregir o aceptar como excepción documentada en un ADR).
evidence_summary: |
  Qué PASÓ
  - Suites completas (reports/qa/TASK-003-P0-09-GATE.md, 2026-12-08, VERIFICADO_EN_DISCO como reporte QA):
    Thermal (fix/thermal-p0) 138 archivos / 1708 tests PASS; Topology (fix/topology-p0) 139 archivos / 1749 tests PASS.
  - tsc --noEmit --incremental false: Thermal 1262 errores, Topology 1263 errores, todos preexistentes, 0 nuevos
    (baseline de HEAD 1263, REPORTED/HISTORICAL). eslint: 100 / 101 errores preexistentes (react-hooks), 0 en archivos P0.
    prisma generate PASS en ambos.
  - QA por fase: P0-02 PASSED_WITH_WARNINGS; P0-03 FAILED en ITER-1 y PASSED en ITER-2; P0-06 PASSED_WITH_WARNINGS (ITER-2);
    P0-08 PASSED_WITH_WARNINGS (retry). P0-01, P0-04 y P0-05: reportes QA perdidos; estados REPORTED/HISTORICAL.
  - Findings: ver findings/FINDING-001..022.md. RESOLVED/FIXED sin pendiente de browser: 002, 007-012, 019-022; FIXED pero pendientes de browser/retest: 001, 003-006, 013 (FIXED_ENGINE), 014, 015, 016.
  - ITER-001.md (REPORTED; sin log de build en disco): `next build --webpack` PASS con standalone OK en ambos worktrees.
    El build Turbopack falló por symlink de node_modules (problema de entorno, no de código P0; P0-09 gate, VERIFICADO_EN_DISCO).
  Qué NO se verificó / está PENDIENTE
  - E2E con Playwright y WebGL real (P0-07/P0-08): no ejecutados.
  - Integración/merge a main y reconciliación de handoff_builder_thermal_final.yaml.
  - Deuda TypeScript/ESLint preexistente con `ignoreBuildErrors: true` activo (FINDING-017, HIGH, OPEN).
  - FINDING-018 (P1, documental) OPEN.
  - Baseline raíz 2026-12-07 (136 archivos / 1648 tests; tsc 1263; eslint 101; build timeout) es REPORTED/HISTORICAL: logs borrados.
change_summary: |
  Antes de esta decisión todo el trabajo P0 existía solo como cambios sin commitear sobre 94965f6 en tres árboles.
  fix/thermal-p0: ThermalWorkspace.tsx reescrito, derivedFields.ts + tests, handoffs.
  fix/topology-p0: topo/* (finiteSpace, invariants, topology), TopoSurface/TopoView, FiniteSpacePanel, indexBuffers + tests.
  recovery/axiom-p0: estado multi-agente, findings, handoffs, reportes y @playwright/test en package.json.
  El 2026-12-10 se hizo backup tar.gz y commit/push de las tres ramas a origin (ver run-log.md). `main` no fue tocada.
notes: |
  APPROVED != desplegado. Esta decisión NO aprueba producción.
  2026-12-10: el humano (Maximiliano) autorizó explícitamente respaldo, docs, E2E con Playwright y merge a main.
  Esa autorización cubre la ejecución de las siguientes fases; el estado final (APPROVED/REJECTED/HUMAN_REQUIRED) se emitirá en una iteración posterior con evidencia de E2E.
```
