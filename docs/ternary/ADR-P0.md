# ADR-P0 — Ternary domain contracts

Date: 2026-12-11 · Scope: Phase 0 contracts for `src/lib/ternary/contracts/` ·
Baseline: `main @ 078c7a0` (see `REPO-AUDIT.md`).

| ADR | Title | Status |
|---|---|---|
| ADR-001 | Canonical trit systems, endianness and explicit conversion | Accepted |
| ADR-002 | Configurable `TritWord` width; default tryte = 6 trits | Accepted |
| ADR-003 | Named logic families via `OperatorDescriptor` | Accepted |
| ADR-004 | Explicit `ArithmeticPolicy` | Accepted |
| ADR-005 | Versioned Zod serialization (`schemaVersion: 1`) | Accepted |
| ADR-006 | Strict DAG validation and a clocked state boundary | Accepted |
| ADR-007 | Modular-monolith module boundaries | Accepted |
| ADR-008 | Pragmatic P0–P3 roadmap | Accepted |

These ADRs align the target architecture with the real repository. They do not
authorize rewriting existing engine files; the contracts module is additive.

---

## ADR-001 — Canonical trit systems

**Context.** The engine already exposes balanced `{-1,0,+1}` and unbalanced
`{0,1,2}` digits, little-endian vectors, and a system tag (`trit.ts`). Three
values do not define operations, and mixing alphabets is a real defect source.

**Decision.** Balanced `{-1,0,+1}`, unbalanced `{0,1,2}`, both little-endian
(`trits[0]` = 3^0). Every value carries its `TritSystem`; conversion between
systems is explicit (`convert.ts`) and never implicit. Character-level checks
must reject digits outside the declared system.

**Evidence.** Bug A: an unbalanced `COMPARE` returns a balanced trit; a
downstream unbalanced `NOT`/`XNOR` then yields `3`, outside `{0,1,2}`
(`circuit.ts`, audit §3.6/§7). Bug B: retargeting a half-adder across systems
changes `SUM`/`CARRY` semantics because only inputs are conjugated; balanced
`A=B=+1` gives `(-1,+1)`, while the retargeted unbalanced circuit gives `(1,1)`
instead of the conjugate `(0,2)` (`persist.ts`, audit §3.6/§7).

**Alternatives.** Single merged alphabet `-1..2` without tags (rejected: loses
meaning and caused Bug A); automatic conjugation of every value (rejected:
wrong for `SUM`/`CARRY`, Bug B); free-form base conversion per call (rejected:
duplicates logic and invites silent mixing).

**Consequences.** Contract types and schemas validate digits per system.
Serialization rejects illegal trits. Engines must make system changes explicit.
`COMPARE` needs a documented output-system rule before P2.

---

## ADR-002 — Configurable width, default tryte = 6 trits

**Context.** `n` trits represent `3^n` states. The repo stores variable-length
`TritVector`; there is no universal word length, yet a default is useful.

**Decision.** `TritWord` is fixed-width little-endian. `Tryte` defaults to 6
trits (`3^6 = 729`). `RepresentationConfig` carries `{ system, width }`. Widths
are integers in `[1, 33]` so `3^width` stays a safe integer.

**Alternatives.** Hard-code 6 (rejected: contradicts variable-width engine);
unbounded width (rejected: unsafe integers and unbounded simulation cost);
byte-aligned ternary packing now (deferred: no current consumer).

**Consequences.** Contracts validate width and `trits.length === width`.
Existing variable-length vectors remain valid at the engine layer; only the
fixed-width contract is constrained.

---

## ADR-003 — Named logic families

**Context.** The repo implements Kleene/Łukasiewicz-style gates plus
AXIOM-defined `XOR`/`XNOR`; other algebras (Post/cyclic, balanced) are possible.
`AND`/`OR`/`XOR` do not mean the same thing in every family.

**Decision.** `OperatorDescriptor` declares `{ id, name, family, systems,
arity, description? }`. `LogicFamily` is `K3`, `L3`, `post-cyclic`, `balanced`.
`systems` is the compatibility tag: an operator may only be applied to the
systems it declares. Contracts carry metadata, not truth tables.

**Alternatives.** One global gate table (rejected: silently fixes semantics);
one operator type per family (rejected: duplication); gate names as an open
string (rejected: no compatibility signal).

**Consequences.** The logic engine owns tables and tests; contracts only gate
compatibility. A gate whose output system differs (e.g. `COMPARE`) must state
that explicitly in a later contract revision.

---

## ADR-004 — Explicit arithmetic policy

**Context.** Existing balanced arithmetic widens by at most one trit and never
wraps silently (`arith.ts`); there is no division yet. Overflow and division by
zero are choices, not facts.

**Decision.** `ArithmeticPolicy = { overflow: "wrap" | "saturate" | "extend";
divByZero: "error" | "zero" }`. P0 defaults are `extend` and `error`.
`DEFAULT_ARITHMETIC_POLICY` is exported and every engine call must receive a
policy explicitly. Contracts validate shape only.

**Alternatives.** Implicit widen-only (rejected: hides future fixed-width
needs); global mutable policy (rejected: unreproducible traces); NaN/undefined
on divide-by-zero (rejected: unrepresentable in the trit domain).

**Consequences.** Traces and experiments can record the policy used. The
arithmetic engine implements the semantics; contracts do not.

---

## ADR-005 — Versioned Zod serialization

**Context.** `persist.ts` already uses `CIRCUIT_SCHEMA_VERSION = 1`, with
envelope `{ version: 1, circuit }` and acceptance of the historical raw
circuit object (no version field). Untrusted JSON is copied field-by-field and
never throws on malformed input.

**Decision.** New documents use `schemaVersion: 1` in envelopes:
`{ schemaVersion, circuit }`, `{ schemaVersion, trace }`,
`{ schemaVersion, experiment }`. `parseVersionedCircuit` rejects missing,
unknown or non-literal `schemaVersion` and returns
`{ ok: true, value } | { ok: false, error }`; it never throws. Serialization
validates then emits JSON. Backward compatibility is explicit:
`parseLegacyCircuitPayload` upgrades both the raw legacy circuit object and the
existing `{ version: 1, circuit }` localStorage shape to V1, and rejects any
other `version`.

**Alternatives.** Reuse the `version` key (rejected: ambiguous when a raw
circuit could contain a domain field named `version`); accept unversioned data
in the strict parser (rejected: defeats version checks); throw on bad input
(rejected: untrusted boundary should return errors).

**Consequences.** The persistence adapter can migrate old saves through the
legacy helper. Unknown versions fail closed. Structural edit-time issues (a
missing wire) stay for circuit validation, not schema errors.

---

## ADR-006 — Strict DAG and clocked state boundary

**Context.** `circuit.ts` is combinational only: Kahn topological sort rejects
cycles, and simulation is a single evaluation pass. Sequential components need
state, but mixing them into the combinational evaluator would hide timing.

**Decision.** Combinational circuits must be strict DAGs; cycles are invalid.
Sequential cycles in P2 require an explicit clocked state boundary (registers /
state elements) rather than feedback through combinational gates. Traces expose
`ExecutionStep.clock` when time matters.

**Alternatives.** Allow combinational feedback with iteration limits (rejected:
non-deterministic and hard to validate); introduce clocks into P0 (deferred:
no sequential engine yet); model state as hidden globals (rejected: breaks
reproducible traces).

**Consequences.** P0 contracts reject nothing about cycles directly (that is
the circuit engine's job) but provide DAG-shaped structures and clock-aware
steps. P2 adds a state-boundary contract before any sequential simulation.

---

## ADR-007 — Modular-monolith boundaries

**Context.** `src/lib/ternary/*` is a pure, dependency-free core; UI consumes it
through `@/lib/ternary`. The audit warns against broad barrels, duplicated
admin types, and math leaking into UI.

**Decision.** Keep a modular monolith with four layers: Workbench/UI, domain
engines, shared core contracts, and research. Contracts contain zero domain
math and import only `zod` plus their own files. Engines own representation,
logic, arithmetic, circuit, sequential and research math. UI never recalculates
domain math. Classical ternary stays isolated from qutrits and physical models.

**Alternatives.** Microservices (rejected: operational cost); shared universal
engine (rejected: coupling); UI-side computation (rejected: duplicated,
untestable rules).

**Consequences.** `contracts/` may not import `../circuit`, `../gates`, etc.;
it uses structural schemas. The existing broad `src/lib/ternary/index.ts` is
not modified here; contract consumers import the narrow `contracts` barrel.

---

## ADR-008 — Pragmatic P0–P3 roadmap

**Context.** The audit classifies what works, what is broken and what is
missing. The roadmap must follow the real repo, not an imagined rewrite.

| Area | Decision | Rationale |
|---|---|---|
| `trit.ts` types/normalization | **REUSE** | Clean, dependency-free, matches canonical systems. |
| `convert.ts` decimal conversion | **REUSE** | Tested; enforce safe integers in a later fix. |
| `gates.ts` / `truth-table.ts` | **REUSE** | Working Kleene tables and arbitrary functions; add family metadata via contracts. |
| `arith.ts` balanced add/sub/mul | **REUSE**, then **MODIFY** | Working, but harden `neg()` and add explicit policy in P1. |
| `circuit.ts` DAG engine | **REUSE**, then **MODIFY** | Solid validation/simulation; fix Bug A (`COMPARE` alphabet) in P1. |
| `persist.ts` trust boundary | **REUSE**, then **MODIFY** | Strong sanitization; resolve Bug B retargeting and add V1 contract adapter. |
| Lab UI (`components/ternary`) | **MODIFY** | Keep UI; it must consume contracts and stop recalculating domain math. |
| Admin/access layer | **MODIFY** | Keep grants/flags/audit; document that flags do not gate the public lab. |
| Duplicated admin ternary types | **MODIFY** | Unify on shared contracts; avoid drift. |
| Arbitrary-function UI | **DEFER** | Engine exists; no UI in P0. |
| Sequential/clock engine | **DEFER** | Requires ADR-006 state boundary. |
| Server/DB circuit persistence | **DEFER** | localStorage only today; needs new tables/API. |
| `index.ts` broad barrel | **DEFER** (coordinate) | Single owner; contracts provide a narrow barrel meanwhile. |
| VirtualCPU / TernaryML | **SEPARATE** | Own models and requirements. |
| Qutrit / quantum / physical models | **SEPARATE** | Must not contaminate classical ternary. |
| Physical metrics claims | **SEPARATE** | Only with explicit model and measurements. |

**Alternatives.** Big-bang rewrite (rejected: high risk, discards working
tests); freeze the current engine (rejected: leaves Bugs A/B and undefined
policies); start with P2/P3 features (rejected: unmet dependencies).

**Consequences.** P0 delivers contracts and ADRs only. P1 fixes the two bugs
plus policy wiring. P2 adds the clocked boundary. P3 covers research tooling
and export. Separate domains advance independently.
