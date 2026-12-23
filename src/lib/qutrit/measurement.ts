import { basisState, probabilities, type NumQutrits } from "./state.ts";
import { C_ZERO, type Vector } from "./complex.ts";
import { mulberry32 } from "./circuit.ts";

export interface MeasurementResult {
  /** Index of the collapsed computational basis state (0..26 for up to three qutrits). */
  readonly outcome: number;
  /** Normalised probabilities of every basis state. */
  readonly probabilities: readonly number[];
  /** Collapsed, normalised basis state (zero vector if the input had zero norm). */
  readonly collapsed: Vector;
}

function numQutritsOf(state: Vector): NumQutrits {
  if (state.length === 3) return 1;
  if (state.length === 9) return 2;
  if (state.length === 27) return 3;
  throw new Error(`measure: state length must be 3, 9, or 27, got ${state.length}`);
}

/** Probabilities normalised to sum 1; all zeros when the state has zero norm. */
function normalisedProbabilities(state: Vector): number[] {
  const raw = probabilities(state);
  const total = raw.reduce((sum, p) => sum + p, 0);
  if (!(total > 0) || !Number.isFinite(total)) return raw.map(() => 0);
  return raw.map((p) => p / total);
}

function pickOutcome(probs: readonly number[], draw: number): number {
  let cumulative = 0;
  let lastPositive = -1;
  for (let i = 0; i < probs.length; i++) {
    cumulative += probs[i];
    if (probs[i] > 0) lastPositive = i;
    if (probs[i] > 0 && draw < cumulative) return i;
  }
  return lastPositive >= 0 ? lastPositive : 0;
}

/**
 * Projective measurement in the computational basis of the whole register
 * (1, 2, or 3 qutrits). Deterministic for a given rng stream.
 */
export function measure(state: Vector, rng: () => number): MeasurementResult {
  const numQutrits = numQutritsOf(state);
  const probs = normalisedProbabilities(state);
  const outcome = pickOutcome(probs, rng());
  const hasNorm = probs.some((p) => p > 0);
  const collapsed = hasNorm
    ? basisState(outcome, numQutrits)
    : state.map(() => C_ZERO);
  return { outcome, probabilities: probs, collapsed };
}

/** Seeded measurement using the engine's mulberry32 PRNG. */
export function measureWithSeed(state: Vector, seed: number): MeasurementResult {
  return measure(state, mulberry32(seed));
}

/**
 * Repeated seeded measurements. Returns counts per basis state
 * (length 3, 9, or 27). Deterministic per seed. shots is clamped to [0, 100000].
 */
export function sampleShots(state: Vector, shots: number, seed: number): number[] {
  numQutritsOf(state);
  const probs = normalisedProbabilities(state);
  const counts = probs.map(() => 0);
  if (!Number.isFinite(shots) || shots <= 0) return counts;
  const safeShots = Math.min(Math.floor(shots), 100000);
  if (!probs.some((p) => p > 0)) return counts;
  const rng = mulberry32(seed);
  for (let s = 0; s < safeShots; s++) {
    counts[pickOutcome(probs, rng())]++;
  }
  return counts;
}
