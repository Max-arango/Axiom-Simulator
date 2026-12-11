# FINDING-009 — Colisión de identidad String(point)

- **id:** FINDING-009
- **severity:** reconstruida — prioridad del P0 asociado (P0-04): Máxima
- **status:** RESOLVED
- **área:** Topology Lab — motor de espacios finitos
- **signature:** `topo-subset-key-identity-collision`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 3)

## Descripción
`subsetKey` y los mapas usaban `String(point)`: el número `1` y el texto `"1"` colisionan como claves. Corrección (P0-04, primera dependencia): identidad de puntos tipada/canónica sin colisiones entre string y number.

## Método de verificación
Adversarial: `1` y `"1"` se distinguen si ambos están permitidos como puntos.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-07 (TASK-003): **RESOLVED** dentro de P0-04 (105 tests REPORTED).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
