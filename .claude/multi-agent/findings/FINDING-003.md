# FINDING-003 — Capas de visualización desactivadas por onBlur

- **id:** FINDING-003
- **severity:** HIGH (P0-C; prioridad del plan P0-03: Alta)
- **status:** FIXED
- **área:** Thermal Lab — operabilidad de UI
- **signature:** `thermal-toolbar-onblur-layers`
- **origen:** Auditoría estática QA Thermal, TASK-002 (2026-12-06)

## Descripción
En `ThermalToolbar`, los botones de gradiente y flujo activan la capa con `onClick` y la desactivan con `onBlur`: el estado de visualización depende de perder el foco del botón. Requerido (P0-03): estado explícito y persistente de `visualizationMode` (`temperature` | `gradient` | `heatFlux`) o controles booleanos bien definidos, mutuamente excluyentes, operables con ratón y teclado.

## Método de verificación
La capa seleccionada permanece activa al perder foco; alternar gradiente↔flujo produce una capa estable; sin errores de consola.

## Historial
- 2026-12-06: abierto por auditoría estática (P0-C).
- 2026-12-07: pendiente de P0-03 (no iniciado).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
- 2026-12-08 (TASK-003 iter 2): visualizationMode persistente, aria-pressed y sin onBlur. QA PASSED; browser E2E pendiente, queda FIXED.
