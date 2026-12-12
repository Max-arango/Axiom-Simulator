# 04 — Arquitectura y decisiones

Fuente principal: `docs/ternary/ADR-P0.md` (fecha 2026-12-11, base `main` @ `078c7a0`, todos los ADR en estado *Accepted*), complementada con el código en `src/lib/ternary/*` y `src/components/ternary/*`.

## 1. ADR-001 a ADR-008

### ADR-001 — Sistemas de trits canónicos
- Balanceado {-1, 0, +1} y no balanceado {0, 1, 2}; vectores *little-endian* (trits[0] = 3^0).
- Cada valor lleva su `TritSystem`; la conversión entre sistemas es explícita (`convert.ts`) y nunca implícita.
- **Bug A:** en circuitos no balanceados, `COMPARE` devolvía un trit balanceado; un `NOT` posterior producía 3, fuera de {0, 1, 2}. **Solución en P0:** `uCOMPARE` devuelve `sign(a-b)+1` (0, 1, 2) y `bCOMPARE` conserva `sign(a-b)`; además, el motor de circuitos verifica la clausura de dominio.
- **Bug B:** cambiar un circuito entre balanceado y no balanceado alteraba en silencio la semántica de `SUM`/`CARRY`, porque `retargetCircuit` solo conjugaba las entradas. **Solución en P0:** guarda de cambio de sistema; `persist.ts` lanza `SystemSwitchBlockedError` cuando el cambio no es seguro.

### ADR-002 — Ancho configurable, tryte por defecto de 6 trits
`TritWord` tiene ancho fijo *little-endian*; `Tryte` vale por defecto 6 trits (`3^6 = 729`). Los anchos válidos están en `[1, 33]` para que `3^width` sea un entero seguro. **Nunca se impuso 6 como constante rígida global.**

### ADR-003 — Familias lógicas con nombre
`OperatorDescriptor` declara `{ id, name, family, systems, arity, description? }`; `LogicFamily` ∈ `{ K3, L3, post-cyclic, balanced }`. Los contratos llevan metadatos, no tablas de verdad.

### ADR-004 — Política aritmética explícita
`ArithmeticPolicy = { overflow: "wrap" | "saturate" | "extend"; divByZero: "error" | "zero" }`; valores por defecto en P0: `extend` y `error`.

### ADR-005 — Serialización Zod versionada
Documentos nuevos con `schemaVersion: 1`. `parseVersionedCircuit` rechaza versiones ausentes o desconocidas y devuelve un resultado discriminado sin lanzar excepciones. `parseLegacyCircuitPayload` mantiene compatibilidad con los guardados previos de `localStorage`.

### ADR-006 — DAG estricto y frontera de estado con reloj
Los circuitos combinacionales deben ser DAG estrictos; los ciclos son inválidos. Los ciclos secuenciales de P2 requieren una frontera explícita de estado con reloj.
- **Implementación en P2:** `circuit-validator.ts` reporta los ciclos combinacionales con su `cyclePath` exacto; `sequential.ts` permite la realimentación solo cuando la rompe al menos un elemento con reloj (`TRIT_REG`, `TRYTE_REG`, `TRIT_MEM`), separando la evaluación del siguiente estado del commit en el flanco de reloj.

### ADR-007 — Fronteras del monolito modular
Cuatro capas: Workbench/UI, motores de dominio, contratos compartidos y investigación.
- Los contratos no contienen matemática del dominio e importan solo zod y sus propios archivos.
- **La UI nunca recalcula matemática del dominio.**
- **Trazas y ondas puramente lógicas:** `waveform.ts` y las trazas secuenciales registran niveles lógicos de trit, nunca voltajes ni señales físicas.

### ADR-008 — Roadmap pragmático P0–P3
Tabla REUSE / MODIFY / REBUILD / DEFER / SEPARATE sobre el repositorio real. Se clasifican como **`SEPARATE`** `VirtualCPU` / `TernaryML`, los modelos de qutrits / cuánticos / físicos y las afirmaciones de métricas físicas. Se rechazó la reescritura total.

## 2. Contratos puros con Zod v4

`src/lib/ternary/contracts/` define tipos y esquemas para sistemas de trits, palabras y trytes, familias lógicas, descriptores de operadores, estados y trazas de ejecución, registros de experimentos, políticas aritméticas y serialización versionada. Es un módulo aditivo: no reescribe los motores existentes.

## 3. Separación dominio vs. UI

- Toda la matemática vive en `src/lib/ternary/*` (`trit.ts`, `convert.ts`, `gates.ts`, `truth-table.ts`, `arith.ts`, `circuit.ts`, `persist.ts`, `waveform.ts`, `circuit-validator.ts`, `sequential.ts`, `research-metrics.ts`, `experiments.ts`), expuesta por `src/lib/ternary/index.ts`.
- La UI (`src/components/ternary/*`) consume esos contratos y motores. Los encargos a los agentes exigían explícitamente delegar en `arith.ts`, `convert.ts`, `gates.ts` o `truth-table.ts` y no duplicar cálculos.

## 4. Decisiones de P1

- **Nuevos exploradores como componentes independientes** con la prop system, conectados después en la rama de integración.
- **Ondas lógicas etiquetadas como niveles lógicos no físicos**, en línea con ADR-007.
- **Navegación:** Ternary Lab fuera del navbar superior de la landing y dentro de los índices de laboratorios (landing en P1; `/simulator` en el PR #21), sin alterar el catálogo fijado de 13 workspaces con ruta.

## 5. Decisiones de P2

- **Validador independiente del simulador:** `evaluateReferenceCombinational` es un evaluador topológico de referencia que no llama a `simulate()`, lo que permite contrastar ambos.
- **Verificación exhaustiva `3^n`** con un límite configurable de entradas.
- **Elementos de estado configurables:** `TRYTE_REG` con ancho configurable (por defecto 6) y `TRIT_MEM` con profundidad y ancho configurables y manejo seguro y determinista de direcciones fuera de rango.
- **Snapshots inmutables** devueltos por el runner secuencial.

## 6. Decisiones de P3 — reproducibilidad científica

- **Determinismo por semilla:** `createSeededRng` implementa `mulberry32`; no se usa `Math.random` ni `Date.now` en los motores ternarios.
- **Esquemas versionados:** `EXPERIMENT_SCHEMA_VERSION = 1` y `ENGINE_VERSION` registrados en cada resultado.
- **Digest canónico:** JSON canónico con claves ordenadas y hash FNV-1a (`fnv1aHex`) para verificar reproducibilidad bit a bit; la deserialización rechaza JSON malformado, versiones no soportadas y digests alterados.
- **Baseline binario equivalente** con supuestos explícitos (`assumptions`, `methodologyNote`), sin afirmaciones de superioridad física, energética o cuántica.

## 7. Rediseño visual inspirado en Quantum Lab

Se adoptó el **lenguaje visual** de workbench científico de Quantum Lab (barra de métricas, navegación de módulos, paneles de inspección), pero se mantuvo el **aislamiento estricto frente a qutrits, física, voltaje y energía** (ADR-007 / ADR-008): los textos nuevos muestran lógica ternaria clásica y el distintivo `"Classical logic"`.
