# FINDING-012 — Tolerancia geométrica de fusión de vértices

- **id:** FINDING-012
- **severity:** reconstruida — prioridad del P0 asociado (P0-05): Máxima
- **status:** RESOLVED
- **área:** Topology Lab — construcción de mallas
- **signature:** `topo-vertex-merge-tolerance`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 6)

## Descripción
La fusión de vértices por cuantización puede unir puntos distintos o dejar de unir puntos próximos que caen en celdas de cuantización diferentes. Corrección (P0-05): documentar y probar el criterio de tolerancia; no declararlo prueba exacta de topología de cualquier malla.

## Método de verificación
Casos adversariales de casi-coincidencia y de puntos distintos próximos; documentación del criterio en el módulo.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-07 (TASK-003): **RESOLVED** como parte de P0-05 engine (139 tests REPORTED).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
