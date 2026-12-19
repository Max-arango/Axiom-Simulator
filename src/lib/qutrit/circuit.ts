// Qutrit circuits, deterministic simulation, seeded measurement sampling and
// curated presets.

import {
  C_ONE,
  C_ZERO,
  OMEGA,
  c,
  type Matrix,
  type Vector,
} from "./complex.ts";
import {
  CSUM,
  CSUM_DAG,
  CZ3,
  H3,
  H3_DAG,
  I3,
  P1,
  P2,
  R01,
  R02,
  R12,
  SWAP01,
  SWAP02,
  SWAP12,
  SWAP3,
  X3,
  X3_DAG,
  Z3,
  Z3_DAG,
  applySingleQutritGate,
  applyTwoQutritGate,
} from "./gates.ts";
import {
  basisState,
  densityMatrix,
  gellMannBlochVector,
  partialTraceA,
  partialTraceB,
  probabilities,
  purity,
  vonNeumannEntropy,
  type GellMannBlochVector,
  type VonNeumannEntropy,
} from "./state.ts";

export type SingleGateName =
  | "I3"
  | "X3"
  | "X3_DAG"
  | "Z3"
  | "Z3_DAG"
  | "H3"
  | "H3_DAG"
  | "SWAP01"
  | "SWAP12"
  | "SWAP02"
  | "R01"
  | "R12"
  | "R02"
  | "P1"
  | "P2";

export type TwoQutritGateName = "CSUM" | "CSUM_DAG" | "CZ3" | "SWAP3";

export interface SingleQutritStep {
  readonly kind: "single";
  readonly gate: SingleGateName;
  readonly target: 0 | 1;
  readonly theta?: number;
  readonly phi?: number;
}

export interface TwoQutritStep {
  readonly kind: "two";
  readonly gate: TwoQutritGateName;
  readonly control: 0 | 1;
  readonly target: 0 | 1;
}

export type QutritGateStep = SingleQutritStep | TwoQutritStep;

export interface QutritCircuit {
  readonly id: string;
  readonly name: string;
  readonly numQutrits: 1 | 2;
  readonly initial?: number;
  readonly steps: readonly QutritGateStep[];
}

export interface QutritCircuitSnapshot {
  readonly stepIndex: number;
  readonly label: string;
  readonly state: Vector;
  readonly probabilities: readonly number[];
  readonly reducedDensityMatrices: readonly Matrix[];
  readonly purity: readonly number[];
  readonly entropy: VonNeumannEntropy;
  readonly blochVectors: readonly GellMannBlochVector[];
}

export interface QutritCircuitResult {
  readonly snapshots: readonly QutritCircuitSnapshot[];
  readonly finalState: Vector;
  readonly finalProbabilities: readonly number[];
}

export function singleGateMatrix(step: SingleQutritStep): Matrix {
  switch (step.gate) {
    case "I3":
      return I3;
    case "X3":
      return X3;
    case "X3_DAG":
      return X3_DAG;
    case "Z3":
      return Z3;
    case "Z3_DAG":
      return Z3_DAG;
    case "H3":
      return H3;
    case "H3_DAG":
      return H3_DAG;
    case "SWAP01":
      return SWAP01;
    case "SWAP12":
      return SWAP12;
    case "SWAP02":
      return SWAP02;
    case "R01":
      return R01(step.theta ?? 0);
    case "R12":
      return R12(step.theta ?? 0);
    case "R02":
      return R02(step.theta ?? 0);
    case "P1":
      return P1(step.phi ?? 0);
    case "P2":
      return P2(step.phi ?? 0);
  }
}

export function twoQutritGateMatrix(gate: TwoQutritGateName): Matrix {
  switch (gate) {
    case "CSUM":
      return CSUM;
    case "CSUM_DAG":
      return CSUM_DAG;
    case "CZ3":
      return CZ3;
    case "SWAP3":
      return SWAP3;
  }
}

function applyStep(state: Vector, step: QutritGateStep, numQutrits: 1 | 2): Vector {
  if (step.kind === "single") {
    return applySingleQutritGate(state, singleGateMatrix(step), step.target, numQutrits);
  }
  return applyTwoQutritGate(state, twoQutritGateMatrix(step.gate), step.control, step.target);
}

function snapshot(
  stepIndex: number,
  label: string,
  state: Vector,
  numQutrits: 1 | 2,
): QutritCircuitSnapshot {
  const probs = probabilities(state);
  if (numQutrits === 1) {
    const rho = densityMatrix(state);
    return {
      stepIndex,
      label,
      state,
      probabilities: probs,
      reducedDensityMatrices: [rho],
      purity: [purity(rho)],
      entropy: vonNeumannEntropy(rho),
      blochVectors: [gellMannBlochVector(rho)],
    };
  }
  const rhoA = partialTraceB(state);
  const rhoB = partialTraceA(state);
  return {
    stepIndex,
    label,
    state,
    probabilities: probs,
    reducedDensityMatrices: [rhoA, rhoB],
    purity: [purity(rhoA), purity(rhoB)],
    entropy: vonNeumannEntropy(rhoA),
    blochVectors: [gellMannBlochVector(rhoA), gellMannBlochVector(rhoB)],
  };
}

export function simulateQutritCircuit(circuit: QutritCircuit): QutritCircuitResult {
  if (circuit.numQutrits !== 1 && circuit.numQutrits !== 2) {
    throw new Error(`simulateQutritCircuit: numQutrits must be 1 or 2, got ${circuit.numQutrits}`);
  }
  let state = basisState(circuit.initial ?? 0, circuit.numQutrits);
  const snapshots: QutritCircuitSnapshot[] = [
    snapshot(0, "initial", state, circuit.numQutrits),
  ];
  circuit.steps.forEach((step, index) => {
    state = applyStep(state, step, circuit.numQutrits);
    snapshots.push(snapshot(index + 1, step.gate, state, circuit.numQutrits));
  });
  return {
    snapshots,
    finalState: state,
    finalProbabilities: probabilities(state),
  };
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface QutritMeasurementSample {
  readonly counts: number[];
  readonly outcomes: number[];
}

export function sampleQutritMeasurements(
  probabilities: readonly number[],
  shots: number,
  seed: number,
): QutritMeasurementSample {
  if (probabilities.length === 0) {
    throw new Error("sampleQutritMeasurements: probabilities must not be empty");
  }
  if (!Number.isInteger(shots) || shots < 0) {
    throw new Error(`sampleQutritMeasurements: shots must be a non-negative integer, got ${shots}`);
  }
  let total = 0;
  for (const weight of probabilities) {
    if (!Number.isFinite(weight) || weight < 0) {
      throw new Error("sampleQutritMeasurements: probabilities must be finite and non-negative");
    }
    total += weight;
  }
  if (total <= 0) {
    throw new Error("sampleQutritMeasurements: probabilities must sum to a positive value");
  }

  const cumulative: number[] = [];
  let acc = 0;
  for (const weight of probabilities) {
    acc += weight / total;
    cumulative.push(acc);
  }
  cumulative[cumulative.length - 1] = 1;

  const rng = mulberry32(seed);
  const counts: number[] = new Array(probabilities.length).fill(0);
  const outcomes: number[] = [];
  for (let shot = 0; shot < shots; shot++) {
    const draw = rng();
    let index = cumulative.length - 1;
    for (let i = 0; i < cumulative.length; i++) {
      if (draw < cumulative[i]) {
        index = i;
        break;
      }
    }
    counts[index] += 1;
    outcomes.push(index);
  }
  return { counts, outcomes };
}

export interface QutritPreset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly circuit: QutritCircuit;
  readonly expectedFinalState: Vector;
}

const INV_SQRT3 = 1 / Math.sqrt(3);

const PRESET_EQUAL_SUPERPOSITION: QutritPreset = {
  id: "equal-superposition",
  name: "Equal 3-level superposition",
  description: "H3 on |0> prepares (|0> + |1> + |2>) / sqrt(3).",
  circuit: {
    id: "preset-h3",
    name: "H3 on |0>",
    numQutrits: 1,
    initial: 0,
    steps: [{ kind: "single", gate: "H3", target: 0 }],
  },
  expectedFinalState: [c(INV_SQRT3), c(INV_SQRT3), c(INV_SQRT3)],
};

const PRESET_GENERALIZED_BELL: QutritPreset = {
  id: "generalized-bell",
  name: "Generalized Bell state",
  description: "H3 on the first qutrit, then CSUM, prepares (|00> + |11> + |22>) / sqrt(3).",
  circuit: {
    id: "preset-bell",
    name: "Generalized Bell",
    numQutrits: 2,
    initial: 0,
    steps: [
      { kind: "single", gate: "H3", target: 0 },
      { kind: "two", gate: "CSUM", control: 0, target: 1 },
    ],
  },
  expectedFinalState: [
    c(INV_SQRT3),
    C_ZERO,
    C_ZERO,
    C_ZERO,
    c(INV_SQRT3),
    C_ZERO,
    C_ZERO,
    C_ZERO,
    c(INV_SQRT3),
  ],
};

const PRESET_PHASE_INTERFERENCE: QutritPreset = {
  id: "phase-interference",
  name: "Phase interference",
  description: "H3, then Z3, then H3_DAG maps |0> to |1>.",
  circuit: {
    id: "preset-phase",
    name: "H3_DAG Z3 H3 on |0>",
    numQutrits: 1,
    initial: 0,
    steps: [
      { kind: "single", gate: "H3", target: 0 },
      { kind: "single", gate: "Z3", target: 0 },
      { kind: "single", gate: "H3_DAG", target: 0 },
    ],
  },
  expectedFinalState: [C_ZERO, C_ONE, C_ZERO],
};

const PRESET_WEYL_HEISENBERG: QutritPreset = {
  id: "weyl-heisenberg",
  name: "Weyl-Heisenberg phase relation",
  description: "X3 then Z3 on |0> gives omega |1>, i.e. Z3 X3 |0> = omega X3 Z3 |0> (Weyl commutation).",
  circuit: {
    id: "preset-weyl",
    name: "X3 then Z3 on |0>",
    numQutrits: 1,
    initial: 0,
    steps: [
      { kind: "single", gate: "X3", target: 0 },
      { kind: "single", gate: "Z3", target: 0 },
    ],
  },
  expectedFinalState: [C_ZERO, OMEGA, C_ZERO],
};

export const QUTRIT_PRESETS: readonly QutritPreset[] = [
  PRESET_EQUAL_SUPERPOSITION,
  PRESET_GENERALIZED_BELL,
  PRESET_PHASE_INTERFERENCE,
  PRESET_WEYL_HEISENBERG,
];
