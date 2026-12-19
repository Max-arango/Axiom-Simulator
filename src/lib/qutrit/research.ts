// Research engine for noise sweeps, metrics aggregation, and canonical digests.

import type { QutritCircuit } from "./circuit.ts";
import type { NoiseChannel } from "./noise.ts";
import { sampleFromDensity, simulateNoisyCircuit } from "./noisy-circuit.ts";

export interface NoiseSweepParams {
  readonly circuit: QutritCircuit;
  readonly channel: NoiseChannel;
  readonly pMin: number;
  readonly pMax: number;
  readonly points: number;
  readonly shots: number;
  readonly seed: number;
}

export interface NoiseSweepPoint {
  readonly p: number;
  readonly fidelity: number;
  readonly purity: number;
  readonly counts: readonly number[];
}

export interface NoiseSweepResult {
  readonly points: readonly NoiseSweepPoint[];
  readonly digest: string;
}

/** 32-bit FNV-1a hash formatted as 8 hex characters. */
export function fnv1a32(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function round10(n: number): number {
  return Number(n.toFixed(10));
}

/** Construct stable, key-ordered JSON string with numbers rounded to 10 decimals, hashed with FNV-1a 32-bit. */
export function canonicalDigest(points: readonly NoiseSweepPoint[]): string {
  const canonical = points.map((pt) => ({
    p: round10(pt.p),
    fidelity: round10(pt.fidelity),
    purity: round10(pt.purity),
    counts: Array.from(pt.counts),
  }));
  return fnv1a32(JSON.stringify(canonical));
}

/**
 * Execute a deterministic sweep over noise parameter p in [pMin, pMax].
 * Returns points and canonical 8-character hex digest.
 */
export function runNoiseSweep(params: NoiseSweepParams): NoiseSweepResult {
  const { circuit, channel, pMin, pMax, points, shots, seed } = params;

  if (pMin < 0 || pMin > 1) {
    throw new RangeError(`runNoiseSweep: pMin must be in [0, 1], got ${pMin}`);
  }
  if (pMax < 0 || pMax > 1) {
    throw new RangeError(`runNoiseSweep: pMax must be in [0, 1], got ${pMax}`);
  }
  if (pMin > pMax) {
    throw new RangeError(`runNoiseSweep: pMin (${pMin}) cannot be greater than pMax (${pMax})`);
  }
  if (!Number.isInteger(points) || points < 2 || points > 101) {
    throw new RangeError(`runNoiseSweep: points must be an integer between 2 and 101, got ${points}`);
  }
  if (!Number.isInteger(shots) || shots < 0) {
    throw new RangeError(`runNoiseSweep: shots must be a non-negative integer, got ${shots}`);
  }

  const sweepPoints: NoiseSweepPoint[] = [];

  for (let i = 0; i < points; i++) {
    const fraction = i / (points - 1);
    const pVal = Math.min(1, Math.max(0, pMin + fraction * (pMax - pMin)));

    const noisyResult = simulateNoisyCircuit(circuit, { channel, p: pVal });
    const sample = sampleFromDensity(noisyResult.finalRho, shots, seed + i);

    sweepPoints.push({
      p: pVal,
      fidelity: noisyResult.finalFidelity,
      purity: noisyResult.finalPurity,
      counts: sample.counts,
    });
  }

  const digest = canonicalDigest(sweepPoints);

  return {
    points: sweepPoints,
    digest,
  };
}
