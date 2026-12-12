# 02 — Orquestación de agentes OpenCode

Este documento explica cómo Grok Bot operó, en rol de **orquestador**, a cada agente especialista de **OpenCode**.

## 1. Herramienta y modelo

- **CLI:** OpenCode **v1.19.6** (verificado con `opencode --version`).
- **Modelo usado:** **`opencode/deepseek-v4.1-flash-free`**.

### Por qué se descartó el nivel gratuito de Google AI Studio

Al inicio de la jornada se intentó usar modelos de Google AI Studio a través de OpenCode para el agente de síntesis documental. Los registros de esos intentos muestran:

- `gemini-3.6-flash` y `gemini-3.8-flash`: *"Quota exceeded ... generate_content_free_tier_requests, limit: 20 ... per day limit exceeded on Free Tier"*.
- `gemini-3.1-pro` (`gemini-3.1-pro-preview` / `gemini-pro-latest`): cuota del nivel gratuito en **0**.
- `gemini-2.5-flash-lite`: modelo ya no disponible para usuarios nuevos.

Con un límite de **20 solicitudes por día**, el nivel gratuito de Google no alcanzaba para una jornada con muchos agentes en paralelo. Se probó entonces `opencode/deepseek-v4.1-flash-free`, que completó la síntesis documental, y se adoptó como modelo para todos los agentes especialistas.

## 2. Fase previa: síntesis y auditoría

Antes de escribir código se lanzaron dos agentes de análisis:

1. **Agente de síntesis documental (Arquitectura / Documentación):** leyó todos los archivos de `/workspace/axiom-agent-pack` y escribió `/workspace/axiom-ternary-p0/DOC-SYNTHESIS.md` con: manifiesto de archivos y **tabla de enrutamiento** (qué documento debe leer cada especialidad), arquitectura propuesta, roadmap P0 → P3, contradicciones y riesgos, y plan de acción inmediato para P0. Tenía prohibido modificar el paquete o el repositorio.
2. **Agente de auditoría del repositorio:** produjo `/workspace/axiom-ternary-p0/REPO-AUDIT.md`, que documenta el estado real del código y reproduce los *Bug A* y *Bug B*.

## 3. Aislamiento con `git worktree`

Cada rama `agent/*` se ejecutó en su propio **`git worktree`** (por ejemplo `/workspace/wt-p2-sequential-engine` para `agent/p2-sequential-engine`). Así:

- varios agentes trabajaban **en paralelo** sin pisarse el árbol de trabajo;
- cada agente tenía un directorio de trabajo explícito en su encargo;
- el orquestador podía revisar el diff de cada carril por separado antes de hacer commit.

Los agentes **no hacían commit, push ni cambiaban de rama**: dejaban los cambios sin confirmar y el orquestador revisaba, verificaba y hacía el commit.

## 4. Permisos acotados

Cada ejecución de OpenCode recibió una configuración de permisos. Ejemplos reales:

- **Carril P1 de aritmética y ondas:** lectura permitida solo sobre `/workspace/axiom-agent-pack/**`, su propio worktree y `/tmp`; escritura permitida solo en su worktree y `/tmp`; el resto denegado.
- **Rediseño visual de `/ternary`:** escritura permitida solo en `/workspace/wt-ternary-quantum-ui/**` y `/tmp`.
- **Integración de P3:** acceso a directorios externos limitado a su worktree y `/tmp` (resto denegado).

En otros carriles (P2) la configuración fue más laxa en lectura, pero el encargo imponía igualmente una **frontera estricta de archivos**, que el orquestador verificaba después con `git diff --stat`. El objetivo era evitar bloqueos por confirmaciones interactivas y escrituras fuera del alcance.

## 5. Disciplina de contexto y tokens

- El orquestador **nunca cargó en su propio contexto los 13 documentos Markdown crudos** del paquete de diseño.
- Primero, el agente de síntesis generó el mapa de enrutamiento (`DOC-SYNTHESIS.md`).
- Luego, cada especialista de OpenCode leyó **únicamente** los documentos asignados a su especialidad, listados explícitamente en su encargo. Ejemplos:
  - **Contratos P0:** `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, `CONTRACTS.md`, `DECISIONS.md` y `REPO-AUDIT.md`.
  - **Endurecimiento P0:** `README.md`, `AGENTS.md`, `CONTRACTS.md`, `tasks/01-domain.md` y `REPO-AUDIT.md`.
  - **Exploradores P1:** `README.md`, `AGENTS.md`, `CONTRACTS.md`, `tasks/02-ui.md` y `docs/ternary/ADR-P0.md`.
  - **Carriles P2:** documentos de circuitos (`tasks/03-circuits.md`, arquitectura, dependencias, roadmap) y `ADR-P0.md`.
  - **Carriles P3:** documentos de investigación (`RESEARCH.md`, `tasks/04-research.md`) y `ADR-P0.md`.

Esto mantuvo los encargos pequeños, redujo el consumo de tokens y evitó que un agente introdujera requisitos de otra especialidad.

## 6. Fronteras estrictas de archivos (*file-disjoint lanes*)

Cada carril paralelo **creaba únicamente sus archivos nuevos** y tenía prohibido tocar `src/lib/ternary/index.ts`, `ternary-lab.tsx` u otros archivos compartidos. Gracias a eso, las integraciones `--no-ff` se hicieron **sin conflictos de merge**; después, la rama de integración de cada fase cableaba las exportaciones y la interfaz.

Evidencia en git:

| Integración | Merges `--no-ff` de carriles |
|---|---|
| `agent/p0-integration` | P0 contracts and ADRs; P0 core hardening and exhaustive QA |
| `agent/p1-integration` | `agent/p1-trit-truth-explorer`; `agent/p1-arith-waveform`; `agent/p1-landing-changelog` |
| `agent/p2-integration` | `agent/p2-circuit-validation`; `agent/p2-sequential-engine` |
| `agent/p3-integration` | `agent/p3-research-metrics`; `agent/p3-experiment-manager` |

## 7. Tabla de ramas ejecutadas

| Fase / tarea | Rama | Worktree | Cabeza de la rama | Archivos propios (según git diff) |
|---|---|---|---|---|
| Apertura pública | `feat/open-ternary-lab-public` | `/workspace/wt-ternary-public` | `8f71df9` | Guardas de acceso al Ternary Lab retiradas (PR #17, `078c7a0`) |
| P0 — Contratos y ADRs | `agent/p0-contracts-adrs` | `/workspace/wt-p0-contracts` | `487a3b7` | `docs/ternary/ADR-P0.md`, `src/lib/ternary/contracts/*` |
| P0 — Endurecimiento y QA | `agent/p0-core-hardening-qa` | `/workspace/wt-p0-core-hardening` | `c42aa9c` | `arith.ts`, `circuit.ts`, `convert.ts`, `gates.ts`, `exhaustive-p0.test.ts` (+ tests) |
| P0 — Integración | `agent/p0-integration` | `/workspace/wt-p0-integration` | `9e157a0` | Barrel de contratos, guardas de cambio de sistema en `persist.ts` y `circuit-editor.tsx` (PR #18, `76ec76b`) |
| P1 — Tryte y tablas de verdad | `agent/p1-trit-truth-explorer` | `/workspace/wt-p1-truth-explorer` | `792df0d` | `tryte-inspector.tsx`, `truth-table-explorer.tsx` (+ tests) |
| P1 — Aritmética y ondas | `agent/p1-arith-waveform` | `/workspace/wt-p1-arith-waveform` | `c3499ff` | `waveform.ts`, `multi-trit-arith.tsx`, `logical-waveform.tsx` (+ tests) |
| P1 — Landing y changelog | `agent/p1-landing-changelog` | `/workspace/wt-p1-landing-changelog` | `b7e0aa4` | Navbar, índice de laboratorios de la landing, sitemap, workspaces, changelog |
| P1 — Integración | `agent/p1-integration` | `/workspace/wt-p1-integration` | `d0aca7d` | 8 pestañas en `ternary-lab.tsx`, export de `waveform` (PR #19, `5beb5e5`) |
| Changelog — PRs #13–#16 y #19 | `agent/changelog-sync` | `/workspace/wt-changelog-sync` | `0cb7c90` | `CHANGELOG.md`, `src/data/changelog.ts`, `changelog.test.ts` (PR #20, `85657e4`) |
| `/simulator` — Ternary Lab | `agent/simulator-index-ternary` | `/workspace/wt-simulator-ternary` | `c3b9b42` | `HomeView.tsx`, `App.tsx`, `mathSearch.ts`, metadata, tests (PR #21, `afe62a8`) |
| P2 — Validador de grafos | `agent/p2-circuit-validation` | `/workspace/wt-p2-circuit-validation` | `04214aa` | `circuit-validator.ts` (+ test) |
| P2 — Motor secuencial | `agent/p2-sequential-engine` | `/workspace/wt-p2-sequential-engine` | `01181a9` | `sequential.ts` (+ test) |
| P2 — Integración | `agent/p2-integration` | `/workspace/wt-p2-integration` | `c12126c` | `sequential-workbench.tsx` (+ test), 9.ª pestaña (PR #22, `fafcea2`) |
| Rediseño visual `/ternary` | `agent/ternary-quantum-ui` | `/workspace/wt-ternary-quantum-ui` | `214e49f` | `workbench/*` (6 archivos), `ternary-lab.tsx`, `circuit-editor.tsx`, `sequential-workbench.tsx`, `trit-cell.tsx` (PR #23, `e6d8a88`) |
| Changelog — PRs #21–#23 | `agent/changelog-sync-p2` | `/workspace/wt-changelog-sync-p2` | `5c13f00` | `CHANGELOG.md`, `src/data/changelog.ts`, `changelog.test.ts` (PR #24, `8a3d02f`) |
| P3 — Métricas y baseline | `agent/p3-research-metrics` | `/workspace/wt-p3-research-metrics` | `6f421c5` | `research-metrics.ts` (+ test) |
| P3 — Experiment Manager | `agent/p3-experiment-manager` | `/workspace/wt-p3-experiment-manager` | `d755d4a` | `experiments.ts` (+ test) |
| P3 — Integración | `agent/p3-integration` | `/workspace/wt-p3-integration` | `3a98e59` | `research-workbench.tsx` (+ test), `modules.ts`, 10.ª pestaña (PR #25, `1656dbd`) |

## 8. Anatomía de un encargo

Los encargos a los agentes seguían una estructura común:

1. **Rol y ubicación:** especialidad, worktree y rama, con la base de `main`.
2. **Lectura permitida:** lista cerrada de documentos y código de referencia (solo lectura).
3. **Propiedad de archivos:** lista exacta de archivos que podía crear o modificar, y lista de archivos prohibidos.
4. **Entregables:** API, componentes, comportamiento esperado y casos de prueba.
5. **Restricciones:** sin `any`, `@ts-ignore`, `eslint-disable`, `.skip`/`.only`; sin duplicar matemática en la UI; sin afirmaciones físicas o cuánticas.
6. **Verificación propia:** comandos `pnpm typecheck`, `pnpm lint` y `vitest` sobre sus archivos.
7. **Cierre:** no hacer commit; entregar un resumen breve de archivos y resultados.
