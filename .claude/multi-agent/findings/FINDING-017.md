# FINDING-017 — Validación insuficiente del proyecto (P0-E)

- **id:** FINDING-017
- **severity:** HIGH (bloqueante del gate de calidad; P0-E)
- **status:** CLOSED
- **área:** Calidad global — pipeline de validación
- **signature:** `project-insufficient-validation-gate`
- **origen:** Contexto histórico + baseline ejecutado por Orchestrator (TASK-002)

## Descripción
`next.config.ts` configura `typescript.ignoreBuildErrors: true`: un build exitoso no prueba tipado correcto. No existen pruebas de navegador para los flujos interactivos de Thermal y Topology; el registro histórico de 1648 pruebas no prueba que una referencia de evento de React no esté rota. Evidencia REPORTED/HISTORICAL del baseline 2026-12-07 (logs raíz borrados): `vitest` PASS 136 archivos / 1648 tests; `tsc --noEmit` FAIL 1263 errores en 315 archivos (`ThermalWorkspace:772 TS2304` confirmado); `eslint` FAIL 101 errores; `build` timeout 600s y reintento exit 135; E2E BLOQUEADO.

## Método de verificación
Pipeline con `tsc --noEmit` explícito; E2E con navegador cuando el entorno lo permita; fijar/erradicar errores preexistentes antes de retirar la excepción; quality gate final P0-09.

## Historial
- 2026-12-06: abierto (P0-E del contexto; confirmado por baseline).
- 2026-12-07: OPEN — depende de P0-07/P0-08/P0-09 y de decisiones sobre configs globales (restringidas).
- 2026-12-11 (ITER-2): E2E ya existe (`pnpm e2e`, 3/3) y el build Turbopack pasa, pero `ignoreBuildErrors` sigue activo. `tsc --noEmit` exit 2 con 1262 errores (931 TS5097, 288 TS2737, 41 TS2345, 2 TS2307) y `eslint .` exit 1 con 100 errores, todos preexistentes, 0 nuevos. No se retira la excepción. Sigue OPEN.
- 2026-12-11 (independent QA integration, commit `7f693f0`): still OPEN. Re-measured on the merged tree: `pnpm exec tsc --noEmit --incremental false --pretty false` exit 2, 1262 errors (TS5097 931, TS2737 288, TS2345 41, TS2307 2). `pnpm exec eslint . -f json` exit 1, 100 errors, none in the thermal or topology files this integration touched. `pnpm build` exit 0 and still prints `Skipping validation of types`. `ignoreBuildErrors` was not changed. No new error class. P0-09 stays PARTIAL.
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck; cifras marcadas REPORTED/HISTORICAL, no logs recuperados.
- 2026-12-11: **CLOSED**. Re-measured on `main` `2d0eea9` before the fix, then again after it. No `@ts-ignore`, `@ts-expect-error`, `any` casts, or `eslint-disable` were added.

## Cierre (2026-12-11)

Baseline re-run on `2d0eea9` before any edit:

| Command | Exit | Result |
|---|---:|---|
| `pnpm exec tsc --noEmit --incremental false --pretty false` | 2 | **1262** errors: 931×TS5097, 288×TS2737, 41×TS2345, 2×TS2307 |
| `pnpm exec eslint . -f json` | 1 | **100** errors, 0 warnings, 9 files (`react-hooks/refs` 86, `set-state-in-effect` 9, `set-state-in-render` 4, `immutability` 1) |

Root cause and fix, one class at a time:

1. **TS5097 (931).** Imports end in `.ts`/`.tsx` while `allowImportingTsExtensions` was off. `tsconfig.json` already had `noEmit: true` and `moduleResolution: "bundler"`, which is the condition TypeScript requires. Set `allowImportingTsExtensions: true`. The bundler (Vitest, Turbopack) already accepted those extensions.
2. **TS2737 (288).** BigInt literals in `src/simulator/mathlab/numberTheory` under `"target": "ES2017"`. Raised `target` to `ES2020`. `lib` was already `esnext`, so this only unlocks the literal syntax. Number-theory algorithms were not rewritten.
3. **TS2345 (41).** Empty arrays (`const sections = []`, `const classProps = []`, `const eigProps = []`, `const decompProps = []`) were inferred as `never[]` under `strict`. Annotated them as `Section[]` or `Property[]` in the seven inspector modules. The remaining error was `Dynamics3DView.tsx`: `let normRes` was implicit `any`, so `hasValue` inferred `value` as `unknown`. Annotated `let normRes: MathResult<number[]>`.
4. **TS2307 (2).** `examples/websocket/frontend.tsx` imports `socket.io-client` and `examples/websocket/server.ts` imports `socket.io`. Those packages are not dependencies, nothing else imports them, and ESLint already ignores `examples/**`. Excluded `examples` from the app `tsconfig`. That does not hide a product import.

ESLint (100 → 0), without disabling `react-hooks/refs`, `set-state-in-effect`, `set-state-in-render`, or `immutability`:

- Latest-value refs in `DynamicsView` and `Dynamics3DView` are written in `useLayoutEffect`, not during render.
- Values the sidebar paints (3D HUD, 2D trajectory readout, pan cursor) are React state published from event handlers and the animation loop. Render does not read those refs.
- `makeSystem` failures are derived from `useMemo` instead of `setState` inside it.
- Click-to-place disarms when the 3D model changes by adjusting state during render. Basin progress clears the same way when the 2D system identity changes; the effect only retargets the sampler.
- `useIsMobile` and the carousel scroll flags use `useSyncExternalStore`. Saved circuit names are the same kind of store over `localStorage` (stable snapshot, `getServerSnapshot` of `[]`).
- Admin load and the initial auth refresh start from a timer callback. `loadAll` / `refresh` set state only after `await`, but this ESLint version treats any `setState` reachable from the effect function as synchronous, including after `await`. The timer keeps that update off the effect's synchronous turn. Auth still subscribes to `onAuthStateChange`. The initial `getUser()` is not inside that callback, because Supabase awaits `INITIAL_SESSION` while holding its auth lock. A missing Supabase client starts with `loading === false` instead of an effect; the unused `configError` state was removed.
- WebGL setup failure in `FractalCanvas` is reported from `requestAnimationFrame`.
- `draw` in `Dynamics3DView` is invoked through a ref assigned in layout, because the animation effect is declared before `const draw` and the immutability rule rejected that forward reference.

`typescript.ignoreBuildErrors` was removed from `next.config.ts`. `package.json` gained `"typecheck": "tsc --noEmit"` and `"packageManager": "pnpm@10.33.4"`. `.github/workflows/ci.yml` runs `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` on push to `main` and on pull requests.

After the fix (same commands, this change):

| Command | Exit | Result |
|---|---:|---|
| `pnpm typecheck` (`tsc --noEmit`) | 0 | **0** errors |
| `pnpm exec tsc --noEmit --incremental false --pretty false` | 0 | **0** errors |
| `pnpm lint` (`eslint .`) | 0 | **0** errors, 0 warnings |
| `pnpm exec vitest run` | 0 | **141** files, **1829** passed, 0 failed |
| `pnpm build` | 0 | Log contains `Running TypeScript` and `Finished TypeScript`. It does **not** contain `Skipping validation of types`. |
| `pnpm e2e` | 0 | **14** passed |

FINDING-018 files (`README.md`, `src/data/workspaces.ts`, `HomeView`, landing/OG copy) were not edited.
