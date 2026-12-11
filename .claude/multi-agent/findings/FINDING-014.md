# FINDING-014 — Picking de malla sin validación robusta

- **id:** FINDING-014
- **severity:** reconstruida — prioridad del P0 asociado (P0-08): Alta
- **status:** FIXED — E2E WebGL verificado 2026-12-11
- **área:** Topology Lab — interacción WebGL
- **signature:** `topo-mesh-picking-threshold`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 8)

## Descripción
El picking escoge el vértice proyectado más cercano al cursor, sin validación robusta de distancia/visibilidad: un clic en el espacio vacío puede modificar un vértice lejano. Corrección (P0-08): threshold de distancia y picking con profundidad.

## Método de verificación
Clic fuera de la superficie no modifica ningún punto; E2E del flujo 7 del plan (hacer clic fuera y confirmar).

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-08 (TASK-003): picking con threshold+clipZ, desempate z/distancia/menor índice. QA retry PASSED_WITH_WARNINGS: 176/176 y ESLint limpio. Browser WebGL pendiente; queda FIXED.
- 2026-12-11 (ITER-2): Chromium + SwiftShader (`ANGLE ... SwiftShader Device (Subzero)`). En modo deform, un clic en la malla selecciona el vértice 684 y un clic en la esquina devuelve miss. El readout "Pick: vertex N" / "Pick: no vertex" es la observación de ese E2E.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
