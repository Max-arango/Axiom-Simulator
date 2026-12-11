# FINDING-007 — Caché de classifySurface sin resolución en la clave

- **id:** FINDING-007
- **severity:** reconstruida — prioridad del P0 asociado (P0-05): Máxima
- **status:** RESOLVED
- **área:** Topology Lab — motor geométrico
- **signature:** `topo-classify-surface-cache-key`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 1)

## Descripción
`classifySurface(id, res = 40)` cachea solo por `id`, sin incluir `res`. Consultar la misma superficie con distintas resoluciones puede devolver un resultado calculado con una resolución anterior. Corrección requerida (P0-05): incluir `res` y cualquier parámetro que afecte mesh/invariantes en la clave, o eliminar la caché hasta tener una clave correcta.

## Método de verificación
`classifySurface(id, resA)` y `classifySurface(id, resB)` en ambas órdenes deben devolver las métricas esperadas para cada resolución.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-07: P0-05 cerrado como RESOLVED engine por el Orchestrator (139 tests REPORTED), pero el estado de findings mantiene F007 OPEN: no consta evidencia en disco del fix de la clave de caché. Verificar en `src/simulator/topo/topology.ts` antes de cerrar.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fs