// Noisy qutrit circuit simulation under Kraus noise channels and measurement sampling.

import { matMul, type Matrix } from "./complex.ts";
import {
  sampleQutritMeasurements,
  singleGateMatrix,
  simulateQutritCircuit,
  twoQutritGateMatrix,
  type QutritCircuit,
  type QutritMeasurementSample,
} from "./circuit.ts";
import { embedOperator, evolveUnitary, fromStatevector, purity } from "./density.ts";
import { fidelityPure } from "./fidelity.ts";
import { SWAP3 } from "./gates.ts";
import { applyChannel, krausFor, type NoiseChannel } from "./noise.ts";
import { basisState } from "./state.ts";

export interface NoisyCircuitSnapshot {
  readonly stepIndex: number;
  readonly label: string;
  readonly rho: Matrix;
  readonly probabilities: readonly number[];
  readonly purity: number;
  readonly fidelity: number;
}

export interface NoisyCircuitResult {
  readonly snapshots: readonly NoisyCircuitSnapshot[];
  readonly finalRho: Matrix;
  readonly finalProbabilities: readonly number[];
  readonly finalPurity: number;
  readonly finalFidelity: number;
}

/**
 * Simulate a qutrit circuit with noise.
 * Model choice: After each gate step, the unitary evolution U rho U† is applied first.
 * Then the specified noise channel is applied to each qutrit touched by that gate
 * (target for single-qutrit gates; control then target for two-qutrit gates).
 */
export function simulateNoisyCircuit(
  circuit: QutritCircuit,
  noise: { channel: NoiseChannel; p: number },
): NoisyCircuitResult {
  if (circuit.numQutrits !== 1 && circuit.numQutrits !== 2) {
    throw new Error(`simulateNoisyCircuit: numQutrits must be 1 or 2, got ${circuit.numQutrits}`);
  }

  const idealResult = simulateQutritCircuit(circuit);
  const kraus = krausFor(noise.channel, noise.p);

  const initialPsi = basisState(circuit.initial ?? 0, circuit.numQutrits);
  let rho = fromStatevector(initialPsi);

  const getProbabilities = (m: Matrix): number[] =>
    m.map((_, i) => Math.max(0, m[i][i].re));

  const initialProbs = getProbabilities(rho);
  const initialPur = purity(rho);
  const initialFid = fidelityPure(idealResult.snapshots[0].state, rho);

  const snapshots: NoisyCircuitSnapshot[] = [
    {
      stepIndex: 0,
      label: "initial",
      rho,
      probabilities: initialProbs,
      purity: initialPur,
      fidelity: initialFid,
    },
  ];

  circuit.steps.forEach((step, idx) => {
    let U: Matrix;
    if (step.kind === "single") {
      const gMat = singleGateMatrix(step);
      U = embedOperator(gMat, step.target, circuit.numQutrits);
    } else {
      const gMat = twoQutritGateMatrix(step.gate);
      if (step.control === 0 && step.target === 1) {
        U = gMat;
      } else {
        U = matMul(SWAP3, matMul(gMat, SWAP3));
      }
    }

    rho = evolveUnitary(rho, U);

    if (noise.channel !== "none" && noise.p > 0) {
      if (step.kind === "single") {
        rho = applyChannel(rho, kraus, step.target, circuit.numQutrits);
      } else {
        rho = applyChannel(rho, kraus, step.control, circuit.numQutrits);
        rho = applyChannel(rho, kraus, step.target, circuit.numQutrits);
      }
    }

    const idealState = idealResult.snapshots[idx + 1].state;
    const probs = getProbabilities(rho);
    const pur = purity(rho);
    const fid = fidelityPure(idealState, rho);

    snapshots.push({
      stepIndex: idx + 1,
      label: step.kind === "single" ? step.gate : step.gate,
      rho,
      probabilities: probs,
      purity: pur,
      fidelity: fid,
    });
  });

  const finalRho = rho;
  const finalProbabilities = getProbabilities(finalRho);
  const finalPurity = purity(finalRho);
  const finalFidelity = snapshots[snapshots.length - 1].fidelity;

  return {
    snapshots,
    finalRho,
    finalProbabilities,
    finalPurity,
    finalFidelity,
  };
}

/**
 * Sample measurement outcomes from diagonal of density matrix rho using mulberry32 PRNG.
 * Clamps tiny negative diagonal elements to 0 and renormalizes.
 */
export function sampleFromDensity(
  rho: Matrix,
  shots: number,
  seed: number,
): QutritMeasurementSample {
  const diag = rho.map((_, i) => Math.max(0, rho[i][i].re));
  const sum = diag.reduce((acc, val) => acc + val, 0);
  if (sum <= 0) {
    throw new Error("sampleFromDensity: diagonal elements sum to <= 0");
  }
  const probs = diag.map((val) => val / sum);
  return sampleQutritMeasurements(probs, shots, seed);
}
