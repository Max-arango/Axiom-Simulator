# FINDING-004 — Deficiencia secundaria de UI Thermal (mapeo exacto perdido)

- **id:** FINDING-004
- **severity:** POR CONFIRMAR (severidad original perdida en fsck)
- **status:** FIXED
- **área:** Thermal Lab — UI secundaria (grupo P0-C+)
- **signature:** `thermal-ui-secondary-unremapped-1`
- **origen:** Auditoría estática QA Thermal, TASK-002 (2026-12-06)

## Descripción
Deficiencia secundaria de UI Thermal registrada junto a F003 por la auditoría original. Las candidatas supervivientes en las fuentes (planes y handoffs) son: (a) preset seleccionado visualmente desincronizado de los parámetros tras un reset; (b) leyenda de color con inversión estática de min/max respecto al mapeo de píxeles; (c) controles numéricos que no rechazan valores vacíos/no finitos. **La asignación exacta número→defecto (F004/F005/F006) se perdió con el fsck y no se reconstruye por invención.**

## Método de verificación
Revisión de `ThermalWorkspace.tsx` durante P0-03 contra las tres candidatas; pruebas de reset, leyenda y entradas numéricas inválidas.

## Historial
- 2026-12-06: abierto por auditoría estática (uno de los hallazgos 004–006).
- 2026-12-07: OPEN según estado del Orchestrator; se resolverá en P0-03.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck; si el lector conserva el texto original, restablecerlo en lugar de esta reconstrucción.
- 2026-12-08 (TASK-003 iter 2): initialPreset elevado y Reset All sincronizado; selector aplica simParams.initial. QA PASSED; queda FIXED pendiente E2E.
