// Heat-flux samples for the plate overlay.
//
// Fourier's law on a uniform grid, q = −k ∇T, with the same central
// differences the derived-field module uses in the interior. k = 1 is the
// canonical lab conductivity (q = −∇T), which is what the probe reports.
// A constant k only rescales the magnitude; the painted arrows are normalized
// to a target pixel length so heat is visible from hot toward cold.
// Boundary nodes are omitted: their one-sided differences are much larger than
// the interior flux and would hide the flow the overlay is there to show.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";

export interface FluxSample {
  i: number;
  j: number;
  x: number;
  y: number;
  qx: number;
  qy: number;
  magnitude: number;
}

export interface FluxSampleOptions {
  /** Thermal conductivity k. Must be finite and > 0. Default 1. */
  conductivity?: number;
  /** Nodes between arrows. Must be a positive integer. Default 1. */
  stride?: number;
  /** "flux" is q = −k ∇T. "gradient" is ∇T, for the gradient mode. */
  kind?: "flux" | "gradient";
}

function assertAxis(name: string, axis: readonly number[], count: number): void {
  if (axis.length !== count) {
    throw new InvalidInputError(`${name} axis length ${axis.length} does not match the field (${count})`);
  }
  for (let i = 1; i < axis.length; i++) {
    if (!(axis[i] > axis[i - 1]) || !Number.isFinite(axis[i]) || !Number.isFinite(axis[i - 1])) {
      throw new InvalidInputError(`${name} axis must be finite and strictly increasing`);
    }
  }
}

/**
 * Interior samples of q or ∇T. An empty interior (a 2×2 grid) returns [].
 */
export function sampleHeatFlux(
  temperature: readonly (readonly number[])[],
  x: readonly number[],
  y: readonly number[],
  options: FluxSampleOptions = {},
): FluxSample[] {
  const nx = temperature.length;
  if (nx < 2) throw new InvalidInputError("flux sample needs at least 2 columns");
  const ny = temperature[0]?.length ?? 0;
  if (ny < 2) throw new InvalidInputError("flux sample needs at least 2 rows");
  assertAxis("x", x, nx);
  assertAxis("y", y, ny);
  for (let i = 0; i < nx; i++) {
    const row = temperature[i];
    if (!row || row.length !== ny) throw new InvalidInputError(`flux sample row ${i} is ragged`);
    for (let j = 0; j < ny; j++) {
      if (!Number.isFinite(row[j])) {
        throw new InvalidInputError(`flux sample temperature (${i}, ${j}) is not finite`);
      }
    }
  }

  const conductivity = options.conductivity ?? 1;
  if (!Number.isFinite(conductivity) || !(conductivity > 0)) {
    throw new InvalidInputError(`conductivity k must be finite and > 0 (got ${conductivity})`);
  }
  const stride = options.stride ?? 1;
  if (!Number.isInteger(stride) || stride < 1) {
    throw new InvalidInputError(`flux stride must be a positive integer (got ${stride})`);
  }
  const kind = options.kind ?? "flux";
  const sign = kind === "gradient" ? 1 : -1;

  const samples: FluxSample[] = [];
  for (let i = 1; i < nx - 1; i += stride) {
    const dx = (x[i + 1] - x[i - 1]) / 2;
    const prev = temperature[i - 1];
    const row = temperature[i];
    const next = temperature[i + 1];
    for (let j = 1; j < ny - 1; j += stride) {
      const dy = (y[j + 1] - y[j - 1]) / 2;
      const gx = (next[j] - prev[j]) / (2 * dx);
      const gy = (row[j + 1] - row[j - 1]) / (2 * dy);
      const vx = sign * conductivity * gx;
      const vy = sign * conductivity * gy;
      samples.push({
        i,
        j,
        x: x[i],
        y: y[j],
        qx: vx,
        qy: vy,
        magnitude: Math.hypot(vx, vy),
      });
    }
  }
  return samples;
}

/**
 * Pixel length per unit of |q|, so the longest arrow is `target` pixels.
 * A field with no flow returns 0.
 */
export function fluxArrowScale(samples: readonly FluxSample[], target: number): number {
  if (!Number.isFinite(target) || !(target > 0)) {
    throw new InvalidInputError(`flux arrow target must be finite and > 0 (got ${target})`);
  }
  let max = 0;
  for (const sample of samples) {
    if (sample.magnitude > max) max = sample.magnitude;
  }
  if (!(max > 0)) return 0;
  return target / max;
}

/** How many nodes to skip so a plate shows about `across` arrows on a side. */
export function fluxStride(count: number, across = 14): number {
  if (!Number.isInteger(count) || count < 2) return 1;
  if (!Number.isInteger(across) || across < 2) {
    throw new InvalidInputError(`flux arrow count must be an integer ≥ 2 (got ${across})`);
  }
  return Math.max(1, Math.floor((count - 2) / across));
}
