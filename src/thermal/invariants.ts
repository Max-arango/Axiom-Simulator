// Discrete invariants for the explicit 2D heat scheme.
//
// FTCS on a uniform grid,
//   T' = T + rx (T_E + T_W - 2T) + ry (T_N + T_S - 2T) + dt · s,
// is a convex combination of the stencil plus the source increment precisely when
// rx ≥ 0, ry ≥ 0 and rx + ry ≤ 1/2. The coefficients are
//   1 - 2 rx - 2 ry, rx, rx, ry, ry
// on an interior node. On a homogeneous Neumann (adiabatic) face the missing
// neighbor is the reflected node, which doubles that face's weight:
//   1 - 2 rx - 2 ry, 2 rx, ry, ry
// (and the analogous corner form). Those weights are still non-negative and sum
// to 1 under the same CFL bound, so the stencil cannot create a new extremum.
// A source then shifts the bound by dt times the extreme source samples.
//
// Adiabatic energy is the finite-volume integral. Boundary nodes are half-cells
// and corners are quarter-cells, so the weight of node (i, j) is
//   w_i w_j,  w = 1/2 on an end index and 1 otherwise,
// and E = Σ w_ij T_ij Δx Δy. The weighted sum of the reflected Laplacian telescopes
// to zero (the boundary flux is zero), therefore a source changes energy only by
// ΔE = dt ∫ s dA with the same weights.

import { InvalidInputError, NumericalInstabilityError } from "@/simulator/mathlab/core/errors.ts";

/** Von Neumann limit for 2D FTCS: rx + ry ≤ 1/2. Equality is allowed. */
export const FTCS_CFL_LIMIT = 0.5;

export interface DiffusionNumbers {
  rx: number;
  ry: number;
  sum: number;
  limit: number;
  /** True when rx + ry ≤ 1/2. */
  stable: boolean;
  /** Largest dt that stays on the limit for this α, Δx, Δy. */
  maxDt: number;
}

export function diffusionNumbers(alpha: number, dx: number, dy: number, dt: number): DiffusionNumbers {
  if (!Number.isFinite(alpha) || !(alpha > 0)) {
    throw new InvalidInputError(`alpha must be finite and > 0 (got ${alpha})`);
  }
  if (!Number.isFinite(dx) || !(dx > 0)) {
    throw new InvalidInputError(`dx must be finite and > 0 (got ${dx})`);
  }
  if (!Number.isFinite(dy) || !(dy > 0)) {
    throw new InvalidInputError(`dy must be finite and > 0 (got ${dy})`);
  }
  if (!Number.isFinite(dt) || !(dt > 0)) {
    throw new InvalidInputError(`dt must be finite and > 0 (got ${dt})`);
  }
  const rx = (alpha * dt) / (dx * dx);
  const ry = (alpha * dt) / (dy * dy);
  const sum = rx + ry;
  const maxDt = FTCS_CFL_LIMIT / (alpha * (1 / (dx * dx) + 1 / (dy * dy)));
  return {
    rx,
    ry,
    sum,
    limit: FTCS_CFL_LIMIT,
    stable: sum <= FTCS_CFL_LIMIT,
    maxDt,
  };
}

export function assertFtcsStable(numbers: DiffusionNumbers): void {
  if (!numbers.stable) {
    throw new NumericalInstabilityError(
      `FTCS heat scheme is unstable for rx+ry=${numbers.sum.toExponential(3)} > 0.5 ` +
        `(rx = α·dt/dx², ry = α·dt/dy²); reduce dt below ${numbers.maxDt.toExponential(3)}`,
    );
  }
}

/** Half-cell weight: 1/2 on a boundary index, 1 in the interior. Corners are the product. */
export function cellWeight(i: number, j: number, nx: number, ny: number): number {
  if (!Number.isInteger(nx) || !Number.isInteger(ny) || nx < 2 || ny < 2) {
    throw new InvalidInputError(`energy weights need nx, ny ≥ 2 (got ${nx}×${ny})`);
  }
  if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= nx || j >= ny) {
    throw new InvalidInputError(`energy weight index (${i}, ${j}) is outside ${nx}×${ny}`);
  }
  const wx = i === 0 || i === nx - 1 ? 0.5 : 1;
  const wy = j === 0 || j === ny - 1 ? 0.5 : 1;
  return wx * wy;
}

/** Σ w_ij = (nx - 1) (ny - 1), so a uniform field integrates to the geometric area. */
export function weightSum(nx: number, ny: number): number {
  if (!Number.isInteger(nx) || !Number.isInteger(ny) || nx < 2 || ny < 2) {
    throw new InvalidInputError(`energy weights need nx, ny ≥ 2 (got ${nx}×${ny})`);
  }
  return (nx - 1) * (ny - 1);
}

/**
 * Finite-volume integral of a nodal field. u[i][j] is the value at x_i, y_j.
 * Throws if any sample is non-finite or the rows are ragged.
 */
export function integrateField(u: readonly (readonly number[])[], dx: number, dy: number): number {
  if (!Number.isFinite(dx) || !(dx > 0) || !Number.isFinite(dy) || !(dy > 0)) {
    throw new InvalidInputError(`integrateField spacing must be finite and > 0 (got dx=${dx}, dy=${dy})`);
  }
  const nx = u.length;
  if (nx < 2) throw new InvalidInputError("integrateField needs at least 2 columns");
  const ny = u[0]?.length ?? 0;
  if (ny < 2) throw new InvalidInputError("integrateField needs at least 2 rows");
  let sum = 0;
  for (let i = 0; i < nx; i++) {
    const row = u[i];
    if (!row || row.length !== ny) {
      throw new InvalidInputError(`integrateField row ${i} has length ${row ? row.length : 0}, expected ${ny}`);
    }
    for (let j = 0; j < ny; j++) {
      const value = row[j];
      if (!Number.isFinite(value)) {
        throw new InvalidInputError(`integrateField sample (${i}, ${j}) is not finite`);
      }
      sum += cellWeight(i, j, nx, ny) * value;
    }
  }
  return sum * dx * dy;
}

export function fieldRange(u: readonly (readonly number[])[]): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  let count = 0;
  for (let i = 0; i < u.length; i++) {
    const row = u[i];
    for (let j = 0; j < row.length; j++) {
      const value = row[j];
      if (!Number.isFinite(value)) {
        throw new InvalidInputError(`temperature sample (${i}, ${j}) is not finite`);
      }
      if (value < min) min = value;
      if (value > max) max = value;
      count += 1;
    }
  }
  if (count === 0 || !Number.isFinite(min) || !Number.isFinite(max)) {
    throw new InvalidInputError("temperature field is empty");
  }
  return { min, max };
}

export interface BoundReport {
  held: boolean;
  /** How far the samples sit outside [lower - tolerance, upper + tolerance]. Zero when held. */
  excess: number;
  observedMin: number;
  observedMax: number;
  lower: number;
  upper: number;
  tolerance: number;
}

/**
 * Maximum-principle residual. `held` when every sample lies in
 * [lower - tolerance, upper + tolerance].
 */
export function assessBounds(
  observedMin: number,
  observedMax: number,
  lower: number,
  upper: number,
  tolerance: number,
): BoundReport {
  if (!Number.isFinite(observedMin) || !Number.isFinite(observedMax) || !Number.isFinite(lower) || !Number.isFinite(upper)) {
    throw new InvalidInputError("bound check received a non-finite endpoint");
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new InvalidInputError(`bound tolerance must be finite and ≥ 0 (got ${tolerance})`);
  }
  if (upper < lower) {
    throw new InvalidInputError(`bound upper ${upper} is below lower ${lower}`);
  }
  const lowExcess = observedMin < lower - tolerance ? lower - tolerance - observedMin : 0;
  const highExcess = observedMax > upper + tolerance ? observedMax - (upper + tolerance) : 0;
  const excess = Math.max(lowExcess, highExcess);
  return {
    held: excess === 0,
    excess,
    observedMin,
    observedMax,
    lower,
    upper,
    tolerance,
  };
}

export interface EnergyReport {
  /** True only for an all-adiabatic box, where the boundary flux vanishes. */
  applicable: boolean;
  held: boolean;
  initial: number;
  final: number;
  expectedFinal: number;
  absoluteError: number;
  tolerance: number;
}

export function assessEnergy(
  applicable: boolean,
  initial: number,
  finalEnergy: number,
  expectedFinal: number,
  tolerance: number,
): EnergyReport {
  if (!applicable) {
    return {
      applicable: false,
      held: false,
      initial,
      final: finalEnergy,
      expectedFinal,
      absoluteError: Number.NaN,
      tolerance,
    };
  }
  if (!Number.isFinite(initial) || !Number.isFinite(finalEnergy) || !Number.isFinite(expectedFinal)) {
    throw new InvalidInputError("energy check received a non-finite integral");
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new InvalidInputError(`energy tolerance must be finite and ≥ 0 (got ${tolerance})`);
  }
  const absoluteError = Math.abs(finalEnergy - expectedFinal);
  return {
    applicable: true,
    held: absoluteError <= tolerance,
    initial,
    final: finalEnergy,
    expectedFinal,
    absoluteError,
    tolerance,
  };
}
