# AXIOM Simulator — plan P0 de recuperación y mejora

**Versión:** 1.0  
**Fecha:** 25 de noviembre de 2026  
**Base de contexto:** `00_CONTEXT_AUDITORIA_AXIOM.md`  
**Repositorio:** <https://github.com/Max-arango/Axiom-Simulator>

---

## 0. Objetivo del P0

Devolver a AXIOM una base operativa y matemáticamente defendible antes de ampliar sus capacidades.

P0 no es una reescritura de AXIOM. Es una campaña breve y controlada para:

1. reparar la ruta crítica de Thermal Lab;
2. corregir errores de lógica e integridad en Topology;
3. validar las interacciones reales de ambos laboratorios;
4. recuperar una puerta de calidad que no oculte errores de TypeScript;
5. registrar evidencia reproducible de lo que quedó arreglado y lo que no.

### Resultado esperado

- Thermal Lab renderiza y el probe funciona de extremo a extremo.
- El solver térmico produce resultados coherentes también en los bordes.
- Los controles térmicos mantienen un estado consistente y predecible.
- Topology no declara propiedades que el algoritmo no ha demostrado.
- La verificación de espacios finitos rechaza estructuras inválidas y distingue tipos de puntos sin colisiones.
- Los invariantes de malla no se presentan como prueba si sus hipótesis no han sido comprobadas.
- Existe una campaña E2E mínima para los flujos críticos.
- Los errores reales de TypeScript quedan visibles y documentados.

---

## 1. Orden de ejecución

No ejecutar todas las tareas en paralelo. Algunas modifican archivos relacionados y necesitan el resultado previo.

```text
P0-00  Snapshot y baseline
   |
   +--> P0-01  Thermal: reparar callback y probe
   |       |
   |       +--> P0-02  Thermal: bordes y validación numérica
   |       |       |
   |       |       +--> P0-03  Thermal: controles, orientación y estado
   |       |               |
   |       |               +--> P0-07  Thermal E2E
   |
   +--> P0-04  Topology: validación de espacios finitos
   |       |
   |       +--> P0-05  Topology: invariantes y clasificación
   |               |
   |               +--> P0-06  Topology: UX y comunicación matemática
   |                       |
   |                       +--> P0-08  Topology E2E y WebGL
   |
   +--> P0-09  Quality gate final y cierre de recuperación
```

P0-01 y P0-04 pueden ejecutarse en paralelo únicamente si se asignan a agentes distintos, con archivos de alcance separados y un integrador que revise ambos cambios.

---

## 2. P0-00 — Snapshot, entorno y baseline

**Tipo:** Infraestructura de recuperación  
**Prioridad:** Bloqueante antes de cualquier edición  
**Propietario recomendado:** DeepSeek como planificador/revisor; ejecución local por el agente que tenga acceso al repositorio.

### Objetivo

Establecer el estado real del proyecto. No usar la auditoría histórica como sustituto del código actual.

### Acciones

1. Revisar el árbol de trabajo y confirmar que no existan cambios locales del usuario.
2. Registrar rama, HEAD y últimos commits.
3. Crear una rama de recuperación a partir del estado real, sin sobrescribir `main`.
4. Identificar el gestor de paquetes y el comando de instalación correcto según lockfile y CI.
5. Ejecutar baseline: tests, TypeScript, lint y build. Registrar errores preexistentes sin corregirlos todos en esta tarea.
6. Confirmar las rutas actuales de Thermal y Topology, y detectar si ya hubo cambios posteriores a la auditoría.

### Comandos iniciales

```bash
git status --short
git branch --show-current
git rev-parse HEAD
git log -5 --oneline
```

Después de inspeccionar los scripts actuales, ejecutar los comandos correspondientes. No asumir `npm`, `pnpm` o `bun` sin comprobarlo.

### Entregables

- Snapshot con branch, commit y fecha.
- Estado del árbol antes de cambios.
- Salida de cada comando de baseline.
- Lista de errores preexistentes clasificados por severidad.
- Confirmación de la rama de trabajo.

### Criterios de aceptación

- No se han perdido cambios locales.
- Hay una rama de trabajo independiente.
- Los resultados del baseline están registrados literalmente.
- No se ha cambiado código ni configuración de producto.

### Restricciones

No instalar dependencias, cambiar lockfiles ni ejecutar migraciones antes de identificar el estado real y recibir autorización si la operación pudiera modificar el entorno del usuario.

---

## 3. P0-01 — Thermal: reparar callback y conectar el probe

**Tipo:** Bug de integración crítico  
**Archivos previstos:** `src/simulator/components/thermal/ThermalWorkspace.tsx` y pruebas relacionadas  
**Prioridad:** Máxima

### Causa conocida por inspección estática

`handleCanvasClick` se declara dentro de `ThermalWorkspace`, pero `ThermalCanvas` usa `onClick={handleCanvasClick}` sin recibir el callback. El nombre no pertenece al ámbito del componente hijo.

### Objetivo

Conseguir que hacer clic en el canvas seleccione una posición real y muestre datos correspondientes al frame que está representado.

### Implementación esperada

- Pasar una prop tipada `onCanvasClick` (o nombre equivalente) desde `ThermalWorkspace` a `ThermalCanvas`.
- Usar esa prop en el canvas.
- Revisar que la transformación entre coordenadas CSS, coordenadas del canvas, índices de grilla y coordenadas físicas sea correcta.
- Utilizar el índice temporal clamped que corresponda al frame visible.
- Gestionar correctamente el caso de canvas de tamaño cero, ausencia de resultado o índice inválido.
- Al modificar parámetros, borrar o recalcular el probe de forma coherente.
- Mantener el solver matemático separado de React.

### Pruebas obligatorias

1. La vista Thermal se renderiza sin `ReferenceError` ni error de consola.
2. Clic en un punto interior: el probe aparece y muestra la coordenada/temperatura del punto correcto.
3. Cambiar el tiempo actualiza las lecturas del probe.
4. Cambiar los parámetros reinicia el tiempo y no deja lecturas obsoletas.
5. Clic cerca de los bordes no genera índices fuera de rango.
6. La prueba debe fallar si se elimina la conexión entre callback y canvas.

### No hacer

- No reescribir `heat2d.ts`.
- No introducir un nuevo sistema de estado global.
- No rediseñar toda la interfaz.
- No afirmar que el probe está arreglado solo porque TypeScript compila.

### Aceptación

Pruebas de componente/integración y una verificación de navegador real con evidencia. El probe debe operar, no solo existir en el JSX.

---

## 4. P0-02 — Thermal: derivadas correctas en bordes

**Tipo:** Corrección matemática  
**Archivos previstos:** extraer función pura de campos derivados a un módulo comprobable y ajustar `ThermalWorkspace.tsx`  
**Prioridad:** Máxima

### Problema

`computeDerivedFields` asigna cero a todas las derivadas en todos los puntos del borde. Eso es incorrecto en general, especialmente con las condiciones de frontera funcionales o no nulas que acepta `heat2d`.

### Objetivo

Calcular gradiente, magnitud, Laplaciano y flujo con un esquema válido en el interior y con un tratamiento de borde explícito.

### Diseño sugerido

- Interior: diferencias centrales.
- Borde: diferencias unilaterales de orden documentado o un esquema compatible de mayor orden si se justifica.
- Laplaciano en borde: definir claramente si se calcula con stencil unilateral, se deja como no disponible, o se condiciona a información suficiente. No devolver cero por defecto.
- Flujo: `q = -k∇T`; mientras `k=1` sea una simplificación, indicarlo como tal.
- Validar que la grilla tenga dimensiones y espaciamiento suficientes.
- Rechazar o reportar `NaN`/`Infinity`.

### Pruebas analíticas mínimas

1. Campo lineal `T(x,y)=a*x+b*y+c`: gradiente constante `(a,b)` también en los bordes dentro de la tolerancia esperada.
2. Campo cuadrático `T(x,y)=x²+y²`: Laplaciano aproximado a `4` en puntos con stencil válido.
3. Campo constante: gradiente y Laplaciano nulos.
4. Campo con fronteras funcionales: resultados de borde coherentes con el campo prescrito.
5. Malla no uniforme: si `Grid1D` la permite en el futuro, no reutilizar fórmulas uniformes sin verificarlo. Para el contrato actual confirmar que `buildGrid` produce grilla uniforme.

### Aceptación

Función matemática pura, pruebas analíticas independientes y nota de método/orden de error. No cambiar el solver de difusión en esta tarea.

---

## 5. P0-03 — Thermal: controles, estado y sistema de coordenadas

**Tipo:** Operabilidad y consistencia de UI  
**Archivo previsto:** `src/simulator/components/thermal/ThermalWorkspace.tsx`  
**Prioridad:** Alta

### Problemas a corregir

- Los botones de gradiente y flujo usan `onBlur` para desactivar la visualización.
- El preset seleccionado puede quedar visualmente desincronizado de los parámetros tras un reset.
- Verificar la inversión vertical del canvas: una grilla cartesiana convencional debe representar Y creciente hacia arriba, no hacia abajo, salvo que se indique explícitamente una convención distinta.
- La sonda debe referirse al mismo frame renderizado.
- Controles de números deben rechazar valores vacíos/no finitos o impedir que se envíen al solver estados inválidos transitorios.
- La leyenda de color debe coincidir con el mapeo usado por los pixeles (en el código observado los colores dibujados asignan azul a mínimos y rojo a máximos; verificar orientación de la barra y etiquetas).

### Implementación esperada

- Usar un estado explícito para `visualizationMode`: `temperature`, `gradient` o `heatFlux`, o controles booleanos bien definidos.
- El reset debe restaurar tanto `simParams` como el preset representado, sin estado duplicado contradictorio.
- Definir una sola transformación de coordenadas físicas ↔ canvas y reutilizarla para dibujar y para el probe.
- Añadir labels/ayuda que expliquen escala, orientación y unidades/dimensionalidad.

### Pruebas obligatorias

- La capa seleccionada permanece activa al perder foco.
- Cambiar entre gradiente y flujo produce una capa estable.
- Reset restaura campo y selector.
- Puntos físicos conocidos mapean a pixeles/índices esperados.
- La vista se adapta a un resize sin perder el probe ni romper el canvas.

### Aceptación

Interacción reproducible con ratón y teclado; sin errores de consola; pruebas de los estados críticos.

---

## 6. P0-04 — Topology: validar espacios finitos sin colisiones de identidad

**Tipo:** Integridad matemática del motor  
**Archivos previstos:** `src/simulator/topo/core/finiteSpace.ts` y `finiteSpace.test.ts`  
**Prioridad:** Máxima

### Problemas observados

- `isTopology` no valida integralmente unicidad de los puntos ni pertenencia de cada abierto al conjunto potencia `P(X)`.
- La representación `String(point)` puede colisionar, por ejemplo `1` y `"1"`.
- `isHomeomorphism` presupone entradas válidas y mapas completos.

### Objetivo

Rechazar espacios mal formados antes de evaluar continuidad o homeomorfismo. Preservar el comportamiento matemático de las entradas válidas actuales.

### Implementación esperada

1. Definir identidad de puntos de manera tipada y sin colisiones entre string y number.
2. Validar que los puntos no estén duplicados bajo la semántica elegida.
3. Validar que todo conjunto declarado abierto sea un subconjunto de X.
4. Validar la topología: ∅ y X; clausura bajo uniones e intersecciones finitas. En un espacio finito, probar pares es suficiente para generar cierre finito, pero la validación de dominio debe ser previa.
5. Validar que `FMap` asigne exactamente los elementos de X a elementos de Y y no produzca valores fuera de Y.
6. Antes de evaluar homeomorfismo, validar que X e Y son topologías y que el mapa está bien definido.
7. Mantener resultados explicativos, no excepciones genéricas para entradas inválidas.

### Pruebas adversariales obligatorias

- Número `1` y string `"1"` deben distinguirse si ambos están permitidos como puntos.
- Punto duplicado.
- Abierto que contiene punto fuera de X.
- Topología sin ∅.
- Topología sin X.
- Falta de cierre bajo intersección.
- Falta de cierre bajo unión.
- Mapa incompleto.
- Mapa que devuelve elemento fuera de Y.
- Mapa no inyectivo y mapa no sobreyectivo.
- Continuidad en la dirección correcta y en dirección inversa.
- Homeomorfismo y no-homeomorfismo sobre espacios finitos conocidos.

### Aceptación

Las pruebas actuales válidas siguen pasando; las entradas inválidas fallan de forma explícita y determinada. Sin cambio de UI en esta tarea.

---

## 7. P0-05 — Topology: corregir clasificación e invariantes de mallas

**Tipo:** Integridad geométrica y límites de inferencia  
**Archivos previstos:** `src/simulator/topo/topology.ts`, `invariants.ts`, `mesh.ts` y pruebas  
**Prioridad:** Máxima

### Objetivo

Que las métricas mostradas describan la malla evaluada y que el sistema se abstenga de clasificar cuando no se han demostrado las hipótesis requeridas.

### Tareas mínimas

1. Corregir la caché de `classifySurface`: incluir `res` y cualquier otro parámetro que afecte el mesh/invariantes en la clave, o eliminar la caché hasta tener una clave correcta.
2. Detectar índices de triángulos inválidos, triángulos degenerados, aristas con multiplicidad inválida y componentes desconectados.
3. Añadir condición de manifold local en cada vértice mediante su link/vecindad; dos caras por arista no basta por sí solo.
4. Verificar orientabilidad con un algoritmo explícito de asignación coherente de orientaciones entre caras, o documentar con precisión la condición actualmente comprobada.
5. Revisar la fusión de vértices por tolerancia; incluir casos adversariales de casi-coincidencia y puntos distintos próximos.
6. El clasificador de superficies cerradas solo debe aplicar el teorema si se verifican cerradura, conexidad, 2-manifoldness y orientabilidad.
7. Ante mallas inválidas, devolver estado `unclassified`/error explicado; no forzar `homeomorphic: false` como si fuera una demostración de no-homeomorfismo.

### Pruebas obligatorias

- Llamar `classifySurface(id, resA)` y `classifySurface(id, resB)` en ambas órdenes y verificar las métricas esperadas para cada resolución.
- Mallas válidas de esfera y toro: invariantes conocidos.
- Malla con arista abierta.
- Malla con arista compartida por tres caras.
- Malla con bow-tie vertex / link no-manifold.
- Malla con caras degeneradas.
- Unión disjunta de superficies.
- Malla no orientable o test de orientación contradictoria.
- Superficie con clasificación no aplicable.

### Aceptación

El motor diferencia `homeomorphic`, `not homeomorphic` y `cannot classify / invalid input`. No declarar que dos superficies no son homeomorfas si el algoritmo simplemente no pudo clasificarlas.

---

## 8. P0-06 — Topology: interfaz honesta y primera integración de Abstract Topology

**Tipo:** Producto y comunicación matemática  
**Archivos previstos:** `src/simulator/components/topo/TopoView.tsx` y componentes dedicados bajo `src/simulator/components/topo/`  
**Prioridad:** Alta

### Objetivo

Dejar claro qué parte del laboratorio opera sobre geometría/mallas y qué parte verifica espacios topológicos finitos.

### Requisitos mínimos

- Separar secciones o tabs `Geometric Topology` y `Abstract Topology`.
- En Geometric Topology, mostrar invariantes de fuente y destino, hipótesis de clasificación y estado de validez de cada malla.
- Mostrar `verdict.reason` y condiciones que habilitaron/no habilitaron la clasificación.
- Cambiar textos que digan que el mismo Euler implica sin más “una deformación continua”. Usar una descripción condicionada a las hipótesis del teorema.
- Explicar que el morph es visual; no constituye por sí mismo una prueba de isotopía/homeomorfismo.
- Integrar `finiteSpace.ts` en una experiencia mínima para definir un conjunto finito y su colección de abiertos, validar la topología y visualizar resultados de continuidad/preimágenes de mapas.
- No introducir homología, grupos fundamentales ni teoría adicional en P0.

### Pruebas obligatorias

- Los dos tabs montan correctamente.
- Una topología finita válida se representa y valida.
- Una entrada inválida muestra el motivo.
- Un mapa continuo pero no homeomorfismo muestra correctamente que falla la continuidad de la inversa.
- Una malla que no cumple hipótesis muestra “no clasificable” y no un veredicto categórico incorrecto.

### Aceptación

La UI refleja los límites del motor y permite ejecutar por lo menos un caso válido y uno inválido de espacios finitos sin abrir consola ni editar código fuente.

---

## 9. P0-07 — Thermal E2E y regresión de interfaz

**Tipo:** QA de navegador  
**Herramientas:** Playwright o solución E2E existente en el repositorio  
**Prioridad:** Alta

### Flujos mínimos

1. Navegar a `/simulator/thermal`.
2. Verificar que el canvas aparece y no hay errores de consola/página.
3. Hacer clic en una posición interior y comprobar que el probe aparece.
4. Cambiar frame/tiempo y comprobar actualización del probe.
5. Cambiar preset, alpha, dt y tamaño de grilla con casos válidos.
6. Introducir dt inestable y comprobar mensaje estructurado, sin pantalla rota ni datos engañosos.
7. Cambiar la capa de visualización y verificar que no desaparece al perder foco.
8. Reset y comprobar estado coherente.
9. Resize de ventana y comprobación del canvas.

### Aceptación

E2E estable y reproducible, sin errores de consola, con evidencia guardada. No basta con un test de render SSR.

---

## 10. P0-08 — Topology E2E y compatibilidad WebGL

**Tipo:** QA de navegador y compatibilidad gráfica  
**Prioridad:** Alta

### Flujos mínimos

1. Navegar a `/simulator/topology`.
2. Verificar render del canvas WebGL.
3. Cambiar superficies y confirmar actualizaciones.
4. Probar un par del mismo tipo de dominio y uno de tipo distinto.
5. Cambiar a modo orbit y rotar.
6. Cambiar a modo deform y hacer drag sobre la superficie.
7. Hacer clic fuera de la superficie y confirmar que no se modifica un punto lejano.
8. Activar wireframe y cambiar resolución.
9. Probar escenario sin `OES_element_index_uint` si es posible mediante mock/entorno controlado, o probar la función de selección del tipo de índice de manera unitaria.
10. Abrir Abstract Topology y validar un espacio/mapa correcto e incorrecto.

### Compatibilidad WebGL

Corregir el fallback de índices: si se dibuja con `UNSIGNED_SHORT`, el buffer correspondiente debe contener índices de 16 bits. Verificar también el límite de índices antes de convertir.

### Aceptación

Sin errores WebGL/console en la matriz definida; picking limitado a una región razonable del cursor; resultados topológicos coherentes con el estado de clasificación.

---

## 11. P0-09 — Quality gate y cierre

**Tipo:** Integración final  
**Prioridad:** Bloqueante para cerrar P0

### Requisitos

- `typecheck` explícito y sin errores nuevos; los errores preexistentes deben estar documentados y no quedar ocultos.
- Tests completos verdes.
- Lint ejecutado; errores nuevos corregidos.
- Build de producción exitoso.
- E2E de Thermal y Topology verdes.
- Revisión del diff para confirmar que solo se cambiaron archivos dentro del alcance.
- Documentación de las limitaciones matemáticas remanentes.
- README actualizado para que al menos la lista de workspaces y comandos coincida con el código real, o abrir un P1 separado si no cabe sin ampliar alcance.

### Tratamiento de `ignoreBuildErrors`

No eliminar esta opción de forma impulsiva. Primero ejecutar TypeScript explícitamente y clasificar todos los errores. Retirar `typescript.ignoreBuildErrors: true` cuando el build normal pueda actuar como puerta de calidad sin ocultar fallos preexistentes. Si no se puede retirar dentro de P0, documentar la razón y mantener `tsc --noEmit` como puerta obligatoria en CI.

### Cierre P0

Marcar P0 como DONE solo cuando todas las tareas P0 aplicables estén aceptadas con evidencia. Si una tarea queda parcialmente resuelta, marcarla PARTIAL/BLOCKED y no cerrar el conjunto como completo.

---

## 12. P1 y P2: alcance posterior, no ejecutar durante P0

### P1 — ampliación de laboratorios y kernel

- ThermalField expresivo conectado al AST de Axiom.
- Campos 2D/3D, fuentes térmicas, propiedades de materiales, condiciones de frontera ampliadas y unidades físicas.
- Isótemas, perfiles, probes avanzados y comparación de resultados.
- Geometric Topology más robusta: superficies con más géneros, validación de embeddings y deformaciones.
- Abstract Topology: bases/subbases, productos, subespacios, topologías cociente y continuidad general, según alcance verificable.
- Especificar contratos de Mathematical Core: tipos de campos, unidades, resultados, errores, evaluación y metadatos experimentales.
- Sincronizar catálogo, README, Docs y páginas públicas.
- Terminar pendientes verificados del Ternary Beta, especialmente persistencia y controles de ejecución.
- Auditoría de regresión Quantum Lab.

### P2 — investigación y nuevas creaciones

- PDE & Fields Lab unificado.
- Computational/Algebraic Topology: complejos simpliciales y homología.
- Qutrit Lab y futura investigación ternario-cuántica; mantener separación entre lógica ternaria clásica y sistemas cuánticos de tres niveles.
- Sistema reproducible de experimentos, comparación de ejecuciones y exportación estructurada.
- Aceleración GPU donde exista justificación y validación numérica.

**Regla:** no adelantar elementos P1/P2 dentro de un ticket P0 por entusiasmo o conveniencia. Registrar la propuesta y mantener el alcance.

---

## 13. Protocolo de ejecución agentica

### División de roles recomendada

- **DeepSeek V4.1 Flash:** planificador/revisor principal; lectura de contexto, análisis de causas, revisión de decisiones técnicas y verificación crítica del reporte.
- **Nemotron 3.5 Lightning:** agente ejecutor de una tarea aislada, con archivos autorizados y criterios de aceptación concretos.
- **Humano/integrador:** decide alcance, aprueba cambios, revisa diffs, integra ramas y autoriza acciones irreversibles.

No ejecutar dos agentes sobre los mismos archivos a la vez. No pedir a ambos “arreglar AXIOM entero”.

### Ciclo por tarea

1. Entregar ambos archivos de `planes/` al agente.
2. Pedir una fase de **AUDIT ONLY**: leer, localizar símbolos, enumerar archivos/funciones, reproducir la causa y proponer pruebas. No editar.
3. Comparar el diagnóstico con código actual y aprobar alcance.
4. Asignar una sola tarea ID y permitir cambios solo en los archivos autorizados.
5. Pedir implementación mínima, tests y reporte.
6. Pedir a DeepSeek revisión independiente del diff y de las pruebas. El revisor no debe aceptar el resumen del implementador como evidencia.
7. Integrar solo después de revisar cambios y ejecutar el conjunto de pruebas.
8. Actualizar este plan con commit de cierre, pruebas y estado.

### Prompt de inicio para el planificador (DeepSeek)

```text
Lee completos estos archivos:
- planes/00_CONTEXT_AUDITORIA_AXIOM.md
- planes/01_PLAN_P0_RECUPERACION_AXIOM.md

Primero verifica el estado real del repositorio. No edites archivos todavía.
Tu tarea inicial es AUDIT ONLY: contrasta cada hallazgo P0 con el código actual, cita rutas y líneas, identifica si sigue vigente, si ya fue resuelto o si no se puede verificar. No inventes APIs ni resultados. Separa HECHOS, HIPÓTESIS y PREGUNTAS.
Entrega: (1) delta entre el contexto y HEAD, (2) lista P0 reordenada por dependencias, (3) archivos exactos permitidos por tarea, (4) pruebas que demostrarían cada corrección, (5) riesgos/regresiones. No marques nada como DONE sin ejecución verificable.
```

### Prompt de implementación para Nemotron

```text
Lee completos los dos documentos de planes/ y verifica el estado actual de Git.
Implementa únicamente la tarea [TASK-ID] del plan P0.
Antes de editar, reporta la causa con rutas y líneas actuales y confirma el alcance de archivos permitido.
No trabajes en otras tareas. No hagas refactors no relacionados, no agregues dependencias salvo justificación aprobada, no cambies algoritmos fuera del alcance, no ejecutes migraciones/deploy/push ni comandos destructivos.
Escribe o actualiza pruebas que fallen antes del arreglo y pasen después. Ejecuta los comandos exactos disponibles en package.json. Si no puedes ejecutar algo, marca NOT RUN.
Al terminar entrega el formato obligatorio de reporte del documento de contexto, un resumen del diff y limitaciones conocidas. No declares DONE si falta una prueba de aceptación.
```

### Prompt de revisión independiente para DeepSeek

```text
Revisa el diff de [TASK-ID] como auditor independiente. No confíes en el resumen del implementador.
Comprueba: (1) causa raíz, (2) alcance de archivos, (3) corrección matemática/funcional, (4) pruebas relevantes y si realmente detectan el bug, (5) regresiones, (6) errores de tipo/lint, (7) estados no probados.
Clasifica hallazgos por CRITICAL/HIGH/MEDIUM/LOW. Cita archivos y líneas. Si no tienes salida de comandos o navegador, no afirmes que se ejecutaron. Concluye APPROVE, REQUEST CHANGES o BLOCKED, con razones explícitas.
```

---

## 14. Reglas para reducir alucinaciones

1. **Una tarea por ejecución.** No usar instrucciones abiertas como “arregla todos los simuladores”.
2. **Rutas permitidas.** Toda tarea tiene un conjunto explícito de archivos editables.
3. **Evidencia primero.** El agente debe citar el código actual antes de describir una causa raíz.
4. **Tests que reproduzcan el bug.** Un test genérico de render no valida una interacción ni un algoritmo.
5. **No inventar contexto.** Si un archivo no existe o la arquitectura cambió, informar y detener esa parte.
6. **No simular ejecución.** Nunca aceptar texto que diga “tests passed” sin comando y salida.
7. **No permitir cambios globales innecesarios.** Especialmente configuración, lockfiles, dependencias, auth, DB y despliegue.
8. **Dos fases de razonamiento/acción.** Primero auditoría sin edición; después implementación aprobada.
9. **Revisión independiente.** Quien implementa no se autoaprueba.
10. **Cierre trazable.** Registrar commit, test, estado, riesgos y responsable.

---

## 15. Plantilla de estado por tarea

Actualizar al cerrar cada tarea:

```yaml
id: AX-P0-XX
title: "Nombre de la tarea"
status: NOT_STARTED # IN_PROGRESS | BLOCKED | PARTIAL | DONE
owner: ""
base_commit: ""
completion_commit: ""
files_allowed: []
files_changed: []
root_cause_evidence: []
tests_added: []
commands_run: []
results: []
browser_evidence: []
known_limitations: []
reviewer: ""
review_decision: PENDING # APPROVE | REQUEST_CHANGES | BLOCKED
```

---

## 16. Criterio final de éxito

P0 habrá cumplido su objetivo cuando AXIOM deje de mostrar laboratorios que parecen completos pero no están conectados o validados, y cuando los resultados relevantes puedan rastrearse hasta un modelo matemático, una implementación comprobada y una prueba reproducible.

**Primero operabilidad y verdad matemática. Después expansión.**
