// Pure gate-math derivation helpers: exact LaTeX for states, gates, and step actions.

import {
  OMEGA,
  OMEGA_CONJ,
  c,
  cScale,
  identity,
  matMul,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";
import {
  applySingleQutritGate,
  applyTwoQutritGate,
  verifyUnitarity,
  type UnitarityCheck,
} from "./gates.ts";
import {
  initialStateForCircuit,
  simulateQutritCircuit,
  singleGateMatrix,
  twoQutritGateMatrix,
  type QutritCircuit,
  type QutritCircuitResult,
  type QutritGateStep,
  type SingleGateName,
} from "./circuit.ts";
import {
  basisState,
  probabilities,
  qutritDigits,
  stateNorm2,
  type NumQutrits,
  type QutritInitialState,
} from "./state.ts";
import { normalizePhaseRad } from "./phase.ts";

const DEFAULT_TOL = 1e-9;
const DEFAULT_MAX_TERMS = 12;
const MAX_TERM_ACTIONS = 12;
const SQRT2 = Math.sqrt(2);
const SQRT3 = Math.sqrt(3);
const SQRT6 = Math.sqrt(6);

export interface KetLinearOptions {
  readonly tol?: number;
  readonly polar?: boolean;
  readonly maxTerms?: number;
}

export interface KetLinearTerm {
  readonly index: number;
  readonly ket: string;
  readonly ketLatex: string;
  readonly coefficientLatex: string;
  readonly amplitudeLatex: string;
  readonly termLatex: string;
  readonly re: number;
  readonly im: number;
  readonly mag: number;
  readonly prob: number;
  readonly phaseRad: number;
  readonly phaseDeg: number;
  readonly symbolic: string;
}

export interface KetLinearResult {
  readonly latex: string;
  readonly linearLatex: string;
  readonly polarLatex: string;
  readonly polar: string;
  readonly terms: KetLinearTerm[];
  readonly omittedTerms: number;
  readonly termCount: number;
}

interface SymbolicParts {
  readonly negative: boolean;
  readonly body: string;
}

const IMAG: Complex = c(0, 1);

const LATEX_BASES: readonly { readonly value: Complex; readonly label: string }[] = [
  { value: c(1, 0), label: "1" },
  { value: IMAG, label: "i" },
  { value: OMEGA, label: "\\omega" },
  { value: OMEGA_CONJ, label: "\\omega^2" },
];

const LATEX_SCALES: readonly {
  readonly factor: number;
  readonly denom: string | null;
}[] = [
  { factor: 1, denom: null },
  { factor: 1 / SQRT2, denom: "\\sqrt{2}" },
  { factor: 1 / SQRT3, denom: "\\sqrt{3}" },
  { factor: 1 / SQRT6, denom: "\\sqrt{6}" },
  { factor: 1 / 2, denom: "2" },
  { factor: 1 / 3, denom: "3" },
];

const MAGNITUDE_TABLE: readonly { readonly value: number; readonly label: string }[] = [
  { value: 1, label: "1" },
  { value: 1 / SQRT2, label: "\\frac{1}{\\sqrt{2}}" },
  { value: 1 / SQRT3, label: "\\frac{1}{\\sqrt{3}}" },
  { value: 1 / SQRT6, label: "\\frac{1}{\\sqrt{6}}" },
  { value: 1 / 2, label: "\\frac{1}{2}" },
  { value: 1 / 3, label: "\\frac{1}{3}" },
];

function symbolicLatexParts(z: Complex, tol: number): SymbolicParts | null {
  let best: { value: Complex; negative: boolean; body: string } | null = null;
  let bestErr = Number.POSITIVE_INFINITY;
  for (const scale of LATEX_SCALES) {
    for (const base of LATEX_BASES) {
      const body =
        scale.denom === null
          ? base.label
          : base.label === "1"
            ? `\\frac{1}{${scale.denom}}`
            : `\\frac{${base.label}}{${scale.denom}}`;
      for (const sign of [1, -1] as const) {
        const value = cScale(base.value, sign * scale.factor);
        const err = Math.hypot(z.re - value.re, z.im - value.im);
        if (err < bestErr) {
          bestErr = err;
          best = { value, negative: sign < 0, body };
        }
      }
    }
  }
  if (best !== null && bestErr <= tol) {
    return { negative: best.negative, body: best.body };
  }
  return null;
}

function formatFixed(value: number): string {
  const normalized = Object.is(value, -0) || Math.abs(value) < 5e-13 ? 0 : value;
  return normalized.toFixed(3);
}

function fallbackComplexParts(z: Complex, tol: number): SymbolicParts {
  if (Math.abs(z.re) <= tol && Math.abs(z.im) <= tol) {
    return { negative: false, body: "0" };
  }
  if (Math.abs(z.im) <= tol) {
    return z.re < 0
      ? { negative: true, body: formatFixed(-z.re) }
      : { negative: false, body: formatFixed(z.re) };
  }
  if (Math.abs(z.re) <= tol) {
    return z.im < 0
      ? { negative: true, body: `${formatFixed(-z.im)}i` }
      : { negative: false, body: `${formatFixed(z.im)}i` };
  }
  const sign = z.im < 0 ? "-" : "+";
  if (z.re < 0) {
    return {
      negative: true,
      body: `${formatFixed(-z.re)} ${sign} ${formatFixed(Math.abs(z.im))}i`,
    };
  }
  return {
    negative: false,
    body: `${formatFixed(z.re)} ${sign} ${formatFixed(Math.abs(z.im))}i`,
  };
}

function fallbackComplexLatex(z: Complex, tol: number): string {
  const parts = fallbackComplexParts(z, tol);
  return `${parts.negative ? "-" : ""}${parts.body}`;
}

export function formatComplexLatex(z: Complex, tol = DEFAULT_TOL): string {
  if (Math.hypot(z.re, z.im) <= tol) return "0";
  const parts = symbolicLatexParts(z, tol);
  if (parts !== null) return `${parts.negative ? "-" : ""}${parts.body}`;
  return fallbackComplexLatex(z, tol);
}

export function formatAngleLatex(angle: number, tol = 1e-9): string {
  if (Math.abs(angle) <= tol) return "0";
  const ratio = angle / Math.PI;
  let bestP = 0;
  let bestQ = 1;
  let bestErr = Number.POSITIVE_INFINITY;
  for (let q = 1; q <= 12; q++) {
    const p = Math.round(ratio * q);
    const err = Math.abs(ratio - p / q);
    if (err < bestErr - 1e-12) {
      bestErr = err;
      bestP = p;
      bestQ = q;
    }
  }
  if (bestErr <= 1e-7) {
    const sign = bestP < 0 ? "-" : "";
    const absP = Math.abs(bestP);
    if (bestQ === 1) {
      if (absP === 1) return `${sign}\\pi`;
      return `${sign}${absP}\\pi`;
    }
    const numerator = absP === 1 ? "\\pi" : `${absP}\\pi`;
    return `${sign}\\frac{${numerator}}{${bestQ}}`;
  }
  return formatFixed(angle);
}

function magnitudeLatex(mag: number, tol: number): string {
  for (const entry of MAGNITUDE_TABLE) {
    if (Math.abs(mag - entry.value) <= tol) return entry.label;
  }
  return formatFixed(mag);
}

export function formatKetLatex(index: number, numQutrits: NumQutrits): string {
  return `|${qutritDigits(index, numQutrits).join("")}\\rangle`;
}

function joinSignedTerms(
  terms: readonly { readonly negative: boolean; readonly body: string; readonly ket: string; readonly omitOne: boolean }[],
  omitted: number,
): string {
  if (terms.length === 0) {
    return omitted > 0 ? "\\cdots" : "0";
  }
  let out = "";
  terms.forEach((term, i) => {
    const coefficient = term.omitOne ? "" : term.body;
    const piece = `${coefficient}${term.ket}`;
    if (i === 0) {
      out = term.negative ? `-${piece}` : piece;
    } else {
      out += term.negative ? ` - ${piece}` : ` + ${piece}`;
    }
  });
  if (omitted > 0) out += " + \\cdots";
  return out;
}

function buildLinearTerms(
  state: Vector,
  numQutrits: NumQutrits,
  opts: Required<KetLinearOptions>,
): { selected: KetLinearTerm[]; omitted: number; totalNonzero: number } {
  const nonzero: KetLinearTerm[] = [];
  let referencePhase: number | null = null;
  for (let index = 0; index < state.length; index++) {
    const amp = state[index];
    const mag = Math.hypot(amp.re, amp.im);
    if (mag <= opts.tol) continue;
    const phaseRad = normalizePhaseRad(Math.atan2(amp.im, amp.re));
    if (referencePhase === null) referencePhase = phaseRad;
    const ket = formatKetLatex(index, numQutrits);
    const parts = symbolicLatexParts(amp, opts.tol) ?? fallbackComplexParts(amp, opts.tol);
    const signedAmplitude = `${parts.negative ? "-" : ""}${parts.body}`;
    const omitOne = parts.body === "1";
    const termLatex = joinSignedTerms(
      [{ negative: parts.negative, body: parts.body, ket, omitOne }],
      0,
    );
    nonzero.push({
      index,
      ket,
      ketLatex: ket,
      coefficientLatex: signedAmplitude,
      amplitudeLatex: signedAmplitude,
      termLatex,
      re: amp.re,
      im: amp.im,
      mag,
      prob: mag * mag,
      phaseRad,
      phaseDeg: (phaseRad * 180) / Math.PI,
      symbolic: signedAmplitude,
    });
  }
  const totalNonzero = nonzero.length;
  const limit =
    Number.isFinite(opts.maxTerms) ?
      Math.max(0, Math.floor(opts.maxTerms))
    : totalNonzero;
  const selected = nonzero.slice(0, limit);
  return { selected, omitted: totalNonzero - selected.length, totalNonzero };
}

function polarLinearLatex(
  state: Vector,
  numQutrits: NumQutrits,
  opts: Required<KetLinearOptions>,
): { latex: string; omitted: number } {
  const nonzero: { negative: false; body: string; ket: string; omitOne: boolean }[] = [];
  for (let index = 0; index < state.length; index++) {
    const amp = state[index];
    const mag = Math.hypot(amp.re, amp.im);
    if (mag <= opts.tol) continue;
    const phaseRad = normalizePhaseRad(Math.atan2(amp.im, amp.re));
    const magText = magnitudeLatex(mag, opts.tol);
    const phaseText = formatAngleLatex(phaseRad, opts.tol);
    const body = `${magText === "1" ? "" : magText}e^{i\\,${phaseText}}`;
    nonzero.push({
      negative: false,
      body,
      ket: formatKetLatex(index, numQutrits),
      omitOne: false,
    });
  }
  const limit =
    Number.isFinite(opts.maxTerms) ?
      Math.max(0, Math.floor(opts.maxTerms))
    : nonzero.length;
  const selected = nonzero.slice(0, limit);
  return { latex: joinSignedTerms(selected, nonzero.length - selected.length), omitted: nonzero.length - selected.length };
}

function linearLatex(
  state: Vector,
  numQutrits: NumQutrits,
  opts: Required<KetLinearOptions>,
): { latex: string; omitted: number } {
  const terms: { negative: boolean; body: string; ket: string; omitOne: boolean }[] = [];
  for (let index = 0; index < state.length; index++) {
    const amp = state[index];
    const mag = Math.hypot(amp.re, amp.im);
    if (mag <= opts.tol) continue;
    const parts = symbolicLatexParts(amp, opts.tol) ?? fallbackComplexParts(amp, opts.tol);
    const ket = formatKetLatex(index, numQutrits);
    terms.push({
      negative: parts.negative,
      body: parts.body,
      ket,
      omitOne: parts.body === "1",
    });
  }
  const limit =
    Number.isFinite(opts.maxTerms) ?
      Math.max(0, Math.floor(opts.maxTerms))
    : terms.length;
  const selected = terms.slice(0, limit);
  return { latex: joinSignedTerms(selected, terms.length - selected.length), omitted: terms.length - selected.length };
}

export function formatKetLinearLatex(
  state: Vector,
  numQutrits: NumQutrits,
  opts: KetLinearOptions = {},
): KetLinearResult {
  const resolved: Required<KetLinearOptions> = {
    tol: opts.tol ?? DEFAULT_TOL,
    polar: opts.polar ?? false,
    maxTerms: opts.maxTerms ?? DEFAULT_MAX_TERMS,
  };
  const linear = linearLatex(state, numQutrits, resolved);
  const polar = polarLinearLatex(state, numQutrits, resolved);
  const built = buildLinearTerms(state, numQutrits, resolved);
  const latex = resolved.polar ? polar.latex : linear.latex;
  return {
    latex,
    linearLatex: linear.latex,
    polarLatex: polar.latex,
    polar: polar.latex,
    terms: built.selected,
    omittedTerms: linear.omitted,
    termCount: built.totalNonzero,
  };
}

function matrixLatexFromMatrix(matrix: Matrix, tol = DEFAULT_TOL): string {
  const rows = matrix.map(
    (row) => row.map((entry) => formatComplexLatex(entry, tol)).join(" & "),
  );
  return `\\begin{pmatrix}${rows.join(" \\\\ ")}\\end{pmatrix}`;
}

const FIXED_SINGLE_MATRICES: Readonly<Record<Exclude<SingleGateName, "R01" | "R12" | "R02" | "P1" | "P2">, string>> = {
  I3: "\\begin{pmatrix}1&0&0\\\\0&1&0\\\\0&0&1\\end{pmatrix}",
  X3: "\\begin{pmatrix}0&0&1\\\\1&0&0\\\\0&1&0\\end{pmatrix}",
  X3_DAG: "\\begin{pmatrix}0&1&0\\\\0&0&1\\\\1&0&0\\end{pmatrix}",
  Z3: "\\begin{pmatrix}1&0&0\\\\0&\\omega&0\\\\0&0&\\omega^2\\end{pmatrix}",
  Z3_DAG: "\\begin{pmatrix}1&0&0\\\\0&\\omega^2&0\\\\0&0&\\omega\\end{pmatrix}",
  H3: "\\frac{1}{\\sqrt{3}}\\begin{pmatrix}1&1&1\\\\1&\\omega&\\omega^2\\\\1&\\omega^2&\\omega\\end{pmatrix}",
  H3_DAG:
    "\\frac{1}{\\sqrt{3}}\\begin{pmatrix}1&1&1\\\\1&\\omega^2&\\omega\\\\1&\\omega&\\omega^2\\end{pmatrix}",
  SWAP01: "\\begin{pmatrix}0&1&0\\\\1&0&0\\\\0&0&1\\end{pmatrix}",
  SWAP12: "\\begin{pmatrix}1&0&0\\\\0&0&1\\\\0&1&0\\end{pmatrix}",
  SWAP02: "\\begin{pmatrix}0&0&1\\\\0&1&0\\\\1&0&0\\end{pmatrix}",
};

function givensLatex(block: "01" | "12" | "02", angleText: string): string {
  const cos = `\\cos\\left(${angleText}\\right)`;
  const sin = `\\sin\\left(${angleText}\\right)`;
  if (block === "01") {
    return `\\begin{pmatrix}${cos}&-${sin}&0\\\\${sin}&${cos}&0\\\\0&0&1\\end{pmatrix}`;
  }
  if (block === "12") {
    return `\\begin{pmatrix}1&0&0\\\\0&${cos}&-${sin}\\\\0&${sin}&${cos}\\end{pmatrix}`;
  }
  return `\\begin{pmatrix}${cos}&0&-${sin}\\\\0&1&0\\\\${sin}&0&${cos}\\end{pmatrix}`;
}

function phaseGateLatex(kind: "P1" | "P2", angleText: string): string {
  const phase = `e^{i\\left(${angleText}\\right)}`;
  return kind === "P1"
    ? `\\begin{pmatrix}1&0&0\\\\0&${phase}&0\\\\0&0&1\\end{pmatrix}`
    : `\\begin{pmatrix}1&0&0\\\\0&1&0\\\\0&0&${phase}\\end{pmatrix}`;
}

export function singleGateMatrixLatex(step: QutritGateStep): string {
  if (step.kind !== "single") {
    throw new Error("singleGateMatrixLatex: expected a single-qutrit step");
  }
  if (step.gate === "R01" || step.gate === "R12" || step.gate === "R02") {
    return givensLatex(
      step.gate.slice(1) as "01" | "12" | "02",
      formatAngleLatex(step.theta ?? 0),
    );
  }
  if (step.gate === "P1" || step.gate === "P2") {
    return phaseGateLatex(step.gate, formatAngleLatex(step.phi ?? 0));
  }
  return FIXED_SINGLE_MATRICES[step.gate];
}

export function twoQutritMatrixLatex(step: QutritGateStep): string {
  if (step.kind !== "two") {
    throw new Error("twoQutritMatrixLatex: expected a two-qutrit step");
  }
  return matrixLatexFromMatrix(twoQutritGateMatrix(step.gate));
}

const SINGLE_GATE_BASES: Readonly<Record<SingleGateName, string>> = {
  I3: "I_3",
  X3: "X_3",
  X3_DAG: "X_3^{\\dagger}",
  Z3: "Z_3",
  Z3_DAG: "Z_3^{\\dagger}",
  H3: "H_3",
  H3_DAG: "H_3^{\\dagger}",
  SWAP01: "\\mathrm{SWAP}_{01}",
  SWAP12: "\\mathrm{SWAP}_{12}",
  SWAP02: "\\mathrm{SWAP}_{02}",
  R01: "R_{01}",
  R12: "R_{12}",
  R02: "R_{02}",
  P1: "P_1",
  P2: "P_2",
};

export function stepOperatorLatex(step: QutritGateStep, numQutrits: NumQutrits): string {
  if (step.kind === "single") {
    const base = SINGLE_GATE_BASES[step.gate];
    if (step.gate === "R01" || step.gate === "R12" || step.gate === "R02") {
      return `${base}\\left(${formatAngleLatex(step.theta ?? 0)}\\right)^{(${step.target})}`;
    }
    if (step.gate === "P1" || step.gate === "P2") {
      return `${base}\\left(${formatAngleLatex(step.phi ?? 0)}\\right)^{(${step.target})}`;
    }
    return base.includes("^{")
      ? `\\left(${base}\\right)^{(${step.target})}`
      : `${base}^{(${step.target})}`;
  }
  if (numQutrits < 2) {
    throw new Error("stepOperatorLatex: two-qutrit step requires at least 2 qutrits");
  }
  if (step.gate === "CSUM") {
    return `\\mathrm{CSUM}_{${step.control}\\to ${step.target}}`;
  }
  if (step.gate === "CSUM_DAG") {
    return `\\mathrm{CSUM}^{\\dagger}_{${step.control}\\to ${step.target}}`;
  }
  if (step.gate === "CZ3") {
    return `\\mathrm{CZ}_3^{(${step.control},${step.target})}`;
  }
  return `\\mathrm{SWAP}_3^{(${step.control},${step.target})}`;
}

function initialProductKet(s: QutritInitialState): string {
  switch (s) {
    case "0":
      return "|0\\rangle";
    case "1":
      return "|1\\rangle";
    case "2":
      return "|2\\rangle";
    case "+":
      return "|+\\rangle";
    case "w":
      return "|\\omega\\rangle";
    case "w2":
      return "|\\omega^2\\rangle";
    case "0+1":
      return "\\frac{1}{\\sqrt{2}}\\left(|0\\rangle+|1\\rangle\\right)";
  }
}

function initialProductLatex(circuit: QutritCircuit): string {
  if (circuit.initialQutrits !== undefined) {
    return `|\\psi_0\\rangle = ${circuit.initialQutrits
      .map((s) => initialProductKet(s))
      .join(" \\otimes ")}`;
  }
  const digits = qutritDigits(circuit.initial ?? 0, circuit.numQutrits);
  return `|\\psi_0\\rangle = ${digits.map((d) => `|${d}\\rangle`).join(" \\otimes ")}`;
}

export interface TermAction {
  readonly inputKet: string;
  readonly inputAmpLatex: string;
  readonly outputTermsLatex: string;
}

export interface MathDerivationStep {
  readonly stepIndex: number;
  readonly label: string;
  readonly operatorLatex: string;
  readonly matrixLatex: string;
  readonly isTwoQutrit: boolean;
  readonly termActions: TermAction[];
  readonly omittedActions: number;
  readonly outputStateLatex: string;
  readonly outputPolarLatex: string;
  readonly norm2: number;
  readonly probabilities: number[];
}

export interface TotalUnitary {
  readonly matrix: Matrix;
  readonly latex: string;
  readonly unitary: boolean;
  readonly error: number;
  readonly verification: UnitarityCheck;
}

export interface CircuitMathDerivation {
  readonly initialProductLatex: string;
  readonly initialStateLatex: string;
  readonly initialTerms: KetLinearTerm[];
  readonly steps: MathDerivationStep[];
  readonly finalLinearCombinationLatex: string;
  readonly finalPolarLatex: string;
  readonly finalNorm2: number;
  readonly finalTerms: KetLinearTerm[];
  readonly totalUnitary: TotalUnitary | null;
  readonly operatorChainLatex: string;
}

function applyStepToBasis(
  step: QutritGateStep,
  numQutrits: NumQutrits,
  index: number,
): Vector {
  const basis = basisState(index, numQutrits);
  if (step.kind === "single") {
    return applySingleQutritGate(basis, singleGateMatrix(step), step.target, numQutrits);
  }
  if (numQutrits === 1) {
    throw new Error("applyStepToBasis: two-qutrit step requires at least 2 qutrits");
  }
  return applyTwoQutritGate(
    basis,
    twoQutritGateMatrix(step.gate),
    step.control,
    step.target,
    numQutrits,
  );
}

export function buildCircuitMathDerivation(
  circuit: QutritCircuit,
  result?: QutritCircuitResult,
): CircuitMathDerivation {
  const simulation = result ?? simulateQutritCircuit(circuit);
  const initialState = initialStateForCircuit(circuit);
  const n = circuit.numQutrits;
  const initialLinear = formatKetLinearLatex(initialState, n);
  const tol = DEFAULT_TOL;

  const steps: MathDerivationStep[] = [];
  circuit.steps.forEach((step, idx) => {
    const before = simulation.snapshots[idx].state;
    const after = simulation.snapshots[idx + 1].state;

    const nonzeroIndices: number[] = [];
    for (let index = 0; index < before.length; index++) {
      const amp = before[index];
      if (Math.hypot(amp.re, amp.im) > tol) nonzeroIndices.push(index);
    }

    const limited = nonzeroIndices.slice(0, MAX_TERM_ACTIONS);
    const termActions: TermAction[] = limited.map((index) => {
      const amp = before[index];
      const outputTerms = applyStepToBasis(step, n, index);
      return {
        inputKet: formatKetLatex(index, n),
        inputAmpLatex: formatComplexLatex(amp, tol),
        outputTermsLatex: formatKetLinearLatex(outputTerms, n, { maxTerms: 27, tol }).latex,
      };
    });

    const afterLinear = formatKetLinearLatex(after, n, { tol });
    const isTwoQutrit = step.kind === "two";
    steps.push({
      stepIndex: idx + 1,
      label: step.gate,
      operatorLatex: stepOperatorLatex(step, n),
      matrixLatex:
        isTwoQutrit ? twoQutritMatrixLatex(step) : singleGateMatrixLatex(step),
      isTwoQutrit,
      termActions,
      omittedActions: nonzeroIndices.length - limited.length,
      outputStateLatex: afterLinear.latex,
      outputPolarLatex: afterLinear.polarLatex,
      norm2: stateNorm2(after),
      probabilities: [...probabilities(after)],
    });
  });

  const finalState = simulation.finalState;
  const finalLinear = formatKetLinearLatex(finalState, n, { tol });

  let totalUnitary: TotalUnitary | null = null;
  if (n === 1) {
    let product: Matrix = identity(3);
    for (const step of circuit.steps) {
      if (step.kind !== "single") {
        throw new Error("buildCircuitMathDerivation: two-qutrit step in 1-qutrit circuit");
      }
      product = matMul(singleGateMatrix(step), product);
    }
    const verification = verifyUnitarity(product);
    totalUnitary = {
      matrix: product,
      latex: matrixLatexFromMatrix(product, tol),
      unitary: verification.unitary,
      error: verification.error,
      verification,
    };
  }

  const operators = circuit.steps.map((step) => stepOperatorLatex(step, n));
  const reversed = [...operators].reverse();
  const operatorChainLatex =
    reversed.length === 0
      ? "I_3"
      : reversed.length <= 2
        ? reversed.join(" \\, ")
        : `${reversed[0]} \\cdots ${reversed.slice(1).join(" \\, ")}`;

  return {
    initialProductLatex: initialProductLatex(circuit),
    initialStateLatex: initialLinear.latex,
    initialTerms: initialLinear.terms,
    steps,
    finalLinearCombinationLatex: finalLinear.latex,
    finalPolarLatex: finalLinear.polarLatex,
    finalNorm2: stateNorm2(finalState),
    finalTerms: finalLinear.terms,
    totalUnitary,
    operatorChainLatex,
  };
}
