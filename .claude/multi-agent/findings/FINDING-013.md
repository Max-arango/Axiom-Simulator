# FINDING-013 — Morph visual presentado como prueba (engine + UI)

- **id:** FINDING-013
- **severity:** reconstruida — prioridad del P0 asociado (P0-05/P0-06): Máxima/Alta
- **status:** FIXED_ENGINE — pendiente UI/retest formal
- **área:** Topology Lab — comunicación matemática (motor + interfaz)
- **signature:** `topo-morph-not-a-proof`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 7)

## Descripción
Dos caras del mismo defecto (división hecha en la reconciliación de TASK-002):
- **Engine:** mallas no clasificables se convertían en `homeomorphic: false`, como si fuera demostración de no-homeomorfismo. Corregido en P0-05: estados `unclassified`/error explicado; el clasificador solo aplica el teorema con cerradura, conexidad, 2-manifoldness y orientabilidad verificadas.
- **UI:** frases que sobreafirman isotopía/homeomorfismo. `TopoView:59` ya advertía que la animación no es prueba; el resto de textos debía alinearse (P0-06).

## Método de verificación
Malla sin hipótesis ⇒ "no clasificable" (nunca veredicto categórico); revisión de textos de UI; QA P0-06 confirma que `homeomorphic:null/cannot_classify/invalid_input` nunca se muestra como `not_homeomorphic` y que el morph se habilita solo con status homeomorphic + mismo dominio, con disclaimer explícito.

## Historial
- 2026-12-06: abierto por auditoría estática; división engine/UI por el Orchestrator.
- 2026-12-07 (TASK-003): engine corregido en P0-05 (RESOLVED engine, 139 tests REPORTED). UI abordada en P0-06: QA 2026-12-07 PASSED_WITH_WARNINGS (reportes en disco). Pendiente: cierre formal del Orchestrator y retest documental del hallazgo.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck (QA P0-06 advertía su ausencia).
