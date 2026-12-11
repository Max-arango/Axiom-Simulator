# FINDING-011 — Invariantes de malla incompletos (manifoldness/link)

- **id:** FINDING-011
- **severity:** reconstruida — prioridad del P0 asociado (P0-05): Máxima
- **status:** RESOLVED
- **área:** Topology Lab — invariantes geométricos
- **signature:** `topo-mesh-invariants-manifold-link`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 5)

## Descripción
Contar dos caras por arista no basta para demostrar que cada vecindad de vértice es localmente un disco. Corrección (P0-05): detectar índices inválidos, triángulos degenerados, aristas con multiplicidad inválida y componentes desconectados; condición de manifold local por link de vértice; orientabilidad con asignación coherente explícita o documentación precisa de lo comprobado. Nota de reconciliación del Orchestrator: el conteo de aristas ya rechazaba aristas abiertas y >2 caras; lo faltante era link/validez y degeneradas.

## Método de verificación
Adversariales: arista abierta; arista compartida por 3 caras; bow-tie vertex/link no-manifold; caras degeneradas; unión disjunta de superficies; malla no orientable u orientación contradictoria; esfera/toro con invariantes conocidos.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-07 (TASK-003): **RESOLVED engine** en P0-05 (139 tests REPORTED). `src/simulator/topo/invariants.ts` modificado en disco (verificado 2026-12-07, sin commitear).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
