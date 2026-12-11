// 2D heat equation by Crank–Nicolson on the same Dirichlet grid as heat2d.
//
//   (u^{n+1} − u^n) / Δt = (α/2) (∇²_h u^{n+1} + ∇²_h u^n)
//
// With rx = α Δt / Δx² and ry = α Δt / Δy² the interior stencil is
//   (1 + rx + ry) u^{n+1}_{i,j}
//     − (rx/2) (u^{n+1}_{i+1,j} + u^{n+1}_{i−1,j})
//     − (ry/2) (u^{n+1}_{i,j+1} + u^{n+1}_{i,j−1})
//   = (1 − rx − ry) u^n_{i,j}
//     + (rx/2) (u^n_{i+1,j} + u^n_{i−1,j})
//     + (ry/2) (u^n_{i,j+1} + u^n_{i,j−1}).
// A neighbor on the Dirichlet boundary is known at both time levels and is
// moved to the right-hand side. Corners follow the left/right faces, matching
// heat2d, because those nodes are never unknowns.
//
// STABILITY. The von Neumann factor of mode (β, γ) is
//   g = (1 − rx sin²β − ry sin²γ) / (1 + rx sin²β + ry sin²γ),
// and |g| ≤ 1 for every rx > 0, ry > 0. The scheme is unconditionally stable:
// it does not refuse rx + ry > 1/2. FTCS on the same step would. The linear
// system is symmetric positive definite; it is solved by conjugate gradient
// to a documented residual, and a miss is ConvergenceError rather than a
// silently truncated field.
//
// On a smooth solution and a small step the result agrees with FTCS, which is
// the same spatial operator with a forward Euler average instead of the
// trapezoidal one. The difference is the time truncation, O(Δt) versus O(Δt²).

import { ConvergenceError, InvalidInputError, ResourceLimitError } from "../core/errors.ts";
import { assessBounds, fieldRange } from "../../../thermal/invariants.ts";
import { buildGrid, MAX_CELLS } from "./grid.ts";
import type { Heat2DParams, Heat2DResult } from "./heat2d.ts";

/** ‖Ax − b‖₂ ≤ CN_RESIDUAL_TOL · (1 + ‖b‖₂), or the step is refused. */
export const CN_RESIDUAL_TOL = 1e-10;

const CN_METHOD = "Crank-Nicolson";

function asFn(b: number | ((coord: number) => number)): (coord: number) => number {
  return typeof b === "number" ? () => b : b;
}

function dot(a: Float64Array, b: Float64Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm2(a: Float64Array): number {
  return Math.sqrt(dot(a, a));
}

/** Apply (I − (Δt/2) α ∇²_h) to interior unknowns. Boundaries are not in `u`. */
function applyOperator(
  u: Float64Array,
  out: Float64Array,
  nix: number,
  niy: number,
  rx: number,
  ry: number,
): void {
  const diag = 1 + rx + ry;
  for (let ii = 0; ii < nix; ii++) {
    for (let jj = 0; jj < niy; jj++) {
      const k = ii * niy + jj;
      let acc = diag * u[k];
      if (ii > 0) acc -= (rx / 2) * u[k - niy];
      if (ii + 1 < nix) acc -= (rx / 2) * u[k + niy];
      if (jj > 0) acc -= (ry / 2) * u[k - 1];
      if (jj + 1 < niy) acc -= (ry / 2) * u[k + 1];
      out[k] = acc;
    }
  }
}

/**
 * Conjugate gradient for the Crank–Nicolson operator. `x` is the initial guess
 * and is overwritten with the solution. Throws ConvergenceError if the residual
 * is still above the tolerance after N + 2 iterations (exact arithmetic finishes
 * in at most N).
 */
function solveCg(
  nix: number,
  niy: number,
  rx: number,
  ry: number,
  b: Float64Array,
  x: Float64Array,
): number {
  const n = b.length;
  const Ax = new Float64Array(n);
  const r = new Float64Array(n);
  const p = new Float64Array(n);
  const Ap = new Float64Array(n);
  applyOperator(x, Ax, nix, niy, rx, ry);
  for (let k = 0; k < n; k++) {
    r[k] = b[k] - Ax[k];
    p[k] = r[k];
  }
  let rs = dot(r, r);
  const tol = CN_RESIDUAL_TOL * (1 + norm2(b));
  const tol2 = tol * tol;
  if (rs <= tol2) return Math.sqrt(rs);
  const limit = n + 2;
  for (let iter = 0; iter < limit; iter++) {
    applyOperator(p, Ap, nix, niy, rx, ry);
    const denom = dot(p, Ap);
    if (!(denom > 0) || !Number.isFinite(denom)) {
      throw new ConvergenceError("Crank–Nicolson operator is not positive definite on this step");
    }
    const alpha = rs / denom;
    let next = 0;
    for (let k = 0; k < n; k++) {
      x[k] += alpha * p[k];
      r[k] -= alpha * Ap[k];
      next += r[k] * r[k];
    }
    if (next <= tol2) return Math.sqrt(next);
    const beta = next / rs;
    for (let k = 0; k < n; k++) p[k] = r[k] + beta * p[k];
    rs = next;
  }
  throw new ConvergenceError(
    `Crank–Nicolson conjugate gradient residual ${Math.sqrt(rs).toExponential(3)} exceeds ${tol.toExponential(3)} after ${limit} iterations`,
  );
}

/**
 * March the heat equation by Crank–Nicolson. Same parameters as `heat2d`.
 * Does not refuse rx + ry > 1/2. When that sum exceeds 1/2 the result carries
 * a warning naming the FTCS limit; `stable` stays true.
 */
export function heat2dCrankNicolson(p: Heat2DParams): Heat2DResult {
  const { gridX, gridY, alpha, dt, steps, initial, boundary } = p;
  if (!(alpha > 0) || !Number.isFinite(alpha)) throw new InvalidInputError(`alpha must be > 0 (got ${alpha})`);
  if (!(dt > 0) || !Number.isFinite(dt)) throw new InvalidInputError(`dt must be > 0 (got ${dt})`);
  if (!Number.isInteger(steps) || steps < 1) throw new InvalidInputError(`steps must be a positive integer (got ${steps})`);

  const x = buildGrid(gridX);
  const y = buildGrid(gridY);
  const nx = x.length;
  const ny = y.length;
  if (nx < 3 || ny < 3) throw new InvalidInputError(`Crank–Nicolson needs at least a 3×3 grid (got ${nx}×${ny})`);
  if ((steps + 1) * nx * ny > MAX_CELLS) {
    throw new ResourceLimitError(`space-time grid ${steps + 1}×${nx}×${ny} exceeds MAX_CELLS=${MAX_CELLS}; reduce steps or nx/ny`);
  }

  const dx = x[1] - x[0];
  const dy = y[1] - y[0];
  const rx = (alpha * dt) / (dx * dx);
  const ry = (alpha * dt) / (dy * dy);
  const rSum = rx + ry;
  if (!Number.isFinite(rSum)) throw new InvalidInputError("diffusion numbers are not finite");

  const bottom = asFn(boundary.bottom);
  const top = asFn(boundary.top);
  const left = asFn(boundary.left);
  const right = asFn(boundary.right);

  const sampleBoundary = (i: number, j: number): number | null => {
    if (i === 0) return left(y[j]);
    if (i === nx - 1) return right(y[j]);
    if (j === 0) return bottom(x[i]);
    if (j === ny - 1) return top(x[i]);
    return null;
  };

  const u0: number[][] = [];
  for (let i = 0; i < nx; i++) {
    const row: number[] = [];
    for (let j = 0; j < ny; j++) {
      const fixed = sampleBoundary(i, j);
      const value = fixed === null ? initial(x[i], y[j]) : fixed;
      if (!Number.isFinite(value)) throw new InvalidInputError("initial or boundary produced a non-finite value");
      row.push(value);
    }
    u0.push(row);
  }

  const nix = nx - 2;
  const niy = ny - 2;
  const nUnknown = nix * niy;
  const t: number[] = new Array(steps + 1);
  t[0] = 0;
  const u: number[][][] = [u0];
  let cur = u0;

  for (let n = 0; n < steps; n++) {
    const b = new Float64Array(nUnknown);
    const guess = new Float64Array(nUnknown);
    for (let ii = 0; ii < nix; ii++) {
      const i = ii + 1;
      for (let jj = 0; jj < niy; jj++) {
        const j = jj + 1;
        const k = ii * niy + jj;
        const center = cur[i][j];
        const west = cur[i - 1][j];
        const east = cur[i + 1][j];
        const south = cur[i][j - 1];
        const north = cur[i][j + 1];
        let rhs = (1 - rx - ry) * center + (rx / 2) * (west + east) + (ry / 2) * (south + north);
        if (i === 1) rhs += (rx / 2) * west;
        if (i === nx - 2) rhs += (rx / 2) * east;
        if (j === 1) rhs += (ry / 2) * south;
        if (j === ny - 2) rhs += (ry / 2) * north;
        if (!Number.isFinite(rhs)) throw new InvalidInputError(`Crank–Nicolson right-hand side is not finite at (${x[i]}, ${y[j]})`);
        b[k] = rhs;
        guess[k] = center;
      }
    }
    solveCg(nix, niy, rx, ry, b, guess);

    const next: number[][] = [];
    for (let i = 0; i < nx; i++) {
      const row: number[] = [];
      for (let j = 0; j < ny; j++) {
        const fixed = sampleBoundary(i, j);
        if (fixed !== null) {
          if (!Number.isFinite(fixed)) throw new InvalidInputError("boundary produced a non-finite value");
          row.push(fixed);
        } else {
          const value = guess[(i - 1) * niy + (j - 1)];
          if (!Number.isFinite(value)) {
            throw new InvalidInputError(`temperature became non-finite at (${x[i]}, ${y[j]}, step ${n + 1})`);
          }
          row.push(value);
        }
      }
      next.push(row);
    }
    cur = next;
    u.push(next);
    t[n + 1] = (n + 1) * dt;
  }

  const warnings: string[] = [];
  if (rSum > 0.5) {
    warnings.push(
      `FTCS is unstable for rx+ry=${rSum.toExponential(3)} > 0.5; Crank–Nicolson stays stable for every rx, ry > 0`,
    );
  }
  // Unconditionally stable is not monotone: for large rx + ry the trapezoidal
  // average can over/undershoot the initial and boundary range (boundaries are
  // time-constant, so that range is the discrete maximum-principle envelope).
  const envelope = fieldRange(u[0]);
  let observedMin = envelope.min;
  let observedMax = envelope.max;
  for (let n = 1; n < u.length; n++) {
    const range = fieldRange(u[n]);
    if (range.min < observedMin) observedMin = range.min;
    if (range.max > observedMax) observedMax = range.max;
  }
  const tolerance = 1e-8 * (1 + Math.abs(envelope.min) + Math.abs(envelope.max));
  const bounds = assessBounds(observedMin, observedMax, envelope.min, envelope.max, tolerance);
  if (!bounds.held) {
    warnings.push(
      `Crank–Nicolson is stable but not monotone here: temperature leaves [${envelope.min}, ${envelope.max}] ` +
        `by ${bounds.excess.toExponential(3)}; reduce dt for a physical range`,
    );
  }

  return {
    x,
    y,
    t,
    u,
    method: CN_METHOD,
    stable: true,
    stabilityNumber: rSum,
    warnings,
  };
}
