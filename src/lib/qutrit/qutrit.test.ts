import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  C_ONE,
  C_ZERO,
  GELL_MANN,
  H3,
  H3_DAG,
  I3,
  OMEGA,
  P1,
  P2,
  QUTRIT_PRESETS,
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
  CSUM,
  CSUM_DAG,
  CZ3,
  applySingleQutritGate,
  applyTwoQutritGate,
  basisState,
  c,
  cAbs,
  cAbs2,
  cAdd,
  cArg,
  cConj,
  cDiv,
  cExpI,
  cMul,
  cScale,
  cSub,
  dagger,
  densityMatrix,
  frobeniusNorm,
  gellMannBlochVector,
  hermitianEigenvalues,
  hermitianEigenvalues3,
  identity,
  isNormalized,
  kron,
  matMul,
  matScale,
  matSub,
  matVec,
  mulberry32,
  normalizeState,
  partialTraceA,
  partialTraceB,
  probabilities,
  purity,
  sampleQutritMeasurements,
  simulateQutritCircuit,
  stateNorm2,
  trace,
  verifyUnitarity,
  vonNeumannEntropy,
  type Complex,
  type Matrix,
  type Vector,
} from "./index.ts";

const TOL = 1e-12;

function expectClose(actual: number, expected: number, tol = TOL): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);
}

function expectComplexClose(actual: Complex, expected: Complex, tol = TOL): void {
  expectClose(actual.re, expected.re, tol);
  expectClose(actual.im, expected.im, tol);
}

function expectVectorClose(actual: Vector, expected: Vector, tol = TOL): void {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < actual.length; i++) expectComplexClose(actual[i], expected[i], tol);
}

function expectMatrixClose(actual: Matrix, expected: Matrix, tol = TOL): void {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < actual.length; i++) {
    expect(actual[i].length).toBe(expected[i].length);
    for (let j = 0; j < actual[i].length; j++) {
      expectComplexClose(actual[i][j], expected[i][j], tol);
    }
  }
}

function matPow(matrix: Matrix, exponent: number): Matrix {
  let result = identity(matrix.length);
  for (let step = 0; step < exponent; step++) result = matMul(result, matrix);
  return result;
}

function permutation3(targets: readonly number[]): Matrix {
  const out: Complex[][] = Array.from({ length: 3 }, () => [C_ZERO, C_ZERO, C_ZERO]);
  for (let col = 0; col < 3; col++) out[targets[col]][col] = C_ONE;
  return out;
}

function productState(psiA: Vector, psiB: Vector): Vector {
  const out: Complex[] = [];
  for (const a of psiA) for (const b of psiB) out.push(cMul(a, b));
  return out;
}

const FIXED_GATES: readonly { name: string; gate: Matrix }[] = [
  { name: "I3", gate: I3 },
  { name: "X3", gate: X3 },
  { name: "X3_DAG", gate: X3_DAG },
  { name: "Z3", gate: Z3 },
  { name: "Z3_DAG", gate: Z3_DAG },
  { name: "H3", gate: H3 },
  { name: "H3_DAG", gate: H3_DAG },
  { name: "SWAP01", gate: SWAP01 },
  { name: "SWAP12", gate: SWAP12 },
  { name: "SWAP02", gate: SWAP02 },
  { name: "CSUM", gate: CSUM },
  { name: "CSUM_DAG", gate: CSUM_DAG },
  { name: "CZ3", gate: CZ3 },
  { name: "SWAP3", gate: SWAP3 },
];

const PARAMETRIC_GATES: readonly { name: string; make: (angle: number) => Matrix }[] = [
  { name: "R01", make: R01 },
  { name: "R12", make: R12 },
  { name: "R02", make: R02 },
  { name: "P1", make: P1 },
  { name: "P2", make: P2 },
];

describe("complex arithmetic", () => {
  it("omega is a cube root of unity", () => {
    expectComplexClose(cMul(cMul(OMEGA, OMEGA), OMEGA), C_ONE);
    const sum = cAdd(C_ONE, cAdd(OMEGA, cConj(OMEGA)));
    expectComplexClose(sum, C_ZERO);
    expectComplexClose(cConj(OMEGA), c(-0.5, -Math.sqrt(3) / 2));
  });

  it("obeys the basic field and matrix identities", () => {
    const z = c(1.5, -2.25);
    const w = c(-0.75, 0.5);
    expectComplexClose(cAdd(z, w), c(0.75, -1.75));
    expectComplexClose(cSub(z, w), c(2.25, -2.75));
    expectComplexClose(cMul(z, w), c(0, 2.4375));
    expectComplexClose(cDiv(cMul(z, w), w), z);
    expectComplexClose(cScale(z, 2), c(3, -4.5));
    expectComplexClose(cConj(z), c(1.5, 2.25));
    expectClose(cAbs2(c(3, 4)), 25);
    expectClose(cAbs(c(3, 4)), 5);
    expectClose(cArg(c(0, 1)), Math.PI / 2);
    expectComplexClose(cExpI(Math.PI), c(-1, 0));

    const vector = [c(1, 0), c(0, 1), c(-1, 0)];
    expectVectorClose(matVec(I3, vector), vector);
    expectMatrixClose(matMul(I3, I3), I3);
    expectMatrixClose(dagger(dagger(I3)), I3);
    expectComplexClose(trace(I3), c(3));
    expectClose(frobeniusNorm(I3), Math.sqrt(3));
    expectMatrixClose(kron(identity(2), identity(2)), identity(4));
    expectMatrixClose(matSub(I3, I3), matScale(I3, 0));
  });
});

describe("gates", () => {
  it("every fixed gate is unitary", () => {
    for (const { name, gate } of FIXED_GATES) {
      const result = verifyUnitarity(gate);
      expect(result.unitary, name).toBe(true);
      expect(result.error, name).toBeLessThanOrEqual(1e-11);
    }
  });

  it("rotation and phase gates are unitary at several angles", () => {
    const angles = [0, Math.PI / 7, 0.3, -1.2];
    for (const { name, make } of PARAMETRIC_GATES) {
      for (const angle of angles) {
        const result = verifyUnitarity(make(angle));
        expect(result.unitary, `${name}(${angle})`).toBe(true);
        expect(result.error, `${name}(${angle})`).toBeLessThanOrEqual(1e-11);
      }
    }
  });

  it("X3 and Z3 have order three", () => {
    expectMatrixClose(matPow(X3, 3), identity(3));
    expectMatrixClose(matPow(Z3, 3), identity(3));
  });

  it("satisfies the Weyl-Heisenberg phase relation", () => {
    const left = matMul(Z3, X3);
    const right = matScale(matMul(X3, Z3), OMEGA);
    expectMatrixClose(left, right);
  });

  it("H3 has order four and squares to level parity", () => {
    expectMatrixClose(matPow(H3, 4), identity(3));
    expectMatrixClose(matMul(H3, H3), permutation3([0, 2, 1]));
  });

  it("H3_DAG Z3 H3 equals X3", () => {
    expectMatrixClose(matMul(H3_DAG, matMul(Z3, H3)), X3);
  });

  it("CSUM has order three", () => {
    expectMatrixClose(matPow(CSUM, 3), identity(9));
  });

  it("applies single-qutrit gates on either wire", () => {
    const onTargetA = applySingleQutritGate(basisState(0, 2), X3, 0, 2);
    expectVectorClose(onTargetA, basisState(3, 2));
    const onTargetB = applySingleQutritGate(basisState(1, 2), X3, 1, 2);
    expectVectorClose(onTargetB, basisState(2, 2));
  });

  it("applies two-qutrit gates with swapped control and target", () => {
    const input = basisState(3 * 1 + 2, 2);
    const output = applyTwoQutritGate(input, CSUM, 1, 0);
    expectVectorClose(output, basisState(2, 2));
  });
});

describe("states and reduced density matrices", () => {
  it("builds basis states and normalizes them", () => {
    expectVectorClose(basisState(0, 1), [C_ONE, C_ZERO, C_ZERO]);
    expectVectorClose(basisState(8, 2), [
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ONE,
    ]);
    const raw = [c(1), c(1), c(1)];
    const normalized = normalizeState(raw);
    expectClose(stateNorm2(normalized), 1);
    expect(isNormalized(normalized)).toBe(true);
    expect(isNormalized(raw)).toBe(false);
  });

  it("produces probabilities that sum to one", () => {
    const state = matVec(H3, basisState(0, 1));
    const probs = probabilities(state);
    expectClose(probs.reduce((sum, value) => sum + value, 0), 1);
  });

  it("builds a Hermitian, unit-trace density matrix", () => {
    const state = matVec(H3, basisState(0, 1));
    const rho = densityMatrix(state);
    expectMatrixClose(dagger(rho), rho);
    expectComplexClose(trace(rho), C_ONE);
  });

  it("computes exact partial traces of product states", () => {
    const psiA = normalizeState([c(1), c(1), C_ZERO]);
    const psiB = normalizeState([C_ZERO, c(1), c(1)]);
    const product = productState(psiA, psiB);
    expectMatrixClose(partialTraceB(product), densityMatrix(psiA));
    expectMatrixClose(partialTraceA(product), densityMatrix(psiB));
  });

  it("reduces the generalized Bell state to the maximally mixed state", () => {
    const bell = normalizeState([
      C_ONE,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ONE,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ONE,
    ]);
    const iOver3 = matScale(identity(3), 1 / 3);
    expectMatrixClose(partialTraceB(bell), iOver3);
    expectMatrixClose(partialTraceA(bell), iOver3);
  });

  it("reports purity one for pure states and one third for Bell reductions", () => {
    const pure = matVec(H3, basisState(0, 1));
    expectClose(purity(densityMatrix(pure)), 1);
    expectClose(purity(matScale(identity(3), 1 / 3)), 1 / 3);
  });
});

describe("eigenvalues and entropy", () => {
  it("diagonalizes diagonal and rotated Hermitian matrices", () => {
    const diagonal: Matrix = [
      [c(3), C_ZERO, C_ZERO],
      [C_ZERO, c(1), C_ZERO],
      [C_ZERO, C_ZERO, c(2)],
    ];
    expectClose(hermitianEigenvalues3(diagonal)[0], 3);
    expectClose(hermitianEigenvalues3(diagonal)[1], 2);
    expectClose(hermitianEigenvalues3(diagonal)[2], 1);

    const spectrum: Matrix = [
      [c(1), C_ZERO, C_ZERO],
      [C_ZERO, c(2), C_ZERO],
      [C_ZERO, C_ZERO, c(3)],
    ];
    const rotated = matMul(H3, matMul(spectrum, H3_DAG));
    const values = hermitianEigenvalues3(rotated);
    expectClose(values[0], 3, 1e-10);
    expectClose(values[1], 2, 1e-10);
    expectClose(values[2], 1, 1e-10);

    const values4 = hermitianEigenvalues(
      Array.from({ length: 4 }, (_, i) =>
        Array.from({ length: 4 }, (_, j) => (i === j ? c([4, 1, 3, 2][i]) : C_ZERO)),
      ),
    );
    expectClose(values4[0], 4);
    expectClose(values4[1], 3);
    expectClose(values4[2], 2);
    expectClose(values4[3], 1);
  });

  it("finds the Gell-Mann lambda_2 spectrum", () => {
    const values = hermitianEigenvalues3(GELL_MANN[1]);
    expectClose(values[0], 1);
    expectClose(values[1], 0);
    expectClose(values[2], -1);
  });

  it("reports one trit and log2(3) bits for the Bell reduction", () => {
    const bell = normalizeState([
      C_ONE,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ONE,
      C_ZERO,
      C_ZERO,
      C_ZERO,
      C_ONE,
    ]);
    const entropy = vonNeumannEntropy(partialTraceB(bell));
    expectClose(entropy.trits, 1);
    expectClose(entropy.bits, Math.log(3) / Math.log(2));
    for (const value of entropy.eigenvalues) expectClose(value, 1 / 3);
  });

  it("reports zero entropy for a separable product state", () => {
    const psiA = normalizeState([c(1), c(1), C_ZERO]);
    const psiB = normalizeState([C_ZERO, c(1), c(1)]);
    const entropy = vonNeumannEntropy(partialTraceB(productState(psiA, psiB)));
    expectClose(entropy.trits, 0);
    expectClose(entropy.bits, 0);
  });
});

describe("Gell-Mann representation", () => {
  it("has the orthonormality relation Tr(lambda_a lambda_b) = 2 delta_ab", () => {
    for (let a = 0; a < GELL_MANN.length; a++) {
      for (let b = 0; b < GELL_MANN.length; b++) {
        const value = trace(matMul(GELL_MANN[a], GELL_MANN[b]));
        expectClose(value.re, a === b ? 2 : 0);
        expectClose(value.im, 0);
      }
    }
  });

  it("gives norm sqrt(4/3) on pure states and zero at the center", () => {
    const pureStates: Vector[] = [
      basisState(0, 1),
      basisState(1, 1),
      normalizeState([c(1), c(1), c(1)]),
      normalizeState([c(1), c(0, 1), c(0, -1)]),
    ];
    const expected = Math.sqrt(4 / 3);
    for (const state of pureStates) {
      const bloch = gellMannBlochVector(densityMatrix(state));
      expect(bloch.components.length).toBe(8);
      expectClose(bloch.norm, expected);
    }
    const center = gellMannBlochVector(matScale(identity(3), 1 / 3));
    expectClose(center.norm, 0);
    for (const component of center.components) expectClose(component, 0);
  });
});

describe("seeded sampling", () => {
  it("is deterministic, sums counts to shots and matches frequencies", () => {
    const weights = [0.2, 0.3, 0.5];
    const first = sampleQutritMeasurements(weights, 30000, 2024);
    const second = sampleQutritMeasurements(weights, 30000, 2024);
    expect(first.counts).toEqual(second.counts);
    expect(first.outcomes).toEqual(second.outcomes);
    expect(first.counts.reduce((sum, value) => sum + value, 0)).toBe(30000);
    first.counts.forEach((count, index) => {
      expect(Math.abs(count / 30000 - weights[index])).toBeLessThan(0.02);
    });
    const empty = sampleQutritMeasurements(weights, 0, 1);
    expect(empty.counts).toEqual([0, 0, 0]);
    expect(empty.outcomes).toEqual([]);
  });

  it("advances the seeded generator reproducibly", () => {
    const first = mulberry32(7);
    const second = mulberry32(7);
    for (let i = 0; i < 5; i++) expect(first()).toBe(second());
  });
});

describe("presets", () => {
  it("every preset reproduces its expected final state", () => {
    for (const preset of QUTRIT_PRESETS) {
      const result = simulateQutritCircuit(preset.circuit);
      expectVectorClose(result.finalState, preset.expectedFinalState);
      expect(result.snapshots.length).toBe(preset.circuit.steps.length + 1);
      expectClose(result.finalProbabilities.reduce((sum, value) => sum + value, 0), 1);
    }
  });

  it("generalized Bell preset has maximal one-trit entropy", () => {
    const preset = QUTRIT_PRESETS.find((entry) => entry.id === "generalized-bell");
    if (!preset) throw new Error("missing generalized-bell preset");
    const result = simulateQutritCircuit(preset.circuit);
    const final = result.snapshots[result.snapshots.length - 1];
    expectClose(final.entropy.trits, 1);
    expectClose(final.entropy.bits, Math.log(3) / Math.log(2));
    const iOver3 = matScale(identity(3), 1 / 3);
    expectMatrixClose(final.reducedDensityMatrices[0], iOver3);
    expectMatrixClose(final.reducedDensityMatrices[1], iOver3);
    expectClose(final.purity[0], 1 / 3);
    expectClose(final.purity[1], 1 / 3);
  });

  it("phase interference preset ends in |1>", () => {
    const preset = QUTRIT_PRESETS.find((entry) => entry.id === "phase-interference");
    if (!preset) throw new Error("missing phase-interference preset");
    const result = simulateQutritCircuit(preset.circuit);
    expectVectorClose(result.finalState, [C_ZERO, C_ONE, C_ZERO]);
  });

  it("weyl-heisenberg preset satisfies Z3 X3 = omega X3 Z3", () => {
    const preset = QUTRIT_PRESETS.find((entry) => entry.id === "weyl-heisenberg");
    if (!preset) throw new Error("missing weyl-heisenberg preset");
    const result = simulateQutritCircuit(preset.circuit);
    const x3z3OnZero = matVec(X3, matVec(Z3, basisState(0, 1)));
    expectVectorClose(result.finalState, x3z3OnZero.map((value) => cScale(value, OMEGA)));
  });
});

describe("module boundary", () => {
  it("has no forbidden imports in the qutrit source files", () => {
    const directory = dirname(fileURLToPath(import.meta.url));
    const sources = readdirSync(directory).filter(
      (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"),
    );
    expect(sources.length).toBeGreaterThan(0);
    for (const name of sources) {
      const source = readFileSync(join(directory, name), "utf8").toLowerCase();
      expect(source, name).not.toContain("ternary");
      expect(source, name).not.toContain("react");
      expect(source, name).not.toContain("@/lib/");
    }
  });
});
