# FINDING-016 — Interfaz limitada y sobreafirmaciones en TopoView

- **id:** FINDING-016
- **severity:** reconstruida — prioridad del P0 asociado (P0-06): Alta
- **status:** FIXED — QA ITER-2 PASSED_WITH_WARNINGS; browser E2E pendiente
- **área:** Topology Lab — producto y comunicación matemática
- **signature:** `topo-ui-limited-overclaiming`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 10)

## Descripción
La interfaz solo presentaba la tabla de invariantes de la superficie fuente aunque se calculaban ambas, y usaba frases que podían sobreinterpretar el resultado como prueba de deformación continua. Corrección (P0-06): invariantes de fuente y destino, hipótesis de clasificación y validez visibles; `verdict.reason` mostrado; textos condicionados al teorema; separación Geometric/Abstract; integración mínima de `finiteSpace.ts` (FiniteSpacePanel).

## Método de verificación
QA independiente sobre los 6 criterios del reporte P0-06 (veredicto por invariants, morph condicionado con disclaimer, tabs/paneles, parser/entradas, panel de continuidad/homeomorfismo, tests que importan producción).

## Historial
- 2026-12-06: abierto por auditoría estática. Corrección del Orchestrator: `TopoView:59` ya advertía que la animación no es prueba; otras frases seguían sobreafirmando.
- 2026-12-07 (TASK-003): implementado en P0-06 — Builder reportó 156 tests (REPORTED); `TopoView.tsx` modificado (+313/−) y `FiniteSpacePanel.tsx/.test.ts` nuevos en disco (verificado). **QA 2026-12-07: PASSED_WITH_WARNINGS, 75/75 tests en `src/simulator/components/topo` + `src/simulator/topo`** (reportes en disco). Warning documental de QA (findings inexistentes en raíz) resuelto por esta reconstrucción.
- 2026-12-08 (TASK-003 iter 2): retest QA PASSED_WITH_WARNINGS — 156/156 tests, tsc sin errores nuevos y ESLint limpio. Browser E2E sigue bloqueado; FINDING-016 queda FIXED pendiente de E2E.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck (QA P0-06 advertía su ausencia).
