import { basisState, probabilities } from "./state.ts";
import type { Vector } from "./complex.ts";
import { mulberry32 } from "./circuit.ts";

export interface MeasurementResult {
  readonly outcome: 0 | 1 | 2;
  readonly probabilities: readonly number[];
  readonly collapsed: Vector;
}

/**
 * Single-qutrit projective measurement in the computational basis {|0>,|1>,|2>}.
 */
export function measure(state: Vector, rng: () => number): MeasurementResult {
  const probs = probabilities(state);
  const draw = rng();

  let cumulative = 0;
  let outcome: 0 | 1 | 2 = 2;

  for (let i = 0; i < 3; i++) {
    cumulative += probs[i];
    if (draw < cumulative) {
      outcome = i as 0 | 1 | 2;
      break;
    }
  }

  return {
    outcome,
    probabilities: probs,
    collapsed: basisState(outcome, 1),
  };
}

/**
 * deterministic per seed.
 * shots: positive integer up to 100000.
 */
export function sampleShots(
  state: Vector,
  shots: number,
  seed: number,
): number[] {
  if (shots <= 0) return [0, 0, 0];
  const safeShots = Math.min(Math.floor(shots), 100000);

  const probs = probabilities(state);
  const totalProb = probs.reduce((a, b) => a + b, 0);

  if (totalProb <= 0) return [0, 0, 0];

  const rng = mulberry32(seed);
  const counts = [0, 0, 0];

  for (let s = 0; s < safeShots; s++) {
    const draw = rng();
    let cumulative = 0;
    let outcome = 2;
    for (let i = 0; i < 3; i++) {
      cumulative += probs[i] / totalProb;
      if (draw < cumulative) {
        outcome = i;
        break;
      }
    }
    counts[outcome]++;
  }

  return counts;
}
