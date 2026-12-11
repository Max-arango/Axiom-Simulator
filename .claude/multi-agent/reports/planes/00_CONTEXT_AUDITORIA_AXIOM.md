# AXIOM Simulator — contexto técnico y auditoría de recuperación

**Documento de contexto para agentes de desarrollo**  
**Corte de auditoría:** 25 de noviembre de 2026  
**Repositorio:** <https://github.com/Max-arango/Axiom-Simulator>  
**Aplicación pública:** <https://axiom-simulator.vercel.app/>  
**Rama observada:** `main`  
**HEAD observado:** `dc9563238eeab0ec8f2602c2cb0aebf4603ee208`  
**Último commit observado:** 7 de octubre de 2026 — `Rebuild Thermal Lab workspace: fix foundation issues, add derived fields, visualization, probe, and UI redesign`.

---

## 0. Instrucción principal para cualquier agente

Este archivo es el contexto histórico y técnico disponible para iniciar el trabajo. **No sustituye la inspección del repositorio actual.** Antes de proponer cambios o escribir código, el agente debe comprobar el `HEAD`, la rama, el estado del árbol de trabajo y los archivos reales.

La auditoría de este documento fue realizada mediante inspección remota de archivos, árbol Git, commits y documentos de handoff. **No se ejecutó el repositorio ni se corrieron pruebas en un entorno local durante esa auditoría.** Por tanto:

- Los defectos descritos como encontrados en código son hallazgos de inspección estática.
- Los resultados de pruebas citados son resultados declarados en documentos históricos del repositorio, no una ejecución nueva.
- Los estados de despliegue, navegador y base de datos que no estén acompañados de evidencia reciente deben considerarse desconocidos.
- Un agente no puede convertir una hipótesis en un hecho solo porque aparezca en este documento.

### Regla de evidencia

Toda afirmación técnica del agente debe etiquetarse como una de estas categorías:

1. **VERIFICADO EN CÓDIGO:** referencia exacta a archivo y líneas actuales.
2. **VERIFICADO POR PRUEBA:** comando ejecutado, salida y resultado reproducible.
3. **DOCUMENTADO HISTÓRICAMENTE:** aparece en commits, handoffs o documentación, pero no se volvió a verificar.
4. **HIPÓTESIS:** explicación posible que requiere una prueba.
5. **NO VERIFICADO:** no hay evidencia suficiente.

No declarar “arreglado”, “funcional”, “seguro”, “completo” o “aprobado” sin la evidencia correspondiente.

---

## 1. Identidad y principio arquitectónico de AXIOM

AXIOM Simulator es un entorno interactivo de exploración matemática y computacional. Su principio arquitectónico deseado es:

> **Un motor matemático compartido, múltiples superficies de exploración.**

Los laboratorios deben reutilizar las capacidades comunes de expresión, evaluación, cálculo, métodos numéricos, álgebra, unidades, visualización y experimentación cuando corresponda. No se deben crear motores duplicados dentro de cada interfaz.

Esto **no** significa que todos los simuladores deban fusionarse en una sola implementación. Quantum, Ternary, Topology, PDE y Dynamics contienen modelos especializados y pueden conservar motores independientes, siempre que sus contratos, errores, validación, serialización y puntos de integración sean coherentes.

### Stack observado

- Next.js 16 / React 19 / TypeScript.
- Tailwind CSS v4.
- Zustand para estado de interfaz.
- Vitest para pruebas.
- Canvas 2D y WebGL para visualización.
- Prisma y Supabase en las partes de producto/autenticación que corresponden.
- Bun aparece en el README y existe `bun.lock`; también existe `pnpm-lock.yaml`. El gestor de paquetes realmente utilizado en la última ejecución no debe asumirse sin revisar el entorno.

### Arquitectura observada

```text
src/
├── app/                         # Next.js App Router y páginas públicas
├── components/                  # Componentes del sitio
├── lib/                         # Funcionalidad de aplicación y motores compartidos
└── simulator/
    ├── App.tsx                  # Aplicación de laboratorios
    ├── store.ts                 # Estado / AppMode
    ├── routes.ts                # Rutas de los workspaces
    ├── components/              # Interfaces y renderizadores
    ├── mathlab/                 # Subsistemas matemáticos
    ├── quantum/                 # Motor cuántico puro
    ├── topo/                    # Motor topológico y mallas
    ├── life/                    # Motor Game of Life
    ├── experiment/              # Motor de experimentos/cuaderno
    ├── dynamics/                # Modelos dinámicos
    ├── dynamics3d/              # Modelos y visualización 3D
    └── ...
```

### Workspaces encontrados en el código

El `AppMode` observado y la navegación de `src/simulator/App.tsx` incluyen 13 laboratorios/workspaces (sin contar la pantalla Home):

1. Calculator
2. Fractal Lab
3. Bloch Sphere
4. Quantum Lab
5. 4D
6. Topology
7. Dynamics
8. Dynamics 3D
9. Game of Life
10. Inspector
11. Notebook
12. Docs
13. Thermal Lab

**Diferencia documental:** el README declara diez workspaces y no enumera Quantum Lab, Dynamics 3D ni Thermal Lab. El catálogo público también necesita sincronización. No asumir que el README refleja el estado actual.

---

## 2. Hallazgos de auditoría: prioridades

### P0 — bloqueantes para la recuperación

#### P0-A. Thermal Lab: callback de probe fuera de ámbito

Archivo: `src/simulator/components/thermal/ThermalWorkspace.tsx`  
Referencia: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/components/thermal/ThermalWorkspace.tsx>

Hallazgo estático:

- `handleCanvasClick` se declara dentro de `ThermalWorkspace`.
- `ThermalCanvas` es otro componente, declarado por separado.
- El `<canvas>` de `ThermalCanvas` utiliza `onClick={handleCanvasClick}`.
- `handleCanvasClick` no está declarado en el ámbito de `ThermalCanvas` ni aparece recibido como prop.

Esto es una referencia no resuelta. Puede impedir la compilación de tipos y, si el build permite ignorar errores, provocar un fallo al ejecutar el componente. La corrección debe pasar el callback como propiedad, o mover el manejo del probe a un lugar donde el estado y el canvas estén correctamente conectados. Añadir una prueba de interacción real.

#### P0-B. Thermal Lab: las derivadas en los bordes se falsifican como cero

En `computeDerivedFields`, todos los puntos del borde reciben `gradX = 0`, `gradY = 0`, `gradMag = 0`, `laplacian = 0` y flujo cero.

El solver `heat2d.ts` admite condiciones de frontera de Dirichlet constantes o funcionales. Cuando esas fronteras no son cero o varían espacialmente, asignar todas las derivadas a cero no representa necesariamente el campo real. Implementar diferencias unilaterales/esténciles adecuados y documentar las limitaciones numéricas; comprobarlo contra campos analíticos.

#### P0-C. Thermal Lab: controles de visualización basados en `onBlur`

En `ThermalToolbar`, los botones de gradiente y flujo activan el estado con `onClick` y lo desactivan con `onBlur`. El estado de una capa de visualización no debe depender de perder el foco del botón. Sustituirlo por controles persistentes y mutuamente excluyentes (o toggles explícitos) y probar ratón/teclado.

#### P0-D. Topology: el laboratorio confunde una visualización geométrica con el alcance de la topología

El laboratorio principal trabaja con superficies paramétricas cerradas, mallas trianguladas, deformación visual e invariantes como Euler y género. Es una demostración limitada de topología geométrica de superficies; no es un entorno general para estudiar espacios topológicos.

El repositorio ya tiene un módulo independiente de espacios finitos (`src/simulator/topo/core/finiteSpace.ts`) que comprueba topologías, preimágenes, continuidad, biyectividad y homeomorfismos. Esa capacidad no está integrada en la interfaz principal de Topology.

La interfaz debe dejar de presentar el morph visual como prueba matemática. El resultado de homeomorfismo por característica de Euler solo aplica bajo las hipótesis del teorema de clasificación: superficies cerradas, conexas y orientables. El morph parametrizado no demuestra automáticamente que cada estado intermedio sea un embedding válido ni que sea una isotopía.

#### P0-E. Validación insuficiente del proyecto

`next.config.ts` configura `typescript.ignoreBuildErrors: true`. Un build exitoso no puede utilizarse como evidencia suficiente de tipado correcto. El pipeline debe ejecutar explícitamente `tsc --noEmit` o equivalente y registrar/fijar los errores reales antes de retirar la excepción.

Además, no se encontraron pruebas de navegador para los flujos interactivos de Thermal y Topology en el material inspeccionado. El registro histórico de 1648 pruebas no prueba que una referencia de evento de React no esté rota.

### P1 — mejoras importantes, pero no deben bloquear la reparación P0

- Diseñar el contrato formal del Mathematical Core.
- Hacer que el `FiniteSpace` valide primero la estructura de sus espacios.
- Robustecer el cálculo de invariantes de malla: conectividad de links de vértices, caras degeneradas, aristas/manifoldness, orientabilidad y tolerancias.
- Ampliar Topology con bases/subbases, continuidad general, homotopía y más adelante homología.
- Ampliar Thermal con campos introducidos por el usuario, materiales, fuentes, unidades, otras condiciones de frontera y modelos tridimensionales.
- Sincronizar README, páginas públicas, rutas y lista de laboratorios.
- Resolver duplicidad/ambigüedad de gestores de paquetes y añadir scripts explícitos `typecheck`, `test`, `lint`, `build`.

### P2 — expansión posterior

- PDE & Fields Lab unificado.
- Computational / Algebraic Topology.
- Qutrit Lab y futura integración ternario-cuántica.
- Mejoras avanzadas de GPU, exportación y análisis reproducible.
- Más capacidades de experimentación, guardado, comparación y colaboración.

---

## 3. Auditoría específica: Thermal Lab

### Motor numérico existente

Archivos principales:

- `src/simulator/mathlab/pde/heat1d.ts`
- `src/simulator/mathlab/pde/heat2d.ts`
- `src/simulator/mathlab/pde/grid.ts`
- `src/simulator/mathlab/pde/types.ts`
- `src/simulator/mathlab/pde/heat2d.test.ts`
- `src/simulator/components/thermal/ThermalWorkspace.tsx`

`heat2d.ts` implementa la ecuación de difusión/calor bidimensional usando FTCS explícito:

\[
 u_t = \alpha (u_{xx}+u_{yy})
\]

Con condición de estabilidad:

\[
 r_x+r_y = \alpha\,\Delta t\left(\frac{1}{\Delta x^2}+\frac{1}{\Delta y^2}\right)\leq \frac12
\]

El solver revisa entradas, límite de recursos, valores no finitos y condiciones de frontera. También admite fronteras constantes o funciones de una coordenada.

### Otras deficiencias detectadas en la interfaz

- El preset `initialPreset` tiene estado local que puede no sincronizarse cuando se restaura `defaultSimParams`.
- La selección de capas de visualización depende de `onBlur` y puede desactivarse de forma inesperada.
- La función de probe usa el estado `currentTimeIndex`; cuando se refactorice, asegurar que el índice utilizado sea el mismo que el índice clamped/renderizado.
- El mapa usa `j * cellHeight` para renderizar el eje Y: el sentido visual debe verificarse contra la convención cartesiana (Y creciente hacia arriba), especialmente al inspeccionar puntos.
- La implementación del canvas no expone isótemas pese a que estaban incluidas en el plan.
- El Laplaciano se calcula en la función de campos derivados, pero el panel actual de probe no presenta todos los valores prometidos por el plan.
- El modelo usa flujo `q = -k∇T` con `k=1` fijo. No debe presentarse como un modelo material dimensional completo.
- El UI muestra presets y parámetros básicos; la especificación original contemplaba un `ThermalField`, expresiones AST, materiales, fuentes, unidades, campos 3D y simulación temporal configurable. Esa especificación no está completada.

### Límites del alcance actual

No reescribir todavía el solver FTCS. Primero reparar la conexión UI→motor, validar los bordes y construir pruebas analíticas. No introducir materiales variables, GPU, 3D ni nuevos esquemas hasta que el MVP actual esté probado.

---

## 4. Auditoría específica: Topology Lab

### Código principal

- `src/simulator/components/topo/TopoView.tsx`
- `src/simulator/components/topo/TopoSurface.tsx`
- `src/simulator/topo/surfaces.ts`
- `src/simulator/topo/mesh.ts`
- `src/simulator/topo/invariants.ts`
- `src/simulator/topo/topology.ts`
- `src/simulator/topo/core/finiteSpace.ts`

### Capacidades existentes

- Superficies paramétricas de géneros 0 y 1.
- Construcción de mallas trianguladas.
- Deformación local mediante bumps, inflación y twist.
- Interpolación de superficies que comparten dominio paramétrico.
- Cálculo de V, E, F, característica de Euler, componentes, aristas de frontera, cierre, orientabilidad y género.
- Clasificación mediante la característica de Euler para superficies que cumplen las hipótesis pertinentes.
- Motor de espacios topológicos finitos con verificación de continuidad por preimágenes.

### Defectos y limitaciones estáticas

1. **Cache de clasificación incompleta:** `classifySurface(id, res = 40)` utiliza una caché indexada solamente por `id`; no incluye `res`. Si se consulta la misma superficie con distintas resoluciones, se puede devolver un resultado calculado con una resolución anterior. La clave debe incluir resolución u otros parámetros que afecten el cálculo.
2. **Validación de `FiniteSpace` incompleta:** `isTopology` verifica ∅, X y cierre bajo uniones/intersecciones por pares, pero no valida de forma integral que los puntos sean únicos ni que cada abierto sea realmente un subconjunto de `points`.
3. **Colisión de identidad:** `subsetKey` y los mapas usan `String(point)`. Esto hace que valores como el número `1` y el texto `"1"` puedan colisionar. Elegir una representación tipada/canónica sin colisiones.
4. **Homeomorfismo sin prevalidación integral:** `isHomeomorphism` presupone que los espacios y el mapa están bien formados. Debe validar X, Y, dominios, codominios y cobertura de la función antes de calcular.
5. **Invariantes de malla incompletos:** contar dos caras por arista no basta para demostrar que cada vecindad de vértice es localmente un disco. Incorporar validación de link de vértice y detección de mallas no-manifold.
6. **Tolerancia geométrica:** fusionar vértices por cuantización puede fusionar puntos distintos o dejar de fusionar puntos próximos que caen en celdas de cuantización diferentes. Documentar y probar el criterio de tolerancia; evitar declararlo prueba exacta de topología de cualquier malla.
7. **Morph visual:** solo se habilita cuando `src.domain === dst.domain`. Esto garantiza un dominio paramétrico compatible, no que todos los estados intermedios sean superficies embebidas sin auto-intersecciones.
8. **Picking de malla:** el método actual escoge el vértice proyectado más cercano al cursor, sin una validación robusta de distancia/visibilidad. Un clic en el espacio vacío puede modificar un vértice lejano; estudiar threshold y picking con profundidad.
9. **Compatibilidad WebGL:** existe fallback a `UNSIGNED_SHORT` cuando no se encuentra `OES_element_index_uint`, pero el buffer de índices sigue construido como `Uint32Array`. Debe comprobarse/corregirse el fallback: convertir a `Uint16Array` cuando la cantidad de índices lo permita o fallar de forma explícita.
10. **Interfaz limitada:** solo se presenta la tabla de invariantes de la superficie fuente, aunque se calculan invariantes de ambas. La interfaz usa frases que pueden sobreinterpretar el resultado como prueba de una deformación continua.

### Dirección recomendada

Separar dos productos conceptuales:

- **Geometric Topology:** superficies, mallas, variedades, invariantes y deformación visual verificada.
- **Abstract Topology:** conjuntos, topologías, abiertos/cerrados, bases, continuidad, preimágenes y homeomorfismos explícitos.

Más adelante:

- **Algebraic/Computational Topology:** complejos simpliciales, homología, grupos fundamentales y herramientas relacionadas, con validación matemática y alcance acotado.

No presentar algoritmos futuros como implementados.

---

## 5. Mathematical Core / Math Kernel

### Módulos existentes

`src/simulator/mathlab/` contiene subsistemas sustanciales, entre ellos:

- `core/`: lexer, parser, AST, evaluator, printer, simplify, result, errors, RNG, métodos numéricos.
- `calculus/`: derivadas, cálculo vectorial.
- `complex/`: números complejos y evaluación compleja.
- `linear/`: vectores, matrices, QR, SVD, Cholesky, eigen, subespacios y mínimos cuadrados.
- `numeric/`: límites e integración adaptativa.
- `symbolic/`: integración simbólica.
- `ode/`, `pde/`, `dynamics/`, `dynamics3d/`.
- `probability/`, `statistics/`, `optimization/`, `relativity/`, `units/`, `numberTheory/` y funciones especiales.

### Observación arquitectónica

`src/simulator/kernel.test.ts` es una prueba de integración/cross-validation de varias capacidades matemáticas (complejos, matrices, vectores, gradiente, límites, integración). No debe describirse como un `kernel.ts` unificado.

No hay evidencia de que todos los subsistemas tengan un contrato común único. La recomendación es **consolidar contratos sin fusionar motores especializados**:

- resultados y errores consistentes;
- expresiones AST y evaluación reutilizable;
- tipos de dominio/campo/grilla;
- unidades y dimensiones;
- metadatos reproducibles de experimentos;
- serialización/validación compartida cuando sea adecuada.

No realizar una gran refactorización del kernel como parte de P0. Primero especificar y medir los puntos reales de duplicación. Evitar una API central monolítica.

---

## 6. Trabajos anteriores recuperados del repositorio

### 6.1 Quantum Lab — septiembre de 2026

Hitos relevantes:

- `11ef928`: ampliación de capacidades inspiradas en IBM Quantum: gates adicionales, OpenQASM 2.0, Q-sphere, observables, densidad reducida, entropía/entrelazamiento, medición mid-circuit, feed-forward, circuitos compuestos, ruido y ampliación de qubits.
- `.claude/multi-agent/state.md`: describe fases de motor y UI, pruebas, smoke tests y verificación de navegador.
- El documento de estado registra 117 pruebas del módulo cuántico y 12/12 comprobaciones de navegador al cerrar aquella iteración.

**Estado a considerar:** desarrollado en gran medida según evidencia histórica; requiere regresión actual. No rehacer desde cero sin un bug reproducible.

### 6.2 Ternary Beta — septiembre de 2026

Código principal:

- `src/lib/ternary/`
- `src/lib/ternary-access/`
- `src/components/ternary/`
- `src/components/ternary/circuit/`
- `src/app/ternary/`
- `src/app/api/admin/ternary/`

Capacidades construidas:

- trits y vectores ternarios;
- conversión entre ternario balanceado/no balanceado;
- aritmética y compuertas;
- tablas de verdad;
- motor de circuitos ternarios;
- editor de circuitos con ejecución completa y step-through;
- control de acceso Beta y gestión administrativa.

Hitos:

- `be46b73`: motor de circuitos ternarios.
- `7a23088`: editor UI de circuitos; el documento del commit deja como pendientes el autoplay/pause, canvas libre de conexiones y persistencia DB.
- `7386a51`: panel administrativo para Ternary Beta.
- `.claude/multi-agent/ternary-beta-iter1-decision.md`: registra resultados de pruebas y validación de seguridad, pero deja como HITL la migración/deploy en producción y enumera follow-ups.

**Estado a considerar:** motor y producto Beta están desarrollados parcialmente/por iteraciones; confirmar persistencia y migración real en producción. No asumir que los pendientes históricos continúan pendientes si commits posteriores los resolvieron; verificar HEAD.

### 6.3 Game of Life — septiembre de 2026

- `76d43e7`: motor, patrones, interfaz, canvas, controles y pruebas.
- `5054402`: documentación, integración en catálogo y mejoras visuales.
- `e6ad0b9`: guardar/compartir tableros mediante JSON, localStorage y URL hash.

**Estado a considerar:** implementación sustancial. Auditar solo si se detecta regresión o al hacer la campaña general de regresión.

### 6.4 Thermal Lab — octubre de 2026

Documentos:

- `thermal-lab-plan.md`
- `thermal-lab-plan.yml`
- `handoff_builder_thermal.yaml`
- `handoff_builder_thermal_final.yaml`
- `handoff_optimizer_qa.yaml`
- `handoff_qa_findings.yaml`
- `.claude/multi-agent/tasks/TASK-001.md`
- `.claude/multi-agent/state/current-task.md`

La planificación original iba más allá del solver actual: campo térmico como expresión, integración con AST, gradientes, flujo, unidades, materiales, fuentes y extensiones 3D.

Los handoffs históricos declaran:

- Builder completó arreglos de base y construyó campos derivados/visualización.
- Optimizer aplicó memoización y optimizaciones locales.
- QA documentó 1648/1648 pruebas y build exitoso.
- Lint y TypeScript quedaron con advertencias.

**Contradicción:** `current-task.md` mantiene `TASK-001` como `IN_PROGRESS`, con QA activa y AppSec/Red Team/Orchestrator por delante. Además, la inspección estática actual revela el callback no conectado. Se debe reabrir QA desde cero para los flujos de navegador.

---

## 7. Documentación y control de calidad que requieren atención

1. `README.md` está desactualizado respecto a la cantidad y composición de workspaces.
2. README describe comandos/arquitectura que no coinciden claramente con los scripts actuales de `package.json`.
3. `package.json` contiene `build`, `lint` y `test`, pero no se observó un script explícito `typecheck`.
4. `next.config.ts` ignora errores de TypeScript en build.
5. Hay `bun.lock` y `pnpm-lock.yaml`; definir un gestor oficial y mantener un único lockfile canónico o documentar conscientemente la razón de mantener ambos.
6. La existencia de pruebas unitarias no basta para declarar listo un laboratorio interactivo. Incorporar pruebas de componente, integración y browser E2E.
7. La existencia de un handoff de QA no equivale a un estado actual de producción. Cada ciclo debe registrar commit, entorno, comando exacto y artefacto de evidencia.

---

## 8. Reglas para agentes: anti-alucinación y operabilidad

Estas reglas se aplican a DeepSeek, Nemotron o cualquier otro agente.

### Antes de trabajar

Ejecutar y reportar:

```bash
git status --short
git branch --show-current
git rev-parse HEAD
git log -5 --oneline
```

Después leer este archivo y el plan P0, comprobar las rutas/archivos implicados y revisar las líneas actuales.

### Límites

- No modificar `main` directamente.
- No cambiar archivos fuera del alcance de la tarea asignada.
- No realizar refactors masivos no solicitados.
- No agregar dependencias sin explicar por qué y demostrar que no existe alternativa razonable.
- No cambiar algoritmos matemáticos sin justificar el modelo, las hipótesis y las pruebas analíticas.
- No convertir resultados aproximados o visualizaciones en pruebas matemáticas.
- No ignorar errores de test, TypeScript o lint. Clasificar los preexistentes y los nuevos.
- No ejecutar migraciones, resets de DB, deploys, push, borrados, cambios de secretos ni acciones irreversibles sin autorización explícita.
- No inventar archivos, APIs, funciones, comandos ni resultados.
- Si un requisito o archivo no coincide con el repositorio real, detener esa parte e informar el conflicto.

### Formato obligatorio de reporte

```text
TASK ID:
BASE COMMIT:
WORKING BRANCH:
FILES READ:
FILES CHANGED:
ROOT CAUSE (with evidence):
CHANGE SUMMARY:
TESTS RUN (exact commands):
TEST RESULTS:
TYPECHECK:
LINT:
BUILD:
BROWSER/E2E EVIDENCE:
KNOWN LIMITATIONS:
UNRESOLVED QUESTIONS:
GIT DIFF SUMMARY:
STATUS: DONE | BLOCKED | PARTIAL
```

Un agente debe separar sus cambios y evidencias. Si no pudo ejecutar una prueba, debe decir `NOT RUN`, nunca simular un resultado.

---

## 9. Fuentes internas principales

- Repositorio: <https://github.com/Max-arango/Axiom-Simulator>
- README: <https://github.com/Max-arango/Axiom-Simulator/blob/main/README.md>
- Thermal workspace: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/components/thermal/ThermalWorkspace.tsx>
- Solver 2D: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/mathlab/pde/heat2d.ts>
- Pruebas heat2d: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/mathlab/pde/heat2d.test.ts>
- Topology view: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/components/topo/TopoView.tsx>
- Topology surface: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/components/topo/TopoSurface.tsx>
- Topology invariants: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/topo/invariants.ts>
- Finite spaces: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/topo/core/finiteSpace.ts>
- Math Kernel integration test: <https://github.com/Max-arango/Axiom-Simulator/blob/main/src/simulator/kernel.test.ts>
- Quantum MAE state: <https://github.com/Max-arango/Axiom-Simulator/blob/main/.claude/multi-agent/state.md>
- Ternary Beta decision: <https://github.com/Max-arango/Axiom-Simulator/blob/main/.claude/multi-agent/ternary-beta-iter1-decision.md>
- Thermal task: <https://github.com/Max-arango/Axiom-Simulator/blob/main/.claude/multi-agent/tasks/TASK-001.md>

---

## 10. Decisión de dirección

La secuencia de recuperación recomendada es:

1. Congelar una referencia reproducible y obtener el baseline real.
2. Reparar Thermal Lab y demostrar su operabilidad en navegador.
3. Corregir los defectos P0 de Topology y conectar una primera experiencia de topología abstracta verificable.
4. Reforzar la puerta de calidad: TypeScript, tests, lint, build y E2E.
5. Diseñar el contrato del Mathematical Core sin hacer una refactorización masiva.
6. Completar/expandir Thermal, Topology y Ternary; después proponer nuevas creaciones.

**No iniciar nuevos laboratorios ni una migración arquitectónica grande mientras Thermal y Topology sigan sin una base P0 aceptada.**
