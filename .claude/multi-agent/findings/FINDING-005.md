# FINDING-005 — Orientación Y del canvas (contrato/convención)

- **id:** FINDING-005
- **severity:** LOW (evidencia: corrección documentada del Orchestrator en TASK-002)
- **status:** FIXED
- **área:** Thermal Lab — sistema de coordenadas
- **signature:** `thermal-canvas-y-orientation`
- **origen:** Auditoría estática QA Thermal, TASK-002 (2026-12-06)

## Descripción
El mapa usa `j * cellHeight` para el eje Y: la convención visual (Y cartesiana creciente hacia arriba vs hacia abajo) debe definirse explícitamente y ser coherente entre render y probe. El Orchestrator la clasificó como **LOW — contrato/convención**, no bug dinámico confirmado. El mapa exacto F004/F005/F006 se perdió con el fsck; este archivo documenta el defecto de orientación por tener severidad confirmada en fuentes supervivientes.

## Método de verificación
Definir una sola transformación física↔canvas reutilizada por dibujo y probe (P0-03); puntos físicos conocidos mapean a píxeles/índices esperados.

## Historial
- 2026-12-06: abierto por auditoría estática; clasificación LOW por corrección del Orchestrator.
- 2026-12-07: OPEN; pendiente de P0-03.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
- 2026-12-08 (TASK-003 iter 2): temperatureColor compartida y leyenda globalMax arriba/globalMin abajo con comentarios correctos. QA PASSED; queda FIXED.
