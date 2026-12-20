# Changelog

Shipped milestones for AXIOM Simulator, taken from git history. There are no git tags. The `package.json` version at every commit below is **0.2.1**. Dates are the anchor commit's author-date calendar day.

The same entries render in the app at [`/changelog`](https://axiom-simulator.vercel.app/changelog).

## Phase P4.2 — Noisy simulation, density matrices, and Research workbench — 2026-12-19

Anchor: [`b2c213b`](https://github.com/Max-arango/Axiom-Simulator/commit/b2c213b0e9527706aadf84aa80fe51a2278197a4) (merge of pull request #32). It introduces 1- and 2-qutrit density-matrix simulation, Kraus noise channels (depolarizing, dephasing, amplitude damping), fidelity vs ideal metrics, and the Research tab for seeded noise sweeps with SVG charts and canonical digests.

### Added

- **Density-matrix engine and Kraus noise channels** (`b2c213b`, pull request #32). `src/lib/qutrit/density.ts` and `noise.ts` provide 1/2-qutrit density matrix evolution, purity, and Kraus channels for depolarizing, dephasing, and amplitude damping noise.
- **Noisy circuit simulation and fidelity** (`b2c213b`, pull request #32). `src/lib/qutrit/noisy-circuit.ts` and `fidelity.ts` compute the noisy density-matrix evolution and the fidelity of the noisy density matrix against the ideal statevector.
- **Research tab with noise sweeps and SVG chart** (`b2c213b`, pull request #32). `src/components/qutrit/research-panel.tsx` adds the Research tab for deterministic seeded noise sweeps, featuring an SVG chart, a canonical digest, and JSON export, plus noise controls in the workbench.

## Phase P4.1 — Projective measurement, shot sampling, and circuit persistence — 2026-12-13

Anchor: [`f8304dd`](https://github.com/Max-arango/Axiom-Simulator/commit/f8304dd0be09a588234b055168cdb113bfb5d4c2) (merge of pull request #31). It adds full-register projective measurement with state collapse, seeded shot sampling, initial state selection, circuit step reordering, and JSON/localStorage persistence.

### Added

- **Full-register measurement and shot sampling** (`f8304dd`, pull request #31). `src/lib/qutrit/measurement.ts` implements projective measurement in the computational basis (1/2 qutrits) with state collapse and seeded shot sampling via `mulberry32`.
- **Circuit persistence and initial state selector** (`f8304dd`, pull request #31). `src/lib/qutrit/serialization.ts` and `qutrit-lab.tsx` add JSON import/export, `axiom.qutrit.` localStorage persistence, and an initial state selector.

### Fixed

- **Step reordering and register-wide measurement fix** (`f8304dd`, pull request #31). The circuit builder adds step reordering and insertion, and a review fix makes measurement in 2-qutrit mode cover the whole register instead of only the first qutrit.

## Phase P4 — Independent Qutrit Lab engine, workbench UI, and /simulator index — 2026-12-12

Anchor: [`81cdfa0`](https://github.com/Max-arango/Axiom-Simulator/commit/81cdfa0063c25dc0a618a9041466947d1b0fc423) (merge of pull request #29). It introduces Phase P4, an independent Qutrit Lab with a C^3/C^9 quantum simulation engine (ADR-008 isolated from ternary code), a rich workbench UI at `/qutrit`, lab indexer integration, and 30 engine tests.

### Added

- **Independent qutrit simulation engine (ADR-008)** (`81cdfa0`, pull request #29). `src/lib/qutrit/` provides complex arithmetic, C^3/C^9 statevectors, density matrices, purity, von Neumann entropy, 8D Gell-Mann Bloch vectors, exact unitary single/two-qutrit gates, mulberry32 seeded shot sampler, and 4 presets with zero imports from ternary code (ADR-008).
- **Qutrit Lab workbench UI and /simulator integration** (`81cdfa0`, pull request #29). `src/app/qutrit/` and `src/components/qutrit/` add the Qutrit Lab workbench (metrics bar, 1/2-qutrit mode, presets, circuit builder, statevector, density heatmaps, Gell-Mann panels, step scrubber, keyboard shortcuts), registered in `/simulator`, search, header, landing labs index and sitemap.

### Verified

- **Qutrit engine tests and ADR-008 boundary verification** (`81cdfa0`, pull request #29). Verified with 30 qutrit engine unit tests (`src/lib/qutrit/qutrit.test.ts`), component tests, and ADR-008 boundary checks.

## Ternary Lab keyboard shortcuts and Playwright E2E suite — 2026-12-12

Anchor: [`1b6880b`](https://github.com/Max-arango/Axiom-Simulator/commit/1b6880b6e6a8c3733d0bf2f928e93dfd7025afce) (merge of pull request #28). It adds Quantum-Lab-style keyboard shortcuts, an accessible help panel, unit tests, and a 7-test deterministic Playwright suite for `/ternary`.

### Added

- **Quantum-Lab-style keyboard shortcuts and help panel** (`1b6880b`, pull request #28). `src/components/ternary/workbench/keyboard-shortcuts.tsx` adds 1-9/0 module switching, `b` system toggle, `?` help modal, and `Esc` dismissal with a typing guard and accessible help panel.

### Verified

- **Deterministic Playwright E2E test suite** (`1b6880b`, pull request #28). `e2e/ternary-lab.spec.ts` adds a 7-test deterministic Playwright test suite covering navigation, conversion, arithmetic, simulation, and keyboard shortcuts.

## Changelog sync for PRs #25–#26 and grokbot markdown formatting — 2026-12-12

Anchor: [`61e59d3`](https://github.com/Max-arango/Axiom-Simulator/commit/61e59d3d1abb5bba7165314527de2047946f14bd) (merge of pull request #27). It adds bilingual changelog entries for PRs #25 and #26, updates changelog tests to 15 releases, and adds inline backtick formatting to the five `grokbot/` documentation files.

### Added

- **Changelog entries and Grok Bot documentation formatting** (`61e59d3`, pull request #27). `src/data/changelog.ts` and `CHANGELOG.md` add entries for PRs #25 and #26, `src/simulator/changelog.test.ts` updates expectations to 15 releases, and the 5 `grokbot/` markdown files receive inline backtick formatting without content changes.

## grokbot/ documentation — 2026-12-11

Anchor: [`8dd7ade`](https://github.com/Max-arango/Axiom-Simulator/commit/8dd7ade04a8142bfe908fe8121a124d85ed051bb) (merge of pull request #26). It adds the `grokbot/` documentation folder describing how Grok Bot operated, in five files and 385 insertions.

### Added

- **grokbot/ documentation folder** (`8dd7ade`, pull request #26). `grokbot/README.md`, `grokbot/01-modus-operandi.md`, `grokbot/02-opencode-orchestration.md`, `grokbot/03-progress-and-roadmap.md`, and `grokbot/04-architecture-and-decisions.md` (5 files, 385 insertions) describe how Grok Bot operated.

## Ternary Lab P3 — 2026-12-11

Anchor: [`1656dbd`](https://github.com/Max-arango/Axiom-Simulator/commit/1656dbd24de23eb23bc37bf1a497831b971ca124) (merge of pull request #25). It lands Ternary Lab Phase P3, the Research Workbench, deterministic experiments, and a binary baseline comparator.

### Added

- **Research metrics and binary baseline** (`1656dbd`, pull request #25). `src/lib/ternary/research-metrics.ts` adds `computeCircuitMetrics`, `computeSwitchingActivity`, `computeConversionCost`, and `compareWithBinaryBaseline` with explicit assumptions.
- **Deterministic, versioned experiment manager** (`1656dbd`, pull request #25). `src/lib/ternary/experiments.ts` adds a deterministic seeded generator (`mulberry32`), a versioned experiment config, parameter sweeps, strict serialization, a canonical digest, a reproducibility check, and 5 presets.
- **Tenth Research tab and workbench** (`1656dbd`, pull request #25). The 10th tab "Research" is rendered by `ResearchWorkbench` (`src/components/ternary/research-workbench.tsx`) under Research & Reproducibility, with a preset selector, an editable seed, reproducibility verification with digest, a sweep table, JSON export, and a binary baseline comparator.

### Verified

- **Full suite green and roadmap complete** (`1656dbd`, pull request #25). Verified with 182 test files and 2,355 tests green. Phase P3 completes the roadmap P0 -> P3.

## Ternary Lab · scientific workbench UI — 2026-12-11

Anchor: [`e6d8a88`](https://github.com/Max-arango/Axiom-Simulator/commit/e6d8a88a18225aaedcb275980869ff794e0f9708) (merge of pull request #23). The Ternary Lab gets a full-bleed, Quantum-Lab-style scientific workbench.

### Added

- **Quantum-Lab-style workbench shell and metrics bar** (`e6d8a88`, pull request #23). A full-bleed shell with header, back link to `/simulator`, Balanced/Unbalanced system switcher (`workbench/system-switcher.tsx`) and live status pill, plus the `TernaryMetricsBar` telemetry strip (`workbench/metrics-bar.tsx`: system, alphabet, tryte radix `3^6 = 729`, active module, classical logic badge).
- **Grouped module navigation and contextual side panel** (`e6d8a88`, pull request #23). `workbench/module-nav.tsx` and `workbench/modules.ts` group the modules into Circuits & Execution, Logic & Tables, and Representation & Arithmetic while preserving all 9 tabs and accessibility; `workbench/context-panel.tsx` adds a contextual side panel with trit legend, domain reference, and classical ternary scope note.
- **Restyled circuit and sequential workbenches** (`e6d8a88`, pull request #23). Color-coded gate chips (`workbench/gate-chip.tsx`), trit badges (`trit-cell.tsx`), inspector cards, and monospace traces in the circuit editor and the sequential workbench. Classical ternary logic only; no quantum semantics.

### Verified

- **Workbench interaction tests** (`e6d8a88`, pull request #23). `src/components/ternary/workbench.test.tsx` uses jsdom and Testing Library, with `@testing-library/dom`, `@testing-library/react`, and `jsdom` added as dev dependencies.

## Ternary Lab P2 — 2026-12-11

Anchor: [`fafcea2`](https://github.com/Max-arango/Axiom-Simulator/commit/fafcea26e661ed8a99cc00f40c4cbd74739f3a19) (merge of pull request #22). The circuit graph validator, the sequential execution engine, and the ninth Sequential tab land.

### Added

- **Circuit graph validator and reference evaluator** (`fafcea2`, pull request #22). `src/lib/ternary/circuit-validator.ts` adds `validateCircuitGraph` (IDs, references, port bounds, duplicate drivers, floating inputs, domain closure, and cycle detection that reports the exact `cyclePath`), `evaluateReferenceCombinational`, and `verifyCircuitAgainstTruthTable` (exhaustive `3^n`).
- **Sequential execution engine** (`fafcea2`, pull request #22). `src/lib/ternary/sequential.ts` adds clock, `TRIT_REG`, `TRYTE_REG`, and `TRIT_MEM` elements, a deterministic step / run / reset API, execution traces, `validateSequential`, and presets such as "Ternary Ring Counter (mod 3)". Both modules are exported from `src/lib/ternary/index.ts`.
- **Sequential tab** (`fafcea2`, pull request #22). The 9th tab "Sequential" in `/ternary` is rendered by `SequentialWorkbench` (`src/components/ternary/sequential-workbench.tsx`) with presets, Step / Run / Reset controls, register and memory state, an execution trace, and combinational graph validation with `3^n` verification, covered by `circuit-validator.test.ts`, `sequential.test.ts`, and `sequential-workbench.test.tsx`.

## Ternary Lab in the /simulator labs indexer — 2026-12-11

Anchor: [`afe62a8`](https://github.com/Max-arango/Axiom-Simulator/commit/afe62a8802145a0d51d94f5931fb601b6327710d) (merge of pull request #21). The Ternary Lab appears in the `/simulator` labs indexer.

### Added

- **Ternary Lab card, search entry and navigation link in /simulator** (`afe62a8`, pull request #21). A Ternary Lab card linking to `/ternary` in the `/simulator` home grid ("All workspaces", `src/simulator/components/HomeView.tsx`), a new "lab" search kind in `src/simulator/search/mathSearch.ts` (ternary, trit, tryte, ternario) handled in `src/simulator/App.tsx`, and a "Ternary Lab ↗" link in the `ModeNav` workspace switcher.

### Verified

- **Indexer tests and metadata** (`afe62a8`, pull request #21). The `/simulator` metadata description and keywords mention the Ternary Lab (`src/app/simulator/page.tsx`), the indexer tests live in `src/simulator/simulator-index-ternary.test.ts`, and `workspaceMetadata` stays pinned to the 13 routed modes.

## Ternary Lab P1 — 2026-12-11

Anchor: [`5beb5e5`](https://github.com/Max-arango/Axiom-Simulator/commit/5beb5e5971f5dc975d1dee4d4816f8d5d844d127) (merge of pull request #19). The P1 explorers, the logical waveform engine, and the landing labs index landed on top of the public Ternary Lab.

### Added

- **Four new explorers and eight tabs** (`5beb5e5`, pull request #19). `TryteInspector` (Tryte tab), `TruthTableExplorer` (Truth Table tab), `MultiTritArith` (Multi-Trit tab), and `LogicalWaveform` (Waveform tab), with a responsive bar of 8 tabs: Converter, Tryte, Gates, Truth Table, Arithmetic, Multi-Trit, Circuits, Waveform.
- **Logical waveform engine** (`5beb5e5`, pull request #19). `src/lib/ternary/waveform.ts` is pure and UI-free: it samples logical trit levels through an ordered stimulus, with exhaustive and preset stimulus generators, hold/ramp/sweep stimuli, and domain-closure checks. It is never a physical voltage (ADR-007), and it is exported from `src/lib/ternary/index.ts`.
- **Ternary Lab moves to the landing labs index** (`5beb5e5`, pull request #19). Removed from the top navbar (`src/components/landing/navbar.tsx`) and listed in `landingLabIndex` (`src/data/workspaces.ts`, used by `workspaces-section.tsx`), plus a sitemap entry.

### Verified

- **Public changelog for the public Ternary Lab and P0** (`5beb5e5`, pull request #19). Added to `CHANGELOG.md` and `src/data/changelog.ts`.

## Ternary Lab public · P0 — 2026-12-11

Anchor: [`76ec76b`](https://github.com/Max-arango/Axiom-Simulator/commit/76ec76b326ae33dd5f6867ac78df4ac1b98352e3) (merge of pull request #18). The P0 ternary architecture and hardening landed on top of the public Ternary Lab.

### Added

- **Ternary Lab opens to the public** (`078c7a0`, pull request #17). The limited-beta gate was removed, so `/ternary` is reachable without an access guard or beta badges.
- **P0 ternary architecture and contracts** (`76ec76b`, pull request #18). ADR-001 through ADR-008 in `docs/ternary/ADR-P0.md`, plus versioned Zod v1 contracts under `src/lib/ternary/contracts/`.

### Fixed

- **Bug A and Bug B closure** (`76ec76b`, pull request #18). Domain closure for `bCOMPARE` and `uCOMPARE`, BigInt safe-integer conversion in `convert.ts` with `neg()` validation, guarded balanced ↔ unbalanced switching for `SUM`/`CARRY` (`SystemSwitchBlockedError`), and an exhaustive `3^n` QA suite.

## Thermal Lab P3 · lanes A and C — 2026-12-11

Anchor: [`9ceac56`](https://github.com/Max-arango/Axiom-Simulator/commit/9ceac5615e0ea4f77427eb984ee8b2b288f2a431) (merge of pull request #16). Lane A hardens the numerics and adds a validated Web Worker solver; lane C improves canvas performance.

### Added

- **Validated Web Worker solver protocol** (`9ceac56`, pull request #16). `solverProtocol.ts`, `solverWorker.ts`, and `solverClient.ts` add a worker solver with a client fallback. Messages carry data only, and incoming messages are treated as untrusted.
- **Lane C canvas performance** (`9ceac56`, pull request #16). A cached 256-entry colormap LUT (`colormaps.ts`), grid-resolution painting through a reusable scratch canvas (`paintPlate.ts`), and batched flux and isotherm strokes (`fluxOverlay.ts`, `isotherms.ts`).

### Fixed

- **Lane A numerical hardening** (`9ceac56`, pull request #16). Reject infinite or non-increasing grids (`grid.ts`), warn on non-monotone Crank-Nicolson (`crankNicolson.ts`), guard against overflow with hypot (`derivedFields.ts`), and compute the FTCS range in a single pass (`solver.ts`).

## Thermal Lab · scientific instrument — 2026-12-11

Anchor: [`42f79e7`](https://github.com/Max-arango/Axiom-Simulator/commit/42f79e7680c7cbeb0bca716dd9799e7421b526fa) (merge of pull request #15). The lab becomes a scientific instrument with six presets, colormaps, overlays, telemetry, and export.

### Added

- **Six physical presets** (`42f79e7`, pull request #15). `src/thermal/presets.ts` adds Copper Heat Conduction, Thermal Dipole (Source & Sink), Adiabatic Hot Spot, Standing Thermal Wave (AST Field), Stiff Large-Step Showcase (Crank-Nicolson), and Aluminum Quench / Multi-Source Plate.
- **Colormaps, overlays, telemetry, and export** (`42f79e7`, pull request #15). Perceptually uniform inferno, viridis, magma, plasma, and coolwarm colormaps (`src/thermal/colormaps.ts`), isotherms, a normalized heat-flux overlay (`fluxOverlay.ts`), probe telemetry (`telemetry.ts`), and JSON/CSV/PNG export. Existing playback, probe, and FTCS contracts are unchanged.

### Verified

- **Browser coverage** (`42f79e7`, pull request #15). `e2e/thermal-lab-viz.spec.ts`.

## Core hardening · quantum, topology, heat — 2026-12-11

Anchor: [`1c83be0`](https://github.com/Max-arango/Axiom-Simulator/commit/1c83be085df1ce8505300d0dd086e0a31f170daf) (merge of pull request #14). Quantum entropy, embeddings, homology, and heat time-stepping are hardened.

### Added

- **Coplanar overlap detection and exact Betti numbers** (`1c83be0`, pull request #14). Topology detects coplanar non-adjacent triangle overlaps in the shared plane (`embedding.ts`) and computes exact simplicial Betti numbers over Z2 and Q (`homology.ts`), shown in `TopoView` and the inspector.
- **Crank-Nicolson solver and field snapshots** (`1c83be0`, pull request #14). An unconditionally stable Crank-Nicolson solver (`crankNicolson.ts`) and JSON/CSV field snapshots (`fieldSnapshot.ts`).

### Fixed

- **Quantum entropy and result finiteness** (`1c83be0`, pull request #14). A Bloch-radius excess of at most `1e-9` is projected onto the unit ball, and larger radii are rejected (`density.ts`). `MathResult` `hasValue` uses the same depth-capped finiteness walk as `exact` (`result.ts`, `CONTRACT.md`).

## Thermal Lab showcase · changelog — 2026-12-11

Anchor: [`644a6d5`](https://github.com/Max-arango/Axiom-Simulator/commit/644a6d584b7a40662a9b40e7714e78a94c932adc) (merge of pull request #13). The Thermal Lab is showcased on the landing page and the P0/P1 changelog is published.

### Added

- **Bilingual Thermal Lab section** (`644a6d5`, pull request #13). A bilingual section on the landing page (`src/components/landing/thermal-section.tsx`) with a route to the lab, plus a landing language toggle (`lang-toggle.tsx`).
- **Public changelog and /changelog page** (`644a6d5`, pull request #13). `CHANGELOG.md`, `src/data/changelog.ts`, the `/changelog` page (`src/app/changelog/`), and a sitemap entry document the P0 and P1 milestones.

### Verified

- **CI and browser coverage** (`644a6d5`, pull request #13). CI generates the Prisma client before typecheck (`.github/workflows/ci.yml`), and browser coverage lives in `e2e/landing-changelog.spec.ts`.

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
