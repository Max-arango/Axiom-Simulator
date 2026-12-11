# 03 — Paquete QA Verification (reconstrucción 2026-12-07)

> **AVISO DE RECUPERACIÓN.** Versión original (144 líneas) perdida por fsck. Reconstrucción
> concisa desde el plan definitivo y el estado real. No se inventan resultados: los QA
> reports existentes se referencian, nunca se reescriben.

## Objetivo

Verificación independiente, por lane (Thermal ∥ Topology), de cada P0 implementado: shape de contratos, criterios de aceptación del plan, pruebas obligatorias, honestidad de la comunicación matemática y trazabilidad de comandos/salidas. QA no implementa, no corrige código y no confunde aceptación documental con aceptación de producto.

## Alcance por fase

- **P0-01 (F001):** probe conectado de verdad (no solo en JSX); casos de borde; prueba que falla si se rompe la conexión. Estado QA: PASSED_WITH_WARNINGS (REPORTED; reporte original perdido).
- **P0-02 (F002):** estéciles unilaterales en bordes; analíticas no tautológicas (lineal/cuadrático/constante/fronteras funcionales). Estado QA: **FAILED 2026-12-07** — reporte `.claude/multi-agent/reports/qa/TASK-003-ITER-1-THERMAL-P0-02.md` (en disco): bordes a cero, se exige re-trabajo con hallazgo `FINDING-qa-thermal-p02-1`.
- **P0-04/P0-05 (F008–F012, F013engine):** adversariales de espacios finitos y mallas; `unclassified` nunca publicado como `homeomorphic:false`. QA engine: cerrado como RESOLVED por Orchestrator (105/139 tests REPORTED).
- **P0-06 (F013UI, F016):** veredicto por invariants con hipótesis; morph solo status homeomorphic + mismo dominio, con disclaimer; estados `homeomorphic:null/cannot_classify/invalid_input` jamás mostrados como `not_homeomorphic`. Estado QA: **PASSED_WITH_WARNINGS 2026-12-07** — reportes en disco `TASK-003-ITER-1-TOPOLOGY-P0-06.md/.yaml`: 75/75 tests (5 archivos), tsc sin errores de fuente, warnings documentales resueltos al restaurar los archivos de findings.
- **P0-07/P0-08:** E2E de navegador — BLOQUEADO (Playwright/browser ausentes). QA no marca DONE-full.

## Archivos permitidos

- Solo su reporte: `.claude/multi-agent/reports/qa/TASK-003-ITER-1-<lane>-<fase>.md` (+ `.yaml` opcional).
- Escritura de hallazgos solo si el Orchestrator lo solicita (IDs asignados centralizadamente para evitar colisiones).

## Archivos restringidos

- Código, tests, configs, findings de otros agentes, handoffs existentes, `state/` (el Orchestrator actualiza estado).
- **No escribir `reports/qa/baseline/**` ni re-ejecutar baseline sin instrucción del Orchestrator.**

## Comandos permitidos

- `./node_modules/.bin/vitest run <rutas del lane>` — solo bins directos; nunca `pnpm exec`.
- `./node_modules/.bin/tsc --noEmit` (interpretar errores preexistentes documentados: 1263 REPORTED/HISTORICAL).
- `git status/diff --check` (solo lectura), inspección estática.
- Prohibido: instalar dependencias, ejecutar build completo sin autorización, mutaciones de git.

## Condiciones de cierre (actuales)

- Veredicto por fase: PASS | PASSED_WITH_WARNINGS | FAILED | BLOCKED, con evidencia literal de comandos.
- Una fase con criterio E2E obligatorio y navegador ausente ⇒ como máximo PASSED_WITH_WARNINGS + IMPLEMENTED/PARTIAL; nunca DONE-full.
- FAILED ⇒ retorno a Builder con hallazgo accionable y criterio de retest.
- Cierre formal de cada P0 lo emite el Orchestrator tras recibir el handoff QA.
