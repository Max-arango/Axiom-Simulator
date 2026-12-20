# Contributing to Axiom Simulator

Thank you for contributing to Axiom Simulator! Please review the guidelines and architectural constraints below before opening a pull request.

## Local Setup

```bash
pnpm install
pnpm db:generate
pnpm dev     # Runs Next.js at http://localhost:3000
```

## Architectural Rules & Hard Constraints

1. **ADR-008 Strict Isolation**: `src/lib/ternary/*`, `src/lib/qutrit/*`, `src/lib/cpu/*` and their corresponding UI components must have **zero cross-imports** between each other. Do not edit internal modules under `src/lib/ternary`, `src/lib/qutrit`, or `src/lib/cpu` unless explicitly authorized.
2. **Deterministic Engine Rules**: Core mathematical and simulation engines must be strictly deterministic. Never use `Math.random()` or `Date.now()` inside engine code; always use seeded PRNG routines for reproducible simulations.
3. **Zero-Shortcut Policy**:
   - No `@ts-ignore` or `@ts-expect-error`.
   - No `eslint-disable`.
   - No test `.skip` or `.only`.
   - No explicit or implicit `any` types.
4. **Zero Physical Hardware Claims**: Never claim real silicon, voltages, SPICE replacement, or physical quantum hardware. All simulations are abstract mathematical and logical models executing in the web browser. Never mention unrelated cloud providers in the codebase or docs.
5. **UI & Anchors**: Keep existing section IDs and anchors functional, especially `#quienes-somos` (`AboutSection`) and the navigation bar.

## Adding a New Specialized Lab

To add a new specialized interactive lab (e.g., TernaryML):
1. Create your lab components and route under `src/app/<lab>/page.tsx`.
2. Append a new entry to the `LABS` array in `src/data/labs.ts` (with stable ID, bilingual name, tagline, description, status, tags, and internal route).
3. Add corresponding bilingual documentation in `src/simulator/components/docs/content.ts` under `LAB_DOCS`.
4. Ensure tests pass (`src/data/labs.test.ts` and E2E specs).

## Quality Gate & Verification

Before submitting a PR, you must run and pass the full local test and build suite without errors:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm e2e
```

## Pull Request Guidelines

- **Branch Naming**: Use descriptive branch names (e.g., `feat/my-new-feature` or `fix/issue-description`).
- **Focused PRs**: Keep pull requests small and focused on a single logical change.
- **Description**: Clearly describe the changes made and how you verified them locally.
- **No Hardware/Cloud Claims**: Ensure PR descriptions and code avoid physical hardware claims or cloud provider mentions (unrelated cloud providers).
