# FINDING-015 — Fallback WebGL con buffer de índices incompatible

- **id:** FINDING-015
- **severity:** reconstruida — prioridad del P0 asociado (P0-08): Alta
- **status:** FIXED — QA P0-08 PASSED_WITH_WARNINGS; WebGL real pendiente
- **área:** Topology Lab — compatibilidad gráfica
- **signature:** `topo-webgl-index-buffer-fallback`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 9)

## Descripción
Existe fallback a `UNSIGNED_SHORT` cuando no se encuentra `OES_element_index_uint`, pero el buffer de índices sigue construido como `Uint32Array`: render corrupto en GPUs sin la extensión. Corrección (P0-08): convertir a `Uint16Array` cuando proceda — comprobando **`maxIndex` de los índices, no su cantidad** (corrección del Orchestrator) — o fallar de forma explícita.

## Método de verificación
Test unitario de la función de selección del tipo de índice; escenario sin la extensión vía mock/entorno controlado; E2E sin errores WebGL.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-08 (TASK-003): selectIndexBuffer y draw usan el mismo tipo, maxIndex por valor, 65536 falla antes de draw. QA retry PASSED_WITH_WARNINGS: 176/176. WebGL real pendiente; queda FIXED.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
