import { describe, expect, it } from "vitest";
import { KET0, applyGate, blochVector, probabilities as blochProbabilities } from "../bloch/qubit.ts";
import { C, add, conj, mul, type Complex } from "../mathlab/complex/complex.ts";
import { makeRng } from "../mathlab/core/rng.ts";
import {
  blochOf,
  blochVector as densityBloch,
  purity,
  reducedDensity,
  vonNeumannEntropy,
  type Density2,
} from "./density.ts";
import { GATES, gateMatrix, gateMatrix4 } from "./gates.ts";
import { measureQubit, probabilityOfOutcome, sampleShots } from "./measurement.ts";
import { applyMat2, applyOperation, norm2, normalize, probabilities, zeroState } from "./statevector.ts";
import type { GateId, GateParams, Mat2, Mat4, Operation, StateVector } from "./types.ts";

function isGateId(id: string): id is GateId {
  return Object.prototype.hasOwnProperty.call(GATES, id);
}

function paramsFor(id: GateId): GateParams | undefined {
  const names = GATES[id].params;
  if (names.length === 0) return undefined;
  const params: GateParams = {};
  if (names.includes("theta")) params.theta = 0.37;
  if (names.includes("phi")) params.phi = -0.51;
  if (names.includes("lambda")) params.lambda = 1.2;
  return params;
}

function qubitsFor(id: GateId): number[] {
  const arity = GATES[id].arity;
  if (arity === 1) return [0];
  if (arity === 2) return [0, 1];
  return [0, 1, 2];
}

const op = (gate: GateId, qubits: number[], params?: GateParams): Operation =>
  params ? { gate, qubits, params } : { gate, qubits };

const run = (n: number, ops: Operation[]): StateVector =>
  ops.reduce((s, item) => applyOperation(s, item, n), zeroState(n));

function unitary2(m: Mat2) {
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      let acc = C(0);
      for (let k = 0; k < 2; k++) acc = add(acc, mul(m[r][k], conj(m[c][k])));
      expect(acc.re).toBeCloseTo(r === c ? 1 : 0, 8);
      expect(acc.im).toBeCloseTo(0, 8);
    }
  }
}

function unitary4(m: Mat4) {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let acc = C(0);
      for (let k = 0; k < 4; k++) acc = add(acc, mul(m[r][k], conj(m[c][k])));
      expect(acc.re).toBeCloseTo(r === c ? 1 : 0, 8);
      expect(acc.im).toBeCloseTo(0, 8);
    }
  }
}

function expectUnit(state: StateVector) {
  const probs = probabilities(state);
  let sum = 0;
  for (const p of probs) {
    expect(p).toBeGreaterThanOrEqual(-1e-12);
    expect(p).toBeLessThanOrEqual(1 + 1e-12);
    sum += p;
  }
  expect(sum).toBeCloseTo(1, 8);
  expect(norm2(state)).toBeCloseTo(1, 8);
}

describe("gate sweep preserves the statevector norm", () => {
  const start = applyOperation(zeroState(3), op("H", [0]), 3);

  it("every registered gate, including a full U3 angle set, keeps Σ|aᵢ|² = 1", () => {
    for (const id of Object.keys(GATES)) {
      if (!isGateId(id)) continue;
      const params = paramsFor(id);
      const next = applyOperation(start, op(id, qubitsFor(id), params), 3);
      expectUnit(next);
      const spec = GATES[id];
      if (spec.matrix) unitary2(gateMatrix(id, params));
      if (spec.matrix4) unitary4(gateMatrix4(id, params));
    }
  });

  it("H² = I, S² = Z, and T⁴ = Z on |+⟩", () => {
    const plus = run(1, [op("H", [0])]);
    const hh = run(1, [op("H", [0]), op("H", [0])]);
    expect(hh[0].re).toBeCloseTo(1, 8);
    expect(hh[0].im).toBeCloseTo(0, 8);
    expect(norm2(hh)).toBeCloseTo(1, 8);

    const ss = applyOperation(applyOperation(plus, op("S", [0]), 1), op("S", [0]), 1);
    const zed = applyOperation(plus, op("Z", [0]), 1);
    expect(ss[0].re).toBeCloseTo(zed[0].re, 8);
    expect(ss[0].im).toBeCloseTo(zed[0].im, 8);
    expect(ss[1].re).toBeCloseTo(zed[1].re, 8);
    expect(ss[1].im).toBeCloseTo(zed[1].im, 8);

    let t4 = plus;
    for (let i = 0; i < 4; i++) t4 = applyOperation(t4, op("T", [0]), 1);
    expect(t4[0].re).toBeCloseTo(zed[0].re, 8);
    expect(t4[1].re).toBeCloseTo(zed[1].re, 8);
    expect(t4[1].im).toBeCloseTo(zed[1].im, 8);
  });
});

describe("normalization threshold", () => {
  it("scales a tiny but genuine amplitude onto the unit sphere", () => {
    expect(norm2(normalize([{ re: 1e-8, im: 0 }]))).toBeCloseTo(1, 8);
  });

  it("leaves a numerical zero vector unnormalized", () => {
    const dust = normalize([{ re: 1e-16, im: 0 }]);
    expect(norm2(dust)).toBeLessThan(1e-30);
  });

  it("rejects a non-finite amplitude and a mismatched length", () => {
    expect(() => normalize([{ re: Number.NaN, im: 0 }])).toThrow(/finite/);
    expect(() => applyMat2(zeroState(1), gateMatrix("X"), 0, 2)).toThrow(/length/);
  });
});

describe("reduced state and Bloch ball", () => {
  const sequence: GateId[] = ["H", "S", "T", "X", "Y", "Z", "Sdg", "Tdg"];

  it("matches the Bloch-sphere engine, up to the global phase that sphere ignores", () => {
    let q = zeroState(1);
    let b = KET0;
    for (const name of sequence) {
      q = applyOperation(q, op(name, [0]), 1);
      b = applyGate(name, b);
      const fromDensity = blochOf(q, 0, 1);
      const fromSphere = blochVector(b);
      for (let i = 0; i < 3; i++) expect(fromDensity[i]).toBeCloseTo(fromSphere[i], 8);
      const born = blochProbabilities(b);
      expect(born.z0).toBeCloseTo(probabilityOfOutcome(q, 0, 0, 1), 8);
      expect(born.z1).toBeCloseTo(probabilityOfOutcome(q, 0, 1, 1), 8);
      expect(born.z0 + born.z1).toBeCloseTo(1, 8);
    }
  });

  it("keeps a partially entangled pair inside the physical bounds", () => {
    const state = run(2, [op("H", [0]), op("RY", [1], { theta: 0.45 }), op("CX", [0, 1])]);
    expectUnit(state);
    for (const qubit of [0, 1]) {
      const rho = reducedDensity(state, qubit, 2);
      const trace = rho[0][0].re + rho[1][1].re;
      expect(trace).toBeCloseTo(1, 8);
      expect(rho[0][1].re).toBeCloseTo(rho[1][0].re, 8);
      expect(rho[0][1].im).toBeCloseTo(-rho[1][0].im, 8);
      const [x, y, z] = densityBloch(rho);
      const r2 = x * x + y * y + z * z;
      expect(r2).toBeLessThanOrEqual(1 + 1e-8);
      expect(purity(rho)).toBeCloseTo((1 + Math.min(1, r2)) / 2, 6);
      expect(purity(rho)).toBeGreaterThan(0.5);
      expect(purity(rho)).toBeLessThan(1);
      const entropy = vonNeumannEntropy(rho);
      expect(entropy).toBeGreaterThan(0.02);
      expect(entropy).toBeLessThan(1);
    }
  });

  it("projects a roundoff Bloch radius in (1, 1+1e-9] onto the pure state", () => {
    const off = 0.5 + 2.5e-10; // r = 1 + 5e-10, inside the documented excess
    const rho: Density2 = [[C(0.5), C(off)], [C(off), C(0.5)]];
    const [x, y, z] = densityBloch(rho);
    const r = Math.hypot(x, y, z);
    expect(r).toBeGreaterThan(1);
    expect(r).toBeLessThanOrEqual(1 + 1e-9);
    const entropy = vonNeumannEntropy(rho);
    expect(entropy).toBeGreaterThanOrEqual(0);
    expect(entropy).toBeCloseTo(0, 6);
  });

  it("rejects a grossly non-physical Bloch radius instead of reporting entropy 0", () => {
    const rho: Density2 = [[C(0.5), C(0.6)], [C(0.6), C(0.5)]];
    const [x, y, z] = densityBloch(rho);
    expect(Math.hypot(x, y, z)).toBeGreaterThan(1 + 1e-9);
    expect(() => vonNeumannEntropy(rho)).toThrow(/not a physical qubit state/);
    const nanRho: Density2 = [[C(Number.NaN), C(0)], [C(0), C(0)]];
    expect(() => vonNeumannEntropy(nanRho)).toThrow(/not finite/);
  });
});

describe("measurement Born rule", () => {
  it("samples an unnormalized ray in proportion to |aᵢ|², not by dumping the deficit on the last bin", () => {
    const amp = Math.sqrt(0.2);
    const raw: Complex[] = [C(amp), C(amp), C(amp), C(amp)];
    const counts = sampleShots(raw, 2, 2000, makeRng(1));
    for (const key of ["00", "01", "10", "11"]) {
      const n = counts[key] ?? 0;
      expect(n).toBeGreaterThan(350);
      expect(n).toBeLessThan(650);
    }
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(2000);
  });

  it("never invents an outcome with zero amplitude, and refuses the zero vector", () => {
    expect(sampleShots(zeroState(2), 2, 40, makeRng(2))).toEqual({ "00": 40 });
    const measured = measureQubit(zeroState(1), 0, 1, makeRng(4));
    expect(measured.outcome).toBe(0);
    expect(norm2(measured.state)).toBeCloseTo(1, 8);
    expect(() => sampleShots([C(0), C(0)], 1, 5, makeRng(1))).toThrow(/zero/);
    expect(() => measureQubit([C(0), C(0)], 0, 1, makeRng(1))).toThrow(/zero/);
    expect(() => probabilityOfOutcome(zeroState(1), 0, 0, 2)).toThrow(/length/);
  });

  it("splits a balanced superposition and keeps the collapsed state normalized", () => {
    const plus = run(1, [op("H", [0])]);
    expect(probabilityOfOutcome(plus, 0, 0, 1) + probabilityOfOutcome(plus, 0, 1, 1)).toBeCloseTo(1, 8);
    const counts = sampleShots(plus, 1, 2000, makeRng(9));
    expect((counts["0"] ?? 0) + (counts["1"] ?? 0)).toBe(2000);
    expect(counts["0"] ?? 0).toBeGreaterThan(800);
    expect(counts["1"] ?? 0).toBeGreaterThan(800);
    const collapsed = measureQubit(plus, 0, 1, makeRng(3));
    expect(norm2(collapsed.state)).toBeCloseTo(1, 8);
    expect(probabilityOfOutcome(collapsed.state, 0, collapsed.outcome, 1)).toBeCloseTo(1, 8);
  });
});
