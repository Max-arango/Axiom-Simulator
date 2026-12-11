# FINDING-002 — Derivadas de borde falsificadas a cero

- **id:** FINDING-002
- **severity:** CRITICAL (P0-B; prioridad del plan P0-02: Máxima)
- **status:** RESOLVED — QA P0-02 PASSED_WITH_WARNINGS (70/70 + 28 checks numéricos)
- **área:** Thermal Lab — corrección matemática
- **signature:** `thermal-derived-fields-boundary-zeros`
- **origen:** Auditoría estática QA Thermal, TASK-002 (2026-12-06)

## Descripción
`computeDerivedFields` asigna `gradX = gradY = gradMag = laplacian = heatFluxX = heatFluxY = 0` en todos los puntos del borde. Con fronteras Dirichlet constantes no nulas o funcionales (soportadas por `heat2d`), eso no representa el campo real. Diseño requerido (P0-02): diferencias centrales en interior; **estéciles unilaterales** en los cuatro bordes (p. ej. izquierda: `(-3u0+4u1-u2)/(2dx)`; derecha: `(3uN-4uN-1+uN-2)/(2dx)`); Laplaciano de borde con stencil unilateral o marcado no disponible — nunca cero por defecto; `q = -k∇T` con k=1 declarado como simplificación; rechazo/report de NaN/Infinity; nota de método y orden de error.

## Método de verificación
Pruebas analíticas no tautológicas: lineal `T=a·x+b·y+c` ⇒ gradiente `(a,b)` también en bordes; cuadrático `x²+y²` ⇒ Laplaciano ≈ 4 donde hay stencil válido; constante ⇒ cero; fronteras funcionales coherentes con el campo prescrito; grilla uniforme confirmada vía `buildGrid`.

## Historial
- 2026-12-06: abierto por auditoría estática (P0-B).
- 2026-12-07 (TASK-003): Builder implementó extracción a `mathlab/pde/derivedFields.ts` (70 tests observados por Orq, REPORTED). **QA independiente FAILED** — reporte en disco `.claude/multi-agent/reports/qa/TASK-003-ITER-1-THERMAL-P0-02.md`: los bordes siguen a cero incondicionalmente (`ThermalWorkspace.tsx:52-125`); hallazgo `FINDING-qa-thermal-p02-1` exige estéciles unilaterales y 5 familias de tests adicionales.
- 2026-12-08 (TASK-003): reasignación GLM corrigió gradiente/Laplaciano en todos los bordes y la validación. QA independiente PASSED_WITH_WARNINGS: 70/70 tests + 28 verificaciones cúbicas, TypeScript sin errores nuevos y ESLint solo preexistente. FINDING-002 queda RESOLVED.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
