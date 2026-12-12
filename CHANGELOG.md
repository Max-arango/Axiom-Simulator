# Changelog

Shipped milestones for AXIOM Simulator, taken from git history. There are no git tags. The `package.json` version at every commit below is **0.2.1**. Dates are the anchor commit's author-date calendar day.

The same entries render in the app at [`/changelog`](https://axiom-simulator.vercel.app/changelog).

## Ternary Lab public · P0 — 2026-12-11

Anchor: [`76ec76b`](https://github.com/Max-arango/Axiom-Simulator/commit/76ec76b326ae33dd5f6867ac78df4ac1b98352e3) (merge of pull request #18). The P0 ternary architecture and hardening landed on top of the public Ternary Lab.

### Added

- **Ternary Lab opens to the public** (`078c7a0`, pull request #17). The limited-beta gate was removed, so `/ternary` is reachable without an access guard or beta badges.
- **P0 ternary architecture and contracts** (`76ec76b`, pull request #18). ADR-001 through ADR-008 in `docs/ternary/ADR-P0.md`, plus versioned Zod v1 contracts under `src/lib/ternary/contracts/`.

### Fixed

- **Bug A and Bug B closure** (`76ec76b`, pull request #18). Domain closure for `bCOMPARE` and `uCOMPARE`, BigInt safe-integer conversion in `convert.ts` with `neg()` validation, guarded balanced ↔ unbalanced switching for `SUM`/`CARRY` (`SystemSwitchBlockedError`), and an exhaustive `3^n` QA suite.

## P1 Complete — 2026-12-11

Anchor: [`cdb7cb0`](https://github.com/Max-arango/Axiom-Simulator/commit/cdb7cb0efe29a770271c837f7e8b1948c8dba7fb) (merge of pull request #12). The README at this commit records Vitest 3 (1991 tests).

### Added

- **Thermal Lab P1** (`49709a7`, from `f10a157`). 2D heat conduction, AST temperature fields `T(x, y, t)` (`ThermalField`), material presets Copper, Aluminum, Water, Air, and Glass, Gaussian heat sources and sinks, Dirichlet and adiabatic boundaries, real-time marching-squares isotherms, adiabatic energy conservation, and continuous Play, Pause, and Step.
- **Topology P1** (`931b577`, from `a65274d`). Intrinsic orientability, the Klein bottle, the real projective plane RP², connected sums of k copies of RP², the genus-2 pretzel, embedding checks, and finite point-set topology.
- **Mathematical Core, ternary persistence, and Quantum Lab** (`05a164e`, merged as `ef4443e`). `MathResult` contract, the ternary JSON trust boundary, and quantum invariants (statevector norm, unitary gates, Bloch ball, Born rule).

### Fixed

- **Thermal Play keeps advancing** (`f10a157`, end-to-end expectation in `30cefe3`). Playback chains frames instead of stopping after one.
- **Saddle isotherms** (`958eaf6`). Marching squares joins a saddle through the inside center of the bilinear cell.

### Verified

- Pull request #12 merged Wave 1 and Wave 2 onto `main` at `cdb7cb0`. The recorded gate is `typecheck`, `lint`, Vitest, a Next.js build that typechecks, and Playwright (`pnpm e2e`).

## P1 Wave 1 — static gate and 13 workspaces — 2026-12-11

Anchor: [`62dd6fe`](https://github.com/Max-arango/Axiom-Simulator/commit/62dd6fe9da05974f247e78d6529e3af58e7ebf05) (merge of pull request #7, FINDING-017).

### Added

- **Thirteen routed workspaces** (`e71478c`, search index `a635202`). Home, public metadata, docs, search, and the sitemap name Calculator, Fractal Lab, Bloch Sphere, Quantum Lab, 4D, Topology, Dynamics, Dynamics 3D, Game of Life, Inspector, Notebook, Docs, and Thermal Lab.

### Verified

- **FINDING-018** merged as `814a03c` (pull request #6). Routes, the home grid, docs, and the landing catalog stay on those 13 workspaces.
- **FINDING-017** closed in `e8d985c` and merged as `62dd6fe`. `typescript.ignoreBuildErrors` was removed. CI runs `pnpm typecheck`, `pnpm lint` (0 warnings), `pnpm test`, and `pnpm build`. Playwright remains `pnpm e2e`.

## P0 recovery confirmation — 2026-12-11

Anchor: [`2d0eea9`](https://github.com/Max-arango/Axiom-Simulator/commit/2d0eea9687be4b7289eb0c46ad7bb505e5f0d412) (merge of pull request #5).

### Fixed

- **Thermal probe** (`2c804e0`, pull request #3). The probe reads the grid node under the cursor.
- **Isolated vertices** (`1f428f4`, pull request #4). Topology does not classify a mesh that still has isolated vertices.

### Verified

- The independent P0 integration review merged as `2d0eea9`, on top of the recovery at `dfa2613`.

## P0 recovery — 2026-12-10

Anchor: [`dfa2613`](https://github.com/Max-arango/Axiom-Simulator/commit/dfa261332427b4d0c5cafdd7a033551d7ea59610) (merge of pull request #1).

### Added

- **Playwright gate** (`dbed32b`). Browser coverage for the landing page, the simulator home, and the repaired thermal and topology flows.

### Fixed

- **Thermal P0-01..03** (`c42f30d`). Probe callback, pure derived fields, and persistent controls.
- **Topology P0-04..08** (`5c90717`). Finite-space validation, mesh invariants, the topology UI, and picking.

### Verified

- Pull request #1 merged as `dfa2613`, the recovery baseline later confirmed by `2d0eea9`.
