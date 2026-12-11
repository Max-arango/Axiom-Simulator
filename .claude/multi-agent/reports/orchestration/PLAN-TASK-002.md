# PLAN-TASK-002 — Plan P0 definitivo (reconstrucción 2026-12-07)

> **AVISO DE RECUPERACIÓN.** Versión original perdida por fsck. Reconstrucción concisa y fiel
> desde el handoff superviviente `TASK-002-ITER-1-PLANNER-ORCHESTRATOR.md` (PLAN_READY), las
> correcciones del Orchestrator registradas en él y el estado comunicado. **No es una hoja de
> rumbo distinta:** el plan definitivo sigue siendo este (con su addendum de entorno).

## Fuente y alcance
- Origen: plan del Planner (sesión GLM-5.3-Flash) consolidado por el Orchestrator con cobertura verificada.
- Alcance: ejecución P0 de recuperación sobre `recovery/axiom-p0` @ `94965f6` (Thermal y Topology). Sin auth/DB/red → security_required=false, red_team_required=false, appsec_required=false.
- Prohibido rehacer la auditoría de TASK-002.

## Grafo de dependencias (por findings)

```text
P0-01 (F001) → P0-02 (F002) → P0-03 (F003, F004-F006) → P0-07 (E2E Thermal)
P0-04 {F009→F008→F010} → P0-05 {F012→F011→F007→F013-engine} → P0-06 {F013-UI→F016} → P0-08 {F015→F014} (E2E/WebGL)
P0-09 (F017, F022) — quality gate final y cierre
```

- P0-01 y P0-04 paralelizables (lanes distintos, archivos de alcance separados, worktrees `fix/thermal-p0` y `fix/topology-p0`).
- Waves: W0 snapshot/entorno → W1 lanes en paralelo → W2 QA por fase → W3 gate final.

## Ownership
- **Thermal Builder:** P0-01..P0-03 en `../Axiom-Simulator-thermal`.
- **Topology Builder:** P0-04..P0-06 en `../Axiom-Simulator-topology`.
- **QA:** verificación independiente por fase/lane; escribe solo su reporte.
- **Optimizer:** solo si un cambio está justificado.
- **Orchestrator:** gates, cierre de fases, decisiones HUMAN_REQUIRED.

## Enmiendas del Orchestrator (registradas en el handoff PLAN_READY)
1. `derivedFields` se ubica en `mathlab/pde` (separación matemática/React), sin tocar kernels existentes.
2. `DONE-static` se renombra **IMPLEMENTED/PARTIAL** cuando falte interacción/E2E; ningún P0 cierra sin sus criterios aplicables.
3. Paths de UI/index buffers alineados a `FiniteSpacePanel` e indexBuffers; `topoStore` restringido.

## Decisiones de alcance
- Configs globales (`next.config.ts`, tsconfig, eslint, package.json, lockfiles) **restringidas** sin autorización.
- **FINDING-018 (README/catálogos) permanece P1.** F017/F022 se cierran en P0-09.
- Comandos de verificación: solo `./node_modules/.bin/vitest|tsc|eslint`; **nunca `pnpm exec`** (dispara instalación).
- Entorno detallado en `PLAN-TASK-002-ENVIRONMENT-ADDENDUM.md` (mismo plan, anexo operativo).

## Criterios de aceptación de fases
Los de `planes/reports/01_THERMAL_SPECIALIST_PACKAGE.md`, `02_TOPOLOGY_SPECIALIST_PACKAGE.md` y `03_QA_VERIFICATION_PACKAGE.md` (reconstruidos). Cierre formal de cada P0 lo emite el Orchestrator con evidencia de QA.
