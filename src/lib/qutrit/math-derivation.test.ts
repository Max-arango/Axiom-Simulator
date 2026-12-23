import { describe, expect, it } from "vitest";
import {
  C_ZERO,
  H3,
  OMEGA,
  OMEGA_CONJ,
  QUTRIT_PRESETS_3Q,
  basisState,
  buildCircuitMathDerivation,
  c,
  cScale,
  formatAngleLatex,
  formatComplexLatex,
  formatKetLatex,
  formatKetLinearLatex,
  singleGateMatrixLatex,
  stepOperatorLatex,
  twoQutritMatrixLatex,
  type QutritCircuit,
  type Vector,
} from "./index.ts";

describe("math derivation formatting", () => {
  it("formats symbolic complex amplitudes as exact LaTeX with fallback", () => {
    expect(formatComplexLatex(C_ZERO)).toBe("0");
    expect(formatComplexLatex(c(1, 0))).toBe("1");
    expect(formatComplexLatex(c(0, 1))).toBe("i");
    expect(formatComplexLatex(c(0, -1))).toBe("-i");
    expect(formatComplexLatex(OMEGA)).toBe("\\omega");
    expect(formatComplexLatex(OMEGA_CONJ)).toBe("\\omega^2");
    expect(formatComplexLatex(cScale(OMEGA, -1))).toBe("-\\omega");
    expect(formatComplexLatex(cScale(c(1, 0), 1 / Math.sqrt(2)))).toBe(
      "\\frac{1}{\\sqrt{2}}",
    );
    expect(formatComplexLatex(cScale(c(1, 0), -1 / Math.sqrt(6)))).toBe(
      "-\\frac{1}{\\sqrt{6}}",
    );
    expect(formatComplexLatex(c(0, 1 / 3))).toBe("\\frac{i}{3}");
    expect(formatComplexLatex(c(0.1234, 0.5678))).toBe("0.123 + 0.568i");
    expect(formatComplexLatex(c(-0.1234, 0.5678))).toBe("-0.123 + 0.568i");
    expect(formatComplexLatex(c(0, -0.1234))).toBe("-0.123i");
    expect(formatComplexLatex(c(0, 0.0005), 1e-3)).toBe("0");
  });

  it("formats rational multiples of pi and decimal angles", () => {
    expect(formatAngleLatex(0)).toBe("0");
    expect(formatAngleLatex(Math.PI)).toBe("\\pi");
    expect(formatAngleLatex(-Math.PI)).toBe("-\\pi");
    expect(formatAngleLatex(Math.PI / 2)).toBe("\\frac{\\pi}{2}");
    expect(formatAngleLatex(-Math.PI / 2)).toBe("-\\frac{\\pi}{2}");
    expect(formatAngleLatex((2 * Math.PI) / 3)).toBe("\\frac{2\\pi}{3}");
    expect(formatAngleLatex(-(2 * Math.PI) / 3)).toBe("-\\frac{2\\pi}{3}");
    expect(formatAngleLatex(3 * Math.PI)).toBe("3\\pi");
    expect(formatAngleLatex(0.12345)).toBe("0.123");
  });

  it("formats kets and linear combinations with truncation and polar option", () => {
    expect(formatKetLatex(0, 1)).toBe("|0\\rangle");
    expect(formatKetLatex(5, 2)).toBe("|12\\rangle");
    expect(formatKetLatex(13, 3)).toBe("|111\\rangle");
    expect(formatKetLatex(26, 3)).toBe("|222\\rangle");

    const single = formatKetLinearLatex(basisState(5, 2), 2);
    expect(single.latex).toBe("|12\\rangle");
    expect(single.linearLatex).toBe("|12\\rangle");
    expect(single.omittedTerms).toBe(0);
    expect(single.termCount).toBe(1);
    expect(single.terms).toHaveLength(1);
    expect(single.terms[0].index).toBe(5);
    expect(single.terms[0].ket).toBe("|12\\rangle");
    expect(single.terms[0].amplitudeLatex).toBe("1");
    expect(single.terms[0].prob).toBeCloseTo(1, 12);

    const values: (typeof C_ZERO)[] = new Array(9).fill(C_ZERO);
    values[0] = cScale(c(1, 0), 1 / Math.sqrt(3));
    values[4] = cScale(OMEGA, 1 / Math.sqrt(3));
    values[8] = cScale(OMEGA_CONJ, 1 / Math.sqrt(3));
    const vector: Vector = values;
    const full = formatKetLinearLatex(vector, 2);
    expect(full.linearLatex).toBe(
      "\\frac{1}{\\sqrt{3}}|00\\rangle + \\frac{\\omega}{\\sqrt{3}}|11\\rangle + \\frac{\\omega^2}{\\sqrt{3}}|22\\rangle",
    );
    expect(full.latex).toBe(full.linearLatex);
    expect(full.polarLatex).toContain("e^{i\\,");
    expect(full.polar).toBe(full.polarLatex);
    expect(full.terms).toHaveLength(3);
    expect(full.termCount).toBe(3);
    expect(full.terms[1].symbolic).toBe("\\frac{\\omega}{\\sqrt{3}}");
    expect(full.terms[2].prob).toBeCloseTo(1 / 3, 12);

    const polar = formatKetLinearLatex(vector, 2, { polar: true });
    expect(polar.latex).toBe(polar.polarLatex);
    expect(polar.latex).toContain("\\frac{2\\pi}{3}");
    expect(polar.latex).toContain("-\\frac{2\\pi}{3}");

    const negativeValues: (typeof C_ZERO)[] = new Array(3).fill(C_ZERO);
    negativeValues[2] = c(-1, 0);
    expect(formatKetLinearLatex(negativeValues, 1).latex).toBe("-|2\\rangle");

    const truncated = formatKetLinearLatex(vector, 2, { maxTerms: 2 });
    expect(truncated.terms).toHaveLength(2);
    expect(truncated.termCount).toBe(3);
    expect(truncated.omittedTerms).toBe(1);
    expect(truncated.latex.endsWith("\\cdots")).toBe(true);
    expect(truncated.polarLatex.endsWith("\\cdots")).toBe(true);
  });

  it("signs non-symbolic amplitudes without a double sign", () => {
    const values: (typeof C_ZERO)[] = new Array(3).fill(C_ZERO);
    values[0] = c(0.966, 0);
    values[1] = c(-0.259, 0);
    const linear = formatKetLinearLatex(values, 1);
    expect(linear.latex).toBe("0.966|0\\rangle - 0.259|1\\rangle");
    expect(linear.latex).not.toContain("+ -");
    expect(linear.terms[1].symbolic).toBe("-0.259");
    expect(linear.terms[1].termLatex).toBe("-0.259|1\\rangle");

    const circuit: QutritCircuit = {
      id: "r",
      name: "R01",
      numQutrits: 1,
      initial: 0,
      steps: [{ kind: "single", gate: "R01", target: 0, theta: 4.0 }],
    };
    const derivation = buildCircuitMathDerivation(circuit);
    expect(derivation.finalLinearCombinationLatex).toBe(
      "-0.654|0\\rangle - 0.757|1\\rangle",
    );
    expect(derivation.finalLinearCombinationLatex).not.toContain("+ -");
    expect(derivation.steps[0].outputStateLatex).not.toContain("+ -");
    expect(derivation.steps[0].termActions[0].outputTermsLatex).not.toContain("+ -");
  });
});

describe("gate LaTeX helpers", () => {
  it("returns fixed, parametric and two-qutrit matrix LaTeX", () => {
    const h = singleGateMatrixLatex({ kind: "single", gate: "H3", target: 0 });
    expect(h).toContain("\\frac{1}{\\sqrt{3}}");
    expect(h).toContain("\\begin{pmatrix}");
    expect(h).toContain("\\omega^2");
    expect(singleGateMatrixLatex({ kind: "single", gate: "X3", target: 1 })).toContain(
      "0&0&1\\\\1&0&0\\\\0&1&0",
    );

    const r = singleGateMatrixLatex({
      kind: "single",
      gate: "R01",
      target: 0,
      theta: Math.PI / 2,
    });
    expect(r).toContain("\\cos\\left(\\frac{\\pi}{2}\\right)");
    expect(r).toContain("\\sin\\left(\\frac{\\pi}{2}\\right)");

    const p = singleGateMatrixLatex({
      kind: "single",
      gate: "P2",
      target: 0,
      phi: Math.PI / 3,
    });
    expect(p).toContain("e^{i\\left(\\frac{\\pi}{3}\\right)}");

    const csum = twoQutritMatrixLatex({
      kind: "two",
      gate: "CSUM",
      control: 0,
      target: 1,
    });
    expect(csum.startsWith("\\begin{pmatrix}")).toBe(true);
    expect(csum.endsWith("\\end{pmatrix}")).toBe(true);
    expect(csum).toContain("0 & 0 & 0 & 0 & 0 & 1 & 0 & 0 & 0");

    expect(() => singleGateMatrixLatex({ kind: "two", gate: "CSUM", control: 0, target: 1 })).toThrow();
    expect(() => twoQutritMatrixLatex({ kind: "single", gate: "H3", target: 0 })).toThrow();
  });

  it("names step operators including parameterized and two-qutrit forms", () => {
    expect(stepOperatorLatex({ kind: "single", gate: "H3", target: 2 }, 3)).toBe("H_3^{(2)}");
    expect(
      stepOperatorLatex({ kind: "single", gate: "X3_DAG", target: 1 }, 2),
    ).toBe("\\left(X_3^{\\dagger}\\right)^{(1)}");
    expect(
      stepOperatorLatex(
        { kind: "single", gate: "R01", target: 1, theta: Math.PI / 2 },
        2,
      ),
    ).toBe("R_{01}\\left(\\frac{\\pi}{2}\\right)^{(1)}");
    expect(
      stepOperatorLatex({ kind: "single", gate: "P1", target: 0, phi: Math.PI }, 1),
    ).toBe("P_1\\left(\\pi\\right)^{(0)}");
    expect(
      stepOperatorLatex({ kind: "two", gate: "CSUM", control: 0, target: 2 }, 3),
    ).toBe("\\mathrm{CSUM}_{0\\to 2}");
    expect(
      stepOperatorLatex({ kind: "two", gate: "CSUM_DAG", control: 1, target: 0 }, 2),
    ).toBe("\\mathrm{CSUM}^{\\dagger}_{1\\to 0}");
    expect(
      stepOperatorLatex({ kind: "two", gate: "CZ3", control: 0, target: 2 }, 3),
    ).toBe("\\mathrm{CZ}_3^{(0,2)}");
    expect(
      stepOperatorLatex({ kind: "two", gate: "SWAP3", control: 2, target: 0 }, 3),
    ).toBe("\\mathrm{SWAP}_3^{(2,0)}");
    expect(() =>
      stepOperatorLatex({ kind: "two", gate: "CSUM", control: 0, target: 1 }, 1),
    ).toThrow();
  });

  it("emits no double superscript for any single or two-qutrit operator", () => {
    const singles = [
      "I3",
      "X3",
      "X3_DAG",
      "Z3",
      "Z3_DAG",
      "H3",
      "H3_DAG",
      "SWAP01",
      "SWAP12",
      "SWAP02",
      "R01",
      "R12",
      "R02",
      "P1",
      "P2",
    ] as const;
    for (const gate of singles) {
      for (const target of [0, 1, 2] as const) {
        const step =
          gate === "R01" || gate === "R12" || gate === "R02"
            ? { kind: "single" as const, gate, target, theta: Math.PI / 2 }
            : gate === "P1" || gate === "P2"
              ? { kind: "single" as const, gate, target, phi: Math.PI / 2 }
              : { kind: "single" as const, gate, target };
        const latex = stepOperatorLatex(step, 3);
        expect(latex, `${gate}[${target}]`).not.toMatch(/\^(?:\{[^{}]*\}|[^\s{])\s*\^/);
      }
    }
    const pairs = [
      ["CSUM", "CSUM_DAG", "CZ3", "SWAP3"],
      [0, 1, 2],
      [0, 1, 2],
    ] as const;
    for (const gate of pairs[0]) {
      for (const control of pairs[1]) {
        for (const target of pairs[2]) {
          if (control === target) continue;
          const latex = stepOperatorLatex({ kind: "two", gate, control, target }, 3);
          expect(latex, `${gate}(${control},${target})`).not.toMatch(
            /\^(?:\{[^{}]*\}|[^\s{])\s*\^/,
          );
        }
      }
    }
  });
});

describe("circuit derivation", () => {
  it("builds the full derivation for a single qutrit and verifies total unitary", () => {
    const circuit: QutritCircuit = {
      id: "h",
      name: "H",
      numQutrits: 1,
      initial: 0,
      steps: [{ kind: "single", gate: "H3", target: 0 }],
    };
    const derivation = buildCircuitMathDerivation(circuit);
    expect(derivation.initialProductLatex).toBe("|\\psi_0\\rangle = |0\\rangle");
    expect(derivation.initialStateLatex).toBe("|0\\rangle");
    expect(derivation.initialTerms).toHaveLength(1);
    expect(derivation.initialTerms[0].amplitudeLatex).toBe("1");

    expect(derivation.steps).toHaveLength(1);
    const step = derivation.steps[0];
    expect(step.stepIndex).toBe(1);
    expect(step.label).toBe("H3");
    expect(step.operatorLatex).toBe("H_3^{(0)}");
    expect(step.matrixLatex).toContain("\\frac{1}{\\sqrt{3}}");
    expect(step.isTwoQutrit).toBe(false);
    expect(step.termActions).toHaveLength(1);
    expect(step.omittedActions).toBe(0);
    expect(step.termActions[0].inputKet).toBe("|0\\rangle");
    expect(step.termActions[0].inputAmpLatex).toBe("1");
    expect(step.termActions[0].outputTermsLatex).toContain("\\frac{1}{\\sqrt{3}}|0\\rangle");
    expect(step.termActions[0].outputTermsLatex).toContain("|2\\rangle");
    expect(step.outputStateLatex).toBe(
      "\\frac{1}{\\sqrt{3}}|0\\rangle + \\frac{1}{\\sqrt{3}}|1\\rangle + \\frac{1}{\\sqrt{3}}|2\\rangle",
    );
    expect(step.outputPolarLatex).toContain("e^{i\\,0}");
    expect(step.norm2).toBeCloseTo(1, 12);
    expect(step.probabilities).toHaveLength(3);
    expect(step.probabilities.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);

    expect(derivation.finalLinearCombinationLatex).toBe(step.outputStateLatex);
    expect(derivation.finalPolarLatex).toBe(step.outputPolarLatex);
    expect(derivation.finalNorm2).toBeCloseTo(1, 12);
    expect(derivation.finalTerms).toHaveLength(3);
    expect(derivation.operatorChainLatex).toBe("H_3^{(0)}");

    expect(derivation.totalUnitary).not.toBeNull();
    const total = derivation.totalUnitary;
    if (total !== null) {
      expect(total.unitary).toBe(true);
      expect(total.error).toBeLessThan(1e-10);
      expect(total.matrix).toHaveLength(3);
      expect(total.latex).toContain("\\begin{pmatrix}");
      expect(total.verification.unitary).toBe(true);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          expect(Math.abs(total.matrix[i][j].re - H3[i][j].re)).toBeLessThan(1e-10);
          expect(Math.abs(total.matrix[i][j].im - H3[i][j].im)).toBeLessThan(1e-10);
        }
      }
    }
  });

  it("derives a two-qutrit Bell circuit and caps term actions", () => {
    const circuit: QutritCircuit = {
      id: "bell",
      name: "Bell",
      numQutrits: 2,
      initial: 0,
      steps: [
        { kind: "single", gate: "H3", target: 0 },
        { kind: "two", gate: "CSUM", control: 0, target: 1 },
      ],
    };
    const derivation = buildCircuitMathDerivation(circuit);
    expect(derivation.initialProductLatex).toBe(
      "|\\psi_0\\rangle = |0\\rangle \\otimes |0\\rangle",
    );
    expect(derivation.steps).toHaveLength(2);
    expect(derivation.steps[1].isTwoQutrit).toBe(true);
    expect(derivation.steps[1].operatorLatex).toBe("\\mathrm{CSUM}_{0\\to 1}");
    expect(derivation.steps[1].matrixLatex).toContain("\\begin{pmatrix}");
    expect(derivation.steps[1].termActions).toHaveLength(3);
    expect(derivation.steps[1].termActions.map((a) => a.inputKet)).toEqual([
      "|00\\rangle",
      "|10\\rangle",
      "|20\\rangle",
    ]);
    expect(derivation.steps[1].termActions[1].outputTermsLatex).toBe("|11\\rangle");
    expect(derivation.steps[1].termActions[2].outputTermsLatex).toBe("|22\\rangle");
    expect(derivation.finalLinearCombinationLatex).toBe(
      "\\frac{1}{\\sqrt{3}}|00\\rangle + \\frac{1}{\\sqrt{3}}|11\\rangle + \\frac{1}{\\sqrt{3}}|22\\rangle",
    );
    expect(derivation.finalTerms).toHaveLength(3);
    expect(derivation.finalNorm2).toBeCloseTo(1, 12);
    expect(derivation.totalUnitary).toBeNull();
    expect(derivation.operatorChainLatex).toBe(
      "\\mathrm{CSUM}_{0\\to 1} \\, H_3^{(0)}",
    );
  });

  it("derives the 3-qutrit GHZ preset with all operators in product order", () => {
    const preset = QUTRIT_PRESETS_3Q.find((entry) => entry.id === "ghz3");
    if (!preset) throw new Error("missing ghz3 preset");
    const derivation = buildCircuitMathDerivation(preset.circuit);
    expect(derivation.initialProductLatex).toBe(
      "|\\psi_0\\rangle = |0\\rangle \\otimes |0\\rangle \\otimes |0\\rangle",
    );
    expect(derivation.steps).toHaveLength(3);
    expect(derivation.steps.map((step) => step.operatorLatex)).toEqual([
      "H_3^{(0)}",
      "\\mathrm{CSUM}_{0\\to 1}",
      "\\mathrm{CSUM}_{1\\to 2}",
    ]);
    expect(derivation.steps[0].termActions).toHaveLength(1);
    expect(derivation.steps[1].termActions).toHaveLength(3);
    expect(derivation.steps[2].termActions).toHaveLength(3);
    expect(derivation.steps[2].termActions[1].outputTermsLatex).toBe("|111\\rangle");
    expect(derivation.steps[2].termActions[2].outputTermsLatex).toBe("|222\\rangle");
    expect(derivation.finalLinearCombinationLatex).toBe(
      "\\frac{1}{\\sqrt{3}}|000\\rangle + \\frac{1}{\\sqrt{3}}|111\\rangle + \\frac{1}{\\sqrt{3}}|222\\rangle",
    );
    expect(derivation.finalTerms.map((term) => term.index)).toEqual([0, 13, 26]);
    expect(derivation.finalTerms.map((term) => term.ket)).toEqual([
      "|000\\rangle",
      "|111\\rangle",
      "|222\\rangle",
    ]);
    expect(derivation.finalNorm2).toBeCloseTo(1, 12);
    expect(derivation.totalUnitary).toBeNull();
    expect(derivation.operatorChainLatex).toBe(
      "\\mathrm{CSUM}_{1\\to 2} \\cdots \\mathrm{CSUM}_{0\\to 1} \\, H_3^{(0)}",
    );
    for (const term of derivation.finalTerms) {
      expect(term.prob).toBeCloseTo(1 / 3, 12);
    }
  });
});
