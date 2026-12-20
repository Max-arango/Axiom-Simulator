# Axiom Simulator

Interactive mathematical playground built with Next.js 16, React 19, and TypeScript. One shared math engine powers a growing set of interactive workspaces — no duplicated evaluation logic, no `eval()`.

P0 recovery (`dfa2613`, confirmed at `2d0eea9`) and P1 complete (`cdb7cb0`) are on `main`. That tree ships every routed workspace, Thermal Lab, Topology P1, the Mathematical Core contract, the ternary persistence trust boundary, Quantum Lab invariants, Ternary Lab (`/ternary`), Qutrit Lab (`/qutrit`), Virtual CPU (`/cpu`), and a strict quality gate. The milestone list is [`CHANGELOG.md`](CHANGELOG.md) and the same entries are on the site at [`/changelog`](https://axiom-simulator.vercel.app/changelog).

## Workspaces

| # | Workspace | Description |
|---|-----------|-------------|
| 01 | **Calculator** | 2D & 3D graphing with symbolic differentiation |
| 02 | **Fractal Lab** | GPU-accelerated fractals via AST→GLSL compilation |
| 03 | **Bloch Sphere** | Single-qubit state visualization |
| 04 | **Quantum Lab** | Qubit circuits, gates, and measurement, with norm, Bloch, and Born-rule invariants |
| 05 | **4D** | Tesseract and polytope projections |
| 06 | **Topology** | Orientability, non-orientable surfaces, genus-2 pretzels, embeddings, and finite spaces |
| 07 | **Dynamics** | Phase portraits and ODE solvers |
| 08 | **Dynamics 3D** | Gravity, orbits, and spacetime |
| 09 | **Game of Life** | Conway's cellular automaton — emergent complexity from four rules |
| 10 | **Inspector** | AST structure analysis and symbolic decomposition |
| 11 | **Notebook** | Reproducible mathematical experiments |
| 12 | **Docs** | Bilingual mathematical reference (en/es) |
| 13 | **Thermal Lab** | 2D heat equation, AST temperature fields, materials, isotherms, and continuous playback |

## Specialized labs

These run at their own top-level routes, outside /simulator:

| Lab | Route | Description |
|-----|-------|-------------|
| **Ternary Lab** | `/ternary` | Balanced ternary logic, truth tables, arithmetic, and circuits |
| **Qutrit Lab** | `/qutrit` | Abstract 3-level quantum state simulation for 1–2 qutrits |
| **Virtual CPU (Axiom-T9)** | `/cpu` | Balanced-ternary Von Neumann virtual CPU with registers, RAM inspector, and execution trace |

## Thermal Lab

Open it at `/simulator/thermal`.

- **2D heat equation** — explicit conduction, `∂T/∂t = α ∇²T + s`
- **AST `ThermalField`** — `T(x, y, t)` is parsed by the shared engine, never `eval()`
- **Materials** — Copper, Aluminum, Water, Air, and Glass, with `α = k / (ρ c)`
- **Heat sources and sinks** — Gaussian rates; a negative amplitude cools
- **Boundaries** — Dirichlet faces hold a temperature; an adiabatic box with no source conserves weighted energy
- **Isotherms** — marching squares, including saddles that meet inside a cell
- **Playback** — Play keeps advancing, Pause holds the frame, Step moves one

## Topology P1

- **Intrinsic orientability** — a closed surface is classified from the mesh, not from a label
- **Non-orientable surfaces** — Klein bottle, real projective plane RP², and connected sums of k copies of RP²
- **Genus-2 pretzel** — the bent pretzel is a real genus-2 mesh, checked against the Euler characteristic
- **Embedding checks** — a vertex placement is refused when faces meet outside a shared simplex
- **Finite point-set topology** — bases, subspaces, products, and quotients on a finite set

## Mathematical core, ternary, and quantum

The Mathematical Core contract (`MathResult`) is the shared result, error, and tolerance policy: exact and approximate values must be finite, and a `MathError` maps onto a result kind instead of a thrown surprise.

Ternary circuits cross a persistence trust boundary. Saved JSON is copied field by field onto a fresh object. Illegal trits and unknown gates are refused.

Quantum Lab checks the invariants that make a circuit a quantum circuit: the statevector norm stays 1, registered gates stay unitary, reduced states stay inside the Bloch ball, and measurement follows the Born rule.

## Quality gate

Strict CI on every push to `main` and every pull request:

- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint, 0 warnings
- `pnpm test` — Vitest 3 full suite
- `pnpm build` — Next.js production build with TypeScript checking (`typescript.ignoreBuildErrors` is not set)
- `pnpm e2e` — Playwright end-to-end tests against that production build

## Game of Life

Full Conway's Game of Life implementation with:

- **Engine** — `Uint8Array` double-buffer, O(W×H) per generation, seeded LCG randomize
- **Patterns** — 12 built-in patterns: still lifes (Block, Beehive, Loaf, Boat), oscillators (Blinker, Toad, Beacon, Pulsar), spaceships (Glider, LWSS), and Gosper Glider Gun
- **Canvas renderer** — requestAnimationFrame loop, glow pass, rounded cells, viewport culling, zoom/pan (scroll + middle mouse + space+drag), ghost pattern preview
- **Controls** — play/pause/step/reset/clear/randomize, speed presets (1×–50×), grid resize, fit-to-screen
- **Stats** — real-time generation, population, births, deaths, density; population history graph (recharts)
- **Keyboard** — Space (play/pause), N (step), R (reset), C (clear), Escape (cancel pattern)

## Tech Stack

- **Framework** — Next.js 16 (App Router), React 19
- **Language** — TypeScript 5
- **Styling** — Tailwind CSS v4
- **State** — Zustand 5 (separate store per domain)
- **Math engine** — custom lexer → parser → AST → evaluator (no `eval()`)
- **Rendering** — Canvas 2D, WebGL (fractals), recharts (graphs)
- **Testing** — Vitest 3; Playwright via `pnpm e2e`
- **Deploy** — Vercel

## Development

```bash
pnpm install
pnpm dev     # Next.js app at http://localhost:3000 (landing and /simulator)
pnpm test    # Vitest
pnpm lint    # ESLint
pnpm build   # production build
pnpm e2e     # Playwright; requires the production build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution rules.

The landing page, Thermal Lab highlight, and [`/changelog`](/changelog) are part of the Next.js app. Workspace routes are the segments under `/simulator`.

## Architecture

```
src/
├── app/                    # Next.js App Router (landing, /changelog)
├── components/             # Landing UI components
│   ├── landing/            # Section components, including Thermal Lab
│   └── math/               # Mathematical exhibit components
├── data/                   # Workspace metadata and changelog milestones
└── simulator/              # Workspaces served at /simulator by the Next.js App Router
    ├── life/               # Game of Life engine, store, patterns
    │   ├── engine.ts       # Pure TS GoL engine (no React)
    │   ├── engine.test.ts  # 15 vitest tests
    │   ├── patterns.ts     # 12 built-in patterns
    │   └── store.ts        # Zustand store + module-level singleton
    ├── components/
    │   └── life/           # LifeView, LifeCanvas, LifePanel, PopGraph
    └── mathlab/            # Other workspace engines
```
