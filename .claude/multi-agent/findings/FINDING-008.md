# FINDING-008 — Validación integral de FiniteSpace incompleta

- **id:** FINDING-008
- **severity:** reconstruida — prioridad del P0 asociado (P0-04): Máxima
- **status:** RESOLVED
- **área:** Topology Lab — motor de espacios finitos
- **signature:** `topo-finite-space-validation`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 2)

## Descripción
`isTopology` verifica ∅, X y cierre bajo uniones/intersecciones por pares, pero no valida integralmente que los puntos sean únicos ni que cada abierto sea subconjunto de `points` (⊆ P(X)). Corrección (P0-04): validar identidad/unicidad de puntos, pertenencia de abiertos a X y luego cierre; en espacio finito, probar pares basta para el cierre finito, pero la validación de dominio va primero.

## Método de verificación
Adversariales: punto duplicado; abierto con punto fuera de X; topología sin ∅; sin X; sin cierre por intersección; sin cierre por unión.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-07 (TASK-003): implementado en P0-04 (dependencia 009→008→010). **RESOLVED** — 105 tests observados por Orq (REPORTED). `src/simulator/topo/core/finiteSpace.ts` modificado en disco (verificado 2026-12-07, sin commitear).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
