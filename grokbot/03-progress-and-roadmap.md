# 03 — Avances y roadmap

Bitácora cronológica de lo planificado y entregado en `main` el 11 de diciembre de 2026. Todas las horas están en hora de Bogotá (UTC-5) y corresponden a la fecha de autor del commit de merge en `main`.

## 1. Resumen de PRs en `main`

| PR | Commit en `main` | Hora | Entrega |
|---|---|---|---|
| #16 | `9ceac56` | 17:44 | Thermal Lab P3: lanes A y C (worker del solver, endurecimiento numérico, rendimiento del canvas) |
| #17 | `078c7a0` | 17:54 | Ternary Lab abierto al público |
| #18 | `76ec76b` | 20:31 | Fase P0: contratos, endurecimiento del núcleo, Bug A/B |
| #19 | `5beb5e5` | 21:20 | Fase P1: exploradores, motor de ondas, índice de laboratorios de la landing y changelog |
| #20 | `85657e4` | 21:44 | Changelog: PRs #13, #14, #15, #16 y #19 |
| #21 | `afe62a8` | 22:01 | Ternary Lab en el indexador de laboratorios `/simulator` |
| #22 | `fafcea2` | 22:08 | Fase P2: workbench secuencial, validador de grafos y motor secuencial |
| #23 | `e6d8a88` | 22:24 | Rediseño de `/ternary` al estilo workbench científico de Quantum Lab |
| #24 | `8a3d02f` | 23:13 | Changelog: PRs #21, #22 y #23 |
| #25 | `1656dbd` | 23:25 | Fase P3: Research Workbench |
| #27 | `61e59d3` | 08:40 | Changelog sync PRs #25–#26 y formato markdown de grokbot |
| #28 | `1b6880b` | 08:41 | Atajos de teclado en `/ternary` y suite E2E de Playwright (7 pruebas) |
| #29 | `81cdfa0` | 08:41 | Fase P4 — Qutrit Lab independiente en `/qutrit` (motor C^3/C^9, workbench, ADR-008, sitemap e índice) |
| #30 | `5d1c2e9` | 16:02 | Changelog: PRs #27, #28 y #29 (2026-12-13) |
| #31 | `f8304dd` | 16:02 | Fase P4.1: medición proyectiva y persistencia (2026-12-13) |
| #32 | `b2c213b` | 03:38 | Fase P4.2: simulación con ruido y matrices de densidad (2026-12-19) |

## 2. Planificación previa

A partir del paquete de diseño entregado por Maximiliano (`axiom-agent-pack`) se generó `DOC-SYNTHESIS.md`, con el roadmap P0 → P3 y el orden de dependencias, y `REPO-AUDIT.md`, con la auditoría del código real. De ahí salieron los ADR-001..008 y la división de cada fase en carriles paralelos.

## 3. Apertura pública — PR #17 (`078c7a0`)

Se retiró la barrera de acceso limitado (`src/lib/ternary-access/guard.ts`, `use-ternary-access.ts`) y `/ternary` quedó accesible públicamente.

## 4. Fase P0 — Arquitectura y endurecimiento (PR #18, `76ec76b`)

**Plan:** fijar contratos de dominio y corregir los defectos detectados en la auditoría antes de construir funcionalidades nuevas.

**Carriles:**

- `agent/p0-contracts-adrs` (`487a3b7`): `docs/ternary/ADR-P0.md` con ADR-001..008 y contratos puros en `src/lib/ternary/contracts/` (`types.ts`, `policies.ts`, `serialization.ts`, `index.ts`, `contracts.test.ts`).
- `agent/p0-core-hardening-qa` (`c42aa9c`): corrección de dominio de `COMPARE`, validación de entradas en `neg()` y `convert.ts`, y suite exhaustiva `exhaustive-p0.test.ts`.
- `agent/p0-integration` (`9e157a0`): unión de ambos carriles, barrel de contratos, guarda de cambio de sistema (Bug B) en `persist.ts` y la UI de `COMPARE` siguiendo el sistema activo (Bug A) en `circuit-editor.tsx`.

## 5. Fase P1 — Exploradores (PR #19, `5beb5e5`)

**Plan:** ampliar `/ternary` con herramientas de inspección, tablas, aritmética multi-trit y ondas lógicas, y ajustar la navegación de la landing.

**Carriles:**

- `agent/p1-trit-truth-explorer` (`792df0d`): `TryteInspector` y `TruthTableExplorer`.
- `agent/p1-arith-waveform` (`c3499ff`): motor `waveform.ts`, `MultiTritArith` y `LogicalWaveform`.
- `agent/p1-landing-changelog` (`b7e0aa4`): Ternary Lab retirado del navbar superior de la landing y agregado al índice de laboratorios (`landingLabIndex`), entrada en `sitemap.ts` y entrada de changelog para la apertura pública y P0.
- `agent/p1-integration` (`d0aca7d`): barra responsiva de 8 pestañas en `/ternary` (Converter, Tryte, Gates, Truth Table, Arithmetic, Multi-Trit, Circuits, Waveform).

Petición atendida durante la fase: quitar Ternary Lab de la parte superior de la landing y ponerlo en el indexador de laboratorios.

## 6. Changelog al día — PR #20 (`85657e4`)

A petición de Maximiliano ("agrega todos los cambios dados en github al changelog"), la rama `agent/changelog-sync` agregó en español e inglés los PRs #13, #14, #15, #16 y #19, manteniendo `CHANGELOG.md` y `src/data/changelog.ts` sincronizados.

## 7. Ternary Lab en `/simulator` — PR #21 (`afe62a8`)

Maximiliano señaló que el indexador `https://axiom-simulator.vercel.app/simulator` no daba acceso al Ternary Lab. La rama `agent/simulator-index-ternary` agregó:

- una tarjeta de Ternary Lab en la grilla "All workspaces";
- una entrada de búsqueda de tipo lab (ternary, trit, tryte, ternario);
- el enlace "Ternary Lab ↗" en la barra de navegación de workspaces;
- metadata de `/simulator` que menciona el Ternary Lab.

Se mantuvo `workspaceMetadata` fijado a los 13 workspaces con ruta propia.

## 8. Fase P2 — Circuitos secuenciales (PR #22, `fafcea2`)

**Carriles:**

- `agent/p2-circuit-validation` (`04214aa`): `circuit-validator.ts` con `validateCircuitGraph` (IDs, referencias, límites de puertos, drivers duplicados, entradas flotantes, clausura de dominio y detección de ciclos con `cyclePath` exacto), `evaluateReferenceCombinational` y `verifyCircuitAgainstTruthTable` (verificación exhaustiva `3^n`).
- `agent/p2-sequential-engine` (`01181a9`): `sequential.ts` con reloj, `TRIT_REG`, `TRYTE_REG`, `TRIT_MEM`, API determinista step / run / reset, trazas, `validateSequential` y `SEQUENTIAL_PRESETS`.
- `agent/p2-integration` (`c12126c`): exportaciones en el barrel, `SequentialWorkbench` y 9.ª pestaña Sequential con controles Step / Run / Reset, estado de registros y memoria, trazas y verificación `3^n`.

## 9. Rediseño visual de `/ternary` — PR #23 (`e6d8a88`)

Maximiliano pidió una UI parecida a la del simulador de circuitos cuánticos (Quantum Lab). La rama `agent/ternary-quantum-ui` tomó como referencia `src/simulator/components/quantum/` y entregó:

- shell de workbench con encabezado, enlace de regreso a `/simulator`, selector Balanced / Unbalanced y pill de estado;
- `TernaryMetricsBar` (sistema activo, alfabeto, `3^6 = 729`, módulo activo, distintivo de lógica clásica);
- navegación agrupada: *Circuits & Execution*, *Logic & Tables*, *Representation & Arithmetic* (y luego *Research & Reproducibility*);
- panel lateral contextual con leyenda de trits y alcance clásico;
- chips de compuertas, badges de trits y trazas monoespaciadas.

Se conservó toda la semántica de lógica ternaria clásica, sin terminología cuántica.

## 10. Changelog al día — PR #24 (`8a3d02f`)

La rama `agent/changelog-sync-p2` agregó los PRs #21, #22 y #23. Al verificar GitHub no quedaba ningún PR abierto pendiente hasta el #23.

## 11. Fase P3 — Research Workbench (PR #25, `1656dbd`)

**Carriles:**

- `agent/p3-research-metrics` (`6f421c5`): `research-metrics.ts` con `computeCircuitMetrics` (compuertas, profundidad, fan-out), `computeSwitchingActivity`, `computeConversionCost` y `compareWithBinaryBaseline` con supuestos explícitos.
- `agent/p3-experiment-manager` (`d755d4a`): `experiments.ts` con generador por semilla (`mulberry32`), configuración versionada, barridos parametrizados, serialización estricta, digest canónico, `verifyReproducibility` y 5 presets.
- `agent/p3-integration` (`3a98e59`): `ResearchWorkbench` y 10.ª pestaña `Research` en el grupo *Research & Reproducibility*, con selector de presets, semilla editable, verificación de reproducibilidad, exportación JSON y comparador binario de 1 a 8 trits.

Con esto quedó **completo el roadmap P0 → P3**.

## 12. Crecimiento de la suite

En `main` @ `1656dbd`, `pnpm test` reporta **182 archivos de prueba y 2,355 tests en verde**; typecheck, lint y build también pasan. Cada fase agregó sus propios archivos de prueba (por ejemplo `exhaustive-p0.test.ts` en P0, `waveform.test.ts` en P1, `circuit-validator.test.ts` y `sequential.test.ts` en P2, `research-metrics.test.ts` y `experiments.test.ts` en P3).

## 13. Estado actual y próximos pasos

- `main` ha avanzado hasta `b2c213b` (PR #32). **Fases P4.1 y P4.2 completadas y entregadas**: medición proyectiva con colapso (`f8304dd`, PR #31) y simulación con ruido/matrices de densidad (`b2c213b`, PR #32). La sincronización del changelog para #31–#32 se realizó en la rama `agent/changelog-sync-p4-1-2`.
- **Próximas etapas (Roadmap post-P4):**
  - P4.1: Qutrit measurement + persistence — entregado en `f8304dd` (PR #31).
  - P4.2: Investigación de ruido y matriz de densidad (`noise/density research` + Research tab workbench, canales de ruido, pureza, fidelidad, gráfico SVG y exportación JSON) — entregado en `b2c213b` (PR #32).
  - Futuro diferido según ADR-008: CPU ternaria (`VirtualCPU`), IA ternaria (`TernaryML`) y modelos físicos experimentales (`PhysicalModels`, bloqueados por mediciones físicas reales).
