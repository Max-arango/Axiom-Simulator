import {
  MAX_QUTRIT_CIRCUIT_STEPS,
  QutritCircuitDocumentSchema,
  c,
  cAbs,
  cAbs2,
  cAdd,
  cDiv,
  cMul,
  cScale,
  cSub,
  formatKet,
  normalizeState,
  qutritDigits,
  simulateQutritCircuit,
  singleQutritInitialVector,
  stateNorm2,
  type Complex,
  type NumQutrits,
  type QutritCircuit,
  type QutritCircuitDocument,
  type QutritGateStep,
  type QutritIndex,
  type QutritInitialState,
  type SingleGateName,
  type TwoQutritGateName,
  type Vector,
} from "@/lib/qutrit";
import { buildShareUrl } from "@/lib/share-url";
import {
  CALC_LIMITS,
  calcError,
  capSteps,
  type CalcErrorCode,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type CalcTable,
  type LabLink,
  type Localized,
} from "./types";

const bi = (en: string, es: string): Localized => ({ en, es });

const ZERO_EPS = 1e-9;
const MATCH_EPS = 1e-6;
const PI = Math.PI;

const SINGLE_GATE_NAMES: readonly SingleGateName[] = [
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
];

const TWO_GATE_NAMES: readonly TwoQutritGateName[] = [
  "CSUM",
  "CSUM_DAG",
  "CZ3",
  "SWAP3",
];

const KNOWN_INITIALS: readonly QutritInitialState[] = [
  "0",
  "1",
  "2",
  "+",
  "w",
  "w2",
  "0+1",
];

type StateQueryMode = "normalize" | "probabilities" | "amplitudes";

interface KeywordMatch {
  readonly mode: StateQueryMode;
  readonly remainder: string;
}

class QutritParseError extends Error {
  readonly code: CalcErrorCode;
  readonly localized: Localized;

  constructor(code: CalcErrorCode, en: string, es: string) {
    super(en);
    this.name = "QutritParseError";
    this.code = code;
    this.localized = bi(en, es);
  }
}

function safeToken(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 40 ? `${trimmed.slice(0, 40)}...` : trimmed;
}

function isSingleGateName(value: string): value is SingleGateName {
  return SINGLE_GATE_NAMES.some((name) => name === value);
}

function isTwoGateName(value: string): value is TwoQutritGateName {
  return TWO_GATE_NAMES.some((name) => name === value);
}

function isRotationGate(gate: SingleGateName): boolean {
  return gate === "R01" || gate === "R12" || gate === "R02";
}

function isPhaseGate(gate: SingleGateName): boolean {
  return gate === "P1" || gate === "P2";
}

function round6(value: number): number {
  const rounded = Math.round(value * 1e6) / 1e6;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = round6(value);
  if (rounded === 0) return "0";
  let text = rounded.toFixed(6);
  if (text.includes(".")) {
    text = text.replace(/0+$/, "").replace(/\.$/, "");
  }
  return text;
}

function formatImag(im: number): string {
  const cleaned = round6(im);
  if (cleaned === 1) return "i";
  if (cleaned === -1) return "-i";
  if (cleaned > 0) return `${formatNumber(cleaned)}i`;
  return `-${formatNumber(-cleaned)}i`;
}

function formatComplexNumeric(z: Complex): string {
  const re = round6(z.re);
  const im = round6(z.im);
  if (re === 0 && im === 0) return "0";
  if (im === 0) return formatNumber(re);
  if (re === 0) return formatImag(im);
  if (im > 0) return `${formatNumber(re)}+${formatImag(im)}`;
  return `${formatNumber(re)}${formatImag(im)}`;
}

interface ScaleSpec {
  readonly magnitude: number;
  readonly numPlain: string;
  readonly denPlain: string;
  readonly numLatex: string;
  readonly denLatex: string;
}

const SCALES: readonly ScaleSpec[] = [
  { magnitude: 1, numPlain: "1", denPlain: "", numLatex: "1", denLatex: "" },
  {
    magnitude: 1 / Math.sqrt(3),
    numPlain: "1",
    denPlain: "√3",
    numLatex: "1",
    denLatex: "\\sqrt{3}",
  },
  {
    magnitude: 1 / Math.sqrt(2),
    numPlain: "1",
    denPlain: "√2",
    numLatex: "1",
    denLatex: "\\sqrt{2}",
  },
  {
    magnitude: 1 / Math.sqrt(6),
    numPlain: "1",
    denPlain: "√6",
    numLatex: "1",
    denLatex: "\\sqrt{6}",
  },
  { magnitude: 1 / 3, numPlain: "1", denPlain: "3", numLatex: "1", denLatex: "3" },
  { magnitude: 1 / 2, numPlain: "1", denPlain: "2", numLatex: "1", denLatex: "2" },
  { magnitude: 2 / 3, numPlain: "2", denPlain: "3", numLatex: "2", denLatex: "3" },
  {
    magnitude: 2 / Math.sqrt(3),
    numPlain: "2",
    denPlain: "√3",
    numLatex: "2",
    denLatex: "\\sqrt{3}",
  },
  {
    magnitude: Math.sqrt(2) / Math.sqrt(3),
    numPlain: "√2",
    denPlain: "√3",
    numLatex: "\\sqrt{2}",
    denLatex: "\\sqrt{3}",
  },
  {
    magnitude: Math.sqrt(3) / 2,
    numPlain: "√3",
    denPlain: "2",
    numLatex: "\\sqrt{3}",
    denLatex: "2",
  },
  {
    magnitude: Math.sqrt(2),
    numPlain: "√2",
    denPlain: "",
    numLatex: "\\sqrt{2}",
    denLatex: "",
  },
  {
    magnitude: Math.sqrt(3),
    numPlain: "√3",
    denPlain: "",
    numLatex: "\\sqrt{3}",
    denLatex: "",
  },
  { magnitude: 2, numPlain: "2", denPlain: "", numLatex: "2", denLatex: "" },
];

interface PhaseSpec {
  readonly angle: number;
  readonly sign: 1 | -1;
  readonly plain: string;
  readonly latex: string;
}

const PHASES: readonly PhaseSpec[] = [
  { angle: 0, sign: 1, plain: "", latex: "" },
  { angle: PI / 3, sign: 1, plain: "e^(iπ/3)", latex: "e^{i\\pi/3}" },
  { angle: PI / 2, sign: 1, plain: "i", latex: "i" },
  { angle: (2 * PI) / 3, sign: 1, plain: "ω", latex: "\\omega" },
  { angle: PI, sign: -1, plain: "", latex: "" },
  { angle: (4 * PI) / 3, sign: 1, plain: "ω²", latex: "\\omega^{2}" },
  { angle: (3 * PI) / 2, sign: -1, plain: "i", latex: "i" },
  { angle: (5 * PI) / 3, sign: 1, plain: "e^(-iπ/3)", latex: "e^{-i\\pi/3}" },
];

interface SymbolicAmplitude {
  readonly plain: string;
  readonly latex: string;
}

function normalizeAngle(angle: number): number {
  const twoPi = 2 * PI;
  let result = angle % twoPi;
  if (result < 0) result += twoPi;
  return result;
}

function scalePlain(spec: ScaleSpec): string {
  if (spec.denPlain === "") return spec.numPlain;
  if (spec.numPlain === "1") return `1/${spec.denPlain}`;
  return `${spec.numPlain}/${spec.denPlain}`;
}

function scaleLatex(spec: ScaleSpec): string {
  if (spec.denLatex === "") return spec.numLatex;
  if (spec.numLatex === "1") return `\\frac{1}{${spec.denLatex}}`;
  return `\\frac{${spec.numLatex}}{${spec.denLatex}}`;
}

function composeSymbolic(scale: ScaleSpec, phase: PhaseSpec): SymbolicAmplitude {
  const num = scale.numPlain;
  const den = scale.denPlain;
  let basePlain: string;
  if (phase.plain === "") {
    basePlain = scalePlain(scale);
  } else if (num === "1" && den === "") {
    basePlain = phase.plain;
  } else if (num === "1" && den !== "") {
    basePlain = `${phase.plain}/${den}`;
  } else if (den !== "") {
    basePlain = `${phase.plain}·${num}/${den}`;
  } else {
    basePlain = `${num}·${phase.plain}`;
  }

  let baseLatex: string;
  if (phase.latex === "") {
    baseLatex = scaleLatex(scale);
  } else if (num === "1" && den === "") {
    baseLatex = phase.latex;
  } else if (num === "1" && den !== "") {
    baseLatex = `\\frac{${phase.latex}}{${scale.denLatex}}`;
  } else if (den !== "") {
    baseLatex = `\\frac{${scale.numLatex}${phase.latex}}{${scale.denLatex}}`;
  } else {
    baseLatex = `${scale.numLatex}${phase.latex}`;
  }

  return phase.sign < 0
    ? { plain: `-${basePlain}`, latex: `-${baseLatex}` }
    : { plain: basePlain, latex: baseLatex };
}

function symbolicAmplitude(z: Complex): SymbolicAmplitude | null {
  const magnitude = Math.hypot(z.re, z.im);
  if (magnitude < ZERO_EPS) return null;

  let bestScale: ScaleSpec | null = null;
  let bestScaleDiff = Number.POSITIVE_INFINITY;
  for (const spec of SCALES) {
    const diff = Math.abs(magnitude - spec.magnitude);
    if (diff < bestScaleDiff) {
      bestScaleDiff = diff;
      bestScale = spec;
    }
  }
  if (bestScale === null || bestScaleDiff > MATCH_EPS) return null;

  const angle = normalizeAngle(Math.atan2(z.im, z.re));
  let bestPhase: PhaseSpec | null = null;
  let bestPhaseDiff = Number.POSITIVE_INFINITY;
  for (const phase of PHASES) {
    const rawDiff = Math.abs(angle - phase.angle);
    const diff = Math.min(rawDiff, 2 * PI - rawDiff);
    if (diff < bestPhaseDiff) {
      bestPhaseDiff = diff;
      bestPhase = phase;
    }
  }
  if (bestPhase === null || bestPhaseDiff > MATCH_EPS) return null;

  return composeSymbolic(bestScale, bestPhase);
}

function amplitudeCoeff(z: Complex): { readonly plain: string; readonly latex: string } {
  const symbolic = symbolicAmplitude(z);
  if (symbolic !== null) return { plain: symbolic.plain, latex: symbolic.latex };
  const numeric = formatComplexNumeric(z);
  return { plain: numeric, latex: numeric };
}

function formatTermPlain(coeff: string, ket: string): string {
  if (coeff === "1") return ket;
  if (coeff === "-1") return `-${ket}`;
  const needsParen =
    coeff.includes("/") || coeff.includes("+") || coeff.includes("·") || (coeff.startsWith("-") && coeff.length > 1);
  return `${needsParen ? `(${coeff})` : coeff}${ket}`;
}

function formatTermLatex(coeff: string, ket: string): string {
  if (coeff === "1") return ket;
  if (coeff === "-1") return `-${ket}`;
  return `${coeff}${ket}`;
}

function joinTerms(terms: readonly string[]): string {
  let out = "";
  terms.forEach((term, index) => {
    if (index === 0) {
      out = term;
      return;
    }
    if (term.startsWith("-")) {
      out += ` - ${term.slice(1)}`;
    } else {
      out += ` + ${term}`;
    }
  });
  return out;
}

function stateExpressionPlain(state: Vector, numQutrits: NumQutrits): string {
  const terms: string[] = [];
  state.forEach((amplitude, index) => {
    if (cAbs(amplitude) < ZERO_EPS) return;
    const coeff = amplitudeCoeff(amplitude);
    terms.push(formatTermPlain(coeff.plain, formatKet(index, numQutrits)));
  });
  return terms.length === 0 ? "0" : joinTerms(terms);
}

function stateLatex(state: Vector, numQutrits: NumQutrits): string {
  const terms: string[] = [];
  state.forEach((amplitude, index) => {
    if (cAbs(amplitude) < ZERO_EPS) return;
    const coeff = amplitudeCoeff(amplitude);
    const ket = `|${qutritDigits(index, numQutrits).join("")}\\rangle`;
    terms.push(formatTermLatex(coeff.latex, ket));
  });
  return terms.length === 0 ? "0" : joinTerms(terms);
}

function probabilitiesPlain(probs: readonly number[], numQutrits: NumQutrits): string {
  return probs
    .map((p, index) => `P(${formatKet(index, numQutrits)}) = ${formatNumber(p)}`)
    .join(", ");
}

function numericAmplitudesPlain(state: Vector, numQutrits: NumQutrits): string {
  const parts: string[] = [];
  state.forEach((amplitude, index) => {
    if (cAbs(amplitude) < ZERO_EPS) return;
    parts.push(`${formatKet(index, numQutrits)} = ${formatComplexNumeric(amplitude)}`);
  });
  return parts.length === 0 ? "0" : parts.join(", ");
}

function formatAmplitudeCell(z: Complex): string {
  if (cAbs(z) < ZERO_EPS) return "0";
  const symbolic = symbolicAmplitude(z);
  const numeric = formatComplexNumeric(z);
  if (symbolic !== null && symbolic.plain !== numeric) {
    return `${symbolic.plain} (${numeric})`;
  }
  return numeric;
}

function buildStateTable(
  state: Vector,
  probs: readonly number[],
  numQutrits: NumQutrits,
): CalcTable {
  const rows: string[][] = [];
  for (let index = 0; index < state.length; index++) {
    rows.push([
      formatKet(index, numQutrits),
      formatAmplitudeCell(state[index]),
      formatNumber(probs[index]),
    ]);
  }
  return {
    caption: bi("State amplitudes and probabilities", "Amplitudes y probabilidades del estado"),
    headers: [
      bi("Basis state", "Estado base"),
      bi("Amplitude", "Amplitud"),
      bi("Probability", "Probabilidad"),
    ],
    rows,
  };
}

function skipSpaces(cur: { input: string; pos: number }): void {
  while (cur.pos < cur.input.length && /\s/.test(cur.input[cur.pos])) cur.pos += 1;
}

function peek(cur: { input: string; pos: number }): string {
  return cur.pos < cur.input.length ? cur.input[cur.pos] : "";
}

function isImplicitMulStart(ch: string): boolean {
  if (ch === "" || ch === "π" || ch === "√" || ch === "(") return ch !== "";
  return (
    (ch >= "A" && ch <= "Z") ||
    (ch >= "a" && ch <= "z")
  );
}

function complexSqrt(value: Complex): Complex {
  if (Math.abs(value.im) < 1e-12) {
    if (value.re < 0) return c(0, Math.sqrt(-value.re));
    return c(Math.sqrt(value.re));
  }
  const r = Math.hypot(value.re, value.im);
  const re = Math.sqrt((r + value.re) / 2);
  const im = Math.sign(value.im) * Math.sqrt((r - value.re) / 2);
  return c(re, im);
}

function complexPow(base: Complex, exponent: Complex): Complex {
  if (Math.abs(exponent.im) < 1e-12) {
    const e = exponent.re;
    if (Math.abs(e - Math.round(e)) < 1e-12) {
      let n = Math.round(e);
      if (n === 0) return c(1);
      let b = base;
      if (n < 0) {
        if (cAbs(base) < 1e-15) throw new Error("zero to negative power");
        b = cDiv(c(1), base);
        n = -n;
      }
      let result = c(1);
      let factor = b;
      let power = n;
      while (power > 0) {
        if (power % 2 === 1) result = cMul(result, factor);
        factor = cMul(factor, factor);
        power = Math.floor(power / 2);
      }
      return result;
    }
    if (base.re > 0 && Math.abs(base.im) < 1e-12) {
      return c(Math.pow(base.re, e));
    }
  }
  const r = Math.hypot(base.re, base.im);
  if (r === 0) return c(0);
  const theta = Math.atan2(base.im, base.re);
  const lnr = Math.log(r);
  const realExp = exponent.re * lnr - exponent.im * theta;
  const imagExp = exponent.re * theta + exponent.im * lnr;
  const magnitude = Math.exp(realExp);
  return c(magnitude * Math.cos(imagExp), magnitude * Math.sin(imagExp));
}

function parseExpression(cur: { input: string; pos: number }): Complex {
  let value = parseTerm(cur);
  for (;;) {
    skipSpaces(cur);
    const ch = peek(cur);
    if (ch !== "+" && ch !== "-") break;
    cur.pos += 1;
    const rhs = parseTerm(cur);
    value = ch === "+" ? cAdd(value, rhs) : cSub(value, rhs);
  }
  return value;
}

function parseTerm(cur: { input: string; pos: number }): Complex {
  let value = parseUnary(cur);
  for (;;) {
    skipSpaces(cur);
    const ch = peek(cur);
    if (ch === "*") {
      cur.pos += 1;
      value = cMul(value, parseUnary(cur));
    } else if (ch === "/") {
      cur.pos += 1;
      const rhs = parseUnary(cur);
      if (cAbs(rhs) < 1e-15) throw new Error("division by zero");
      value = cDiv(value, rhs);
    } else if (ch !== "" && isImplicitMulStart(ch)) {
      value = cMul(value, parseUnary(cur));
    } else {
      break;
    }
  }
  return value;
}

function parseUnary(cur: { input: string; pos: number }): Complex {
  skipSpaces(cur);
  const ch = peek(cur);
  if (ch === "+") {
    cur.pos += 1;
    return parseUnary(cur);
  }
  if (ch === "-") {
    cur.pos += 1;
    return cScale(parseUnary(cur), -1);
  }
  return parsePower(cur);
}

function parsePower(cur: { input: string; pos: number }): Complex {
  const base = parsePrimary(cur);
  skipSpaces(cur);
  if (peek(cur) === "^") {
    cur.pos += 1;
    const exponent = parseUnary(cur);
    return complexPow(base, exponent);
  }
  return base;
}

function parsePrimary(cur: { input: string; pos: number }): Complex {
  skipSpaces(cur);
  const ch = peek(cur);
  if (ch === "") throw new Error("unexpected end of expression");
  if (ch === "(") {
    cur.pos += 1;
    const value = parseExpression(cur);
    skipSpaces(cur);
    if (peek(cur) !== ")") throw new Error("missing closing parenthesis");
    cur.pos += 1;
    return value;
  }
  if (ch === "√") {
    cur.pos += 1;
    return complexSqrt(parseUnary(cur));
  }
  if (ch === "π") {
    cur.pos += 1;
    return c(PI);
  }
  if (
    (ch >= "A" && ch <= "Z") ||
    (ch >= "a" && ch <= "z")
  ) {
    const match = /^[A-Za-z]+/.exec(cur.input.slice(cur.pos));
    if (!match) throw new Error("invalid identifier");
    cur.pos += match[0].length;
    const name = match[0].toLowerCase();
    if (name === "pi") return c(PI);
    if (name === "i") return c(0, 1);
    if (name === "sqrt") {
      skipSpaces(cur);
      if (peek(cur) !== "(") throw new Error("sqrt requires parentheses");
      cur.pos += 1;
      const value = parseExpression(cur);
      skipSpaces(cur);
      if (peek(cur) !== ")") throw new Error("missing closing parenthesis");
      cur.pos += 1;
      return complexSqrt(value);
    }
    throw new Error(`unknown identifier ${name}`);
  }
  const numberMatch = /^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?/.exec(
    cur.input.slice(cur.pos),
  );
  if (!numberMatch) throw new Error("expected number");
  cur.pos += numberMatch[0].length;
  const value = Number(numberMatch[0]);
  if (!Number.isFinite(value)) throw new Error("invalid number");
  return c(value);
}

function parseComplexExpression(input: string): Complex {
  const cur = { input: input.trim(), pos: 0 };
  if (cur.input === "") throw new Error("empty expression");
  const value = parseExpression(cur);
  skipSpaces(cur);
  if (cur.pos < cur.input.length) throw new Error("unexpected trailing input");
  if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
    throw new Error("non-finite result");
  }
  return value;
}

function splitTopLevel(input: string): string[] | null {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < input.length; index++) {
    const ch = input[index];
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth < 0) return null;
    } else if (ch === "," && depth === 0) {
      parts.push(input.slice(start, index).trim());
      start = index + 1;
    }
  }
  if (depth !== 0) return null;
  parts.push(input.slice(start).trim());
  if (parts.some((part) => part.length === 0)) return null;
  return parts;
}

function parseTuple(rest: string): Complex[] {
  const trimmed = rest.trim();
  if (!trimmed.startsWith("(")) {
    throw new QutritParseError(
      "syntax",
      "Expected a state tuple like (1, 1, 1).",
      "Se esperaba una tupla de estado como (1, 1, 1).",
    );
  }
  let depth = 0;
  let close = -1;
  for (let index = 0; index < trimmed.length; index++) {
    const ch = trimmed[index];
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        close = index;
        break;
      }
      if (depth < 0) break;
    }
  }
  if (close === -1) {
    throw new QutritParseError(
      "syntax",
      "Unclosed '(' in state tuple.",
      "Falta ')' en la tupla de estado.",
    );
  }
  if (trimmed.slice(close + 1).trim() !== "") {
    throw new QutritParseError(
      "syntax",
      "Unexpected text after state tuple.",
      "Texto inesperado después de la tupla de estado.",
    );
  }
  const inner = trimmed.slice(1, close);
  const parts = splitTopLevel(inner);
  if (parts === null) {
    throw new QutritParseError(
      "syntax",
      "Malformed state tuple.",
      "Tupla de estado mal formada.",
    );
  }
  if (parts.length !== 3) {
    throw new QutritParseError(
      "domain",
      `A qutrit state needs exactly 3 amplitudes, got ${parts.length}.`,
      `Un estado qutrit necesita exactamente 3 amplitudes, se obtuvieron ${parts.length}.`,
    );
  }
  return parts.map((part) => {
    try {
      return parseComplexExpression(part);
    } catch {
      throw new QutritParseError(
        "syntax",
        `Invalid amplitude expression "${safeToken(part)}".`,
        `Expresión de amplitud no válida "${safeToken(part)}".`,
      );
    }
  });
}

function matchKeyword(trimmed: string): KeywordMatch | null {
  const matches: readonly { readonly mode: StateQueryMode; readonly re: RegExp }[] = [
    {
      mode: "normalize",
      re: /^(?:normalize|normalise|normalizar|normaliza)(?:\s+(?:state|estado|vector))?\b/i,
    },
    {
      mode: "probabilities",
      re: /^(?:probabilities|probability|probabilidades|probabilidad)(?:\s+(?:of|de))?\b/i,
    },
    {
      mode: "amplitudes",
      re: /^(?:amplitudes|amplitud)(?:\s+(?:of|de))?\b/i,
    },
  ];
  for (const entry of matches) {
    const match = entry.re.exec(trimmed);
    if (match) {
      return { mode: entry.mode, remainder: trimmed.slice(match[0].length).trim() };
    }
  }
  return null;
}

function looksLikeQutrit(input: string): boolean {
  if (/^(?:circuit|circuito)\s*:/i.test(input)) return true;
  if (/\|[^|<>]*>/.test(input)) return true;
  return /\b(?:I3|X3_DAG|X3|Z3_DAG|Z3|H3_DAG|H3|SWAP01|SWAP12|SWAP02|R01|R12|R02|P1|P2|CSUM_DAG|CSUM|CZ3|SWAP3)\b/i.test(
    input,
  );
}

function parseTargetRef(token: string, allowBare: boolean): QutritIndex {
  const trimmed = token.trim();
  let match = /^q\s*([0-9]+)$/i.exec(trimmed);
  if (!match && allowBare) match = /^([0-9]+)$/.exec(trimmed);
  if (!match) {
    throw new QutritParseError(
      "syntax",
      `Expected a qutrit index like q0, got "${safeToken(token)}".`,
      `Se esperaba un índice qutrit como q0, se obtuvo "${safeToken(token)}".`,
    );
  }
  const value = Number(match[1]);
  if (value < 0 || value > 2) {
    throw new QutritParseError(
      "limit",
      `Qutrit index must be 0, 1, or 2; got ${value}.`,
      `El índice qutrit debe ser 0, 1 o 2; se obtuvo ${value}.`,
    );
  }
  if (value === 0) return 0;
  if (value === 1) return 1;
  return 2;
}

function isQutritRefToken(token: string): boolean {
  return /^q\s*[0-9]+$/i.test(token.trim());
}

function evaluateAngle(expr: string): number {
  try {
    const value = parseComplexExpression(expr);
    if (Math.abs(value.im) > 1e-9) throw new Error("not real");
    return value.re;
  } catch {
    throw new QutritParseError(
      "syntax",
      `Invalid angle expression "${safeToken(expr)}". Use a number or a multiple of pi (for example pi/2).`,
      `Expresión de ángulo no válida "${safeToken(expr)}". Usa un número o un múltiplo de pi (por ejemplo pi/2).`,
    );
  }
}

function parseArgs(argsText: string | null): string[] {
  if (argsText === null || argsText.trim() === "") return [];
  const parts = splitTopLevel(argsText);
  if (parts === null) {
    throw new QutritParseError(
      "syntax",
      "Malformed gate arguments.",
      "Argumentos de compuerta mal formados.",
    );
  }
  return parts;
}

function parseKetStates(ket: string): QutritInitialState[] {
  const compact = ket.replace(/\s+/g, "");
  if (compact.length === 0) {
    throw new QutritParseError(
      "syntax",
      `Invalid initial state |${safeToken(ket)}>. Use |0>, |1>, |2>, |+>, or digit strings for multiple qutrits.`,
      `Estado inicial no válido |${safeToken(ket)}>. Usa |0>, |1>, |2>, |+>, o cadenas de dígitos para varios qutrits.`,
    );
  }
  if (compact.length > 3) {
    throw new QutritParseError(
      "limit",
      "Qutrit circuits support at most 3 qutrits.",
      "Los circuitos qutrit admiten como máximo 3 qutrits.",
    );
  }
  if (compact.length === 1) {
    if (compact === "0" || compact === "1" || compact === "2" || compact === "+") {
      return [compact];
    }
    if (compact === "w" || compact === "ω") return ["w"];
    throw new QutritParseError(
      "syntax",
      `Invalid initial state |${safeToken(ket)}>. Use |0>, |1>, |2>, |+>, or digit strings for multiple qutrits.`,
      `Estado inicial no válido |${safeToken(ket)}>. Usa |0>, |1>, |2>, |+>, o cadenas de dígitos para varios qutrits.`,
    );
  }
  const states: QutritInitialState[] = [];
  for (const ch of compact) {
    if (ch === "0" || ch === "1" || ch === "2" || ch === "+") states.push(ch);
    else {
      throw new QutritParseError(
        "syntax",
        `Invalid initial state |${safeToken(ket)}>. Use |0>, |1>, |2>, |+>, or digit strings for multiple qutrits.`,
        `Estado inicial no válido |${safeToken(ket)}>. Usa |0>, |1>, |2>, |+>, o cadenas de dígitos para varios qutrits.`,
      );
    }
  }
  return states;
}

interface ParsedCircuitQuery {
  readonly numQutrits: NumQutrits;
  readonly initialStates: QutritInitialState[];
  readonly orderedSteps: QutritGateStep[];
  readonly leftToRight: boolean;
}

function parseCircuitQuery(input: string): ParsedCircuitQuery {
  let body = input.trim();
  let leftToRight = false;
  const prefix = /^(?:circuit|circuito)\s*:\s*/i.exec(body);
  if (prefix) {
    leftToRight = true;
    body = body.slice(prefix[0].length).trim();
  }

  let gatesPart = body;
  let ketText: string | null = null;
  if (body.endsWith(">")) {
    const ketSep = body.lastIndexOf("|");
    if (ketSep === -1) {
      throw new QutritParseError(
        "syntax",
        "Missing '|' before ket.",
        "Falta '|' antes del ket.",
      );
    }
    ketText = body.slice(ketSep + 1, -1).trim();
    gatesPart = body.slice(0, ketSep).trim();
    if (ketText.includes("|") || ketText.includes("<") || ketText.includes(">")) {
      throw new QutritParseError(
        "syntax",
        "Malformed ket in qutrit expression.",
        "Ket mal formado en la expresión qutrit.",
      );
    }
  } else if (body.includes("|") || body.includes("<") || body.includes(">")) {
    throw new QutritParseError(
      "syntax",
      "Ket must end with '>'.",
      "El ket debe terminar con '>'.",
    );
  }

  if (gatesPart.includes(";")) leftToRight = true;

  const rawSteps: QutritGateStep[] = [];
  let maxIndex = -1;
  let pos = 0;
  const len = gatesPart.length;

  while (pos < len) {
    while (pos < len && /[\s;,*]/.test(gatesPart[pos])) pos += 1;
    if (pos >= len) break;

    const nameMatch = /^[A-Za-z][A-Za-z0-9_]*/.exec(gatesPart.slice(pos));
    if (!nameMatch) {
      throw new QutritParseError(
        "syntax",
        `Unexpected character "${gatesPart[pos]}" in qutrit expression.`,
        `Carácter inesperado "${gatesPart[pos]}" en la expresión qutrit.`,
      );
    }
    const token = nameMatch[0];
    pos += token.length;

    let argsText: string | null = null;
    const savedPos = pos;
    while (pos < len && /\s/.test(gatesPart[pos])) pos += 1;
    if (pos < len && gatesPart[pos] === "(") {
      let depth = 0;
      let close = -1;
      const start = pos + 1;
      for (let index = pos; index < len; index++) {
        const ch = gatesPart[index];
        if (ch === "(") depth += 1;
        else if (ch === ")") {
          depth -= 1;
          if (depth === 0) {
            close = index;
            break;
          }
          if (depth < 0) break;
        }
      }
      if (close === -1) {
        throw new QutritParseError(
          "syntax",
          `Unclosed '(' after ${token}.`,
          `Falta ')' después de ${token}.`,
        );
      }
      argsText = gatesPart.slice(start, close);
      pos = close + 1;
    } else {
      pos = savedPos;
    }

    const upper = token.toUpperCase();
    const parts = parseArgs(argsText);

    if (isSingleGateName(upper)) {
      const gate = upper;
      const parametric = isRotationGate(gate) || isPhaseGate(gate);
      let target: QutritIndex = 0;
      let angle: number | null = null;

      if (!parametric) {
        if (parts.length > 1) {
          throw new QutritParseError(
            "syntax",
            `${gate} takes at most one target qutrit index.`,
            `${gate} admite como máximo un índice qutrit objetivo.`,
          );
        }
        if (parts.length === 1) target = parseTargetRef(parts[0], true);
      } else if (parts.length === 0) {
        target = 0;
        angle = 0;
      } else if (parts.length === 1) {
        if (isQutritRefToken(parts[0])) {
          target = parseTargetRef(parts[0], false);
          angle = 0;
        } else {
          angle = evaluateAngle(parts[0]);
          target = 0;
        }
      } else if (parts.length === 2) {
        if (isQutritRefToken(parts[0]) && !isQutritRefToken(parts[1])) {
          target = parseTargetRef(parts[0], false);
          angle = evaluateAngle(parts[1]);
        } else if (isQutritRefToken(parts[1]) && !isQutritRefToken(parts[0])) {
          angle = evaluateAngle(parts[0]);
          target = parseTargetRef(parts[1], false);
        } else {
          throw new QutritParseError(
            "syntax",
            `${gate} expects an optional target qN and an angle, for example ${gate}(q0, pi/2).`,
            `${gate} espera un objetivo qN opcional y un ángulo, por ejemplo ${gate}(q0, pi/2).`,
          );
        }
      } else {
        throw new QutritParseError(
          "syntax",
          `${gate} takes at most two arguments (target, angle).`,
          `${gate} admite como máximo dos argumentos (objetivo, ángulo).`,
        );
      }

      if (rawSteps.length >= MAX_QUTRIT_CIRCUIT_STEPS) {
        throw new QutritParseError(
          "limit",
          `Too many gates; maximum is ${MAX_QUTRIT_CIRCUIT_STEPS}.`,
          `Demasiadas compuertas; el máximo es ${MAX_QUTRIT_CIRCUIT_STEPS}.`,
        );
      }
      const step: QutritGateStep =
        angle === null
          ? { kind: "single", gate, target }
          : isRotationGate(gate)
            ? { kind: "single", gate, target, theta: angle }
            : { kind: "single", gate, target, phi: angle };
      rawSteps.push(step);
      maxIndex = Math.max(maxIndex, target);
    } else if (isTwoGateName(upper)) {
      const gate = upper;
      if (parts.length !== 2) {
        throw new QutritParseError(
          "syntax",
          `${gate} requires two qutrit indices, for example ${gate}(q0, q1).`,
          `${gate} requiere dos índices qutrit, por ejemplo ${gate}(q0, q1).`,
        );
      }
      const control = parseTargetRef(parts[0], true);
      const target = parseTargetRef(parts[1], true);
      if (control === target) {
        throw new QutritParseError(
          "domain",
          `${gate} control and target must be different qutrits.`,
          `El control y el objetivo de ${gate} deben ser qutrits diferentes.`,
        );
      }
      if (rawSteps.length >= MAX_QUTRIT_CIRCUIT_STEPS) {
        throw new QutritParseError(
          "limit",
          `Too many gates; maximum is ${MAX_QUTRIT_CIRCUIT_STEPS}.`,
          `Demasiadas compuertas; el máximo es ${MAX_QUTRIT_CIRCUIT_STEPS}.`,
        );
      }
      rawSteps.push({ kind: "two", gate, control, target });
      maxIndex = Math.max(maxIndex, control, target);
    } else {
      throw new QutritParseError(
        "syntax",
        `Unknown qutrit gate "${safeToken(token)}".`,
        `Compuerta qutrit desconocida "${safeToken(token)}".`,
      );
    }
  }

  const perKet = ketText === null ? null : parseKetStates(ketText);
  const ketLength = perKet === null ? 1 : perKet.length;
  const numValue = Math.max(1, maxIndex + 1, ketLength);
  if (numValue > 3) {
    throw new QutritParseError(
      "limit",
      "Qutrit circuits support at most 3 qutrits.",
      "Los circuitos qutrit admiten como máximo 3 qutrits.",
    );
  }
  const numQutrits: NumQutrits = numValue === 1 ? 1 : numValue === 2 ? 2 : 3;

  let initialStates: QutritInitialState[];
  if (perKet === null) {
    initialStates = Array.from({ length: numQutrits }, () => "0" as const);
  } else if (perKet.length === 1) {
    initialStates = Array.from({ length: numQutrits - 1 }, () => "0" as const);
    initialStates.push(perKet[0]);
  } else {
    if (perKet.length !== numQutrits) {
      throw new QutritParseError(
        "domain",
        `Initial ket has ${perKet.length} qutrit(s) but the circuit uses ${numQutrits}.`,
        `El ket inicial tiene ${perKet.length} qutrit(s) pero el circuito usa ${numQutrits}.`,
      );
    }
    initialStates = perKet;
  }

  const orderedSteps = leftToRight ? rawSteps : [...rawSteps].reverse();
  return { numQutrits, initialStates, orderedSteps, leftToRight };
}

function deriveInitialState(states: readonly QutritInitialState[]): 0 | 1 | 2 {
  const last = states[states.length - 1];
  const othersZero = states.slice(0, -1).every((state) => state === "0");
  if (!othersZero) return 0;
  if (last === "1") return 1;
  if (last === "2") return 2;
  return 0;
}

function initialStateLabel(states: readonly QutritInitialState[]): string {
  return `|${states
    .map((state) => (state === "+" ? "+" : state === "w" ? "w" : state === "w2" ? "w2" : state === "0+1" ? "0+1" : state))
    .join("")}>`;
}

function shareHref(doc: QutritCircuitDocument): string | null {
  const result = buildShareUrl({
    baseUrl: "/qutrit",
    lab: "qutrit",
    data: doc,
    schema: QutritCircuitDocumentSchema,
    maxLength: CALC_LIMITS.maxShareChars,
  });
  return result.ok ? result.url : null;
}

function gateStepTitle(step: QutritGateStep): Localized {
  if (step.kind === "single") {
    return bi(`Apply ${step.gate} to q${step.target}`, `Aplicar ${step.gate} a q${step.target}`);
  }
  return bi(
    `Apply ${step.gate} from q${step.control} to q${step.target}`,
    `Aplicar ${step.gate} de q${step.control} a q${step.target}`,
  );
}

function gateStepDetail(
  step: QutritGateStep,
  index: number,
  total: number,
): Localized {
  const stepEn = `Step ${index + 1} of ${total}.`;
  const stepEs = `Paso ${index + 1} de ${total}.`;
  if (step.kind === "single") {
    if (step.theta !== undefined) {
      return bi(
        `Apply ${step.gate} to q${step.target} with θ = ${formatNumber(step.theta)} rad. ${stepEn}`,
        `Aplicar ${step.gate} a q${step.target} con θ = ${formatNumber(step.theta)} rad. ${stepEs}`,
      );
    }
    if (step.phi !== undefined) {
      return bi(
        `Apply ${step.gate} to q${step.target} with φ = ${formatNumber(step.phi)} rad. ${stepEn}`,
        `Aplicar ${step.gate} a q${step.target} con φ = ${formatNumber(step.phi)} rad. ${stepEs}`,
      );
    }
    return bi(
      `Apply ${step.gate} to q${step.target}. ${stepEn}`,
      `Aplicar ${step.gate} a q${step.target}. ${stepEs}`,
    );
  }
  return bi(
    `Apply ${step.gate} with control q${step.control} and target q${step.target}. ${stepEn}`,
    `Aplicar ${step.gate} con control q${step.control} y objetivo q${step.target}. ${stepEs}`,
  );
}

function tupleInterpretation(mode: StateQueryMode): Localized {
  if (mode === "normalize") {
    return bi(
      "Interpreted as: normalize a 3-component qutrit state.",
      "Interpretado como: normalizar un estado qutrit de 3 componentes.",
    );
  }
  if (mode === "probabilities") {
    return bi(
      "Interpreted as: probabilities of a 3-component qutrit state.",
      "Interpretado como: probabilidades de un estado qutrit de 3 componentes.",
    );
  }
  return bi(
    "Interpreted as: amplitudes of a 3-component qutrit state.",
    "Interpretado como: amplitudes de un estado qutrit de 3 componentes.",
  );
}

function matchSingleInitial(state: Vector): QutritInitialState | null {
  for (const initial of KNOWN_INITIALS) {
    const candidate = singleQutritInitialVector(initial);
    if (candidate.length !== state.length) continue;
    let close = true;
    for (let index = 0; index < state.length; index++) {
      if (
        Math.abs(candidate[index].re - state[index].re) > ZERO_EPS ||
        Math.abs(candidate[index].im - state[index].im) > ZERO_EPS
      ) {
        close = false;
        break;
      }
    }
    if (close) return initial;
  }
  return null;
}

function tupleLabLink(state: Vector): LabLink {
  const initial = matchSingleInitial(state);
  if (initial !== null) {
    const doc: QutritCircuitDocument = {
      schemaVersion: 1,
      name: "Calc qutrit",
      initial: initial === "1" ? 1 : initial === "2" ? 2 : 0,
      mode: 1,
      initialQutrits: [initial],
      steps: [],
    };
    const href = shareHref(doc);
    if (href !== null) return { lab: "qutrit", href };
  }
  return { lab: "qutrit", href: "/qutrit" };
}

function buildTupleResult(
  query: string,
  vec: readonly Complex[],
  mode: StateQueryMode,
): CalcSuccess {
  const originalNorm2 = vec.reduce((sum, amplitude) => sum + cAbs2(amplitude), 0);
  if (!Number.isFinite(originalNorm2) || originalNorm2 <= 0) {
    throw new QutritParseError(
      "domain",
      "State vector cannot be all zeros.",
      "El vector de estado no puede ser todo ceros.",
    );
  }
  const normalized = normalizeState(vec);
  const norm2 = stateNorm2(normalized);
  const probs = normalized.map((amplitude) => cAbs2(amplitude));
  const stateText = stateExpressionPlain(normalized, 1);
  const probsText = probabilitiesPlain(probs, 1);
  const mainText = mode === "probabilities" ? probsText : stateText;

  const stepsRaw: CalcStep[] = [
    {
      title: bi("Compute squared norm", "Calcular la norma al cuadrado"),
      detail: bi(
        `|a₀|² + |a₁|² + |a₂|² = ${formatNumber(originalNorm2)}.`,
        `|a₀|² + |a₁|² + |a₂|² = ${formatNumber(originalNorm2)}.`,
      ),
      latex: `\\|v\\|^2 = ${formatNumber(originalNorm2)}`,
    },
    {
      title: bi("Normalize", "Normalizar"),
      detail: bi(
        `Multiply each amplitude by 1/√${formatNumber(originalNorm2)} ≈ ${formatNumber(1 / Math.sqrt(originalNorm2))} to obtain unit norm.`,
        `Multiplicar cada amplitud por 1/√${formatNumber(originalNorm2)} ≈ ${formatNumber(1 / Math.sqrt(originalNorm2))} para obtener norma unitaria.`,
      ),
      latex: stateLatex(normalized, 1),
    },
    {
      title: bi("Norm check", "Comprobación de norma"),
      detail: bi(
        `∑|aᵢ|² = ${formatNumber(norm2)} (unit norm).`,
        `∑|aᵢ|² = ${formatNumber(norm2)} (norma unitaria).`,
      ),
      latex: `\\|\\psi\\|^2 = ${formatNumber(norm2)}`,
    },
  ];
  if (mode === "probabilities") {
    stepsRaw.push({
      title: bi("Probabilities", "Probabilidades"),
      detail: bi(
        "P(|j⟩) = |a_j|² computed from the normalized state.",
        "P(|j⟩) = |a_j|² calculada a partir del estado normalizado.",
      ),
    });
  }

  const numericAmplitudes = numericAmplitudesPlain(normalized, 1);
  const copyLines: string[] = [stateText];
  probs.forEach((p, index) => {
    copyLines.push(`P(${formatKet(index, 1)}) = ${formatNumber(p)}`);
  });

  return {
    ok: true,
    domain: "qutrit",
    query,
    interpretation: tupleInterpretation(mode),
    result: {
      en: `${mainText}\nNumeric amplitudes: ${numericAmplitudes}\nNorm: ${formatNumber(norm2)} (unit norm)`,
      es: `${mainText}\nAmplitudes numéricas: ${numericAmplitudes}\nNorma: ${formatNumber(norm2)} (norma unitaria)`,
    },
    latex: stateLatex(normalized, 1),
    steps: capSteps(stepsRaw),
    table: buildStateTable(normalized, probs, 1),
    lab: tupleLabLink(normalized),
    copyText: copyLines.join("\n"),
  };
}

function buildCircuitResult(
  query: string,
  expression: string,
  requestedMode: StateQueryMode | null,
): CalcSuccess {
  const parsed = parseCircuitQuery(expression);
  const initial = deriveInitialState(parsed.initialStates);
  const circuit: QutritCircuit = {
    id: "calc-qutrit",
    name: "Calc qutrit",
    numQutrits: parsed.numQutrits,
    initial,
    initialQutrits: parsed.initialStates,
    steps: parsed.orderedSteps,
  };
  const sim = simulateQutritCircuit(circuit);
  const finalState = sim.finalState;
  const finalProbs = sim.finalProbabilities;
  const norm2 = stateNorm2(finalState);
  const stateText = stateExpressionPlain(finalState, parsed.numQutrits);
  const probsText = probabilitiesPlain(finalProbs, parsed.numQutrits);
  const mainText = requestedMode === "probabilities" ? probsText : stateText;

  const orderEn = parsed.leftToRight
    ? "Convention: gates are applied left-to-right (circuit order)."
    : "Convention: gates are applied right-to-left (math order; the rightmost gate acts first).";
  const orderEs = parsed.leftToRight
    ? "Convención: las compuertas se aplican de izquierda a derecha (orden de circuito)."
    : "Convención: las compuertas se aplican de derecha a izquierda (orden matemático; la compuerta de la derecha actúa primero).";
  const ketLabel = initialStateLabel(parsed.initialStates);

  const stepsRaw: CalcStep[] = [
    {
      title: bi("Initial state", "Estado inicial"),
      detail: bi(`Initial state ${ketLabel}. ${orderEn}`, `Estado inicial ${ketLabel}. ${orderEs}`),
      latex: stateLatex(sim.snapshots[0].state, parsed.numQutrits),
    },
  ];

  const totalSteps = parsed.orderedSteps.length;
  parsed.orderedSteps.forEach((step, index) => {
    stepsRaw.push({
      title: gateStepTitle(step),
      detail: gateStepDetail(step, index, totalSteps),
      latex: stateLatex(sim.snapshots[index + 1].state, parsed.numQutrits),
    });
  });

  stepsRaw.push({
    title: bi("Norm check", "Comprobación de norma"),
    detail: bi(
      `∑|aᵢ|² = ${formatNumber(norm2)} (unit norm).`,
      `∑|aᵢ|² = ${formatNumber(norm2)} (norma unitaria).`,
    ),
    latex: `\\|\\psi\\|^2 = ${formatNumber(norm2)}`,
  });

  const qWordEn = parsed.numQutrits === 1 ? "1 qutrit" : `${parsed.numQutrits} qutrits`;
  const qWordEs = parsed.numQutrits === 1 ? "1 qutrit" : `${parsed.numQutrits} qutrits`;
  const gWordEn = totalSteps === 1 ? "1 gate" : `${totalSteps} gates`;
  const gWordEs = totalSteps === 1 ? "1 compuerta" : `${totalSteps} compuertas`;
  const orderShortEn = parsed.leftToRight
    ? "gates act left-to-right (circuit order)"
    : "gates act right-to-left (math order)";
  const orderShortEs = parsed.leftToRight
    ? "las compuertas actúan de izquierda a derecha (orden de circuito)"
    : "las compuertas actúan de derecha a izquierda (orden matemático)";

  const doc: QutritCircuitDocument = {
    schemaVersion: 1,
    name: "Calc qutrit",
    initial,
    mode: parsed.numQutrits,
    initialQutrits: parsed.initialStates,
    steps: parsed.orderedSteps,
  };
  const href = shareHref(doc) ?? "/qutrit";

  const numericAmplitudes = numericAmplitudesPlain(finalState, parsed.numQutrits);
  const copyLines: string[] = [stateText];
  finalProbs.forEach((p, index) => {
    copyLines.push(`P(${formatKet(index, parsed.numQutrits)}) = ${formatNumber(p)}`);
  });

  return {
    ok: true,
    domain: "qutrit",
    query,
    interpretation: {
      en: `Interpreted as: qutrit circuit with ${qWordEn} and ${gWordEn}; ${orderShortEn}.`,
      es: `Interpretado como: circuito qutrit con ${qWordEs} y ${gWordEs}; ${orderShortEs}.`,
    },
    result: {
      en: `${mainText}\nNumeric amplitudes: ${numericAmplitudes}\nNorm: ${formatNumber(norm2)} (unit norm)`,
      es: `${mainText}\nAmplitudes numéricas: ${numericAmplitudes}\nNorma: ${formatNumber(norm2)} (norma unitaria)`,
    },
    latex: stateLatex(finalState, parsed.numQutrits),
    steps: capSteps(stepsRaw),
    table: buildStateTable(finalState, finalProbs, parsed.numQutrits),
    lab: { lab: "qutrit", href },
    copyText: copyLines.join("\n"),
  };
}

function solveStateExpression(query: string, keyword: KeywordMatch): CalcResult {
  const rest = keyword.remainder;
  if (rest === "") {
    throw new QutritParseError(
      "syntax",
      "Provide a 3-component state like (1, 1, 1) or a qutrit expression.",
      "Proporciona un estado de 3 componentes como (1, 1, 1) o una expresión qutrit.",
    );
  }
  if (rest.startsWith("(")) {
    const vec = parseTuple(rest);
    return buildTupleResult(query, vec, keyword.mode);
  }
  return buildCircuitResult(query, rest, keyword.mode);
}

export function solveQutrit(query: string): CalcResult | null {
  try {
    if (typeof query !== "string") return null;
    const trimmed = query.trim();
    if (trimmed === "") return null;

    const keyword = matchKeyword(trimmed);
    const likely = keyword !== null || looksLikeQutrit(trimmed);
    if (!likely) return null;
    if (query.length > CALC_LIMITS.maxInputChars) {
      return calcError(
        query,
        "too-long",
        bi(
          `Query is too long; maximum is ${CALC_LIMITS.maxInputChars} characters.`,
          `La consulta es demasiado larga; el máximo es ${CALC_LIMITS.maxInputChars} caracteres.`,
        ),
      );
    }

    if (keyword !== null) return solveStateExpression(query, keyword);
    return buildCircuitResult(query, trimmed, null);
  } catch (error) {
    if (error instanceof QutritParseError) {
      return calcError(query, error.code, error.localized);
    }
    return calcError(
      query,
      "domain",
      bi(
        "Could not compute the qutrit result.",
        "No se pudo calcular el resultado qutrit.",
      ),
    );
  }
}
