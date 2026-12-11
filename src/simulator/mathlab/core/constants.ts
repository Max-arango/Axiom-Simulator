// Central numerical tolerances. No magic numbers scattered across the engine —
// numeric subsystems import from here so tolerance policy is auditable in one place.
export const EPSILON = 1e-12;          // "effectively zero" for exact-ish comparisons
export const ABS_TOL = 1e-9;           // absolute convergence tolerance
export const REL_TOL = 1e-9;           // relative convergence tolerance
export const MAX_ITERATIONS = 100;     // iterative solver cap
export const DERIV_H = 1e-6;           // step for numerical (finite-difference) derivatives
export const MAX_SAMPLES = 1e7;        // upper bound on Monte Carlo / sampling counts (sampling domains import this)
export const MAX_ODE_STEPS = 1_000_000; // hard cap on ODE integration steps. A run that would need
                                        // more terminates gracefully (termination:"max-steps", converged:false,
                                        // + warning) rather than looping forever; but a caller REQUESTING more
                                        // steps up front is rejected with ResourceLimitError (bad input, not a run).
export const MAX_GRID = 2048;           // per-axis cap on PDE discretisation points (nx, ny). A finite-difference
                                        // solver allocates O(points) per axis and, for time-marching schemes, stores
                                        // the whole space-time grid; the pde subsystem uses this to reject grids that
                                        // would exhaust memory up front (ResourceLimitError) instead of thrashing.

/**
 * Absolute comparison. Non-finite values are never equal, and a non-finite or
 * negative tolerance never matches. Mixed absolute+relative comparisons use
 * `withinTolerance`.
 */
export function nearlyEqual(a: number, b: number, tol = ABS_TOL): boolean {
  return Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(tol) && tol >= 0 && Math.abs(a - b) <= tol;
}

/**
 * Mixed tolerance from the Mathematical Core contract:
 * |a − b| ≤ absTol + relTol · max(|a|, |b|).
 * Non-finite inputs are outside the domain and compare unequal, including
 * Infinity with itself. +0 and −0 compare equal.
 */
export function withinTolerance(a: number, b: number, absTol = ABS_TOL, relTol = REL_TOL): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(absTol) || !Number.isFinite(relTol)) return false;
  if (absTol < 0 || relTol < 0) return false;
  const scale = Math.max(Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= absTol + relTol * scale;
}
