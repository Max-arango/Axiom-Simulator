id: TASK-003
title: "Ejecución P0 — recuperación Thermal y Topology"
description: >-
  Ejecutar PLAN-TASK-002 + addendum sin rehacer auditoría. Implementación estática y QA por fases
  completadas. ITER-2 integra ambas lanes, corre E2E y deja el PR listo para merge humano.
  La deuda estática preexistente (FINDING-017) sigue abierta. Deploy no autorizado.
status: READY_FOR_HUMAN_MERGE
iteration: 2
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
  node_modules: "ITER-2: install real con pnpm install --frozen-lockfile en la rama de integración; ya no es symlink"
  execution: "ITER-2 autorizado a instalar y a usar pnpm test / pnpm build / pnpm e2e"
  browser: "Playwright 1.65.2 + Chromium SwiftShader; E2E 3/3 el 2026-12-11"
acceptance_criteria:
  - id: AC1
    text: "P0-01: probe operativo con callback tipado y mapeo de coordenadas correcto; F001 FIXED."
    verify: "QA independiente + pruebas obligatorias del paquete; E2E queda para P0-07."
    met: true
    evidence: "E2E 2026-12-11: probe en /simulator/thermal muestra 1.0000 / 0.3959 / 0.0014, gradiente y flujo finitos. FINDING-001 verificado en browser."
  - id: AC2
    text: "P0-02: derivadas de borde con estéciles unilaterales; analíticas lineal/cuadrática/constante/fronteras funcionales pasando; sin ceros por defecto."
    verify: "QA independiente con reporte y hallazgo accionable si falla."
    met: true
    evidence: "QA PASSED_WITH_WARNINGS: 70/70 + 28 checks numéricos independientes; FINDING-002 RESOLVED."
  - id: AC3
    text: "P0-03: controles persistentes sin onBlur, reset coherente, sistema de coordenadas único, leyenda y orientación documentadas."
    verify: "QA independiente; pruebas de estados críticos."
    met: true
    evidence: "E2E 2026-12-11: alpha persiste tras blur, preset uniform, Reset All vuelve a hot-center/0.5, Play 1/51→2/51, Reset time. Suite integrada 1809."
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
    met: true
    evidence: "E2E 2026-12-11: Geometric muestra ✓ Homeomorphic (toro→mug); Abstract valida JSON. Homeomorphism discreto y topología inválida comprobados en browser."
  - id: AC7
    text: "P0-07/P0-08: E2E Thermal y Topology + fallback WebGL según plan."
    verify: "Ejecución E2E con navegador; sin errores de consola."
    met: true
    evidence: "pnpm e2e 3/3 en Chromium + SwiftShader contra el server standalone. WebGL 52538 px iluminados; pick vértice 684 y un miss."
  - id: AC8
    text: "P0-09: gate final — typecheck sin errores nuevos, suite verde, lint sin errores nuevos, build exitoso, E2E verdes, diff en alcance."
    verify: "Quality gate serial con evidencia."
    met: partial
    evidence: "1809 unit PASS, build Turbopack PASS, E2E 3/3, 0 errores tsc/eslint nuevos. tsc 1262 y eslint 100 siguen FAIL (deuda previa). ignoreBuildErrors no se retiró. FINDING-017/018 OPEN."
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
decision: ".claude/multi-agent/reports/orchestration/DECISION-TASK-003-ITER-2.md"
