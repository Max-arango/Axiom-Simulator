# Mathematical Core contract

This document is the contract for `src/simulator/mathlab/core`. Specialized
engines (linear algebra, ODEs, quantum, ternary, …) keep their own kernels.
They share this result, error, and tolerance policy instead of a monolithic API.
The constructors and helpers in `result.ts`, `errors.ts`, and `constants.ts`
enforce it; `contract.test.ts` locks the edge cases.

## Results — `MathResult<T>`

A mathematical operation returns a `MathResult<T>`. It does not throw to say
“this expression has no value.” Throwing is reserved for a broken caller
(wrong arity of a programming API, a violated precondition the type system
cannot see) or for `MathError` at a boundary that has not yet been translated.

| `kind` | When | Carries a usable `value` |
| --- | --- | --- |
| `exact` | The value is the mathematical result, not an estimate. | Yes |
| `approx` | A numerical estimate. Metadata says how it was obtained. | Yes |
| `divergent` | The quantity grows without bound. | No |
| `undefined` | The expression has no value (a singularity, a two-sided mismatch). | No |
| `notConverged` | An iteration stopped before the tolerance was met. An optional finite partial may be attached for diagnostics and is **not** a result. | No |
| `unsupported` | The operation is outside what this engine implements. | No |
| `domainError` | The input is not in the domain (shape, range, or a predicate the caller stated). | No |
| `numericalError` | The computation produced a non-finite number or illegal approximation metadata. | No |

`hasValue` is true only for `exact` and `approx` whose value tree passes the
same finite walk. A NaN or ±Infinity anywhere in that tree is not a value,
even on a hand-built object whose `kind` says `exact`. `notConverged` stays
false when a partial value is present.

## Finite values

`exact`, `approx`, `notConverged`, and `hasValue` walk the payload (numbers,
arrays, and plain objects) with one cycle-safe scan, `FINITE_SCAN_DEPTH` = 32.
The first NaN becomes `numericalError` with reason `"<path> is NaN"`. The
first ±Infinity becomes `"<path> is not finite (±Infinity)"`. Objects and
arrays are opened only while their depth is strictly less than 32, so a number
at depth 32 is still inspected. An object or array at depth 32 is not opened:
the reason is `"<path> exceeds finite-scan depth 32; finiteness is not certified"`,
and `hasValue` is false. The unseen tail is never treated as finite.
Strings, booleans, and null are not numbers and are left alone.

`requireFinite(x, what)` is the scalar form of the same rule.
`requireInDomain(x, predicate, reason)` is `requireFinite`, then `domainError`
when the predicate fails. A non-finite input is a `numericalError`, not a
domain error: the predicate was never asked about a non-number.

## Approximation metadata

`approx` copies `error`, `evals`, `iterations`, `converged`, `method`, and
`warnings` one field at a time. Extra fields cannot replace `kind` or `value`.

- `error`, when present, is a finite number ≥ 0 (an absolute error estimate).
- `evals` and `iterations`, when present, are integers ≥ 0.
- `converged`, when present, is a boolean.
- `method`, when present, is a non-empty string.
- `warnings`, when present, is an array of strings.

Illegal metadata is a `numericalError`. The estimate is not returned beside a
negative or non-finite error bar.

## Errors — `MathError`

Thrown errors use `ErrorCode`. `mathErrorToResult` is the only map onto results:

| `ErrorCode` | `MathResult` kind |
| --- | --- |
| `dimension`, `domain`, `invalid-input` | `domainError` |
| `convergence` | `notConverged` |
| `singularity` | `undefined` |
| `numerical-instability`, `resource-limit` | `numericalError` |
| `unsupported-operation` | `unsupported` |

The human `message` becomes `reason`. Subclass `name` stays on the thrown
error for logs; the result carries `kind` plus `reason`.

## Tolerances

Declared once in `constants.ts`:

| Symbol | Value | Role |
| --- | --- | --- |
| `EPSILON` | `1e-12` | “Effectively zero” for exact-ish comparisons. |
| `ABS_TOL` | `1e-9` | Absolute convergence tolerance. |
| `REL_TOL` | `1e-9` | Relative convergence tolerance. |

`nearlyEqual(a, b, tol = ABS_TOL)` is absolute: `|a − b| ≤ tol`.
`withinTolerance(a, b, absTol = ABS_TOL, relTol = REL_TOL)` is the mixed test

```text
|a − b| ≤ absTol + relTol · max(|a|, |b|)
```

NaN and ±Infinity never compare equal, including Infinity with itself.
A negative or non-finite tolerance never matches. `+0` and `−0` compare equal.
Large magnitudes that are relatively close fail `nearlyEqual` and pass
`withinTolerance`; that split is intentional. Absolute-only callers (rank,
pivots) keep `nearlyEqual` / `ABS_TOL`.

## What this contract does not do

It does not merge kernels, assign units, or serialize experiments. Units stay
in `mathlab/units`. A caller that wants a `MathResult` from a thrown `MathError`
calls `mathErrorToResult` at the boundary.
