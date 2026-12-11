# DECISION-TASK-003-ITER-2 — Integration, E2E, and merge readiness

Verified on 2026-12-11 on `cursor/axiom-p0-integration-039d` (this commit). Commands were run in this tree after merging `recovery/axiom-p0` @ `0d186fc`, `fix/thermal-p0` @ `c42f30d`, and `fix/topology-p0` @ `5c90717`. `main` (`94965f6`) was not modified. Deploy was not performed.

```yaml
task_id: TASK-003
iteration: 2
decided_by: integration (authorized E2E + merge preparation; deploy not authorized)
status: READY_FOR_HUMAN_MERGE
acceptance_criteria:
  - { id: AC1, met: true, evidence: "Probe callback is wired. Playwright click on /simulator/thermal shows finite readouts (uniform 1.0000; hot-center 0.3959 with gradient (-0.1188, 0.5206); edge 0.0014). FINDING-001 browser-verified." }
  - { id: AC2, met: true, evidence: "Unchanged from ITER-1: derivedFields unit tests included in the integrated 1809. FINDING-002 stays RESOLVED." }
  - { id: AC3, met: true, evidence: "Playwright: alpha fill 0.25 survives blur; uniform preset; gradient aria-pressed; Play advances Step 1/51 → 2/51; Reset time returns to 1; Reset All restores alpha 0.5, hot-center, temperature mode." }
  - { id: AC4, met: true, evidence: "Finite-space unit tests included in the integrated suite. Invalid topology example: Topology of X = no. FINDING-008/009/010 stay RESOLVED." }
  - { id: AC5, met: true, evidence: "Geometric panel shows ✓ Homeomorphic for torus → mug, χ = 0, closed manifold yes. FINDING-007/011/012 stay RESOLVED. FINDING-013 verdict is not presented as not-homeomorphic." }
  - { id: AC6, met: true, evidence: "Playwright: Geometric and Abstract tabs, invariants table, finite-space JSON. Homeomorphism (discrete rename) → ✓ Homeomorphism, bijective/continuous/inverse continuous yes." }
  - { id: AC7, met: true, evidence: "pnpm e2e: 3 passed in 11.8s. Chromium headless, SwiftShader. WebGL unmasked renderer ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero))), 52538 lit samples on a 1280×757 canvas. Pick hit vertex 684 and a miss (4 attempts)." }
  - { id: AC8, met: partial, evidence: "Suite 1809/1809, Turbopack production build PASS, E2E 3/3, 0 new tsc/eslint errors. Absolute tsc (1262) and eslint (100) still FAIL. ignoreBuildErrors left in place. FINDING-017 OPEN. FINDING-018 OPEN (P1)." }
gates:
  unit: PASS          # 141 files / 1809 tests
  e2e: PASS           # 3 tests, real Chromium + SwiftShader WebGL
  build: PASS         # next build (Turbopack) + standalone copy
  typecheck: FAIL_PREEXISTING   # 1262 errors, 0 new classes; TS2304 handleCanvasClick is gone (1263 → 1262)
  lint: FAIL_PREEXISTING        # 100 errors, 0 warnings, 0 in P0 files (baseline 101)
  qa: PASS_WITH_DOCUMENTED_EXCEPTION
  red_team: N/A
  appsec: N/A
blockers:
  - { id: FINDING-017, type: FUNCTIONAL, severity: HIGH, source: "ignoreBuildErrors still true; tsc 1262 and eslint 100 are pre-existing. Not fixed in this iteration, by instruction." }
  - { id: FINDING-018, type: FUNCTIONAL, severity: "MEDIUM (P1)", source: "README/catalog drift. Out of P0 scope. Still OPEN." }
overrides: []
required_action: >-
  A human may merge the integration PR into main. Do not deploy.
  FINDING-017 stays open until ignoreBuildErrors is removed after the TS/lint debt is actually fixed.
  FINDING-018 stays a P1 documentation item.
evidence_summary: |
  Integration
  - Branch cursor/axiom-p0-integration-039d from recovery/axiom-p0.
  - Merged origin/fix/thermal-p0 (ae50cd2) and origin/fix/topology-p0 (d69c437).
  - Only conflict: handoff_builder_thermal_final.yaml. Both lane documents are kept verbatim
    under thermal_lane (P0-03A) and topology_lane (P0-08).
  Toolchain
  - node v22.24.0, pnpm 10.33.4, `pnpm install --frozen-lockfile` (907 packages).
  - node_modules is a real directory, not a symlink.
  Unit tests (`pnpm test`, vitest 3.2.7, final run)
  - Test Files 141 passed (141)
  - Tests 1809 passed (1809)
  - Duration 24.66s
  - 1809 = historical base 1648 + thermal lane (+60 → 1708) + topology lane (+101 → 1749).
    The lane totals were not additive with each other; nothing was dropped.
  Typecheck (`pnpm exec tsc --noEmit --incremental false`, final run)
  - exit 2, 1262 errors: 931×TS5097, 288×TS2737, 41×TS2345, 2×TS2307.
  - No TS2304. The baseline TS2304 on ThermalWorkspace is gone.
  - e2e/ and playwright.config.ts are excluded from the app tsconfig so Playwright
    files are not counted as product type errors. They are executed by `pnpm e2e`.
  Lint (`pnpm exec eslint . -f json`, final run)
  - exit 1, 100 errors, 0 warnings, 9 files, all pre-existing react-hooks
    (refs 86, set-state-in-effect 9, set-state-in-render 4, immutability 1).
  - 0 errors in thermal, topo, derivedFields, e2e, or playwright.config.ts.
  - Historical baseline was 101. The extra error was in the pre-P0 ThermalWorkspace.
  Production build (`pnpm build`, Next.js 16.3.5)
  - Turbopack compiled successfully (final incremental compile ~761ms; first full compile 9.4s).
  - Log: "Skipping validation of types" because typescript.ignoreBuildErrors is still true.
  - Standalone copy (`cp .next/static` and `public` into `.next/standalone`) completed, exit 0.
  - The earlier Turbopack failure was the worktree symlink
    (`node_modules -> ../Axiom-Simulator/node_modules`). It does not reproduce with a real install.
    Webpack was not required.
  E2E (`pnpm e2e`, @playwright/test 1.65.2, Chromium 159.0.8154.6)
  - webServer: `node .next/standalone/server.js` on 127.0.0.1:3000 (`next start` warns and is the wrong server for output:standalone).
  - Launch flags: --use-gl=angle --use-angle=swiftshader --enable-webgl --ignore-gpu-blocklist --enable-unsafe-swiftshader.
  - 3 passed (11.8s), 0 retries, no unexpected pageerrors.
  - App: landing title AXIOM, hero "Open AXIOM" → /simulator home ("What do you want to explore?", Topology card).
  - Thermal: 2d canvas 1280×757, 238837 colored samples. Controls, reset, preset, and probe as in AC1/AC3.
  - Topology: WebGL context live. unmaskedRenderer = "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)".
    lit samples 52538 / 242240. Deform-mode pick selected vertex 684; a corner click missed (index -1).
    Abstract tab: invalid topology → Topology of X "no"; discrete rename → "✓ Homeomorphism".
  Browser fixes required for the E2E to be honest (not skipped)
  - Thermal parameter panel was a full-height hit target over the transport controls, so Play could not be clicked. The panel now sizes to its content and the toolbar is z-30.
  - Probe readout moved to the right of the panel so it does not cover Simulation Parameters.
  - Play / Reset time have aria-labels.
  - TopoSurface records the last deform pick (data-last-pick, "Pick: vertex N" / "Pick: no vertex") and keeps the drawing buffer so readPixels sees the presented frame.
  Screenshots (not committed): /opt/cursor/artifacts/e2e-01-landing.png through e2e-06-topology-finite-space.png, plus e2e-evidence.json.
change_summary: |
  Product code on top of the two fix branches is limited to making the P0 interactions observable and clickable in a real browser: thermal panel hit-testing, probe placement, control labels, topology pick readout, preserveDrawingBuffer.
  New: playwright.config.ts, e2e/p0-recovery.spec.ts, package.json script "e2e", tsconfig exclude for e2e, gitignore for Playwright output.
  ignoreBuildErrors was not removed.
notes: |
  READY_FOR_HUMAN_MERGE is not a deploy approval. Deploy remains unauthorized.
  Merging does not close FINDING-017 or FINDING-018.
```
