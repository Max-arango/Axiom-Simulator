# 01 — Modus operandi

Este documento recoge las reglas de operación bajo las que trabajó Grok Bot y cómo se aplicaron en la práctica.

## 1. Restricciones estrictas definidas por Maximiliano

### 1.1 Prohibición de agentes cloud de Cursor / Grok Build

Maximiliano fue **explícito y estricto**: **no usar Cursor**, es decir, no usar agentes cloud de Cursor ni Grok Build Cloud Agents. El objetivo era mantener una ejecución controlada, trazable y local, y **evitar gasto innecesario de tokens**.

En consecuencia, el trabajo de implementación se hizo con **agentes locales de OpenCode** (ver [`02-opencode-orchestration.md`](./02-opencode-orchestration.md)) ejecutados en worktrees de git, y las integraciones, verificaciones y publicaciones se hicieron con comandos git/pnpm directos. Ninguna de las ramas `agent/*` de esta jornada se generó con un agente cloud.

### 1.2 Estrategia híbrida de máquinas

- **Prioridad:** el **PC Linux local de Maximiliano** cuando está en línea.
- **Continuidad automática:** si el PC se apaga o se desconecta, el trabajo continúa en el computador de Grok Bot; y cuando Maximiliano avisa que apagó su PC mientras había un proceso corriendo, se le ofrece terminarlo en el computador de Grok Bot.

Ejemplo real: al iniciar la sincronización del changelog con los PRs #21–#23 y los motores de P3, el PC estaba desconectado y las ramas se prepararon en el computador de Grok Bot; cuando el PC volvió a estar en línea, quedó actualizado junto con el computador de Grok Bot tras el merge del PR #24.

### 1.3 Cero atajos de calidad

En todos los encargos a los agentes se prohibió explícitamente:

- `@ts-ignore` y `@ts-expect-error`
- `eslint-disable`
- `.skip` y `.only` en pruebas
- el tipo `any`

Además, se exigió que la interfaz **no duplicara matemática del dominio**: toda la lógica ternaria vive en `src/lib/ternary/*`.

### 1.4 Política obligatoria de merge

Ningún PR entró a `main` sin cumplir, en orden:

1. **Gate local completo** en el worktree: `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build`.
2. **GitHub Actions validate en verde** (el workflow `.github/workflows/ci.yml` ejecuta `pnpm install --frozen-lockfile`, `prisma generate`, `typecheck`, `lint`, `test` y `build`).
3. **Vercel Preview en estado READY**.
4. **Verificación HTTP 200** de las rutas afectadas en el preview (por ejemplo `/ternary`, `/changelog` y `/simulator`).
5. **Squash-merge** a `main` fijando el SHA de la cabeza del PR, para que no se mergee una revisión distinta de la verificada.

### 1.5 Flujo seguro de git push

Para publicar ramas se usó un flujo que **no toca ni ensucia el árbol de trabajo local** de Maximiliano:

1. En el computador de Grok Bot se genera un `git bundle` con la rama a publicar.
2. El bundle se transfiere al PC de Maximiliano.
3. Desde el PC se hace `git push` de la rama a GitHub usando el bundle como fuente.
4. Los bundles temporales se **borran en ambas máquinas** después del push.

## 2. Ciclo de trabajo por fase

1. **Planificar:** dividir la fase en carriles (*lanes*) independientes con propiedad exclusiva de archivos.
2. **Aislar:** crear un `git worktree` por rama `agent/*` a partir de `main`.
3. **Delegar:** lanzar un agente OpenCode por carril con un encargo preciso (documentos permitidos, archivos permitidos, entregables y comandos de verificación).
4. **Revisar y verificar:** comprobar el `git diff` de cada carril (que solo contenga los archivos asignados), correr el gate local y hacer commit desde el orquestador.
5. **Integrar:** unir los carriles en una rama `agent/pN-integration` con merges `--no-ff`, cablear exportaciones (`src/lib/ternary/index.ts`) e interfaz (`ternary-lab.tsx`).
6. **Publicar y mergear:** bundle → push → PR → CI + Vercel Preview → squash-merge.
7. **Sincronizar:** dejar `main` al día en ambas máquinas y reportar a Maximiliano.

## 3. Comunicación con Maximiliano

Grok Bot reportó avances por fases, con SHAs, números de PR y conteos de pruebas reales, y atendió cambios de prioridad en el camino (por ejemplo, la falta de acceso al Ternary Lab desde `/simulator` o la petición del rediseño visual) abriendo ramas independientes sin frenar la fase en curso.
