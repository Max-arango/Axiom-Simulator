// 2D heat equation by explicit FTCS, with Dirichlet or adiabatic faces and a source.
//
//   ∂T/∂t = α ∇²T + s,   s = Q / (ρ c)
//
// Interior update (same arithmetic order as mathlab heat2d for the no-source
// Dirichlet scheme):
//   T' = T + rx (T_E - 2T + T_W) + ry (T_N - 2T + T_S) + dt · s
//   rx = α dt / Δx²,  ry = α dt / Δy²
//
// The scheme is refused when rx + ry > 1/2. On that closed bound every stencil
// used here — interior, reflected adiabatic face, and reflected corner — is a
// convex combination, so without a source the discrete maximum principle holds:
// the range of the initial field (boundary values included) is not enlarged.
// A source shifts that range by dt times the min and max of s on nodes that
// actually evolve. Dirichlet nodes stay at their prescribed values, which remain
// inside the envelope.
//
// Adiabatic faces use the ghost reflection T_ghost = T_interior, i.e. a zero
// normal derivative. Energy is the half-cell finite-volume integral (see
// invariants.ts). It is conserved when every face is adiabatic and s = 0, and it
// changes by dt ∫ s dA when a source is present. A Dirichlet face exchanges heat
// with the bath, so energy conservation is not claimed there.
//
// Dirichlet corners follow the left/right face, matching heat2d. A corner between
// a Dirichlet face and an adiabatic face is held at the Dirichlet value.

import { buildGrid, MAX_CELLS } from "@/simulator/mathlab/pde/grid.ts";
import type { Grid1D } from "@/simulator/mathlab/pde/types.ts";
import { InvalidInputError, ResourceLimitError } from "@/simulator/mathlab/core/errors.ts";
import {
  assertFtcsStable,
  assessBounds,
  assessEnergy,
  diffusionNumbers,
  fieldRange,
  integrateField,
  type BoundReport,
  type EnergyReport,
} from "@/thermal/invariants.ts";

export type BoundarySpec =
  | { kind: "dirichlet"; value: number | ((coord: number) => number) }
  | { kind: "adiabatic" };

export interface ThermalBoundary {
  left: BoundarySpec;
  right: BoundarySpec;
  bottom: BoundarySpec;
  top: BoundarySpec;
}

export interface ThermalSolveParams {
  gridX: Grid1D;
  gridY: Grid1D;
  alpha: number;
  dt: number;
  steps: number;
  /** T(x, y, 0). On an adiabatic face this value is kept; a Dirichlet face overwrites it. */
  initial: (x: number, y: number) => number;
  boundary: ThermalBoundary;
  /** Temperature rate s(x, y, t). Omitted means s = 0. */
  source?: (x: number, y: number, t: number) => number;
}

export interface ThermalInvariants {
  finite: true;
  cfl: { rx: number; ry: number; sum: number; limit: 0.5 };
  maximumPrinciple: BoundReport;
  energy: EnergyReport;
}

export interface ThermalResult {
  x: number[];
  y: number[];
  t: number[];
  /** u[time][xIndex][yIndex]. */
  u: number[][][];
  method: "FTCS";
  stable: true;
  stabilityNumber: number;
  rx: number;
  ry: number;
  /** Range over every stored frame, initial field and boundaries included. */
  globalMin: number;
  globalMax: number;
  warnings: string[];
  invariants: ThermalInvariants;
}

function asFunction(spec: BoundarySpec, side: string): ((coord: number) => number) | null {
  if (spec.kind === "adiabatic") return null;
  const value = spec.value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new InvalidInputError(`${side} Dirichlet value must be finite (got ${value})`);
    }
    return () => value;
  }
  return (coord: number) => {
    const sample = value(coord);
    if (!Number.isFinite(sample)) {
      throw new InvalidInputError(`${side} Dirichlet function produced a non-finite value`);
    }
    return sample;
  };
}

function boundTolerance(lower: number, upper: number, sMin: number, sMax: number): number {
  const scale = 1 + Math.abs(lower) + Math.abs(upper) + Math.abs(sMin) + Math.abs(sMax);
  return 1e-8 * scale;
}

/**
 * March the heat equation. Throws NumericalInstabilityError above the CFL limit,
 * InvalidInputError on a non-finite sample or a broken invariant, and
 * ResourceLimitError when the space-time grid exceeds MAX_CELLS.
 */
export function solveThermal(params: ThermalSolveParams): ThermalResult {
  const { gridX, gridY, alpha, dt, steps, initial, boundary, source } = params;
  if (!Number.isFinite(alpha) || !(alpha > 0)) {
    throw new InvalidInputError(`alpha must be finite and > 0 (got ${alpha})`);
  }
  if (!Number.isFinite(dt) || !(dt > 0)) {
    throw new InvalidInputError(`dt must be finite and > 0 (got ${dt})`);
  }
  if (!Number.isInteger(steps) || steps < 1) {
    throw new InvalidInputError(`steps must be a positive integer (got ${steps})`);
  }

  const x = buildGrid(gridX);
  const y = buildGrid(gridY);
  const nx = x.length;
  const ny = y.length;
  if ((steps + 1) * nx * ny > MAX_CELLS) {
    throw new ResourceLimitError(
      `space-time grid ${steps + 1}×${nx}×${ny} exceeds MAX_CELLS=${MAX_CELLS}; reduce steps or nx/ny`,
    );
  }

  const dx = x[1] - x[0];
  const dy = y[1] - y[0];
  const numbers = diffusionNumbers(alpha, dx, dy, dt);
  assertFtcsStable(numbers);
  const { rx, ry } = numbers;

  const left = asFunction(boundary.left, "left");
  const right = asFunction(boundary.right, "right");
  const bottom = asFunction(boundary.bottom, "bottom");
  const top = asFunction(boundary.top, "top");
  const allAdiabatic = left === null && right === null && bottom === null && top === null;

  // Dirichlet values depend on position only, so sample them once, not per step.
  const fixedGrid: (number | null)[][] = [];
  let dirichletMin = Infinity;
  let dirichletMax = -Infinity;
  for (let i = 0; i < nx; i++) {
    const column: (number | null)[] = [];
    for (let j = 0; j < ny; j++) {
      let fixed: number | null = null;
      if (i === 0 && left) fixed = left(y[j]);
      else if (i === nx - 1 && right) fixed = right(y[j]);
      else if (j === 0 && bottom) fixed = bottom(x[i]);
      else if (j === ny - 1 && top) fixed = top(x[i]);
      if (fixed !== null) {
        if (fixed < dirichletMin) dirichletMin = fixed;
        if (fixed > dirichletMax) dirichletMax = fixed;
      }
      column.push(fixed);
    }
    fixedGrid.push(column);
  }
  // Half-cell weights (see invariants.ts); the loop below accumulates energy inline.
  const weightX = Array.from({ length: nx }, (_, i) => (i === 0 || i === nx - 1 ? 0.5 : 1));
  const weightY = Array.from({ length: ny }, (_, j) => (j === 0 || j === ny - 1 ? 0.5 : 1));

  const u0: number[][] = [];
  for (let i = 0; i < nx; i++) {
    const row: number[] = [];
    for (let j = 0; j < ny; j++) {
      const fixed = fixedGrid[i][j];
      const value = fixed === null ? initial(x[i], y[j]) : fixed;
      if (!Number.isFinite(value)) {
        throw new InvalidInputError("initial or boundary produced a non-finite value");
      }
      row.push(value);
    }
    u0.push(row);
  }

  const initialRange = fieldRange(u0);
  let lower = initialRange.min;
  let upper = initialRange.max;
  let globalMin = initialRange.min;
  let globalMax = initialRange.max;
  let envelopeReport = assessBounds(lower, upper, lower, upper, boundTolerance(lower, upper, 0, 0));

  const t: number[] = new Array(steps + 1);
  t[0] = 0;
  const u: number[][][] = [u0];
  let current = u0;

  const energy0 = allAdiabatic ? integrateField(u0, dx, dy) : Number.NaN;
  let expectedEnergy = energy0;

  for (let n = 0; n < steps; n++) {
    const time = t[n];
    const next: number[][] = [];
    let sMin = Infinity;
    let sMax = -Infinity;
    let evolving = 0;
    let sourceIntegral = 0;
    let observedMin = Infinity;
    let observedMax = -Infinity;
    let energySum = 0;

    for (let i = 0; i < nx; i++) {
      const row: number[] = [];
      for (let j = 0; j < ny; j++) {
        const fixed = fixedGrid[i][j];
        if (fixed !== null) {
          row.push(fixed);
          if (fixed < observedMin) observedMin = fixed;
          if (fixed > observedMax) observedMax = fixed;
          continue;
        }

        const center = current[i][j];
        const im = i === 0 ? 1 : i - 1;
        const ip = i === nx - 1 ? nx - 2 : i + 1;
        const jm = j === 0 ? 1 : j - 1;
        const jp = j === ny - 1 ? ny - 2 : j + 1;
        // East/north first, matching heat2d's (T_E - 2T + T_W) order.
        const lapX = current[ip][j] - 2 * center + current[im][j];
        const lapY = current[i][jp] - 2 * center + current[i][jm];
        const rate = source ? source(x[i], y[j], time) : 0;
        if (!Number.isFinite(rate)) {
          throw new InvalidInputError(`heat source produced a non-finite value at (${x[i]}, ${y[j]}, ${time})`);
        }
        if (rate < sMin) sMin = rate;
        if (rate > sMax) sMax = rate;
        evolving += 1;
        const weight = weightX[i] * weightY[j];
        if (allAdiabatic) sourceIntegral += weight * rate;
        const updated = center + rx * lapX + ry * lapY + dt * rate;
        if (!Number.isFinite(updated)) {
          throw new InvalidInputError(`temperature became non-finite at (${x[i]}, ${y[j]}, step ${n + 1})`);
        }
        if (updated < observedMin) observedMin = updated;
        if (updated > observedMax) observedMax = updated;
        if (allAdiabatic) energySum += weight * updated;
        row.push(updated);
      }
      next.push(row);
    }

    if (evolving === 0) {
      sMin = 0;
      sMax = 0;
    }
    sourceIntegral *= dx * dy;

    const expandedLower = lower + dt * sMin;
    const expandedUpper = upper + dt * sMax;
    const nextLower = dirichletMin < expandedLower ? dirichletMin : expandedLower;
    const nextUpper = dirichletMax > expandedUpper ? dirichletMax : expandedUpper;
    const tolerance = boundTolerance(nextLower, nextUpper, sMin, sMax);
    envelopeReport = assessBounds(observedMin, observedMax, nextLower, nextUpper, tolerance);
    if (!envelopeReport.held) {
      throw new InvalidInputError(
        `discrete maximum principle failed at step ${n + 1}: excess ${envelopeReport.excess} ` +
          `outside [${nextLower}, ${nextUpper}]`,
      );
    }
    lower = nextLower;
    upper = nextUpper;
    if (observedMin < globalMin) globalMin = observedMin;
    if (observedMax > globalMax) globalMax = observedMax;

    if (allAdiabatic) {
      const energy = energySum * dx * dy;
      expectedEnergy += dt * sourceIntegral;
      const energyTolerance = 1e-9 * (1 + Math.abs(expectedEnergy)) * (n + 2);
      const energyReport = assessEnergy(true, energy0, energy, expectedEnergy, energyTolerance);
      if (!energyReport.held) {
        throw new InvalidInputError(
          `adiabatic energy drifted at step ${n + 1}: |E - E_expected| = ${energyReport.absoluteError} > ${energyTolerance}`,
        );
      }
    }

    current = next;
    u.push(next);
    t[n + 1] = (n + 1) * dt;
  }

  const finalEnergy = allAdiabatic ? integrateField(current, dx, dy) : Number.NaN;
  const finalEnergyTolerance = allAdiabatic ? 1e-9 * (1 + Math.abs(expectedEnergy)) * (steps + 1) : 0;
  const energy = assessEnergy(allAdiabatic, energy0, finalEnergy, expectedEnergy, finalEnergyTolerance);

  return {
    x,
    y,
    t,
    u,
    method: "FTCS",
    stable: true,
    stabilityNumber: numbers.sum,
    rx,
    ry,
    globalMin,
    globalMax,
    warnings: [],
    invariants: {
      finite: true,
      cfl: { rx, ry, sum: numbers.sum, limit: 0.5 },
      maximumPrinciple: envelopeReport,
      energy,
    },
  };
}

export function dirichletBox(value: number | ((coord: number) => number) = 0): ThermalBoundary {
  const side: BoundarySpec = { kind: "dirichlet", value };
  return { left: side, right: side, bottom: side, top: side };
}

export function adiabaticBox(): ThermalBoundary {
  const side: BoundarySpec = { kind: "adiabatic" };
  return { left: side, right: side, bottom: side, top: side };
}
