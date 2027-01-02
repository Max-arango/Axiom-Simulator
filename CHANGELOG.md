# Changelog

Shipped milestones for AXIOM Simulator, taken from git history. There are no git tags. The `package.json` version at every commit below is **0.2.1**. Dates are the anchor commit's author-date calendar day.

The same entries render in the app at [`/changelog`](https://axiom-simulator.vercel.app/changelog).

## Series, finite sums, infinite sums, and convergence tests in /calc — 2027-01-02

Anchor: [`3520786`](https://github.com/Max-arango/Axiom-Simulator/commit/3520786aa17c6fcf69a498c2906454747baec882) (series and natural-language commit on `feat/calc-v2-pr2`, pull request #63, stacked on #62). It adds series in /calc (Taylor/Maclaurin with order, e.g. series sin(x) to order 7 = x - x^3/6 + x^5/120 - x^7/5040; finite sums, e.g. sum k^2 from k=1 to 10 = 385; infinite sums, e.g. sum 1/n^2 = pi^2/6, sum 1/n^4 = pi^4/90; convergence tests, e.g. does sum 1/n converge -> diverges; plot of function vs Taylor polynomial; series example chips), rule-based EN/ES natural-language input without LLM showing "Interpreted as"/"Interpretado como" (derivada de x al cuadrado -> 2x; what is the derivative of x^2? -> 2x), exact definite integrals (integrate x^2 from 0 to 1 = 1/3), fully Spanish results in ES mode (tables in the active language only, no English "and"); removed duplicated expressions in results; bounded y-range for plot tan(x), with example chips in English and Spanish and both themes. Package version 0.2.1.

## Trigonometry, user functions, calculus, conics, geometry and plots in /calc — 2027-01-02

Anchor: [`c2c537c`](https://github.com/Max-arango/Axiom-Simulator/commit/c2c537c6727e6e7aaf72959cbd5f4fbb20d0521d) (extended math commit on `feat/calc-v2-pr1`, pull request #62). It adds exact trigonometry and trigonometric equations, user-defined functions, calculus with steps, conic sections, geometry, and SVG plots to /calc, with example chips in English and Spanish and both themes. Package version 0.2.1.

### Added

- **Exact trigonometry and trigonometric equations** (`c2c537c`). /calc now computes exact trigonometric values and general solutions to trigonometric equations (sin(pi/6) = 1/2; solve tan(x)=1 gives x = π/4 + πk), with local computation in the browser.
- **User-defined functions** (`c2c537c`). Users can define, evaluate, edit, and delete their own functions (f(x) = x^2 + 1, f(3) = 10).
- **Derivatives, integrals, and limits with steps** (`c2c537c`). /calc computes derivatives, derivatives at a point, indefinite and definite integrals, and limits with steps.
- **Conics, geometry, and plots** (`c2c537c`). /calc adds conic sections with exact foci and eccentricity, geometry (distance, lines, midpoints, areas, volumes), and SVG plots, with example chips for each area, in English and Spanish and both themes.

### Fixed

- **Calculus and function handling** (`c2c537c`). Derivative at a point no longer prints a redundant fraction; undefined functions return a symbolic derivative f'(x); user-defined functions are expanded in calculus and plot queries; unknown words return a translated error instead of incorrect multiplication.

### Verified

- **Extended math unit and e2e coverage** (`c2c537c`). Unit tests per module and e2e/calc-v2.spec.ts cover these areas, including 360 px mobile.

## Axiom Calculator area in the simulator — 2027-01-02

Anchor: [`7f0d463`](https://github.com/Max-arango/Axiom-Simulator/commit/7f0d463910f7739bdf7b0dabf9b5615764bc7200) (Axiom Calculator area commit on `feat/simulator-calc-area`, pull request #61). It adds an Axiom Calculator navigation entry and home card to /simulator with a quick calculation form that opens /calc, while keeping the existing graphing workspace /simulator/calculator unchanged. Package version 0.2.1.

### Added

- **Axiom Calculator navigation, home card, and quick calculation form** (`7f0d463`). /simulator now includes an Axiom Calculator / Calculadora Axiom navigation entry in both the SSR shell and interactive workspace navigation, plus a home card linking to /calc with an icon, description, and tags covering arithmetic, algebra, proofs (demostraciones), ternary, qutrits, and T9. A quick calculation form on the simulator home sends a typed query to /calc#q=<encoded query>. The area supports EN/ES and both themes, and the existing graphing workspace /simulator/calculator is unchanged.

### Verified

- **Simulator Calculator unit and e2e coverage** (`7f0d463`). Adds src/simulator/simulator-index-calc.test.ts and e2e/simulator-calc.spec.ts covering the navigation entry, home card, quick calculation form, and bilingual/theme behavior.

## Step-by-step proofs in the local calculator — 2026-12-30

Anchor: [`9f19ef9`](https://github.com/Max-arango/Axiom-Simulator/commit/9f19ef9cc317ad568f8af72ce29d2ad3d6719cbc) (step-by-step proofs commit on `feat/calc-proofs`, pull request #60). It adds step-by-step proofs to /calc with numbered justifications, bilingual proof examples, and verifiable checks across algebra, ternary logic, qutrit gates, and the Axiom-T9 CPU. Package version 0.2.1.

### Added

- **Step-by-step proofs in /calc** (`9f19ef9`). /calc recognizes proof queries triggered by demuestra, demostrar, prueba que, prove, show that, verify, or verifica and returns Proved, False with a counterexample, or Not proved within limits. Proofs show numbered steps with justifications rendered in KaTeX. The engine checks polynomial and rational identities with the denominator domain stated, induction for sums of k, k^2, k^3 and geometric sums, exhaustive ternary case tables, qutrit unitarity and matrix identities with exact Q(ω) arithmetic or a stated numeric tolerance, and T9 range facts and programs verified by execution. Results link to /ternary, /qutrit, and /cpu, and the Proofs / Demostraciones example chips cover each proof kind.

### Fixed

- **Proof soundness and false equation guidance** (`9f19ef9`). Proof checking was hardened so conjunctions, negations, trapped T9 programs, sqrt, and qualifiers cannot produce false Proved verdicts. Equations that are not identities are reported as not an identity with a counterexample and a suggestion to use solve, in English and Spanish.

## Local calculator for ternary, qutrit, Axiom-T9 CPU, and algebra — 2026-12-29

Anchor: [`a37ab81`](https://github.com/Max-arango/Axiom-Simulator/commit/a37ab81d4e93ce3376de9add9c4b24f120df5787) (calculator fixes commit on `feat/calc-wolfram`, pull request #59). It adds a new /calc page with a fully local calculation engine, step-by-step results, and links that open matching results in the Ternary, Qutrit, and CPU labs, plus a share link for /cpu. Package version 0.2.1.

### Added

- **Calculator page /calc** (`a37ab81`). /calc evaluates arithmetic with exact fractions, linear and quadratic equations, polynomial simplification, balanced ternary conversions, arithmetic and gates, qutrit gates and states, and Axiom-T9 encoding, instruction explanations, and programs. Every result shows the interpretation, the answer, and step-by-step details in English and Spanish. The page keeps a local history, supports share links with `#q=`, and offers example queries for each domain. When a result corresponds to a lab, an "Open in lab" link loads it in /ternary, /qutrit, or /cpu.
- **Share links for the Virtual CPU** (`a37ab81`). /cpu gains a Share button and `#s=` links that load a shared program, with readable errors for invalid links in English and Spanish.

### Fixed

- **Calculator query classification and robustness** (`a37ab81`). NEG, MIN, and MAX with trit literals are evaluated as ternary gates instead of CPU instructions, single-line `run` programs, `resuelve` equations, and reversed truth-table queries are recognized, and a CPU program that runs past its last instruction without HALT ends with a clear explanation instead of an OUT_OF_BOUNDS trap. Clear and Clear history remove the `#q=` hash so a reload does not restore the cleared query, browser Back and Forward move between calculations, the interpretation label is shown once, over-limit input is not stored in history or the URL, and a blocked localStorage no longer raises an error. Scrollable result tables and traces are keyboard focusable, and the active language button meets WCAG AA contrast. Follow-up fixes: a multiline arithmetic expression such as 2 + 3 * 4 followed by + 1 on the next line is evaluated as arithmetic unless the lines look like real T9 assembly, arithmetic results show intermediate reductions in precedence order (2 + 3 * 4 becomes 2 + 12, then 14), and the shared theme toggle label follows the selected language in English and Spanish. Commit: 17b11b5.

## Stability, accessibility, and performance fixes across Ternary, Qutrit, and CPU labs — 2026-12-29

Anchor: [`1740fae`](https://github.com/Max-arango/Axiom-Simulator/commit/1740faed5d1189a24014a7eec088a8e32059388e) (re-QA fixes commit on `fix/qa-p2-labs`, pull request #58). It resolves QA findings and improves usability and resource use in /ternary, /qutrit, and /cpu, with more complete Spanish translations and a document language that follows the selected language. Package version 0.2.1.

### Fixed

- **Ternary Lab mobile header and Spanish workbench** (`d1abc49`). /ternary uses a compact two-row mobile header that shrinks from 371 px to about 105 px at 360 px and scrolls away with the page. Its modules, gate descriptions, validation messages, and sharing errors are available in Spanish. Fixes also cover stale gate tooltips, empty circuits, cyclic shared links, sequential preset inputs, automatic evaluation after input changes, restored circuit names, shortcuts dialog and node accessibility, light-theme output contrast, and mobile tab scrolling hints.
- **Qutrit Lab bounded imports, shared links, and accessible controls** (`17ac80e`, `9f1e41a`, `a64de50`, `6993b71`). /qutrit rejects imported files over 256 KB and circuits over 512 steps with translated messages while keeping the current circuit. Shared #s= links load in the same tab, and sharing notices are available in English and Spanish. The angle and step sliders expose accessible names and values. Docs and Math render formulas correctly, the 3D viewer supports keyboard rotation and a fallback message, mobile theme and undo/redo buttons use clear SVG icons, metrics and presets are translated, and the Math tab renders only expanded steps to reduce memory and DOM usage.
- **Virtual CPU consistent execution, bounded imports, and contrast** (`3b8d8eb`). /cpu blocks Run, Step, and Play after the source is edited or imported, or when assembly fails, until the program is assembled again. Ctrl/Cmd+Enter assembles from inside the editor, and Play stops at Max Cycles. Imports over 64 KB or 2,000 lines are rejected with clear messages. Both themes meet WCAG AA contrast and show visible keyboard focus. Empty programs are rejected, all assembler errors are reported together, presets and errors are translated into Spanish, and long execution traces render far fewer DOM nodes.
- **Document language follows lab settings** (`6993b71`). Each of the three lab pages sets the document language to English or Spanish after hydration, matching the selected language, and restores the previous document language when leaving the lab.

### Verified

- **Lab regression and Playwright coverage** (`6993b71`). Adds unit and component regression tests in src/lib/cpu, src/lib/qutrit, src/lib/ternary, src/components/cpu, src/components/qutrit and src/components/ternary, extends e2e/cpu-lab.spec.ts, and adds e2e/qutrit-qa-p2.spec.ts and e2e/ternary-qa-p2.spec.ts.

- **Re-QA follow-up fixes for the three labs** (`1740fae`). /cpu disables Play and the Space shortcut once the CPU is halted or trapped, lets the import error banner be dismissed, clears it on edit, preset, assemble, reset, and language change, translates schema validation details into Spanish, and labels the trace expansion button with the total row count. /qutrit keeps the current circuit when a same-tab #s= link is invalid, renders the P1 and P2 docs formulas without KaTeX errors, shows palette tooltips for P1, P2, and CZ3 without raw TeX braces, and translates the error for saved circuits over 512 steps. /ternary loads same-tab #s= share links without a reload and keeps the current circuit when a link is invalid, stops the header from sticking below the large breakpoint and keeps the Spanish desktop header on one row, localizes the default circuit name and gives it an accessible label, uses singular "1 trit" in Research, asks for confirmation before resetting an edited circuit, gives the module scroll buttons distinct labels, and evaluates saved circuits when they are loaded.

## Qutrit Lab interactive 3D Bloch-analog viewer — 2026-12-25

Anchor: [`2c81f31`](https://github.com/Max-arango/Axiom-Simulator/commit/2c81f314f1d5d7fd7bd77013a57a193a6407ffdc) (merge of pull request #54). It adds an interactive 3D Bloch-analog viewer to the /qutrit Phases panel, grounded in three peer-reviewed representations of SU(3) / spin-1 state space, as mathematical state-space geometry only. Package version 0.2.1.

### Added

- **Majorana stars and spin-1 Husimi Q surface** (`2c81f31`, pull request #54). src/lib/qutrit/bloch3d.ts and src/components/qutrit/qutrit-bloch-3d.tsx add the default view: the spin-1 Husimi surface Q(θ,φ) = ⟨n|ρ|n⟩ plus the two Majorana stars (1932) for numerically pure states, with basis mapping |0⟩, |1⟩, |2⟩ ↔ |+1⟩, |0⟩, |−1⟩; mixed states show a stars-undefined badge.
- **Ω₃ (SU(3)) sections and polarization ellipsoid** (`2c81f31`, pull request #54). The viewer also draws Ω₃ sections (Goyal et al., J. Phys. A 49, 165203, 2016) with the exact det ρ ≥ 0 boundary for (λ₃,λ₈,λ₁), (λ₁,λ₂,λ₈), (λ₁,λ₄,λ₆) and (λ₁,λ₂,λ₃), and the polarization ellipsoid (Kurzyński et al., Phys. Rev. A 93, 062126, 2016) with a = ⟨S⟩ and degenerate det R ≈ 0 handling.
- **Dependency-free canvas viewer with orbit controls** (`2c81f31`, pull request #54). A DPR-aware canvas renderer with drag-to-orbit and reset, dark and light themes, EN/ES, a 360px layout, and a q₀/q₁/q₂ selector for multi-qutrit registers; the existing SU(2) disks, HSV wheel and Argand clocks stay unchanged.

### Verified

- **3D viewer unit and Playwright coverage** (`2c81f31`, pull request #54). Adds src/lib/qutrit/bloch3d.test.ts, src/components/qutrit/qutrit-bloch-3d.test.tsx and e2e/qutrit-3d-bloch.spec.ts.

## Ternary Lab circuit editor aligned with the wire-schematic design — 2026-12-25

Anchor: [`9a1e95f`](https://github.com/Max-arango/Axiom-Simulator/commit/9a1e95f4adca106ad06e35389cc8c67ab43fda51) (merge of pull request #53). It replaces the card-and-dropdown depth columns of the classical /ternary circuit editor with a wire schematic canvas aligned with the Qutrit Lab and Quantum Lab designs, keeping classical ternary DAG semantics, persistence, share URLs and drag-and-drop. Package version 0.2.1.

### Added

- **Schematic canvas with input rails, gate tiles and output probes** (`9a1e95f`, pull request #53). src/components/ternary/circuit/circuit-canvas.tsx adds a dotted-grid canvas with IN · t1..tk · OUT column headers, left rail-head pills that cycle the trit value on click, category-colored gate tiles (unary, binary, COMPARE) with live trit badges, and right-hand OUT probes.
- **Orthogonal signal-colored wires and node inspector** (`9a1e95f`, pull request #53). src/components/ternary/circuit/circuit-wires.tsx and circuit-layout.ts route orthogonal SVG wires colored by live trit value, with fan-out junctions and dashed stubs for unwired ports; circuit-inspector.tsx opens a panel below the canvas for port wiring, label/value editing and delete.

### Verified

- **Layout and editor tests for the schematic** (`9a1e95f`, pull request #53). Adds circuit-layout.test.ts and extends circuit-editor.test.tsx and e2e/ternary-lab.spec.ts with schematic, inspector, delete and 360px checks; ADR-008 isolation kept with no cross-lab imports.

## Qutrit Lab lazy Phases, Math and Docs tabs with 3-qutrit UI polish — 2026-12-23

Anchor: [`b549fd2`](https://github.com/Max-arango/Axiom-Simulator/commit/b549fd20acce3e3edfc5bed10c8cfb104700d853) (merge of pull request #52). It wires the Wave 2B panels into /qutrit as lazy Phases, Math and Docs tabs and polishes the 3-qutrit UI. Package version 0.2.1.

### Added

- **Lazy Phases, Math and Docs tabs** (`b549fd2`, pull request #52). src/components/qutrit/qutrit-lab.tsx loads the Phases/Fases (key 5), Math/Matemática (key 6) and Docs (key 7) tabs with next/dynamic, feeds them the live circuit snapshot, and adds click-to-docs buttons on placed gates and under the palette hover card.

### Fixed

- **Sidebar initial-state quick buttons and mobile overlap fixes** (`b549fd2`, pull request #52). Fixes a bug where |001⟩ in 2/3-qutrit mode set wire q0 instead of the last wire; hover tooltips are suppressed below 640px, the page header is sticky only from lg up, the wire column header keeps the delete button clear of the label, and the Math panel intro renders its inline KaTeX.

### Verified

- **Wave 2C component and E2E tests** (`b549fd2`, pull request #52). Adds qutrit-2c-wire.test.tsx and extends e2e/qutrit-p1-ux.spec.ts (GHZ3, Phases/Math/Docs, EN/ES, 360px) and e2e/qutrit-lab.spec.ts (tab count 7).

## Qutrit Lab standalone gate docs, phase and math derivation panels — 2026-12-23

Anchor: [`6ef2390`](https://github.com/Max-arango/Axiom-Simulator/commit/6ef23909189e18e3771f11ddbd501f346bc4d3e8) (merge of pull request #51). It adds three standalone bilingual panels and shared KaTeX helpers under src/components/qutrit, not yet wired into qutrit-lab.tsx. Package version 0.2.1.

### Added

- **GateDocsPanel, PhasePanel and MathPanel** (`6ef2390`, pull request #51). gate-docs-panel.tsx lists all 19 gates with search, category pills and a detail card; phase-panel.tsx draws a probability-simplex triangle per qutrit, SU(2) phase disks, an HSV phase wheel and Argand clocks; math-panel.tsx shows a symbolic/polar derivation with a step timeline.
- **Shared KaTeX helpers and panel styles** (`6ef2390`, pull request #51). qutrit-katex.tsx adds QutritTex, QutritMathText and renderQutritTex and imports katex.min.css; qutrit-panels.css adds shared tokens aligned with qutrit-theme.css.

## Qutrit Lab circuit UX: drag-reorder, delete, 3-qutrit mode, initial states and tooltips — 2026-12-23

Anchor: [`02d64fe`](https://github.com/Max-arango/Axiom-Simulator/commit/02d64fe6e610ac155f8445cbc1db53c6205cdfd6) (merge of pull request #50). It upgrades the /qutrit circuit editor with placed-gate drag and drop, deletion, a 1 | 2 | 3 mode switcher, per-wire initial states and gate tooltips. Package version 0.2.1.

### Added

- **Placed-gate drag and drop and deletion** (`02d64fe`, pull request #50). Placed gates can be reordered to any slot or moved across wires (moveStep, moveStepToWire in gate-dnd.ts), with Escape or drop-outside cancelling; each placed gate gets an accessible × button and Delete/Backspace removes the selected gate.
- **3-qutrit mode, per-wire initial states and tooltips** (`02d64fe`, pull request #50). A 1 | 2 | 3 mode switcher shows three wires with connectors across q0..q2 and the QUTRIT_PRESETS_3Q presets; per-wire initial-state selects (|0⟩, |1⟩, |2⟩, |+⟩, |ω⟩, |ω²⟩, (|0⟩+|1⟩)/√2) persist in initialQutrits and #s= share URLs; palette and placed gates show bilingual tooltips.

## Qutrit engine extended to 3 qutrits with phase, math derivation and bilingual gate docs — 2026-12-23

Anchor: [`48c59fb`](https://github.com/Max-arango/Axiom-Simulator/commit/48c59fb363378c8f5d79d0705c81226eba7d3763) (merge of pull request #49). It extends the qutrit simulation engine and data layer to 1, 2 and 3 qutrits (Hilbert space up to C^27) and adds phase, derivation and gate-documentation data. Package version 0.2.1.

### Added

- **1/2/3-qutrit states, gates, noise and serialization** (`48c59fb`, pull request #49). src/lib/qutrit/state.ts, circuit.ts, density.ts, measurement.ts, gates.ts, noise.ts and noisy-circuit.ts support 3 qutrits with stride-based gate and Kraus updates; serialization.ts adds v1/v2 documents with per-qutrit initial states, and QUTRIT_PRESETS_3Q adds ghz3, sum-chain-3 and fourier-entangle-3.
- **Phase extraction, math derivation and bilingual gate docs** (`48c59fb`, pull request #49). phase.ts extracts per-basis and relative phases, math-derivation.ts builds a step-by-step LaTeX derivation of the circuit, and src/components/qutrit/gate-docs.ts adds EN/ES documentation for each gate; the canvas renders q₀/q₁/q₂ rows in mode 3.

### Verified

- **3-qutrit engine tests** (`48c59fb`, pull request #49). Adds qutrit-3q.test.ts, phase.test.ts, math-derivation.test.ts and gate-docs.test.tsx, plus qutrit-lab-mode3.test.tsx.

## P1 portability: WebGL fallbacks, mobile layouts, landing 320px fix and PWA manifest — 2026-12-23

Anchor: [`0cd4072`](https://github.com/Max-arango/Axiom-Simulator/commit/0cd407225354dfc9eaf646a057d41975d1452784) (merge of pull request #42). It adds WebGL fallbacks and context-loss recovery, mobile layouts at 360px, a landing fix at 320px and a PWA manifest. Package version 0.2.1.

### Added

- **WebGL fallbacks and context-loss recovery** (`0cd4072`, pull request #42). webgl/WebGLStatus.tsx adds useWebGLStatus and WebGLStatusOverlay, wired into Bloch Sphere, Fractal Lab, 4D, Topology, Calculator 3D and Quantum Lab spheres, with a reload on webglcontextrestored.
- **Mobile layouts and PWA manifest** (`0cd4072`, pull request #42). /simulator/life stacks vertically below md, WorkspaceShell and the Fractal panel turn the control panel into a bottom sheet on mobile, and public/manifest.webmanifest is linked from the root layout metadata.

### Fixed

- **Landing horizontal overflow at 320px** (`0cd4072`, pull request #42). The engine-section connector label and the instrument-frame meta label can wrap or shrink, bringing the landing scrollWidth from 326 to 320.

## SSR shell for /simulator and paused idle or hidden animation loops — 2026-12-22

Anchor: [`bb3a4dd`](https://github.com/Max-arango/Axiom-Simulator/commit/bb3a4ddb79c754e5a4155fe7af64c95ced3b0f4f) (merge of pull request #48). It renders an SSR shell for /simulator and /simulator/[workspace] and pauses idle or hidden requestAnimationFrame loops. Package version 0.2.1.

### Added

- **SSR shell and lazy workspace views** (`bb3a4dd`, pull request #48). src/app/simulator/simulator-shell.tsx and simulator-client.tsx render the launcher or workspace frame in the initial HTML, and src/simulator/App.tsx lazy-loads the heavy workspace views.
- **Visibility and idle guards for animation loops** (`bb3a4dd`, pull request #48). src/simulator/lib/raf-guard.ts adds createManagedRafLoop, createDemandRaf and subscribeVisibility, wired into App, GraphView, FractalCanvas, LifeCanvas, LifeView, Plot4D, TopoSurface, ThermalWorkspace, DynamicsView and Dynamics3DView.

### Verified

- **rAF guard tests and FCP coverage** (`bb3a4dd`, pull request #48). Adds src/simulator/lib/raf-guard.test.ts and e2e/simulator-p0-fcp-raf.spec.ts.

## Lazy-loaded non-default modules in /ternary and /qutrit — 2026-12-22

Anchor: [`fe5b6b3`](https://github.com/Max-arango/Axiom-Simulator/commit/fe5b6b32183b360ffe83a7d3a9c2f0b230bac68a) (merge of pull request #46). It lazy-loads non-default modules in /ternary and /qutrit with next/dynamic. Package version 0.2.1.

### Added

- **next/dynamic loading for lab modules** (`fe5b6b3`, pull request #46). /ternary keeps the Converter static and loads the other nine modules via next/dynamic with a theme-aware skeleton; /qutrit keeps Statevector and the circuit canvas static and lazy-loads Density Matrix, Gell-Mann, Research and the shortcuts dialog.

## Virtualized 729-row Von Neumann RAM table in /cpu — 2026-12-22

Anchor: [`ea480ef`](https://github.com/Max-arango/Axiom-Simulator/commit/ea480ef0ab66a024561ea9e4e5ece5f6c50a89e3) (merge of pull request #47). It renders only the visible RAM rows in /cpu instead of mounting all 729 rows. Package version 0.2.1.

### Added

- **Windowed RAM list** (`ea480ef`, pull request #47). src/components/cpu/ram-inspector.tsx mounts only the visible window with a fixed 30px row pitch and 8-row overscan inside a spacer of exact height; jumps, the Non-zero filter, PC/SP/Written styling, EN/ES and themes are preserved, and jumped-to rows are highlighted and focused.

### Verified

- **Playwright coverage for RAM windowing** (`ea480ef`, pull request #47). e2e/cpu-lab.spec.ts adds checks for DOM size, scroll windowing, jumps and filtering.

## Bundle trim: deduplicated Inter font, lazy Supabase Auth and no eager Zod in client serialization — 2026-12-22

Anchor: [`59b2b37`](https://github.com/Max-arango/Axiom-Simulator/commit/59b2b376620ff22b4b9c58f8f5dc7422cf3f30d5) (merge of pull request #45). It reduces initial JS and font payloads by deduplicating the Inter font, lazy-loading Supabase Auth and replacing eager Zod in client serialization. Package version 0.2.1.

### Added

- **Deduplicated Inter font and deferred Supabase Auth** (`59b2b37`, pull request #45). src/app/globals.css drops redundant @font-face rules for fonts already self-hosted via next/font/local, and src/components/auth/auth-provider.tsx dynamically imports the Supabase client only when a session, auth callback or auth action needs it.
- **Zero-dependency validators in client serialization** (`59b2b37`, pull request #45). src/lib/share-url.ts, src/lib/cpu/serialization.ts and src/lib/qutrit/serialization.ts replace runtime zod imports with TypeScript validators behind a SafeParseSchema<T> interface.

## P1 UX upgrades for Qutrit Lab — 2026-12-21

Anchor: [`a50410e`](https://github.com/Max-arango/Axiom-Simulator/commit/a50410eec355c8b8e564631efa5bfd7de533726f) (merge of pull request #44). It adds a theme toggle, EN/ES, keyboard shortcuts with help, undo/redo, drag-and-drop gates and mobile touch targets to /qutrit. Package version 0.2.1.

### Added

- **Theme and language toggles** (`a50410e`, pull request #44). A light/dark toggle scoped to /qutrit is persisted in axiom-qutrit-theme, and an EN/ES toggle synced with axiom-lang translates the header, toolbar, palette, tabs, canvas and shortcuts dialog.
- **Keyboard shortcuts, undo/redo and drag-and-drop gates** (`a50410e`, pull request #44). use-qutrit-shortcuts.ts and shortcuts-dialog.tsx add playhead, step, undo/redo, clear, tab and ? help shortcuts; palette gates can be dropped onto q₀/q₁ wire lanes and step slots; controls get at least 40px touch targets on mobile.

## P1 UX upgrades for Ternary Lab — 2026-12-21

Anchor: [`cd51507`](https://github.com/Max-arango/Axiom-Simulator/commit/cd51507d9388d2572bcc6af5690d05734afa608a) (merge of pull request #43). It adds a theme toggle, ES/EN, drag-and-drop gates and mobile touch targets to /ternary. Package version 0.2.1.

### Added

- **Theme and language toggles** (`cd51507`, pull request #43). workbench/preferences.tsx adds a dark/light toggle persisted in axiom-ternary-theme and an ES/EN toggle persisted in axiom-lang, both SSR-safe.
- **Drag-and-drop gates and mobile touch targets** (`cd51507`, pull request #43). Palette chips can be dropped onto the circuit canvas to add a gate, and controls inside the /ternary workbench get at least 40px touch targets below 640px.

## P1 UX upgrades for the Axiom-T9 lab — 2026-12-21

Anchor: [`ad38103`](https://github.com/Max-arango/Axiom-Simulator/commit/ad38103d5df49c661ba74be52694994e99dcaabb) (merge of pull request #41). It adds a theme toggle, keyboard shortcuts with help, ES/EN and mobile touch targets to /cpu. Package version 0.2.1.

### Added

- **Theme, language and shortcuts** (`ad38103`, pull request #41). src/components/cpu/lab-toolbar.tsx and cpu-prefs.ts add a light/dark toggle persisted in axiom-cpu-theme and an EN/ES toggle synced with axiom-lang; shortcuts Space, S, R, Ctrl/Cmd+Enter and ? open a shortcuts dialog.

### Fixed

- **Mobile touch targets and metrics separators** (`ad38103`, pull request #41). Interactive controls are at least 40px tall below sm, and the metrics-bar pipe separators are hidden below sm to remove a dangling separator on 360/390px.

## Ternary Lab UI/UX and circuit editor polish — 2026-12-20

Anchor: [`d6d6bd4`](https://github.com/Max-arango/Axiom-Simulator/commit/d6d6bd494146ac33ac583caed241d4a7288f47dd) (merge of pull request #40). It polishes the /ternary shell, module navigation, circuit editor and module views as a presentation-only change. Package version 0.2.1.

### Added

- **Workbench shell, module navigation and module views** (`d6d6bd4`, pull request #40). ternary-lab.tsx, module-nav.tsx and metrics-bar.tsx restyle the header, metric pills and grouped module navigation; converter, tryte inspector, gate explorer, truth table, arithmetic, multi-trit and waveform views get card layouts.
- **Circuit editor diagram polish** (`d6d6bd4`, pull request #40). circuit/circuit-editor.tsx groups the toolbar and gate palette and lays out node cards by dependency depth with colored rails, kind badges and live trit values.

## Qutrit Lab UI/UX polish with a Quantum Lab-style wire circuit canvas — 2026-12-20

Anchor: [`8544497`](https://github.com/Max-arango/Axiom-Simulator/commit/8544497a31f3883ccdbd52cb4b2df3331acc214c) (merge of pull request #39). It polishes /qutrit with a wire circuit canvas and restyled panels, limited to src/components/qutrit. Package version 0.2.1.

### Added

- **Wire circuit canvas and grouped gate palette** (`8544497`, pull request #39). circuit-wire-canvas.tsx draws q0/q1 rails, per-step columns, control/target connectors for CSUM/CZ3/SWAP3, a step scrubber and per-step move/duplicate/remove actions; the palette is grouped by family with color-coded chips.

### Fixed

- **Restyled panels and mobile ordering** (`8544497`, pull request #39). Header, metrics, presets, statevector, density, Gell-Mann and research panels are restyled; below lg the circuit and visualizers render before the palette, and the empty-circuit hint wraps instead of clipping.

## Axiom-T9 Virtual CPU UI/UX and visual hierarchy polish — 2026-12-20

Anchor: [`5a2a2ca`](https://github.com/Max-arango/Axiom-Simulator/commit/5a2a2ca0b899c961e537719c3fd8180b460177cb) (merge of pull request #38). It aligns /cpu and its workbench panels with the laboratory design tokens and upgrades the editor, registers, RAM and trace views. Package version 0.2.1.

### Added

- **Editor gutter, ISA guide, registers, RAM and trace** (`5a2a2ca`, pull request #38). The assembly editor gets a line-number gutter with the active PC line, preset descriptions and a collapsible ISA guide; registers, RAM and the execution trace get color-coded balanced ternary trits and change highlights.

### Fixed

- **Laboratory tokens and transport controls** (`5a2a2ca`, pull request #38). The /cpu page and panels use the light/dark laboratory tokens, removing broken vermilion classes and dark-only surfaces; transport controls add timed Play/Pause auto-stepping with a speed selector while keeping Run to HALT.

## URL-shareable circuit links for /ternary and /qutrit — 2026-12-20

Anchor: [`01e8de9`](https://github.com/Max-arango/Axiom-Simulator/commit/01e8de9d0bf0896fd36d2e50caaa5409ffca2427) (merge of pull request #37). It adds Share URL buttons to /ternary and /qutrit that encode the circuit in a #s= fragment, with a JSON download fallback for oversized circuits. Package version 0.2.1.

### Added

- **Lab-agnostic share URL codec** (`01e8de9`, pull request #37). src/lib/share-url.ts encodes a base64url envelope {v:1, lab, data} as #s=v1b.…, with no imports from the ternary, qutrit or cpu modules.
- **Share buttons and validated restore** (`01e8de9`, pull request #37). /qutrit and /ternary decode and validate a #s= fragment on mount through a hydration-safe snapshot; a corrupt link shows a safe error notice and keeps the defaults.

## Specialized labs landing section, metadata, docs, CONTRIBUTING and brand cleanup — 2026-12-20

Anchor: [`0acf962`](https://github.com/Max-arango/Axiom-Simulator/commit/0acf962e0335d3b3ed15e6047d5cea239587489a) (merge of pull request #36). It adds a data-driven bilingual specialized labs section, updates metadata and docs, adds CONTRIBUTING.md and removes legacy brand references. Package version 0.2.1.

### Added

- **Labs data, landing section and metadata** (`0acf962`, pull request #36). src/data/labs.ts and src/components/landing/labs-section.tsx add the bilingual #labs section for Ternary Lab, Qutrit Lab and Virtual CPU Axiom-T9; root and /ternary metadata name the labs, and /simulator Docs gains a bilingual Specialized Labs section.
- **CONTRIBUTING guide and brand cleanup** (`0acf962`, pull request #36). CONTRIBUTING.md documents setup, ADR-008 isolation and the quality gate; legacy Mathematics-simulator references are removed from robots.txt, the open-source section, site.ts, layout.tsx and worklog.md, and stale hardcoded counts are replaced with timeless phrasing.

## Bilingual Who We Are / ¿Quiénes somos? landing section — 2026-12-20

Anchor: [`c3c4f2e`](https://github.com/Max-arango/Axiom-Simulator/commit/c3c4f2e8f8bdf967a9dba3928fd6ec563381c7d7) (direct commit on `main`). It adds a bilingual Who We Are / ¿Quiénes somos? section with the author profile to the landing page. Package version 0.2.1.

### Added

- **About section and navbar link** (`c3c4f2e`, direct commit on `main`). src/components/landing/about-section.tsx adds the #quienes-somos section with the author profile and GitHub and LinkedIn links, and navbar.tsx adds an About link to /#quienes-somos.

### Verified

- **Landing About Playwright coverage** (`c3c4f2e`, direct commit on `main`). e2e/landing-about.spec.ts checks that the About section renders, switches language and links to /#quienes-somos.

## Phase 2 — Axiom-T9 Virtual CPU workbench UI (/cpu) and /simulator integration — 2026-12-20

Anchor: [`48a3704`](https://github.com/Max-arango/Axiom-Simulator/commit/48a3704729836f573ede27c4deaeaf7d640d4a41) (merge of pull request #35). It adds the interactive /cpu workbench UI and integrates it into /simulator, the landing catalog and the sitemap. Package version 0.2.1.

### Added

- **/cpu workbench** (`48a3704`, pull request #35). src/app/cpu/page.tsx and src/components/cpu/ add an assembly editor with presets, Step / Run to HALT / Reset controls with a status badge, registers and flags, the 729-word RAM inspector, an execution trace, localStorage persistence and JSON export/import.
- **/simulator, catalog and sitemap integration** (`48a3704`, pull request #35). /cpu is wired into src/data/workspaces.ts, the /simulator index, HomeView, search, the sitemap and README.

### Verified

- **Component and E2E tests for /cpu** (`48a3704`, pull request #35). Adds cpu-lab.test.tsx, simulator-index-cpu.test.ts and e2e/cpu-lab.spec.ts.

## Phase 1 — Axiom-T9 VirtualCPU ISA, 9-trit Von Neumann engine, assembler and serialization — 2026-12-19

Anchor: [`028918d`](https://github.com/Max-arango/Axiom-Simulator/commit/028918da4c03a21c3821317e862425bbddf3f9bf) (merge of pull request #34). It implements the engine-only Phase 1 of the Axiom-T9 VirtualCPU under src/lib/cpu/, isolated per ADR-008. Package version 0.2.1.

### Added

- **ISA specification, 9-trit words and Von Neumann VM** (`028918d`, pull request #34). docs/cpu/ADR-CPU-ISA.md specifies 9-trit balanced words, registers R0..R8, 729-word RAM and 25 opcodes; trit-word.ts, isa.ts and vm.ts implement balanced ternary arithmetic, the codec and disassembler, and a deterministic VM with cycle traces and traps.
- **Assembler, presets and serialization** (`028918d`, pull request #34). assembler.ts is a two-pass assembler with labels, directives and source maps; presets.ts adds fibonacci, array-sum, ternary-sign-classifier and recursive-factorial; serialization.ts adds versioned schemas for programs and snapshots.

## Changelog sync for PRs #31–#32 and roadmap update — 2026-12-19

Anchor: [`cd592aa`](https://github.com/Max-arango/Axiom-Simulator/commit/cd592aa71cd99b689ec2661a016646ed1475515f) (merge of pull request #33). It adds bilingual changelog entries for Qutrit Lab P4.1 and P4.2 and updates the roadmap. Package version 0.2.1.

### Added

- **Changelog entries for PRs #31 and #32** (`cd592aa`, pull request #33). src/data/changelog.ts and CHANGELOG.md add entries for PRs #31 and #32, src/simulator/changelog.test.ts and e2e/landing-changelog.spec.ts expect 20 releases, and grokbot/03-progress-and-roadmap.md marks P4.1 and P4.2 as shipped.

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
