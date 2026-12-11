# FINDING-010 — isHomeomorphism sin prevalidación integral

- **id:** FINDING-010
- **severity:** reconstruida — prioridad del P0 asociado (P0-04): Máxima
- **status:** RESOLVED
- **área:** Topology Lab — motor de espacios finitos
- **signature:** `topo-homeomorphism-prevalidation`
- **origen:** Auditoría estática QA Topology, TASK-002 (2026-12-06; defecto histórico 4)

## Descripción
`isHomeomorphism` presupone espacios y mapa bien formados. Corrección (P0-04): antes de evaluar, validar que X e Y son topologías y que `FMap` asigna exactamente los elementos de X a elementos de Y (dominio, codomínio, cobertura), con resultados explicativos en lugar de excepciones genéricas.

## Método de verificación
Adversariales: mapa incompleto; mapa que devuelve elemento fuera de Y; no inyectivo; no sobreyectivo; continuidad en dirección correcta e inversa; homeomorfismo y no-homeomorfismo sobre espacios finitos conocidos.

## Historial
- 2026-12-06: abierto por auditoría estática.
- 2026-12-07 (TASK-003): **RESOLVED** dentro de P0-04 (105 tests REPORTED).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
