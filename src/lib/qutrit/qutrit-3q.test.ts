import { describe, expect, it } from "vitest";
import {
  ALL_QUTRIT_PRESETS,
  C_ONE,
  C_ZERO,
  CSUM,
  CZ3,
  H3,
  I3,
  OMEGA,
  QUTRIT_PRESETS,
  QUTRIT_PRESETS_3Q,
  SWAP3,
  applySingleQutritGate,
  applyTwoQutritGate,
  basisState,
  c,
  cAbs,
  cAdd,
  cConj,
  cMul,
  densityMatrix,
  formatKet,
  hermitianEigenvalues,
  identity,
  isValidDensityMatrix,
  kron,
  matVec,
  measureWithSeed,
  numQutritsForDim,
  partialTraceA,
  partialTraceB,
  partialTraceSingle,
  probabilities,
  productState,
  sampleShots,
  parseCircuitDocument,
  serializeCircuit,
  simulateNoisyCircuit,
  simulateQutritCircuit,
  singleQutritInitialVector,
  stateNorm2,
  trace,
  type Complex,
  type Matrix,
  type QutritCircuit,
  type QutritCircuitDocument,
  type QutritInitialState,
  type Vector,
} from "./index.ts";

const TOL = 1e-10;

function expectClose(actual: number, expected: number, tol = TOL): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);
}

function expectVectorClose(actual: Vector, expected: Vector, tol = TOL): void {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < actual.length; i++) {
    expect(Math.abs(actual[i].re - expected[i].re)).toBeLessThanOrEqual(tol);
    expect(Math.abs(actual[i].im - expected[i].im)).toBeLessThanOrEqual(tol);
  }
}

function naiveSingleEmbed(gate: Matrix, target: number, n: number): Matrix {
  const left = identity(3 ** target);
  const right = identity(3 ** (n - 1 - target));
  return kron(kron(left, gate), right);
}

function naiveTwoApply(
  state: Vector,
  gate: Matrix,
  control: number,
  target: number,
  n: number,
): Vector {
  const dim = 3 ** n;
  const out: Complex[] = new Array(dim).fill(C_ZERO);
  for (let index = 0; index < dim; index++) {
    const amp = state[index];
    if (cAbs(amp) <= 1e-15) continue;
    const digits: number[] = [];
    for (let p = 0; p < n; p++) {
      digits.push(Math.floor(index / 3 ** (n - 1 - p)) % 3);
    }
    const inPair = 3 * digits[control] + digits[target];
    for (let outPair = 0; outPair < 9; outPair++) {
      const coeff = gate[outPair][inPair];
      if (cAbs(coeff) <= 1e-15) continue;
      const next = [...digits];
      next[control] = Math.floor(outPair / 3);
      next[target] = outPair % 3;
      let outIndex = 0;
      for (let p = 0; p < n; p++) outIndex = outIndex * 3 + next[p];
      out[outIndex] = cAdd(out[outIndex], cMul(coeff, amp));
    }
  }
  return out;
}

describe("3-qutrit state helpers", () => {
  it("builds dim-27 basis states and formats kets", () => {
    const basis = basisState(26, 3);
    expect(basis).toHaveLength(27);
    expect(basis[26]).toEqual(C_ONE);
    expect(formatKet(0, 1)).toBe("|0⟩");
    expect(formatKet(5, 2)).toBe("|12⟩");
    expect(formatKet(13, 3)).toBe("|111⟩");
    expect(formatKet(26, 3)).toBe("|222⟩");
    expect(numQutritsForDim(3)).toBe(1);
    expect(numQutritsForDim(9)).toBe(2);
    expect(numQutritsForDim(27)).toBe(3);
    expect(() => basisState(27, 3)).toThrow();
    expect(() => numQutritsForDim(6)).toThrow();
  });

  it("constructs single-qutrit initial vectors and product states with q0 most significant", () => {
    const plus = singleQutritInitialVector("+");
    const w = singleQutritInitialVector("w");
    const w2 = singleQutritInitialVector("w2");
    const zeroOne = singleQutritInitialVector("0+1");
    for (let i = 0; i < 3; i++) {
      expectClose(plus[i].re, 1 / Math.sqrt(3));
      expectClose(plus[i].im, 0);
    }
    expectClose(w[1].re, OMEGA.re / Math.sqrt(3));
    expectClose(w[1].im, OMEGA.im / Math.sqrt(3));
    expectClose(w2[2].re, OMEGA.re / Math.sqrt(3));
    expectClose(w2[2].im, OMEGA.im / Math.sqrt(3));
    expectClose(zeroOne[0].re, 1 / Math.sqrt(2));
    expectClose(zeroOne[1].re, 1 / Math.sqrt(2));
    expectClose(zeroOne[2].re, 0);

    const psi = productState(["1", "2", "+"]);
    expect(psi).toHaveLength(27);
    expectClose(cAbs(psi[3 * 3 + 2 * 3 + 0]), 1 / Math.sqrt(3));
    expectClose(cAbs(psi[3 * 3 + 2 * 3 + 1]), 1 / Math.sqrt(3));
    expectClose(stateNorm2(psi), 1);
    expect(() => productState([])).toThrow();
    expect(() => productState(["0", "1", "2", "0"])).toThrow();
  });

  it("partialTraceSingle matches partialTraceA/B and single-qutrit density matrices", () => {
    const psi2 = productState(["+", "w"]);
    const rhoB = partialTraceSingle(psi2, 2, 0);
    const rhoA = partialTraceSingle(psi2, 2, 1);
    const legacyB = partialTraceB(psi2);
    const legacyA = partialTraceA(psi2);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        expect(Math.abs(rhoB[i][j].re - legacyB[i][j].re)).toBeLessThanOrEqual(TOL);
        expect(Math.abs(rhoB[i][j].im - legacyB[i][j].im)).toBeLessThanOrEqual(TOL);
        expect(Math.abs(rhoA[i][j].re - legacyA[i][j].re)).toBeLessThanOrEqual(TOL);
        expect(Math.abs(rhoA[i][j].im - legacyA[i][j].im)).toBeLessThanOrEqual(TOL);
      }
    }

    const psi1 = singleQutritInitialVector("w");
    const rho1 = partialTraceSingle(psi1, 1, 0);
    const expected = densityMatrix(psi1);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        expect(Math.abs(rho1[i][j].re - expected[i][j].re)).toBeLessThanOrEqual(TOL);
        expect(Math.abs(rho1[i][j].im - expected[i][j].im)).toBeLessThanOrEqual(TOL);
      }
    }

    const ghz = simulateQutritCircuit(QUTRIT_PRESETS_3Q[0].circuit).finalState;
    for (let q = 0; q < 3; q++) {
      const reduced = partialTraceSingle(ghz, 3, q as 0 | 1 | 2);
      expectClose(trace(reduced).re, 1);
      expectClose(reduced[0][0].re, 1 / 3);
      expectClose(reduced[1][1].re, 1 / 3);
      expectClose(reduced[2][2].re, 1 / 3);
    }
  });
});

describe("3-qutrit gate application", () => {
  it("matches Kronecker embedding for every single-qutrit target in n=2 and n=3", () => {
    const state2 = productState(["+", "1"]);
    const state3 = productState(["0", "1", "+"]);
    for (const [n, state] of [
      [2, state2],
      [3, state3],
    ] as const) {
      for (let target = 0; target < n; target++) {
        const actual = applySingleQutritGate(
          state,
          H3,
          target as 0 | 1 | 2,
          n,
        );
        const expected = matVec(naiveSingleEmbed(H3, target, n), state);
        expectVectorClose(actual, expected);
      }
    }
    expectVectorClose(applySingleQutritGate(state2, I3, 0, 2), state2);
  });

  it("matches naive two-qutrit embedding for n=2 and all ordered pairs in n=3", () => {
    const state2 = productState(["1", "2"]);
    expectVectorClose(applyTwoQutritGate(state2, CSUM, 0, 1), naiveTwoApply(state2, CSUM, 0, 1, 2));
    expectVectorClose(applyTwoQutritGate(state2, CSUM, 1, 0), naiveTwoApply(state2, CSUM, 1, 0, 2));
    expectVectorClose(applyTwoQutritGate(state2, SWAP3, 0, 1), naiveTwoApply(state2, SWAP3, 0, 1, 2));

    const state3 = productState(["0", "1", "+"]);
    for (let control = 0; control < 3; control++) {
      for (let target = 0; target < 3; target++) {
        if (control === target) continue;
        for (const gate of [CSUM, CZ3, SWAP3]) {
          const actual = applyTwoQutritGate(
            state3,
            gate,
            control as 0 | 1 | 2,
            target as 0 | 1 | 2,
            3,
          );
          const expected = naiveTwoApply(state3, gate, control, target, 3);
          expectVectorClose(actual, expected);
        }
      }
    }
    expect(() => applyTwoQutritGate(state3, CSUM, 0, 0, 3)).toThrow();
    expect(() => applySingleQutritGate(state2, H3, 2, 2)).toThrow();
  });
});

describe("3-qutrit presets", () => {
  it("keeps QUTRIT_PRESETS at four and exports three additional presets", () => {
    expect(QUTRIT_PRESETS).toHaveLength(4);
    expect(QUTRIT_PRESETS_3Q).toHaveLength(3);
    expect(ALL_QUTRIT_PRESETS).toHaveLength(7);
    expect(QUTRIT_PRESETS_3Q.map((p) => p.id)).toEqual([
      "ghz3",
      "sum-chain-3",
      "fourier-entangle-3",
    ]);
  });

  it("reproduces every 3-qutrit expected state and the exact GHZ3 amplitudes", () => {
    for (const preset of QUTRIT_PRESETS_3Q) {
      const result = simulateQutritCircuit(preset.circuit);
      expectVectorClose(result.finalState, preset.expectedFinalState);
      expect(result.snapshots).toHaveLength(preset.circuit.steps.length + 1);
      expectClose(result.finalProbabilities.reduce((a, b) => a + b, 0), 1);
    }
    const ghz = simulateQutritCircuit(QUTRIT_PRESETS_3Q[0].circuit).finalState;
    const expected: Complex[] = new Array(27).fill(C_ZERO);
    for (const index of [0, 13, 26]) expected[index] = c(1 / Math.sqrt(3));
    expectVectorClose(ghz, expected);
    expect(ghz[1].re).toBeCloseTo(0, 12);
  });
});

describe("3-qutrit noise, measurement and serialization", () => {
  it("evolves noisy 3-qutrit channels with valid density matrices and fidelity 1 at p=0", () => {
    const circuit = QUTRIT_PRESETS_3Q[0].circuit;
    const channels = ["depolarizing", "dephasing", "amplitude-damping"] as const;
    for (const channel of channels) {
      const noiseless = simulateNoisyCircuit(circuit, { channel, p: 0 });
      expect(noiseless.finalRho).toHaveLength(27);
      expectClose(trace(noiseless.finalRho).re, 1);
      expectClose(noiseless.finalPurity, 1);
      expectClose(noiseless.finalFidelity, 1);

      const noisy = simulateNoisyCircuit(circuit, { channel, p: 0.2 });
      expect(isValidDensityMatrix(noisy.finalRho)).toBe(true);
      expectClose(trace(noisy.finalRho).re, 1);
      expect(noisy.finalPurity).toBeLessThan(1);
      expect(noisy.finalFidelity).toBeGreaterThan(0);
      expect(noisy.finalFidelity).toBeLessThanOrEqual(1);
      for (let i = 0; i < 27; i++) {
        for (let j = 0; j < 27; j++) {
          const a = noisy.finalRho[i][j];
          const b = cConj(noisy.finalRho[j][i]);
          expect(Math.abs(a.re - b.re)).toBeLessThanOrEqual(1e-9);
          expect(Math.abs(a.im - b.im)).toBeLessThanOrEqual(1e-9);
        }
      }
      expectClose(noisy.finalProbabilities.reduce((a, b) => a + b, 0), 1);
    }
  });

  it("keeps noisy 3-qutrit density matrices positive semidefinite", () => {
    const circuit = QUTRIT_PRESETS_3Q[0].circuit;
    const noisy = simulateNoisyCircuit(circuit, { channel: "depolarizing", p: 0.15 });
    const eigenvalues = hermitianEigenvalues(noisy.finalRho);
    expect(eigenvalues).toHaveLength(27);
    expect(eigenvalues[eigenvalues.length - 1]).toBeGreaterThanOrEqual(-1e-9);
  });

  it("honors initialQutrits in both ideal and noisy simulations", () => {
    const circuit: QutritCircuit = {
      id: "initial-q",
      name: "Initial product",
      numQutrits: 3,
      initial: 0,
      initialQutrits: ["+", "0", "2"] as QutritInitialState[],
      steps: [],
    };
    const ideal = simulateQutritCircuit(circuit);
    expectVectorClose(ideal.finalState, productState(["+", "0", "2"]));
    const noisy = simulateNoisyCircuit(circuit, { channel: "none", p: 0 });
    expectVectorClose(
      noisy.finalRho.map((row) => row[0]),
      ideal.finalState.map((amp) => cMul(amp, cConj(ideal.finalState[0]))),
    );
    expect(() =>
      simulateQutritCircuit({
        ...circuit,
        initialQutrits: ["+", "0"],
      }),
    ).toThrow();
  });

  it("measures and samples dim-27 states", () => {
    const state = productState(["+", "+", "+"]);
    expect(probabilities(state)).toHaveLength(27);
    const result = measureWithSeed(state, 123);
    expect(result.outcome).toBeGreaterThanOrEqual(0);
    expect(result.outcome).toBeLessThan(27);
    expect(result.probabilities).toHaveLength(27);
    expectClose(result.probabilities.reduce((a, b) => a + b, 0), 1);
    expect(result.collapsed).toHaveLength(27);
    const counts = sampleShots(state, 500, 7);
    expect(counts).toHaveLength(27);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(500);
    expect(measureWithSeed(basisState(26, 3), 1).outcome).toBe(26);
  });

  it("round-trips 3-qutrit documents and preserves legacy docs", () => {
    const doc: QutritCircuitDocument = {
      schemaVersion: 1,
      name: "Three qutrit",
      initial: 0,
      mode: 3,
      initialQutrits: ["+", "w", "0+1"],
      steps: [
        { kind: "single", gate: "H3", target: 2 },
        { kind: "two", gate: "CSUM", control: 0, target: 2 },
      ],
    };
    expect(doc.initialQutrits).toHaveLength(3);
    const res = parseCircuitDocument(serializeCircuit(doc));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.document.name).toBe(doc.name);
      expect(res.document.mode).toBe(3);
      expect(res.document.initialQutrits).toEqual(["+", "w", "0+1"]);
      expect(res.document.steps).toEqual(doc.steps);
    }

    const legacy = {
      schemaVersion: 1 as const,
      name: "Legacy two",
      initial: 1 as const,
      steps: [
        { kind: "two" as const, gate: "CSUM" as const, control: 0 as const, target: 1 as const },
      ],
    };
    const legacyRes = parseDoc(legacy);
    expect(legacyRes.ok).toBe(true);
    if (legacyRes.ok) expect(legacyRes.document).toEqual(legacy);

    const malformed = [
      { ...doc, initialQutrits: ["+", "w"] },
      { ...doc, initialQutrits: ["+", "w", "bogus"] },
      { ...doc, mode: 2 as const },
      { ...doc, steps: [{ kind: "two", gate: "CSUM", control: 2, target: 2 }] },
      { ...doc, steps: [{ kind: "single", gate: "H3", target: 3 }] },
    ];
    for (const bad of malformed) {
      expect(parseDoc(bad).ok).toBe(false);
    }
  });
});

function parseDoc(input: unknown) {
  return parseCircuitDocument(JSON.stringify(input));
}

describe("performance smoke", () => {
  it("runs a 21-point 3-qutrit depolarizing sweep quickly", () => {
    const circuit = QUTRIT_PRESETS_3Q[0].circuit;
    const start = performance.now();
    for (let i = 0; i < 21; i++) {
      simulateNoisyCircuit(circuit, { channel: "depolarizing", p: i / 20 });
    }
    expect(performance.now() - start).toBeLessThan(500);
  });
});
