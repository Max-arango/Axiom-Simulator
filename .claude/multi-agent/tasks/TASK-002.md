id: TASK-002
title: "Auditoría inicial del enjambre y preparación P0"
description: >-
  Contrastar íntegramente planes/00_CONTEXT_AUDITORIA_AXIOM.md y
  planes/01_PLAN_P0_RECUPERACION_AXIOM.md con el repositorio actual; producir
  planes/reports/00_SWARM_INITIAL_AUDIT.md con las 20 secciones solicitadas y
  paquetes acotados para Thermal, Topology y QA. Misión exclusivamente de
  lectura, diagnóstico y planificación: no modificar código, instalar
  dependencias, hacer merges, publicar ni descartar cambios.
status: HUMAN_REQUIRED
priority: CRITICAL
classification:
  tipo: "diagnóstico y planificación"
  superficie: "frontend, cli/lib e infra/config; solo lectura"
  riesgo: "ninguno; se prohíben cambios de producto y operaciones destructivas"
assigned_agent: orchestrator
dependencies: []
acceptance_criteria:
  - id: AC1
    text: "Snapshot actual de rama, HEAD, árbol, commits y worktrees, sin pérdida de cambios preexistentes."
    verify: "Salidas de git status/branch/rev-parse/log/worktree list y comprobación final de diff."
    met: true
    evidence: "HEAD 94965f6b0c720799657a3ab8d7a9925237123da7; recovery/axiom-p0; los tres worktrees estaban limpios en la inspección inicial."
  - id: AC2
    text: "Cada hallazgo P0 histórico se clasifica como vigente, corregido, hipótesis o bloqueado con evidencia actual."
    verify: "Revisión de la matriz de hallazgos del informe contra rutas/líneas y salidas reales."
    met: true
    evidence: "reports/orchestration/TASK-002-ITER-1-QA-RECONCILIATION.md y FINDING-001..018; efectos dinámicos marcados HYPOTHESIS/BLOCKED, sin falsos PASS."
  - id: AC3
    text: "Inventario actual de laboratorios, Mathematical Core, Thermal, Topology, Quantum y Ternary."
    verify: "Contraste con App.tsx, store.ts, routes.ts, árbol de src y pruebas."
    met: true
    evidence: "reports/orchestration/TASK-002-ITER-1-INVENTORY.md más auditorías QA Thermal/Topology reconciliadas; informe final secciones 7-11."
  - id: AC4
    text: "Tests, TypeScript, lint, build y E2E se ejecutan si las dependencias están disponibles; en caso contrario quedan NOT RUN/BLOCKED con causa real."
    verify: "Registro de comandos, salidas y comprobación de toolchain/node_modules."
    met: true
    evidence: "Baseline raíz ejecutado sin instalar: pnpm test PASS 136/1648; tsc FAIL 1263; lint FAIL 101; build FAIL/BLOCKED timeout+exit135; E2E BLOCKED. reports/qa/baseline/BASELINE.md y logs."
  - id: AC5
    text: "Existe el informe de 20 secciones y los tres paquetes con archivos permitidos/restringidos, objetivos, pruebas y condiciones de finalización."
    verify: "Inspección de planes/reports/00_SWARM_INITIAL_AUDIT.md y de los paquetes enlazados."
    met: true
    evidence: "Check estructural: secciones [1..20] exactas; cuatro archivos sin marcadores pendientes; 437/167/156/144 líneas respectivamente."
  - id: AC6
    text: "QA independiente revisa la completitud y veracidad de los artefactos; no se confunde QA documental con aceptación del producto."
    verify: "Reporte .claude/multi-agent/reports/qa/TASK-002-ITER-1-ARTIFACT-REVIEW.md."
    met: true
    evidence: "ARTIFACT-REVIEW.md=PASSED_WITH_WARNINGS; RETEST.md confirma FINDING-019/020=RESOLVED; qa-retest-1 LOW corregido en informe."
  - id: AC7
    text: "El diff final contiene únicamente estado/reportes/planificación autorizados; ningún archivo fuente, lockfile o configuración de producto cambia."
    verify: "git status --short y git diff --stat/name-only al cierre."
    met: true
    evidence: "Post-baseline/Prisma/Next: diff vacío para src/package/lockfiles/next-config/tsconfig/vitest/prisma; worktrees Thermal/Topology limpios en 94965f6; solo .claude/multi-agent y planes/reports documentales."
files:
  - ".claude/multi-agent/** (solo estado y reportes de TASK-002)"
  - "planes/reports/00_SWARM_INITIAL_AUDIT.md"
  - "planes/reports/01_THERMAL_SPECIALIST_PACKAGE.md"
  - "planes/reports/02_TOPOLOGY_SPECIALIST_PACKAGE.md"
  - "planes/reports/03_QA_VERIFICATION_PACKAGE.md"
risks:
  - "Confundir inspección estática con reproducción en navegador."
  - "Sobrescribir o reinterpretar el TASK-001 histórico como completado."
  - "Propuestas P1/P2 que amplíen P0 sin estabilizar dependencias."
  - "Dos agentes escribiendo el mismo estado o reservando IDs de findings concurrentemente."
security_required: false
red_team_required: false
appsec_required: false
pipeline:
  -