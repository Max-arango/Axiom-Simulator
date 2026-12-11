# QA Report — TASK-003 / ITER-1 — P0-02 / FINDING-002 (thermal, estado restaurado)

**Fecha:** 2026-12-07 · **Agente:** qa · **Repositorio:** ../Axiom-Simulator-thermal
**Alcance:** Solo lectura/ejecución no destructiva. Única escritura: este reporte (scratch en /tmp/opencode).
**Contexto:** QA anterior evaluó una función local obsoleta y fue rechazada. Esta iteración audita el estado ACTUAL.

## Veredicto: PASSED_WITH_WARNINGS (severity LOW — ambos warnings preexistentes, fuera del alcance P0-02)

## 1. Integración (punto de rechazo anterior)
- `ThermalWorkspace.tsx:8` → `import { computeDerivedFields } from "@/simulator/mathlab/pde/derivedFields";` sin extensión. ✓
- Función local obsoleta eliminada: HEAD tenía `function computeDerivedFields(` en línea 52 (75 líneas, hunk `@@ -52,75 +66,0 @@`); archivo actual: 0 ocurrencias; grep en todo `src/` fuera de `mathlab/pde/derivedFields.ts`: NONE. ✓
- Sin barrel/re-exports: `find src/simulator/mathlab/pde -name "index.*"` → vacío; `derivedFields` solo importado por su test y ThermalWorkspace.tsx. ✓

## 2. Contrato de forma
`DerivedFieldsResult` = exactamente `gradX, gradY, gradMag, laplacian, heatFluxX, heatFluxY` (verificación independiente A1: claves exactas; A2: todas nx×ny). El componente calcula `heatFluxMag` localmente; la librería no expone campos extra. ✓

## 3. Verificación numérica independiente (28/28 PASS — ejecuta el módulo REAL vía Node 26 type-stripping, aritmética de stencils recalculada de forma independiente)
- A1/A2/A3: forma exacta 6 campos, salidas nx×ny, entradas no mutadas.
- B1–B6 (u=x³+y³, grid 6×5): gradX/gradY == stencils documentados en TODOS los bordes; laplacian == d2x+d2y; **laplacian = 6x+6y EXACTO en todos los puntos incluidos bordes/esquinas** (la fórmula unilateral 4 puntos (2u0−5u1+4u2−u3)/h² es exacta para cúbicos — chequeo más fuerte que el cuadrático de la suite); gradMag == hypot; heatFlux == −grad punto a punto (k=1).
- C1–C3: eje con n=2 → gradiente unilateral primer orden (u1−u0)/h, laplacian NaN (ambos ejes).
- D1–D2: eje con n=3 → d2 = (u0−2u1+u2)/h² en todo el eje (esquema documentado), bordes de 1ª derivada unilaterales 2º orden.
- E1–E2: tolerancia de uniformidad = 1e-12·max(|h|,1): perturbación 0.9·tol aceptada, 5·tol rechazada con InvalidInputError.
- F1–F12: matriz inválida (nx=1, ny=1, vacío, filas dentadas, mismatch xGrid/yGrid, dx=0, dx=∞, temp NaN/∞, NaN en xGrid, yGrid no uniforme) → todos `InvalidInputError`.
- Laplacian NaN: implementado con flag explícito `lapNaN = nx===2 || ny===2` (línea 209), NO como `(NaN)+d2`. ✓

## 4. Ejecución (salida real)
- `vitest run` (4 archivos): **70/70 PASS** — derivedFields 31 (25 its estáticos + 2 en bucle ×3 tamaños), ThermalWorkspace 9, heat1d 11, heat2d 19. Los tests usan soluciones manufacturadas analíticas (lineal/cuadrática/xy), no tautologías; la verificación independiente los cross-confirma y añade casos cúbicos y de frontera de tolerancia.
- `tsc --noEmit`: exit 1, **1262 errores preexistentes repo-wide** (931×TS5097 por importaciones con extensión `.ts` en ~300 archivos + TS2737/TS2345/TS2307; tsconfig sin `allowImportingTsExtensions`). Archivos tocados: `derivedFields.ts` 0, `derivedFields.test.ts` 0, `ThermalWorkspace.test.ts` 0; `ThermalWorkspace.tsx` 4×TS5097 en líneas de import 2/3/5/7 — **byte-idénticas a HEAD** (el único cambio de imports es la INSERCIÓN de la línea 8, que no genera error) → **0 errores nuevos**.
- `eslint` (4 archivos): 1 error `react-hooks/set-state-in-effect` en ThermalWorkspace.tsx:273 (`setProbeData(null)`) — mismo patrón presente en HEAD:323 → preexistente. 0 problemas en los otros 3 archivos.
- `git diff --check`: limpio (exit 0).

## Findings (preexistentes, FUERA del alcance P0-02; no se marcan RESOLVED)
- **qa-thermal-p02-1** (LOW): 4×TS5097 preexistentes en imports de ThermalWorkspace.tsx (líneas 2,3,5,7). Parte del baseline repo-wide (931 TS5097). Ruta sugerida: tarea de tsconfig/baseline, no P0-02.
- **qa-thermal-p02-2** (LOW): `react-hooks/set-state-in-effect` preexistente en ThermalWorkspace.tsx:273. Idéntico en HEAD. Ruta sugerida: refactor del effect de probe, no P0-02.

## Conclusión P0-02 / FINDING-002
El contrato matemático de `computeDerivedFields` (validación, stencils de 1ª/2ª derivada por régimen de n, laplacian NaN solo con eje de 2 puntos, q=−k∇T con k=1, gradMag consistente) está implementado conforme a la especificación, demostrado con la suite (70/70) y con verificación numérica independiente (28/28) sobre el módulo real. La causa del rechazo anterior (evaluar la función local obsoleta) está resuelta: la función local ya no existe y el workspace consume el módulo canónico.

## E2E / Browser
Pertenece a P0-07, bloqueado. No instalado, no ejecutado (respetando el alcance).
