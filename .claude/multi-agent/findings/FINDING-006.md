# FINDING-006 — Deficiencia secundaria de UI Thermal (mapeo exacto perdido)

- **id:** FINDING-006
- **severity:** POR CONFIRMAR (severidad original perdida en fsck)
- **status:** FIXED
- **área:** Thermal Lab — UI secundaria (grupo P0-C+)
- **signature:** `thermal-ui-secondary-unremapped-2`
- **origen:** Auditoría estática QA Thermal, TASK-002 (2026-12-06)

## Descripción
Segunda deficiencia secundaria de UI Thermal del grupo F004–F006. Candidatas supervivientes restantes tras F005: preset desincronizado tras reset, leyenda con inversión estática de min/max, controles numéricos sin rechazo de valores vacíos/no finitos, probe referido a frame distinto del renderizado. **La asignación exacta se perdió con el fsck y no se reconstruye por invención.**

## Método de verificación
Revisión de `ThermalWorkspace.tsx` durante P0-03; pruebas de reset, leyenda, entradas numéricas y consistencia probe/frame.

## Historial
- 2026-12-06: abierto por auditoría estática (uno de los hallazgos 004–006).
- 2026-12-08 (TASK-003 iter 2): indexToCanvasPoint=index/(gridSize-1) en ejes/vectores y comentario Y-down corregido. QA PASSED; queda FIXED pendiente E2E.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
