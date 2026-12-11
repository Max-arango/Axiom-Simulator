# FINDING-001 — Callback del probe fuera de ámbito en ThermalCanvas

- **id:** FINDING-001
- **severity:** CRITICAL (P0-A; prioridad del plan P0-01: Máxima)
- **status:** FIXED — E2E verificado 2026-12-11
- **área:** Thermal Lab — integración UI→motor
- **signature:** `thermal-probe-callback-out-of-scope`
- **origen:** Auditoría estática QA Thermal, TASK-002 (2026-12-06)

## Descripción
`handleCanvasClick` se declara dentro de `ThermalWorkspace`, pero el `<canvas>` de `ThermalCanvas` (componente separado) usa `onClick={handleCanvasClick}` sin recibirlo como prop: referencia no resuelta que puede impedir la compilación de tipos y rompe el probe en ejecución. Corrección: prop tipada `onCanvasClick` de workspace a canvas, mapeo correcto CSS↔canvas↔grilla↔físicas, índice temporal clamped al frame visible, y manejo de canvas de tamaño cero / sin resultado / índice inválido.

## Método de verificación
Prueba que falla si se elimina la conexión callback→canvas; clic en punto interior muestra coordenada/temperatura del frame correcto; verificación de navegador real (E2E, pendiente — Playwright/browser ausentes).

## Historial
- 2026-12-06: abierto por auditoría estática (P0-A). Corrección del Orchestrator: el callback queda fuera de ámbito; no es que "falte pasar la prop" en una llamada existente.
- 2026-12-07 (TASK-003): P0-01 IMPLEMENTED/PARTIAL en worktree `fix/thermal-p0` (cambios sin commitear verificados en disco); QA PASSED_WITH_WARNINGS (REPORTED; reporte original perdido en fsck).
- 2026-12-11 (ITER-2): Playwright en Chromium clica el canvas y lee Temperature/Gradient/Heat flux finitos (uniform 1.0000, hot-center 0.3959, borde 0.0014). E2E cerrado.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck; contenido desde fuentes supervivientes (planes/, handoffs TASK-002, estado Orchestrator).
