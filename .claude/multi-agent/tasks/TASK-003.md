id: TASK-003
title: "Ejecución P0 — recuperación Thermal y Topology"
description: >-
  Ejecutar PLAN-TASK-002 + addendum sin rehacer auditoría. Implementación estática y QA por fases
  completadas. El gate final queda HUMAN_REQUIRED por E2E, integración y deuda estática preexistente.
status: HUMAN_REQUIRED
iteration: 1
priority: CRITICAL
classification:
  tipo: "implementación P0 con QA independiente"
  superficie: "src/simulator/components/thermal|topo, src/simulator/topo, src/simulator/mathlab/pde/derivedFields"
  riesgo: "medio: código de producto, sin auth/DB/red; sin configs globales"
assigned_agent: orchestrator (coordinación); builders por lane
dependencies:
  - "TASK-002 cerrado con decisión HUMAN_REQUIRED; humano autorizó TASK-003 el 2026-12-07"
worktrees:
  thermal: "../Axiom-Simulator-thermal (fix/thermal-p0 @ 94965f6)"
  topology: "../Axiom-Simulator-topology (fix/topology-p0 @ 94965f6)"
environment:
  node_modules: "symlink a la raíz en ambos laterales; Topology corrupto restaurado por Orchestrator con backup externo"
  execution: "solo ./node_modules/.bin/*; NUNCA pnpm exec; no instalar dependencias"
  browser: "Playwright/jsdom/Testing Library ausentes; E2E BLOQUEADO; ninguna fase DONE-full si exige E2E"
acceptance_criteria:
  - id: AC1
    text: "P0-01: probe operativo con callback tipado y mapeo de coordenadas correcto; F001 FIXED."
    verify: "QA independiente + pruebas obligatorias del paquete; E2E queda para P0-07."
    met: partial
    evidence: "QA Thermal PASSED_WITH_WARNINGS; F001 FIXED pendiente E2E."
  - id: AC2
    text: "P0-02: derivadas de borde con estéciles unilaterales; analíticas lineal/cuadrática/constante/fronteras funcionales pasando; sin ceros por defecto."
    verify: "QA independiente con reporte y hallazgo accionable si falla."
    met: true
    evidence: "QA PASSED_WITH_WARNINGS: 70/70 + 28 checks numéricos independientes; FINDING-002 RESOLVED."
  - id: AC3
    text: "P0-03: controles persistentes sin onBlur, reset coherente, sistema de coordenadas único, leyenda y orientación documentadas."
    verify: "QA independiente; pruebas de estados críticos."
    met: partial
    evidence: "QA ITER-2 PASSED: wiring completo, 90+1616 tests, tsc sin nuevos, ESLint cero; browser pendiente."
  - id: AC4
    text: "P0-04: espacios finitos validados sin colisiones de identidad; adversariales del paquete pasando."
    verify: "Suite adversarial; QA engine."
    met: true
    evidence: "RESOLVED — 105 tests y QA independiente."
  - id: AC5
    text: "P0-05: caché por resolución, validez de malla (link/manifoldness), tolerancia probada, unclassified nunca publicado como not_homeomorphic."
    verify: "Suite de mallas adversariales; QA engine."
    met: true
    evidence: "RESOLVED engine — 139 tests y QA independiente."
  - id: AC6
    text: "P0-06: UI honesta — invariantes fuente/destino, hipótesis visibles, morph solo homeomorphic+mismo dominio con disclaimer, Abstract integrado."
    verify: "QA independiente sobre criterios del paquete."
    met: partial
    evidence: "IMPLEMENTED/PARTIAL — QA ITER-2 PASSED_WITH_WARNINGS, 156 tests; browser pendiente."
  - id: AC7
    text: "P0-07/P0-08: E2E Thermal y Topology + fallback WebGL según plan."
    verify: "Ejecución E2E con navegador; sin errores de consola."
    met: false
    evidence: "BLOQUEADO — Playwright/browser ausentes."
  - id: AC8
    text: "P0-09: gate final — typecheck sin errores nuevos, suite verde, lint sin errores nuevos, build exitoso, E2E verdes, diff en alcance."
    verify: "Quality gate serial con evidencia."
    met: false
    evidence: "Builds webpack y standalones OK; TypeScript/lint siguen FAIL por deuda preexistente y E2E/integración pendientes."
files:
  - "src/simulator/components/thermal/** y src/simulator/mathlab/pde/derivedFields.* (lane Thermal)"
  - "src/simulator/topo/** y src/simulator/components/topo/** (lane Topology)"
  - ".claude/multi-agent/{state,tasks,findings,reports} y planes/reports/** (Orchestrator/QA)"
restricted_files:
  - "src/simulator/mathlab/pde/{heat1d,heat2d,grid,types}.ts (no reescribir solver)"
  - "next.config.ts, tsconfig.json, eslint.config.mjs, vitest.config.ts, package.json, lockfiles"
  - ".claude/multi-agent/reports/qa/** existentes (solo QA escribe reportes nuevos)"
ownership:
  thermal_builder: "P0-01..P0-03 en worktree fix/thermal-p0"
  topology_builder: "P0-04..P0-06/P0-08 en worktree fix/topology-p0"
  qa: "verificación independiente por fase, un reporte por fase/lane"
  orchestrator: "gates, cierre de fases, decisiones HUMAN_REQUIRED si aplica"
risks:
  - "E2E imposible en este entorno: los cierres parciales quedan IMPLEMENTED/PARTIAL."
  - "node_modules de Topology corrupto: reparado con backup externo."
  - "pnpm exec dispara instalaciones: prohibido; usar bins directos."
  - "Escritura concurrente de estado/findings: IDs y archivos con owner único."
security_required: false
red_team_required: false
appsec_required: false
pipeline:
  - "Builder lane → Optimizer solo si justifica → QA independiente → Orchestrator gate"
recovery_note: "Reconstruido tras fsck. Handoffs originales corruptos no se usan como fuente; diffs respaldados en /tmp/opencode."
decision: ".claude/multi-agent/reports/orchestration/DECISION-TASK-003-ITER-1.md"
