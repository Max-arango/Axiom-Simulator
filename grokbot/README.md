# Carpeta `grokbot/` — Documentación del modus operandi de Grok Bot

> **Proyecto:** AXIOM Simulator (`Max-arango/Axiom-Simulator`)
> **Jornada documentada:** viernes 11 de diciembre de 2026 (hora de Bogotá, UTC-5)
> **Base de la documentación:** `main` @ `1656dbd` (PR #25, Fase P3)

Esta carpeta documenta cómo operó **Grok Bot** durante la jornada en que se completó el roadmap **P0 → P3** del **AXIOM Ternary Simulator**, junto con los ajustes de navegación, el rediseño visual de `/ternary` y la sincronización del changelog. Todo lo que aquí se afirma se contrastó con el historial real de git (`git log`), con los archivos del repositorio (`docs/ternary/ADR-P0.md`, `src/lib/ternary/*`, `src/components/ternary/*`, `src/data/changelog.ts`) y con la suite de pruebas.

## Índice

| Documento | Contenido |
|---|---|
| [`01-modus-operandi.md`](./01-modus-operandi.md) | Reglas estrictas definidas por Maximiliano, estrategia de máquinas, política de calidad, política de merge y flujo seguro de publicación. |
| [`02-opencode-orchestration.md`](./02-opencode-orchestration.md) | Cómo se operó cada agente especialista de OpenCode: modelo, worktrees, permisos, disciplina de contexto, carriles disjuntos y tabla de ramas. |
| [`03-progress-and-roadmap.md`](./03-progress-and-roadmap.md) | Bitácora cronológica de lo planificado y entregado (PRs #17 → #25), estado actual de `main` y próximos pasos opcionales. |
| [`04-architecture-and-decisions.md`](./04-architecture-and-decisions.md) | Decisiones arquitectónicas: ADR-001 a ADR-008 y decisiones de diseño de P1, P2 y P3. |

## Resumen de la jornada

1. **Apertura pública del Ternary Lab** (`/ternary`, PR #17), punto de partida de `main` para la fase de orquestación.
2. **Análisis previo:** síntesis del paquete de diseño (`axiom-agent-pack`, 13 documentos Markdown) y auditoría del repositorio real, antes de escribir código.
3. **Fase P0 — Contratos y endurecimiento del núcleo:** ADR-001..008, contratos Zod v4 versionados y corrección de los *Bug A* y *Bug B* (PR #18).
4. **Fase P1 — Exploradores:** cuatro exploradores nuevos, motor de ondas lógicas, Ternary Lab en el índice de laboratorios de la landing y changelog (PR #19).
5. **Changelog y navegación:** sincronización bilingüe del changelog (PR #20 y PR #24) e integración de Ternary Lab en el indexador `/simulator` (PR #21).
6. **Fase P2 — Circuitos secuenciales:** validador de grafos, motor secuencial y pestaña Sequential (PR #22).
7. **Rediseño visual de `/ternary`** inspirado en el workbench de Quantum Lab (PR #23).
8. **Fase P3 — Research Workbench:** métricas y baseline binario, Experiment Manager determinista y 10.ª pestaña Research (PR #25).

## Resultados rápidos

| Métrica | Valor verificado |
|---|---|
| PRs de la jornada ternaria | #17, #18, #19, #20, #21, #22, #23, #24, #25 (todos mergeados en `main`) |
| Roadmap | **P0 → P3 completado** |
| Cabeza de `main` al documentar | `1656dbd` — *feat(ternary): Phase P3 integration — Research Workbench (#25)* |
| Suite en `main` @ `1656dbd` | **182 archivos de prueba / 2,355 tests en verde** (`pnpm test`) |
| Gate local | `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build` en verde |
| CI | GitHub Actions validate (`.github/workflows/ci.yml`) y Vercel Preview |

> Nota: el contexto previo de la jornada incluye también entregas de Thermal Lab y del núcleo (PRs #13 → #16), que se incorporaron al changelog en el PR #20; el foco de esta documentación es el trabajo sobre el Ternary Simulator.
