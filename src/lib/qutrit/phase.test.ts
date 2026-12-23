import { describe, expect, it } from "vitest";
import {
  C_ZERO,
  H3,
  OMEGA,
  OMEGA_CONJ,
  X3,
  analyzeQutritPhases,
  applySingleQutritGate,
  basisState,
  c,
  cExpI,
  cScale,
  identity,
  normalizePhaseRad,
  phaseHueDeg,
  phaseRadToDeg,
  recognizeSymbolicAmplitude,
  symbolicAmplitude,
  type Vector,
} from "./index.ts";

const TOL = 1e-10;

function expectClose(actual: number, expected: number, tol = TOL): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);
}

describe("phase angle helpers", () => {
  it("normalizes radians to (-pi, pi]", () => {
    expect(normalizePhaseRad(0)).toBe(0);
    expectClose(normalizePhaseRad(Math.PI), Math.PI);
    expectClose(normalizePhaseRad(-Math.PI), Math.PI);
    expectClose(normalizePhaseRad(3 * Math.PI), Math.PI);
    expectClose(normalizePhaseRad(-3 * Math.PI / 2), Math.PI / 2);
    expectClose(normalizePhaseRad(5 * Math.PI / 2), Math.PI / 2);
    expectClose(normalizePhaseRad(-Math.PI / 3), -Math.PI / 3);
  });

  it("converts radians to degrees and hue in [0, 360)", () => {
    expectClose(phaseRadToDeg(Math.PI), 180);
    expectClose(phaseRadToDeg(-Math.PI / 2), -90);
    expectClose(phaseHueDeg(0), 0);
    expectClose(phaseHueDeg(Math.PI / 2), 90);
    expectClose(phaseHueDeg(Math.PI), 180);
    expectClose(phaseHueDeg(-Math.PI / 2), 270);
    expectClose(phaseHueDeg(2 * Math.PI), 0);
    expect(phaseHueDeg(-Math.PI / 2)).toBeGreaterThanOrEqual(0);
    expect(phaseHueDeg(-Math.PI / 2)).toBeLessThan(360);
  });
});

describe("symbolic amplitude recognition", () => {
  it("recognizes exact qutrit roots, scales and signs", () => {
    expect(recognizeSymbolicAmplitude(C_ZERO)).toBe("0");
    expect(recognizeSymbolicAmplitude(c(1, 0))).toBe("1");
    expect(recognizeSymbolicAmplitude(c(0, 1))).toBe("i");
    expect(recognizeSymbolicAmplitude(c(0, -1))).toBe("-i");
    expect(recognizeSymbolicAmplitude(OMEGA)).toBe("w");
    expect(recognizeSymbolicAmplitude(OMEGA_CONJ)).toBe("w^2");
    expect(recognizeSymbolicAmplitude(cScale(OMEGA, -1))).toBe("-w");
    expect(recognizeSymbolicAmplitude(c(1 / Math.sqrt(3), 0))).toBe("1/sqrt3");
    expect(recognizeSymbolicAmplitude(c(0, 1 / Math.sqrt(2)))).toBe("i/sqrt2");
    expect(recognizeSymbolicAmplitude(cScale(OMEGA, -1 / Math.sqrt(6)))).toBe("-w/sqrt6");
    expect(recognizeSymbolicAmplitude(c(-0.5, 0))).toBe("-1/2");
    expect(symbolicAmplitude(c(1 / 3, 0))).toBe("1/3");
  });

  it("falls back to compact decimal complex text and respects tolerance", () => {
    expect(recognizeSymbolicAmplitude(c(0.1234, 0.5678))).toBe("0.123 + 0.568i");
    expect(recognizeSymbolicAmplitude(c(-0.1234, -0.5678))).toBe("-0.123 - 0.568i");
    expect(recognizeSymbolicAmplitude(c(2, 0))).toBe("2 + 0i");
    expect(recognizeSymbolicAmplitude(c(0, 0), 1e-6)).toBe("0");
    expect(recognizeSymbolicAmplitude(c(0, 0.0005), 1e-3)).toBe("0");
  });
});

describe("single-qutrit phase analysis", () => {
  it("computes local phase, coherence, simplex and sub-sphere projections", () => {
    const phase = Math.PI / 3;
    const state: Vector = [
      cScale(c(1, 0), 1 / Math.sqrt(2)),
      cScale(cExpI(phase), 1 / Math.sqrt(2)),
      C_ZERO,
    ];
    const analysis = analyzeQutritPhases(state, 1);
    expect(analysis.numQutrits).toBe(1);
    expect(analysis.locals).toHaveLength(1);
    const local = analysis.locals[0];
    expect(local.qutrit).toBe(0);
    expect(local.populations[0]).toBeCloseTo(0.5, 12);
    expect(local.populations[1]).toBeCloseTo(0.5, 12);
    expect(local.populations[2]).toBeCloseTo(0, 12);
    expect(local.purity).toBeCloseTo(1, 12);

    expect(local.subSpheres[0].pair).toBe("01");
    expect(local.subSpheres[0].levels).toEqual([0, 1]);
    expect(local.subSpheres[0].pLow).toBeCloseTo(0.5, 12);
    expect(local.subSpheres[0].pHigh).toBeCloseTo(0.5, 12);
    expect(local.subSpheres[0].pairWeight).toBeCloseTo(1, 12);
    expect(local.subSpheres[0].relativeProbHigh).toBeCloseTo(0.5, 12);
    expect(local.subSpheres[0].coherence).toBeCloseTo(1, 12);
    expectClose(local.subSpheres[0].phaseRad, phase);
    expectClose(local.subSpheres[0].phaseDeg, 60);
    expect(local.subSpheres[0].defined).toBe(true);

    expect(local.subSpheres[1].pair).toBe("12");
    expect(local.subSpheres[1].coherence).toBeCloseTo(0, 12);
    expect(local.subSpheres[1].defined).toBe(false);
    expect(local.subSpheres[2].pair).toBe("02");
    expect(local.subSpheres[2].coherence).toBeCloseTo(0, 12);
    expect(local.subSpheres[2].defined).toBe(false);

    expect(local.phi1Rad).not.toBeNull();
    if (local.phi1Rad !== null) expectClose(local.phi1Rad, phase);
    expect(local.phi2Rad).toBeNull();
    expect(local.phi1Deg).toBeCloseTo(60, 10);
    expect(local.phi2Deg).toBeNull();
    expect(local.simplex.x).toBeCloseTo(0.5 * 0.5 + 0.06 * 0.5, 12);
    expect(local.simplex.y).toBeCloseTo(0.06 * 0.5 + 0.94 * 0.5, 12);
  });

  it("maps basis states to the simplex corners and leaves phases undefined", () => {
    const expected = [
      { x: 0.5, y: 0.06 },
      { x: 0.06, y: 0.94 },
      { x: 0.94, y: 0.94 },
    ];
    for (let k = 0; k < 3; k++) {
      const local = analyzeQutritPhases(basisState(k, 1), 1).locals[0];
      expect(local.simplex.x).toBeCloseTo(expected[k].x, 12);
      expect(local.simplex.y).toBeCloseTo(expected[k].y, 12);
      expect(local.phi1Rad).toBeNull();
      expect(local.phi2Rad).toBeNull();
      expect(local.subSpheres.every((sphere) => !sphere.defined)).toBe(true);
    }
  });

  it("reports global phase, relative phases and register symbolic labels", () => {
    const referencePhase = Math.PI / 4;
    const relativePhase = -Math.PI / 2;
    const state: Vector = [
      cScale(cExpI(referencePhase), 1 / Math.sqrt(2)),
      cScale(cExpI(referencePhase + relativePhase), 1 / Math.sqrt(2)),
      C_ZERO,
    ];
    const register = analyzeQutritPhases(state, 1).register;
    expect(register).toHaveLength(3);
    expectClose(register[0].phaseRad, referencePhase);
    expectClose(register[0].relativePhaseRad, 0);
    expectClose(register[1].phaseRad, normalizePhaseRad(referencePhase + relativePhase));
    expectClose(register[1].relativePhaseRad, relativePhase);
    expect(register[0].prob).toBeCloseTo(0.5, 12);
    expect(register[2].prob).toBeCloseTo(0, 12);
    expect(register[2].phaseRad).toBe(0);
    expect(register[2].relativePhaseRad).toBe(0);
    expect(register[2].symbolic).toBe("0");
    expect(register[0].ket).toBe("|0⟩");
  });

  it("labels H3 eigenstates and interference phases exactly", () => {
    const plus = applySingleQutritGate(basisState(0, 1), H3, 0, 1);
    const plusAnalysis = analyzeQutritPhases(plus, 1);
    expect(plusAnalysis.register.map((entry) => entry.symbolic)).toEqual([
      "1/sqrt3",
      "1/sqrt3",
      "1/sqrt3",
    ]);
    expect(plusAnalysis.register.every((entry) => Math.abs(entry.phaseRad) <= TOL)).toBe(true);

    const wState = applySingleQutritGate(basisState(1, 1), H3, 0, 1);
    const wAnalysis = analyzeQutritPhases(wState, 1);
    expect(wAnalysis.register.map((entry) => entry.symbolic)).toEqual([
      "1/sqrt3",
      "w/sqrt3",
      "w^2/sqrt3",
    ]);
    expectClose(wAnalysis.register[1].phaseRad, (2 * Math.PI) / 3);
    expectClose(wAnalysis.register[2].phaseRad, -(2 * Math.PI) / 3);
  });
});

describe("multi-qutrit phase analysis", () => {
  it("computes reduced local phases and pair projection for two qutrits", () => {
    const values: (typeof C_ZERO)[] = new Array(9).fill(C_ZERO);
    values[0] = cScale(c(1, 0), 1 / Math.sqrt(2));
    values[3] = cScale(c(0, 1), 1 / Math.sqrt(2));
    const state: Vector = values;
    const analysis = analyzeQutritPhases(state, 2);
    expect(analysis.locals).toHaveLength(2);
    const first = analysis.locals[0];
    expect(first.populations[0]).toBeCloseTo(0.5, 12);
    expect(first.populations[1]).toBeCloseTo(0.5, 12);
    expect(first.populations[2]).toBeCloseTo(0, 12);
    expect(first.purity).toBeCloseTo(1, 12);
    expect(first.phi1Rad).not.toBeNull();
    if (first.phi1Rad !== null) expectClose(first.phi1Rad, Math.PI / 2);
    expect(first.phi2Rad).toBeNull();
    expect(first.subSpheres[0].pair).toBe("01");
    expect(first.subSpheres[0].defined).toBe(true);
    expectClose(first.subSpheres[0].phaseRad, Math.PI / 2);

    const second = analysis.locals[1];
    expect(second.populations[0]).toBeCloseTo(1, 12);
    expect(second.populations[1]).toBeCloseTo(0, 12);
    expect(second.populations[2]).toBeCloseTo(0, 12);
    expect(second.purity).toBeCloseTo(1, 12);
    expect(second.phi1Rad).toBeNull();
    expect(second.phi2Rad).toBeNull();
    expect(analysis.register[3].ket).toBe("|10⟩");
    expectClose(analysis.register[3].relativePhaseRad, Math.PI / 2);
  });

  it("handles three-qutrit register entries and uses supplied reduced density matrices", () => {
    const values: (typeof C_ZERO)[] = new Array(27).fill(C_ZERO);
    values[0] = cScale(c(1, 0), 1 / Math.sqrt(3));
    values[13] = cScale(c(0, 1), 1 / Math.sqrt(3));
    values[26] = cScale(c(0, -1), 1 / Math.sqrt(3));
    const state: Vector = values;
    const analysis = analyzeQutritPhases(state, 3);
    expect(analysis.locals).toHaveLength(3);
    expect(analysis.locals.map((local) => local.subSpheres[0].defined)).toEqual([
      false,
      false,
      false,
    ]);
    for (const local of analysis.locals) {
      expect(local.populations[0]).toBeCloseTo(1 / 3, 12);
      expect(local.populations[1]).toBeCloseTo(1 / 3, 12);
      expect(local.populations[2]).toBeCloseTo(1 / 3, 12);
    }
    expect(analysis.globalPhaseRad).toBeCloseTo(0, 12);
    const byIndex = new Map(analysis.register.map((entry) => [entry.index, entry]));
    expect(byIndex.get(0)?.symbolic).toBe("1/sqrt3");
    expect(byIndex.get(13)?.symbolic).toBe("i/sqrt3");
    expect(byIndex.get(26)?.symbolic).toBe("-i/sqrt3");
    expect(byIndex.get(13)?.ket).toBe("|111⟩");
    expect(byIndex.get(26)?.ket).toBe("|222⟩");
    expect(byIndex.get(13)?.relativePhaseRad).toBeCloseTo(Math.PI / 2, 12);
    expect(byIndex.get(26)?.relativePhaseRad).toBeCloseTo(-Math.PI / 2, 12);
    expect(byIndex.get(1)?.symbolic).toBe("0");

    const mixed = identity(3).map((row) => row.map((value) => cScale(value, 1 / 3)));
    const supplied = analyzeQutritPhases(state, 3, [mixed, mixed, mixed]);
    for (const local of supplied.locals) {
      expect(local.populations[0]).toBeCloseTo(1 / 3, 12);
      expect(local.purity).toBeCloseTo(1 / 3, 12);
    }
  });

  it("validates state dimensions and reduced matrix counts", () => {
    expect(() => analyzeQutritPhases(basisState(0, 1), 2)).toThrow();
    expect(() => analyzeQutritPhases(basisState(0, 2), 3)).toThrow();
    const state2 = applySingleQutritGate(
      applySingleQutritGate(basisState(0, 2), X3, 0, 2),
      H3,
      1,
      2,
    );
    expect(() => analyzeQutritPhases(state2, 2, [identity(3)])).toThrow();
    expect(analyzeQutritPhases(state2, 2).locals).toHaveLength(2);
  });
});
