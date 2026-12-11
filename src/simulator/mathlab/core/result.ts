// Coherent result model for mathematical computation. A math operation can
// legitimately fail to produce a value (divergent, undefined, unsupported)
// WITHOUT throwing — this lets the UI distinguish "the mathematics is undefined"
// from "the implementation crashed". Numerical approximations carry metadata so
// a numerical estimate is never mistaken for an exact/symbolic proof.
//
// The enforceable contract (kinds, finite-value rule, metadata, tolerances,
// and the MathError → MathResult map) is written down in CONTRACT.md.

export interface ApproxMeta {
  error?: number;      // estimated absolute error, finite and ≥ 0
  evals?: number;      // function evaluations used, integer ≥ 0
  iterations?: number; // integer ≥ 0
  converged?: boolean;
  warnings?: string[];
  method?: string;     // algorithm name for provenance, e.g. "RK4"
}

export const MATH_RESULT_KINDS = [
  "exact",
  "approx",
  "divergent",
  "undefined",
  "notConverged",
  "unsupported",
  "domainError",
  "numericalError",
] as const;

export type MathResultKind = (typeof MATH_RESULT_KINDS)[number];

export type MathResult<T> =
  | { kind: "exact"; value: T }
  | ({ kind: "approx"; value: T } & ApproxMeta)
  | { kind: "divergent"; reason?: string }
  | { kind: "undefined"; reason?: string }
  | { kind: "notConverged"; value?: T; reason?: string }
  | { kind: "unsupported"; reason?: string }
  | { kind: "domainError"; reason?: string }
  | { kind: "numericalError"; reason?: string };

/**
 * How deep `exact`, `approx`, `notConverged`, and `hasValue` open objects and
 * arrays while looking for NaN and ±Infinity. A cycle is followed once.
 * A number is inspected at whatever depth the walk reached it, including this
 * depth. An object or array at this depth is not opened: the constructors
 * return `numericalError` and `hasValue` is false, rather than treating the
 * unseen tail as finite.
 */
export const FINITE_SCAN_DEPTH = 32;

/** First non-finite number in a plain JSON-like tree, or null when every reached number is finite. */
function describeNonFinite(value: unknown, path = "value"): string | null {
  return scanNonFinite(value, path, new Set(), 0);
}

function scanNonFinite(value: unknown, path: string, seen: Set<object>, depth: number): string | null {
  if (typeof value === "number") {
    if (Number.isFinite(value)) return null;
    if (Number.isNaN(value)) return `${path} is NaN`;
    return `${path} is not finite (${value})`;
  }
  if (typeof value !== "object" || value === null) return null;
  if (seen.has(value)) return null;
  if (depth >= FINITE_SCAN_DEPTH) {
    return `${path} exceeds finite-scan depth ${FINITE_SCAN_DEPTH}; finiteness is not certified`;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = scanNonFinite(value[i], `${path}[${i}]`, seen, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  for (const key of Object.keys(value)) {
    const hit = scanNonFinite(Reflect.get(value, key), `${path}.${key}`, seen, depth + 1);
    if (hit) return hit;
  }
  return null;
}

function metaProblem(meta: ApproxMeta): string | null {
  if (typeof meta !== "object" || meta === null || Array.isArray(meta)) {
    return "approx metadata must be an object";
  }
  if (meta.error !== undefined) {
    if (typeof meta.error !== "number" || !Number.isFinite(meta.error) || meta.error < 0) {
      return "approx error must be a finite number ≥ 0";
    }
  }
  if (meta.evals !== undefined) {
    if (typeof meta.evals !== "number" || !Number.isInteger(meta.evals) || meta.evals < 0) {
      return "approx evals must be an integer ≥ 0";
    }
  }
  if (meta.iterations !== undefined) {
    if (typeof meta.iterations !== "number" || !Number.isInteger(meta.iterations) || meta.iterations < 0) {
      return "approx iterations must be an integer ≥ 0";
    }
  }
  if (meta.converged !== undefined && typeof meta.converged !== "boolean") {
    return "approx converged must be a boolean";
  }
  if (meta.method !== undefined && (typeof meta.method !== "string" || meta.method.length === 0)) {
    return "approx method must be a non-empty string";
  }
  if (meta.warnings !== undefined) {
    if (!Array.isArray(meta.warnings) || meta.warnings.some((w) => typeof w !== "string")) {
      return "approx warnings must be an array of strings";
    }
  }
  return null;
}

function copyMeta(meta: ApproxMeta): ApproxMeta {
  const out: ApproxMeta = {};
  if (meta.error !== undefined) out.error = meta.error;
  if (meta.evals !== undefined) out.evals = meta.evals;
  if (meta.iterations !== undefined) out.iterations = meta.iterations;
  if (meta.converged !== undefined) out.converged = meta.converged;
  if (meta.method !== undefined) out.method = meta.method;
  if (meta.warnings !== undefined) out.warnings = meta.warnings.slice();
  return out;
}

/** Exact value. A non-finite number anywhere in the payload is a numericalError, not an exact result. */
export function exact<T>(value: T): MathResult<T> {
  const bad = describeNonFinite(value);
  if (bad) return { kind: "numericalError", reason: bad };
  return { kind: "exact", value };
}

/**
 * Approximate value plus provenance. Metadata is copied field-by-field so it
 * cannot replace `kind` or `value`. A non-finite payload or illegal metadata
 * is a numericalError.
 */
export function approx<T>(value: T, meta: ApproxMeta = {}): MathResult<T> {
  const badValue = describeNonFinite(value);
  if (badValue) return { kind: "numericalError", reason: badValue };
  const badMeta = metaProblem(meta);
  if (badMeta) return { kind: "numericalError", reason: badMeta };
  return { kind: "approx", value, ...copyMeta(meta) };
}

export const divergent = <T>(reason?: string): MathResult<T> =>
  reason === undefined ? { kind: "divergent" } : { kind: "divergent", reason };

export const undefinedResult = <T>(reason?: string): MathResult<T> =>
  reason === undefined ? { kind: "undefined" } : { kind: "undefined", reason };

export const unsupported = <T>(reason?: string): MathResult<T> =>
  reason === undefined ? { kind: "unsupported" } : { kind: "unsupported", reason };

export const domainError = <T>(reason?: string): MathResult<T> =>
  reason === undefined ? { kind: "domainError" } : { kind: "domainError", reason };

/** Partial value is kept only when it is finite. A NaN/Infinity diagnostic is not a usable value. */
export function notConverged<T>(value?: T, reason?: string): MathResult<T> {
  if (value === undefined) {
    return reason === undefined ? { kind: "notConverged" } : { kind: "notConverged", reason };
  }
  const bad = describeNonFinite(value);
  if (bad) {
    return { kind: "notConverged", reason: reason ?? bad };
  }
  return reason === undefined ? { kind: "notConverged", value } : { kind: "notConverged", value, reason };
}

export const numericalError = <T>(reason?: string): MathResult<T> =>
  reason === undefined ? { kind: "numericalError" } : { kind: "numericalError", reason };

/**
 * Finite number, or a numericalError naming NaN versus ±Infinity.
 * Does not walk structures — use `exact` for arrays and records.
 */
export function requireFinite(value: number, what = "value"): MathResult<number> {
  if (typeof value !== "number" || Number.isNaN(value)) return numericalError(`${what} is NaN`);
  if (!Number.isFinite(value)) return numericalError(`${what} is not finite (${value})`);
  return { kind: "exact", value };
}

/** Finite and inside the caller's predicate, otherwise domainError (or the finite-check failure). */
export function requireInDomain(
  value: number,
  predicate: (v: number) => boolean,
  reason: string,
): MathResult<number> {
  const finite = requireFinite(value);
  if (finite.kind !== "exact") return finite;
  if (!predicate(value)) return domainError(reason);
  return finite;
}

/** Kind of a result. The default arm is unreachable for a well-typed result and throws on a forged kind. */
export function resultKind<T>(r: MathResult<T>): MathResultKind {
  switch (r.kind) {
    case "exact":
    case "approx":
    case "divergent":
    case "undefined":
    case "notConverged":
    case "unsupported":
    case "domainError":
    case "numericalError":
      return r.kind;
    default: {
      const unknown: never = r;
      throw new Error(`unknown MathResult kind: ${JSON.stringify(unknown)}`);
    }
  }
}

/**
 * True only for exact/approx results whose value tree is finite.
 * Uses the same cycle-safe walk as `exact` / `approx` (`FINITE_SCAN_DEPTH`).
 * A top-level or nested NaN/Infinity is not a value, even on a forged object
 * whose `kind` says "exact". A payload deeper than the scan is not certified
 * and is not a value. `notConverged` stays false when a partial is present.
 */
export function hasValue<T>(r: MathResult<T>): r is { kind: "exact" | "approx"; value: T } & ApproxMeta {
  if (r.kind !== "exact" && r.kind !== "approx") return false;
  return describeNonFinite(r.value) === null;
}
