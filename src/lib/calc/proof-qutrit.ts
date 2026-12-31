import {
  c,
  cAbs,
  cAbs2,
  cAdd,
  cDiv,
  cMul,
  cScale,
  cSub,
  type Complex,
  type Matrix,
  P1,
  P2,
  R01,
  R02,
  R12,
} from "@/lib/qutrit";
import {
  RAT_ONE,
  RAT_ZERO,
  isZero,
  rat,
  ratAdd,
  ratCmp,
  ratDiv,
  ratEq,
  ratFromDecimalString,
  ratMul,
  ratNeg,
  ratSub,
  ratToLatex,
  ratToPlainString,
  type Rational,
} from "./rational";
import { combineProofConjunction, splitProofConjunction } from "./proof-combine";
import {
  CALC_LIMITS,
  calcError,
  capSteps,
  type CalcErrorCode,
  type CalcProof,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type Localized,
} from "./types";

const bi = (en: string, es: string): Localized => ({ en, es });
const r0 = rat(0n, 1n);
const r1 = rat(1n, 1n);
const rNeg1 = rat(-1n, 1n);
const NUM_TOL = 1e-9;

class QutritProofError extends Error {
  readonly code: CalcErrorCode;
  readonly localized: Localized;

  constructor(code: CalcErrorCode, en: string, es: string) {
    super(en);
    this.name = "QutritProofError";
    this.code = code;
    this.localized = bi(en, es);
  }
}

interface QW {
  readonly a: Rational;
  readonly b: Rational;
}

const qw = (a: Rational, b: Rational = r0): QW => ({ a, b });
const QW_ZERO: QW = qw(r0);
const QW_ONE: QW = qw(r1);
const QW_NEG_ONE: QW = qw(rNeg1);
const QW_W: QW = qw(r0, r1);
const QW_W2: QW = qw(rNeg1, rNeg1);

function qwAdd(x: QW, y: QW): QW {
  return qw(ratAdd(x.a, y.a), ratAdd(x.b, y.b));
}

function qwSub(x: QW, y: QW): QW {
  return qw(ratSub(x.a, y.a), ratSub(x.b, y.b));
}

function qwNeg(x: QW): QW {
  return qw(ratNeg(x.a), ratNeg(x.b));
}

function qwScale(x: QW, k: Rational): QW {
  return qw(ratMul(x.a, k), ratMul(x.b, k));
}

function qwMul(x: QW, y: QW): QW {
  const ac = ratMul(x.a, y.a);
  const bd = ratMul(x.b, y.b);
  const ad = ratMul(x.a, y.b);
  const bc = ratMul(x.b, y.a);
  return qw(ratSub(ac, bd), ratSub(ratAdd(ad, bc), bd));
}

function qwConj(x: QW): QW {
  return qw(ratSub(x.a, x.b), ratNeg(x.b));
}

function qwNorm(x: QW): Rational {
  return ratSub(
    ratSub(ratMul(x.a, x.a), ratMul(x.a, x.b)),
    ratNeg(ratMul(x.b, x.b)),
  );
}

function qwDiv(x: QW, y: QW): QW {
  const n = qwNorm(y);
  if (isZero(n)) throw new Error("division by zero");
  const invNorm = ratDiv(r1, n);
  return qwMul(x, qwScale(qwConj(y), invNorm));
}

function qwPowInt(base: QW, exp: number): QW {
  if (!Number.isInteger(exp) || Math.abs(exp) > CALC_LIMITS.maxExponent) {
    throw new Error("exponent out of range");
  }
  if (exp < 0) {
    if (qwIsZero(base)) throw new Error("division by zero");
    return qwDiv(QW_ONE, qwPowInt(base, -exp));
  }
  let result = QW_ONE;
  let factor = base;
  let e = exp;
  while (e > 0) {
    if (e % 2 === 1) result = qwMul(result, factor);
    factor = qwMul(factor, factor);
    e = Math.floor(e / 2);
  }
  return result;
}

function qwIsZero(x: QW): boolean {
  return isZero(x.a) && isZero(x.b);
}

function qwEq(x: QW, y: QW): boolean {
  return ratEq(x.a, y.a) && ratEq(x.b, y.b);
}

function qwPowW(k: number): QW {
  const m = ((k % 3) + 3) % 3;
  if (m === 0) return QW_ONE;
  if (m === 1) return QW_W;
  return QW_W2;
}

function qwToComplex(x: QW): Complex {
  const a = Number(x.a.n) / Number(x.a.d);
  const b = Number(x.b.n) / Number(x.b.d);
  const real = a - b / 2;
  const imag = (b * Math.sqrt(3)) / 2;
  return c(real, imag);
}

function ratSign(r: Rational): number {
  return ratCmp(r, RAT_ZERO);
}

function qwPlain(x: QW): string {
  if (ratEq(x.a, rNeg1) && ratEq(x.b, rNeg1)) return "ω²";
  const aPart = ratToPlainString(x.a);
  if (isZero(x.b)) return aPart;
  const bSign = ratSign(x.b);
  const bAbs = bSign < 0 ? ratNeg(x.b) : x.b;
  const bStr = ratEq(bAbs, r1) ? "ω" : `${ratToPlainString(bAbs)}ω`;
  if (isZero(x.a)) return bSign < 0 ? `-${bStr}` : bStr;
  return bSign < 0 ? `${aPart} - ${bStr}` : `${aPart} + ${bStr}`;
}

function qwLatex(x: QW): string {
  if (ratEq(x.a, rNeg1) && ratEq(x.b, rNeg1)) return "\\omega^{2}";
  const aPart = ratToLatex(x.a);
  if (isZero(x.b)) return aPart;
  const bSign = ratSign(x.b);
  const bAbs = bSign < 0 ? ratNeg(x.b) : x.b;
  const bStr = ratEq(bAbs, r1) ? "\\omega" : `${ratToLatex(bAbs)}\\omega`;
  if (isZero(x.a)) return bSign < 0 ? `-${bStr}` : bStr;
  return bSign < 0 ? `${aPart} - ${bStr}` : `${aPart} + ${bStr}`;
}

function parseQWRatNumber(text: string): Rational {
  let body = text;
  if (body.endsWith(".")) body = `${body}0`;
  if (body.startsWith(".")) body = `0${body}`;
  return ratFromDecimalString(body);
}

function parseQW(input: string): QW {
  const s = input;
  let pos = 0;
  const skip = (): void => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };
  const atomStart = (ch: string): boolean =>
    ch !== "" && (ch === "(" || ch === "ω" || ch === "\\" || ch === "." || /[0-9A-Za-z]/.test(ch));

  const parsePrimary = (): QW => {
    skip();
    if (pos >= s.length) throw new Error("unexpected end");
    const ch = s[pos];
    if (ch === "(") {
      pos++;
      const value = parseExpr();
      skip();
      if (s[pos] !== ")") throw new Error("missing )");
      pos++;
      return value;
    }
    if (ch === "\\") {
      const rest = s.slice(pos).toLowerCase();
      if (!rest.startsWith("\\omega")) throw new Error("unknown symbol");
      pos += 6;
      let value = QW_W;
      if (s[pos] === "²") {
        pos++;
        value = qwMul(value, value);
      }
      return value;
    }
    if (ch === "ω") {
      pos++;
      let value = QW_W;
      if (s[pos] === "²") {
        pos++;
        value = QW_W2;
      }
      return value;
    }
    if (/[0-9.]/.test(ch)) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(s.slice(pos));
      if (!match) throw new Error("bad number");
      pos += match[0].length;
      return qw(parseQWRatNumber(match[0]));
    }
    if (/[A-Za-z]/.test(ch)) {
      const match = /^[A-Za-z]+/.exec(s.slice(pos));
      if (!match) throw new Error("bad symbol");
      const word = match[0].toLowerCase();
      if (word !== "omega" && word !== "w") throw new Error("unknown symbol");
      pos += match[0].length;
      let value = QW_W;
      if (s[pos] === "²") {
        pos++;
        value = QW_W2;
      }
      return value;
    }
    throw new Error("unexpected character");
  };

  const parsePower = (): QW => {
    let base = parsePrimary();
    skip();
    if (s[pos] === "^") {
      pos++;
      skip();
      let sign = 1;
      if (s[pos] === "-") {
        sign = -1;
        pos++;
      } else if (s[pos] === "+") {
        pos++;
      }
      const match = /^\d+/.exec(s.slice(pos));
      if (!match) throw new Error("bad exponent");
      pos += match[0].length;
      base = qwPowInt(base, sign * Number(match[0]));
    }
    return base;
  };

  const parseUnary = (): QW => {
    skip();
    if (s[pos] === "-") {
      pos++;
      return qwNeg(parseUnary());
    }
    if (s[pos] === "+") {
      pos++;
      return parseUnary();
    }
    return parsePower();
  };

  const parseTerm = (): QW => {
    let value = parseUnary();
    for (;;) {
      skip();
      if (pos >= s.length) break;
      const ch = s[pos];
      if (ch === "*") {
        pos++;
        value = qwMul(value, parseUnary());
      } else if (ch === "/") {
        pos++;
        value = qwDiv(value, parseUnary());
      } else if (atomStart(ch)) {
        value = qwMul(value, parseUnary());
      } else {
        break;
      }
    }
    return value;
  };

  const parseExpr = (): QW => {
    let value = parseTerm();
    for (;;) {
      skip();
      const ch = s[pos];
      if (ch !== "+" && ch !== "-") break;
      pos++;
      const rhs = parseTerm();
      value = ch === "+" ? qwAdd(value, rhs) : qwSub(value, rhs);
    }
    return value;
  };

  skip();
  if (s.trim() === "") throw new Error("empty expression");
  const value = parseExpr();
  skip();
  if (pos !== s.length) throw new Error("trailing input");
  return value;
}

const OMEGA_C: Complex = c(-0.5, Math.sqrt(3) / 2);
const OMEGA2_C: Complex = c(-0.5, -Math.sqrt(3) / 2);

function complexSqrt(value: Complex): Complex {
  if (Math.abs(value.im) < 1e-12) {
    if (value.re < 0) return c(0, Math.sqrt(-value.re));
    return c(Math.sqrt(value.re));
  }
  const r = Math.hypot(value.re, value.im);
  return c(
    Math.sqrt((r + value.re) / 2),
    Math.sign(value.im) * Math.sqrt((r - value.re) / 2),
  );
}

function complexPow(base: Complex, exponent: Complex): Complex {
  if (Math.abs(exponent.im) < 1e-12) {
    const e = exponent.re;
    if (Math.abs(e - Math.round(e)) < 1e-12) {
      const n = Math.round(e);
      if (n === 0) return c(1);
      let b = base;
      if (n < 0) {
        if (cAbs(base) < 1e-15) throw new Error("division by zero");
        b = cDiv(c(1), base);
      }
      let result = c(1);
      let factor = b;
      let power = Math.abs(n);
      while (power > 0) {
        if (power % 2 === 1) result = cMul(result, factor);
        factor = cMul(factor, factor);
        power = Math.floor(power / 2);
      }
      return result;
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

function parseComplexNumeric(input: string): Complex {
  const s = input;
  let pos = 0;
  const skip = (): void => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };
  const atomStart = (ch: string): boolean =>
    ch !== "" &&
    (ch === "(" ||
      ch === "√" ||
      ch === "π" ||
      ch === "ω" ||
      ch === "\\" ||
      ch === "." ||
      /[0-9A-Za-z]/.test(ch));

  const parsePrimary = (): Complex => {
    skip();
    if (pos >= s.length) throw new Error("unexpected end");
    const ch = s[pos];
    if (ch === "(") {
      pos++;
      const value = parseExpr();
      skip();
      if (s[pos] !== ")") throw new Error("missing )");
      pos++;
      return value;
    }
    if (ch === "√") {
      pos++;
      return complexSqrt(parseUnary());
    }
    if (ch === "π") {
      pos++;
      return c(Math.PI);
    }
    if (ch === "\\") {
      const rest = s.slice(pos).toLowerCase();
      if (!rest.startsWith("\\omega")) throw new Error("unknown symbol");
      pos += 6;
      if (s[pos] === "²") {
        pos++;
        return OMEGA2_C;
      }
      return OMEGA_C;
    }
    if (ch === "ω") {
      pos++;
      if (s[pos] === "²") {
        pos++;
        return OMEGA2_C;
      }
      return OMEGA_C;
    }
    if (/[0-9.]/.test(ch)) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(pos));
      if (!match) throw new Error("bad number");
      pos += match[0].length;
      const value = Number(match[0]);
      if (!Number.isFinite(value)) throw new Error("bad number");
      return c(value);
    }
    if (/[A-Za-z]/.test(ch)) {
      const match = /^[A-Za-z]+/.exec(s.slice(pos));
      if (!match) throw new Error("bad symbol");
      const word = match[0].toLowerCase();
      pos += match[0].length;
      if (word === "i") return c(0, 1);
      if (word === "pi") return c(Math.PI);
      if (word === "e") return c(Math.E);
      if (word === "w" || word === "omega") {
        if (s[pos] === "²") {
          pos++;
          return OMEGA2_C;
        }
        return OMEGA_C;
      }
      if (word === "sqrt") {
        skip();
        if (s[pos] !== "(") throw new Error("sqrt requires ()");
        pos++;
        const value = parseExpr();
        skip();
        if (s[pos] !== ")") throw new Error("missing )");
        pos++;
        return complexSqrt(value);
      }
      throw new Error("unknown symbol");
    }
    throw new Error("unexpected character");
  };

  const parsePower = (): Complex => {
    const base = parsePrimary();
    skip();
    if (s[pos] === "^") {
      pos++;
      const exponent = parseUnary();
      return complexPow(base, exponent);
    }
    return base;
  };

  const parseUnary = (): Complex => {
    skip();
    if (s[pos] === "-") {
      pos++;
      return cScale(parseUnary(), -1);
    }
    if (s[pos] === "+") {
      pos++;
      return parseUnary();
    }
    return parsePower();
  };

  const parseTerm = (): Complex => {
    let value = parseUnary();
    for (;;) {
      skip();
      if (pos >= s.length) break;
      const ch = s[pos];
      if (ch === "*") {
        pos++;
        value = cMul(value, parseUnary());
      } else if (ch === "/") {
        pos++;
        const rhs = parseUnary();
        if (cAbs(rhs) < 1e-15) throw new Error("division by zero");
        value = cDiv(value, rhs);
      } else if (atomStart(ch)) {
        value = cMul(value, parseUnary());
      } else {
        break;
      }
    }
    return value;
  };

  const parseExpr = (): Complex => {
    let value = parseTerm();
    for (;;) {
      skip();
      const ch = s[pos];
      if (ch !== "+" && ch !== "-") break;
      pos++;
      const rhs = parseTerm();
      value = ch === "+" ? cAdd(value, rhs) : cSub(value, rhs);
    }
    return value;
  };

  skip();
  if (s.trim() === "") throw new Error("empty expression");
  const value = parseExpr();
  skip();
  if (pos !== s.length) throw new Error("trailing input");
  if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
    throw new Error("non-finite");
  }
  return value;
}

type QWMat = QW[][];

function zerosQW(rows: number, cols: number): QWMat {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => QW_ZERO));
}

function identityQW(n: number): QWMat {
  const out = zerosQW(n, n);
  for (let i = 0; i < n; i++) out[i][i] = QW_ONE;
  return out;
}

function diagQW(values: readonly QW[]): QWMat {
  const n = values.length;
  const out = zerosQW(n, n);
  for (let i = 0; i < n; i++) out[i][i] = values[i];
  return out;
}

function permutationQW(targets: readonly number[]): QWMat {
  const n = targets.length;
  const out = zerosQW(n, n);
  for (let col = 0; col < n; col++) out[targets[col]][col] = QW_ONE;
  return out;
}

function matMulQW(a: QWMat, b: QWMat): QWMat {
  const n = a.length;
  const k = a[0]?.length ?? 0;
  const m = b[0]?.length ?? 0;
  if (b.length !== k) throw new QutritProofError("domain", "Matrix dimension mismatch.", "Dimensiones de matriz incompatibles.");
  const out = zerosQW(n, m);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      let sum = QW_ZERO;
      for (let l = 0; l < k; l++) sum = qwAdd(sum, qwMul(a[i][l], b[l][j]));
      out[i][j] = sum;
    }
  }
  return out;
}

function daggerQW(m: QWMat): QWMat {
  const rows = m.length;
  const cols = m[0]?.length ?? 0;
  const out = zerosQW(cols, rows);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) out[i][j] = qwConj(m[j][i]);
  }
  return out;
}

function matPowQW(m: QWMat, exp: number): QWMat {
  if (!Number.isInteger(exp) || exp < 0 || exp > CALC_LIMITS.maxExponent) {
    throw new QutritProofError("limit", "Matrix exponent out of range.", "Exponente de matriz fuera de rango.");
  }
  let result = identityQW(m.length);
  let factor = m;
  let e = exp;
  while (e > 0) {
    if (e % 2 === 1) result = matMulQW(result, factor);
    factor = matMulQW(factor, factor);
    e = Math.floor(e / 2);
  }
  return result;
}

function scaleQWMat(m: QWMat, k: QW): QWMat {
  return m.map((row) => row.map((value) => qwMul(value, k)));
}

function scaleQWMatRational(m: QWMat, k: Rational): QWMat {
  return m.map((row) => row.map((value) => qwScale(value, k)));
}

interface ScaledMatrix {
  readonly m: QWMat;
  readonly scaleSq: Rational;
  readonly factorPlain: string;
  readonly factorLatex: string;
}

function factorLabels(scaleSq: Rational): { plain: string; latex: string } {
  if (ratEq(scaleSq, r1)) return { plain: "", latex: "" };
  if (scaleSq.n > 0n && scaleSq.d > 0n) {
    const n = Number(scaleSq.n);
    const d = Number(scaleSq.d);
    if (Number.isSafeInteger(n) && Number.isSafeInteger(d) && d <= 1000000 && n === 1) {
      const root = Math.sqrt(d);
      if (Number.isInteger(root)) {
        return { plain: `1/${root}`, latex: `\\frac{1}{${root}}` };
      }
      return { plain: `1/√${d}`, latex: `\\frac{1}{\\sqrt{${d}}}` };
    }
  }
  return {
    plain: `√(${ratToPlainString(scaleSq)})`,
    latex: `\\sqrt{${ratToLatex(scaleSq)}}`,
  };
}

function makeScaled(m: QWMat, scaleSq: Rational): ScaledMatrix {
  const labels = factorLabels(scaleSq);
  return { m, scaleSq, factorPlain: labels.plain, factorLatex: labels.latex };
}

function daggerScaled(s: ScaledMatrix): ScaledMatrix {
  return { ...s, m: daggerQW(s.m) };
}

const EXACT_BASE_GATES: Record<string, ScaledMatrix> = (() => {
  const x3 = permutationQW([1, 2, 0]);
  const z3 = diagQW([QW_ONE, QW_W, QW_W2]);
  const h3 = Array.from({ length: 3 }, (_, j) =>
    Array.from({ length: 3 }, (_, k) => qwPowW(j * k)),
  );
  const csumTargets = Array.from({ length: 9 }, (_, index) => {
    const a = Math.floor(index / 3);
    const b = index % 3;
    return 3 * a + ((b + a) % 3);
  });
  const swap3Targets = Array.from({ length: 9 }, (_, index) => {
    const a = Math.floor(index / 3);
    const b = index % 3;
    return 3 * b + a;
  });
  const cz3Diag = Array.from({ length: 9 }, (_, index) => {
    const a = Math.floor(index / 3);
    const b = index % 3;
    return qwPowW(a * b);
  });
  return {
    I3: makeScaled(identityQW(3), r1),
    X3: makeScaled(x3, r1),
    Z3: makeScaled(z3, r1),
    H3: makeScaled(h3, rat(1n, 3n)),
    SWAP01: makeScaled(permutationQW([1, 0, 2]), r1),
    SWAP12: makeScaled(permutationQW([0, 2, 1]), r1),
    SWAP02: makeScaled(permutationQW([2, 1, 0]), r1),
    CSUM: makeScaled(permutationQW(csumTargets), r1),
    CZ3: makeScaled(diagQW(cz3Diag), r1),
    SWAP3: makeScaled(permutationQW(swap3Targets), r1),
  };
})();

const PARAMETRIC_GATES: Record<string, (theta: number) => Matrix> = {
  R01,
  R12,
  R02,
  P1,
  P2,
};

const ALL_GATE_BASES: readonly string[] = [
  ...Object.keys(EXACT_BASE_GATES),
  ...Object.keys(PARAMETRIC_GATES),
];

function resolveBaseToken(token: string): { base: string; dag: boolean } | null {
  const upper = token.toUpperCase();
  for (const base of ALL_GATE_BASES) {
    if (upper === base) return { base, dag: false };
    if (upper === `${base}_DAG`) return { base, dag: true };
  }
  return null;
}

const DAGGER_SUFFIX_RE =
  /^\s*(?:†|\^\s*\{?\s*\\?dagger\s*\}?|\^\s*†|\^\s*dagger\b|\s+(?:dagger|adjoint)\b)/i;
const POWER_SUFFIX_RE = /^\s*(?:\^|\*\*)\s*(\d+)/;

interface GateRef {
  readonly base: string;
  readonly dag: boolean;
  readonly start: number;
  readonly end: number;
  readonly argText: string | null;
  readonly display: string;
}

function extractParenGroup(text: string, openPos: number): { inner: string; end: number } | null {
  if (text[openPos] !== "(") return null;
  let depth = 0;
  for (let i = openPos; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) {
        return { inner: text.slice(openPos + 1, i), end: i + 1 };
      }
      if (depth < 0) return null;
    }
  }
  return null;
}

function findGateRefs(text: string): GateRef[] {
  const refs: GateRef[] = [];
  const re = /[A-Za-z][A-Za-z0-9_]*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const token = match[0];
    const resolved = resolveBaseToken(token);
    if (!resolved) continue;
    let dag = resolved.dag;
    let end = match.index + token.length;
    const before = text.slice(0, match.index);
    const wrapped = /(?:dagger|adjoint)\s*\(\s*$/i.test(before);
    if (wrapped) dag = !dag;
    const rest = text.slice(end);
    const suffix = DAGGER_SUFFIX_RE.exec(rest);
    if (suffix) {
      dag = !dag;
      end += suffix[0].length;
    }
    let argText: string | null = null;
    if (resolved.base in PARAMETRIC_GATES) {
      let p = end;
      while (p < text.length && /\s/.test(text[p])) p++;
      if (text[p] === "(") {
        const group = extractParenGroup(text, p);
        if (group) {
          argText = group.inner.trim();
          end = group.end;
        }
      }
    }
    refs.push({
      base: resolved.base,
      dag,
      start: match.index,
      end,
      argText,
      display: dag ? `${resolved.base}_DAG` : resolved.base,
    });
  }
  return refs;
}

function hasGateMention(text: string): boolean {
  return findGateRefs(text).length > 0;
}

function fmtRealNum(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  if (Math.abs(x) < 1e-12) return "0";
  const rounded = Math.round(x * 1e9) / 1e9;
  if (Object.is(rounded, -0)) return "0";
  let text = rounded.toFixed(9);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  return text === "-0" ? "0" : text;
}

function fmtComplexNum(z: Complex): string {
  const re = Math.abs(z.re) < 1e-12 ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-12 ? 0 : z.im;
  if (re === 0 && im === 0) return "0";
  if (im === 0) return fmtRealNum(re);
  if (re === 0) {
    if (Math.abs(im - 1) < 1e-12) return "i";
    if (Math.abs(im + 1) < 1e-12) return "-i";
    return `${fmtRealNum(im)}i`;
  }
  const sign = im > 0 ? "+" : "-";
  const absIm = Math.abs(im);
  const imPart = Math.abs(absIm - 1) < 1e-12 ? "i" : `${fmtRealNum(absIm)}i`;
  return `${fmtRealNum(re)}${sign}${imPart}`;
}

function matrixLatexQW(m: QWMat): string {
  const rows = m
    .map((row) => row.map((value) => qwLatex(value)).join(" & "))
    .join(" \\\\ ");
  return `\\begin{pmatrix}${rows}\\end{pmatrix}`;
}

function scaledMatrixLatex(s: ScaledMatrix): string {
  const body = matrixLatexQW(s.m);
  return s.factorLatex === "" ? body : `${s.factorLatex}${body}`;
}

function scaledMatrixPlain(s: ScaledMatrix): string {
  const rows = s.m
    .map((row) => `[${row.map((value) => qwPlain(value)).join(", ")}]`)
    .join("; ");
  return s.factorPlain === "" ? `[${rows}]` : `${s.factorPlain} [${rows}]`;
}

function matrixLatexNumeric(m: Matrix): string {
  const rows = m
    .map((row) => row.map((value) => fmtComplexNum(value)).join(" & "))
    .join(" \\\\ ");
  return `\\begin{pmatrix}${rows}\\end{pmatrix}`;
}

function splitTopLevel(input: string, sep: string): string[] | null {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") {
      depth--;
      if (depth < 0) return null;
    } else if (ch === sep && depth === 0) {
      parts.push(input.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (depth !== 0) return null;
  parts.push(input.slice(start).trim());
  if (parts.some((part) => part.length === 0)) return null;
  return parts;
}

interface MatrixLiteral {
  readonly rows: string[][];
}

function parseMatrixLiteral(text: string): MatrixLiteral | null {
  const start = text.indexOf("[");
  if (start === -1) return null;
  let depth = 0;
  let end = -1;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === "[") depth++;
    else if (ch === "]") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
      if (depth < 0) return null;
    }
  }
  if (end === -1) return null;
  const inner = text.slice(start + 1, end).trim();
  const rows: string[][] = [];
  let pos = 0;
  while (pos < inner.length) {
    while (pos < inner.length && /[\s,;]/.test(inner[pos])) pos++;
    if (pos >= inner.length) break;
    if (inner[pos] !== "[") return null;
    const rowStart = pos + 1;
    let rowDepth = 0;
    let rowEnd = -1;
    for (let i = pos; i < inner.length; i++) {
      if (inner[i] === "[") rowDepth++;
      else if (inner[i] === "]") {
        rowDepth--;
        if (rowDepth === 0) {
          rowEnd = i;
          break;
        }
      }
    }
    if (rowEnd === -1) return null;
    const rowText = inner.slice(rowStart, rowEnd).trim();
    const cells = rowText.includes(",")
      ? splitTopLevel(rowText, ",")
      : rowText.split(/\s+/).map((s) => s.trim());
    if (!cells || cells.length === 0 || cells.some((cell) => cell.length === 0)) return null;
    rows.push(cells);
    pos = rowEnd + 1;
  }
  if (rows.length === 0) return null;
  const width = rows[0].length;
  if (width === 0 || rows.some((row) => row.length !== width)) return null;
  if (rows.length !== width) return null;
  if (rows.length > 9) {
    throw new QutritProofError(
      "limit",
      "Matrices larger than 9×9 are not supported.",
      "No se admiten matrices mayores que 9×9.",
    );
  }
  return { rows };
}

function parseMatrixAny(cell: string): { exact: true; value: QW } | { exact: false; value: Complex } {
  try {
    return { exact: true, value: parseQW(cell) };
  } catch {
    try {
      return { exact: false, value: parseComplexNumeric(cell) };
    } catch {
      throw new QutritProofError(
        "syntax",
        `Invalid matrix entry "${cell}".`,
        `Entrada de matriz no válida "${cell}".`,
      );
    }
  }
}

function parseMatrixLiteralMixed(literal: MatrixLiteral): {
  exact: true; matrix: QWMat;
} | {
  exact: false; matrix: Matrix;
} {
  const cells = literal.rows.map((row) => row.map((cell) => parseMatrixAny(cell)));
  if (cells.every((row) => row.every((cell) => cell.exact))) {
    const matrix = cells.map((row) =>
      row.map((cell) => (cell.exact ? cell.value : QW_ZERO)),
    );
    return { exact: true, matrix };
  }
  const matrix = cells.map((row) =>
    row.map((cell) => (cell.exact ? qwToComplex(cell.value) : cell.value)),
  );
  return { exact: false, matrix };
}

interface UnitaryCheck {
  readonly proved: boolean;
  readonly exact: boolean;
  readonly dimension: number;
  readonly inputLatex: string;
  readonly productLatex: string;
  readonly method: Localized;
  readonly extraNote: Localized | null;
  readonly counterexample: Localized | null;
  readonly counterexampleRow: number | null;
  readonly counterexampleCol: number | null;
}

function checkExactScaledUnitary(s: ScaledMatrix): UnitaryCheck {
  const n = s.m.length;
  const product = matMulQW(daggerQW(s.m), s.m);
  const actual = scaleQWMatRational(product, s.scaleSq);
  const expected = identityQW(n);
  let badRow = -1;
  let badCol = -1;
  for (let i = 0; i < n && badRow === -1; i++) {
    for (let j = 0; j < n; j++) {
      if (!qwEq(actual[i][j], expected[i][j])) {
        badRow = i;
        badCol = j;
        break;
      }
    }
  }
  const method = bi(
    "Exact matrix arithmetic in Q(ω) (ω² + ω + 1 = 0)",
    "Aritmética matricial exacta en Q(ω) (ω² + ω + 1 = 0)",
  );
  const extraNote =
    s.factorPlain === ""
      ? null
      : bi(
          `U = (${s.factorPlain}) M, so U†U = (${ratToPlainString(s.scaleSq)}) M†M.`,
          `U = (${s.factorPlain}) M, así que U†U = (${ratToPlainString(s.scaleSq)}) M†M.`,
        );
  if (badRow === -1) {
    return {
      proved: true,
      exact: true,
      dimension: n,
      inputLatex: scaledMatrixLatex(s),
      productLatex: matrixLatexQW(actual),
      method,
      extraNote,
      counterexample: null,
      counterexampleRow: null,
      counterexampleCol: null,
    };
  }
  const expectedValue = badRow === badCol ? "1" : "0";
  const ce = bi(
    `Counterexample entry (row ${badRow + 1}, column ${badCol + 1}): U†U = ${qwPlain(actual[badRow][badCol])}, expected ${expectedValue}.`,
    `Entrada contraejemplo (fila ${badRow + 1}, columna ${badCol + 1}): U†U = ${qwPlain(actual[badRow][badCol])}, se esperaba ${expectedValue}.`,
  );
  return {
    proved: false,
    exact: true,
    dimension: n,
    inputLatex: scaledMatrixLatex(s),
    productLatex: matrixLatexQW(actual),
    method,
    extraNote,
    counterexample: ce,
    counterexampleRow: badRow + 1,
    counterexampleCol: badCol + 1,
  };
}

function checkNumericUnitary(m: Matrix): UnitaryCheck {
  const n = m.length;
  const rows = m[0]?.length ?? 0;
  if (rows !== n) {
    throw new QutritProofError("domain", "Matrix must be square.", "La matriz debe ser cuadrada.");
  }
  const product: Complex[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => c(0)),
  );
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = c(0);
      for (let k = 0; k < n; k++) {
        const conj = c(m[k][i].re, -m[k][i].im);
        sum = cAdd(sum, cMul(conj, m[k][j]));
      }
      product[i][j] = sum;
    }
  }
  let badRow = 0;
  let badCol = 0;
  let maxErr = -1;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const expected = c(i === j ? 1 : 0);
      const err = cAbs(cSub(product[i][j], expected));
      if (err > maxErr) {
        maxErr = err;
        badRow = i;
        badCol = j;
      }
    }
  }
  const method = bi(
    `Numeric matrix arithmetic (tolerance ${NUM_TOL})`,
    `Aritmética matricial numérica (tolerancia ${NUM_TOL})`,
  );
  const productLatex = matrixLatexNumeric(product);
  const inputLatex = matrixLatexNumeric(m);
  if (maxErr <= NUM_TOL) {
    return {
      proved: true,
      exact: false,
      dimension: n,
      inputLatex,
      productLatex,
      method,
      extraNote: null,
      counterexample: null,
      counterexampleRow: null,
      counterexampleCol: null,
    };
  }
  const expectedValue = badRow === badCol ? "1" : "0";
  const ce = bi(
    `Counterexample entry (row ${badRow + 1}, column ${badCol + 1}): U†U ≈ ${fmtComplexNum(product[badRow][badCol])}, expected ${expectedValue} (error ${fmtRealNum(maxErr)} > ${NUM_TOL}).`,
    `Entrada contraejemplo (fila ${badRow + 1}, columna ${badCol + 1}): U†U ≈ ${fmtComplexNum(product[badRow][badCol])}, se esperaba ${expectedValue} (error ${fmtRealNum(maxErr)} > ${NUM_TOL}).`,
  );
  return {
    proved: false,
    exact: false,
    dimension: n,
    inputLatex,
    productLatex,
    method,
    extraNote: null,
    counterexample: ce,
    counterexampleRow: badRow + 1,
    counterexampleCol: badCol + 1,
  };
}

function proofSuccess(
  query: string,
  interpretation: Localized,
  result: Localized,
  steps: readonly CalcStep[],
  proof: CalcProof,
  extra?: { copyText?: string },
): CalcSuccess {
  return {
    ok: true,
    domain: "proof",
    query,
    interpretation,
    result,
    steps: capSteps(steps),
    lab: { lab: "qutrit", href: "/qutrit" },
    proof,
    copyText: extra?.copyText ?? result.en,
  };
}

function queryOf(statement: string, raw: string): string {
  return raw.trim().length > 0 ? raw : statement;
}

interface GateTarget {
  readonly display: string;
  readonly exact: ScaledMatrix | null;
  readonly numeric: Matrix | null;
}

function targetFromRef(ref: GateRef): GateTarget {
  if (ref.base in PARAMETRIC_GATES) {
    if (ref.argText === null || ref.argText === "") {
      throw new QutritProofError(
        "syntax",
        `Gate ${ref.base} needs an angle argument, for example ${ref.base}(pi/4).`,
        `La compuerta ${ref.base} necesita un ángulo, por ejemplo ${ref.base}(pi/4).`,
      );
    }
    const angleValue = parseComplexNumeric(ref.argText);
    if (Math.abs(angleValue.im) > 1e-9) {
      throw new QutritProofError(
        "syntax",
        `Angle for ${ref.base} must be real.`,
        `El ángulo para ${ref.base} debe ser real.`,
      );
    }
    const gate = PARAMETRIC_GATES[ref.base](angleValue.re);
    return {
      display: `${ref.base}(${ref.argText})`,
      exact: null,
      numeric: gate,
    };
  }
  const base = EXACT_BASE_GATES[ref.base];
  if (!base) {
    throw new QutritProofError(
      "syntax",
      `Unknown qutrit gate ${ref.base}.`,
      `Compuerta qutrit desconocida ${ref.base}.`,
    );
  }
  const exact = ref.dag ? daggerScaled(base) : base;
  return { display: ref.display, exact, numeric: null };
}

function unitaritySteps(
  label: string,
  check: UnitaryCheck,
  proved: boolean,
): CalcStep[] {
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        `Unitarity of ${label}: check U†U = I.`,
        `Unitaridad de ${label}: comprobar U†U = I.`,
      ),
    },
    {
      title: bi("Matrix", "Matriz"),
      detail: bi(`U for ${label}.`, `U para ${label}.`),
      latex: `U = ${check.inputLatex}`,
    },
  ];
  if (check.extraNote) {
    steps.push({
      title: bi("Scaling factor", "Factor de escala"),
      detail: check.extraNote,
    });
  }
  steps.push({
    title: bi("Compute U†U", "Calcular U†U"),
    detail: bi(
      `Computed U†U entrywise for the ${check.dimension}×${check.dimension} matrix.`,
      `Se calculó U†U entrada por entrada para la matriz ${check.dimension}×${check.dimension}.`,
    ),
    latex: `U^{\\dagger}U = ${check.productLatex}`,
  });
  if (proved) {
    steps.push({
      title: bi("Compare with I", "Comparar con I"),
      detail: bi(
        "Every entry of U†U equals the corresponding entry of I.",
        "Cada entrada de U†U coincide con la entrada correspondiente de I.",
      ),
    });
    steps.push({
      title: bi("Conclusion", "Conclusión"),
      detail: bi(`${label}†${label} = I.`, `${label}†${label} = I.`),
      latex: `${label}^{\\dagger}${label} = I`,
    });
  } else if (check.counterexample) {
    steps.push({
      title: bi("Counterexample entry", "Entrada contraejemplo"),
      detail: check.counterexample,
    });
  }
  return steps;
}

function splitEquality(statement: string): readonly [string, string] | null {
  let eqIndex = -1;
  let eqLength = 0;
  for (let i = 0; i < statement.length; i++) {
    const ch = statement[i];
    if (ch === "=" || ch === "≡") {
      if (eqIndex !== -1) return null;
      eqIndex = i;
      eqLength = ch === "=" && statement[i + 1] === "=" ? 2 : 1;
      i += eqLength - 1;
    }
  }
  if (eqIndex === -1) return null;
  const left = statement.slice(0, eqIndex).trim();
  const right = statement.slice(eqIndex + eqLength).trim();
  if (!left || !right) return null;
  return [left, right];
}

function solveMatrixLiteralUnitary(
  statement: string,
  raw: string,
  literal: MatrixLiteral,
): CalcResult {
  const query = queryOf(statement, raw);
  const mixed = parseMatrixLiteralMixed(literal);
  const check = mixed.exact
    ? checkExactScaledUnitary(makeScaled(mixed.matrix, r1))
    : checkNumericUnitary(mixed.matrix);
  const label = "U";
  const usedMethod = check.method;
  if (check.proved) {
    const result = bi(
      `Proved: ${check.dimension}×${check.dimension} matrix U is unitary (U†U = I).`,
      `Demostrado: la matriz U de ${check.dimension}×${check.dimension} es unitaria (U†U = I).`,
    );
    return proofSuccess(
      query,
      bi(
        "Interpreted as: unitarity of the given square matrix (U†U = I).",
        "Interpretado como: unitaridad de la matriz cuadrada dada (U†U = I).",
      ),
      result,
      [...unitaritySteps(label, check, true), { title: bi("Conclusion", "Conclusión"), detail: result }],
      { verdict: "proved", method: usedMethod },
      { copyText: result.en },
    );
  }
  const ce = check.counterexample ?? bi("U†U ≠ I.", "U†U ≠ I.");
  const result = bi(
    `False: matrix U is not unitary. ${ce.en}`,
    `Falso: la matriz U no es unitaria. ${ce.es}`,
  );
  return proofSuccess(
    query,
    bi(
      "Interpreted as: unitarity of the given square matrix (U†U = I).",
      "Interpretado como: unitaridad de la matriz cuadrada dada (U†U = I).",
    ),
    result,
    [...unitaritySteps(label, check, false), { title: bi("Conclusion", "Conclusión"), detail: result }],
    { verdict: "false", method: usedMethod, counterexample: ce },
    { copyText: result.en },
  );
}

function solveUnitaryGateTargets(
  statement: string,
  raw: string,
  refs: readonly GateRef[],
): CalcResult {
  const query = queryOf(statement, raw);
  const unique: GateRef[] = [];
  const seen = new Set<string>();
  for (const ref of refs) {
    const key = `${ref.base}|${ref.dag}|${ref.argText ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(ref);
  }
  const targets = unique.map((ref) => targetFromRef(ref));
  const checks = targets.map((target) =>
    target.exact
      ? checkExactScaledUnitary(target.exact)
      : checkNumericUnitary(target.numeric as Matrix),
  );
  const firstFalse = checks.findIndex((check) => !check.proved);
  const proved = firstFalse === -1;
  const allExact = checks.every((check) => check.exact);
  const method = allExact
    ? bi(
        "Exact matrix arithmetic in Q(ω) (ω² + ω + 1 = 0)",
        "Aritmética matricial exacta en Q(ω) (ω² + ω + 1 = 0)",
      )
    : bi(
        `Numeric matrix arithmetic (tolerance ${NUM_TOL})`,
        `Aritmética matricial numérica (tolerancia ${NUM_TOL})`,
      );
  const steps: CalcStep[] = [];
  const labels = targets.map((target) => target.display).join(", ");
  steps.push({
    title: bi("Interpretation", "Interpretación"),
    detail: bi(
      `Unitarity of ${labels}: check U†U = I.`,
      `Unitaridad de ${labels}: comprobar U†U = I.`,
    ),
  });
  checks.forEach((check, index) => {
    if (targets.length === 1) {
      steps.push(...unitaritySteps(targets[index].display, check, check.proved));
    } else {
      steps.push({
        title: bi(
          `Gate ${targets[index].display}`,
          `Compuerta ${targets[index].display}`,
        ),
        detail: bi(
          `U†U = I for ${targets[index].display}: ${check.proved ? "yes" : "no"}.`,
          `U†U = I para ${targets[index].display}: ${check.proved ? "sí" : "no"}.`,
        ),
        latex: `${targets[index].display}^{\\dagger}${targets[index].display} = ${check.productLatex}`,
      });
    }
  });
  if (!proved) {
    const idx = firstFalse;
    const ce =
      checks[idx].counterexample ??
      bi(
        `U†U ≠ I for ${targets[idx].display}.`,
        `U†U ≠ I para ${targets[idx].display}.`,
      );
    const result = bi(
      `False: ${targets[idx].display} is not unitary. ${ce.en}`,
      `Falso: ${targets[idx].display} no es unitaria. ${ce.es}`,
    );
    steps.push({ title: bi("Counterexample entry", "Entrada contraejemplo"), detail: ce });
    return proofSuccess(
      query,
      bi(
        `Interpreted as: unitarity of ${labels} (U†U = I).`,
        `Interpretado como: unitaridad de ${labels} (U†U = I).`,
      ),
      result,
      steps,
      { verdict: "false", method, counterexample: ce },
      { copyText: result.en },
    );
  }
  const result = bi(
    `Proved: ${labels} ${targets.length === 1 ? "is" : "are"} unitary (U†U = I).`,
    `Demostrado: ${labels} ${targets.length === 1 ? "es unitaria" : "son unitarias"} (U†U = I).`,
  );
  steps.push({ title: bi("Conclusion", "Conclusión"), detail: result });
  return proofSuccess(
    query,
    bi(
      `Interpreted as: unitarity of ${labels} (U†U = I).`,
      `Interpretado como: unitaridad de ${labels} (U†U = I).`,
    ),
    result,
    steps,
    { verdict: "proved", method },
    { copyText: result.en },
  );
}

function validateGateListText(text: string): void {
  const refs = findGateRefs(text).sort((a, b) => a.start - b.start);
  let cursor = 0;
  let leftover = "";
  for (const ref of refs) {
    if (ref.start < cursor) continue;
    leftover += text.slice(cursor, ref.start);
    cursor = ref.end;
  }
  leftover += text.slice(cursor);
  const cleaned = leftover
    .replace(
      /\b(?:and|y|dagger|adjoint|the|matrix|matriz|matrices|gate|gates|compuerta|compuertas|unitary|unitaria|unitario|unitarias|unitarios|is|are|es|son|operators?|operadores?)\b/gi,
      "",
    )
    .replace(/[\s,()*·]/g, "");
  if (cleaned.length > 0) {
    throw new QutritProofError(
      "unsupported",
      `Unrecognized text in qutrit statement: "${leftover.trim()}".`,
      `Texto no reconocido en la declaración qutrit: "${leftover.trim()}".`,
    );
  }
}

function solveUnitarity(statement: string, raw: string): CalcResult | null {
  const unitaryWord = /\bunitar(?:y|ia|io|ias|ios)\b/i.test(statement);
  const hasDagger = /†|\^\s*\{?\s*\\?dagger\s*\}?|\^\s*dagger\b|\bdagger\b/i.test(statement);
  const eqIdentity = /(?:={1,2}|≡)\s*(?:I|I3|I_3|Identity)\b/i.test(statement);
  const wantsUnitarity = unitaryWord || (hasDagger && eqIdentity);
  if (!wantsUnitarity) return null;

  const literal = /\[\[/.test(statement) ? parseMatrixLiteral(statement) : null;
  if (literal) return solveMatrixLiteralUnitary(statement, raw, literal);

  if (unitaryWord) {
    const subjectMatch =
      /([\s\S]*?)\b(?:is|are|es|son)\s+(?:a\s+|an\s+|una\s+|un\s+)?(?:unitary|unitari[ao]s?)\b/i.exec(
        statement,
      );
    if (subjectMatch) {
      const trailing = statement
        .slice(subjectMatch.index + subjectMatch[0].length)
        .replace(/[.?!\s]+$/g, "")
        .trim();
      if (trailing.length > 0) {
        throw new QutritProofError(
          "unsupported",
          `Unrecognized trailing text in qutrit statement: "${trailing}".`,
          `Texto final no reconocido en la declaración qutrit: "${trailing}".`,
        );
      }
      validateGateListText(subjectMatch[1]);
    }
    const subject = subjectMatch ? subjectMatch[1] : statement;
    let refs = findGateRefs(subject);
    if (refs.length === 0) refs = findGateRefs(statement);
    if (refs.length === 0) return null;
    return solveUnitaryGateTargets(statement, raw, refs);
  }

  const gateDaggerGate =
    /([A-Za-z][A-Za-z0-9_]*)\s*(?:†|\^\s*\{?\s*\\?dagger\s*\}?|\^\s*†|\^\s*dagger)\s*\1\s*(?:={1,2}|≡)\s*(?:I|I3|I_3|Identity)\b/i.exec(
      statement,
    );
  if (gateDaggerGate) {
    const refs = findGateRefs(gateDaggerGate[1]);
    if (refs.length > 0) return solveUnitaryGateTargets(statement, raw, [refs[0]]);
  }
  const gateGateDagger =
    /([A-Za-z][A-Za-z0-9_]*)\s*\1\s*(?:†|\^\s*\{?\s*\\?dagger\s*\}?|\^\s*†|\^\s*dagger)\s*(?:={1,2}|≡)\s*(?:I|I3|I_3|Identity)\b/i.exec(
      statement,
    );
  if (gateGateDagger) {
    const refs = findGateRefs(gateGateDagger[1]);
    if (refs.length > 0) return solveUnitaryGateTargets(statement, raw, [refs[0]]);
  }
  const daggerWrapped =
    /(?:dagger|adjoint)\s*\(\s*([A-Za-z][A-Za-z0-9_]*)\s*\)\s*\1\s*(?:={1,2}|≡)\s*(?:I|I3|I_3|Identity)\b/i.exec(
      statement,
    );
  if (daggerWrapped) {
    const refs = findGateRefs(`dagger(${daggerWrapped[1]})`);
    if (refs.length > 0) return solveUnitaryGateTargets(statement, raw, [refs[0]]);
  }
  const genericU =
    /\bU\s*(?:†|\^\s*\{?\s*\\?dagger\s*\}?|\^\s*†|\^\s*dagger)\s*U\s*(?:={1,2}|≡)\s*(?:I|I3|I_3|Identity)\b/i.test(
      statement,
    );
  if (genericU) {
    const forMatch = /\b(?:for|para)\s+([\s\S]+)$/i.exec(statement);
    const targetText = forMatch ? forMatch[1] : statement;
    let refs = findGateRefs(targetText);
    if (refs.length === 0) refs = findGateRefs(statement);
    if (refs.length === 0) return null;
    return solveUnitaryGateTargets(statement, raw, refs);
  }
  return null;
}

const SIDE_SCALAR_NUMBER_RE =
  /^(?:\+|-)?(?:\d+(?:\.\d*)?|\.\d+)(?:\s*\/\s*(?:\d+(?:\.\d*)?|\.\d+))?/;

function parseMatrixSide(input: string): ScaledMatrix {
  const trimmed = input.trim();
  if (trimmed === "") throw new QutritProofError("syntax", "Empty matrix expression.", "Expresión matricial vacía.");
  if (/^(?:I|I3|I_3|Identity|Identidad)$/i.test(trimmed)) {
    return makeScaled(identityQW(3), r1);
  }
  if (trimmed.startsWith("[[")) {
    const literal = parseMatrixLiteral(trimmed);
    if (!literal) throw new QutritProofError("syntax", "Malformed matrix literal.", "Literal de matriz mal formado.");
    const mixed = parseMatrixLiteralMixed(literal);
    if (!mixed.exact) {
      throw new QutritProofError(
        "unsupported",
        "Exact matrix identities are only supported over Q(ω).",
        "Las identidades matriciales exactas solo se admiten sobre Q(ω).",
      );
    }
    return makeScaled(mixed.matrix, r1);
  }

  let scalar = QW_ONE;
  let acc: ScaledMatrix | null = null;
  let pos = 0;
  const s = trimmed;
  while (pos < s.length) {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
    if (pos >= s.length) break;
    const ch = s[pos];
    if (ch === "*" || ch === "·") {
      pos++;
      continue;
    }
    if (s.slice(pos).startsWith("\\cdot")) {
      pos += 5;
      continue;
    }
    if (ch === "+" || ch === "-") {
      const next = s.slice(pos + 1).trimStart();
      if (!/^[0-9.]/.test(next)) {
        if (ch === "-") scalar = qwMul(scalar, QW_NEG_ONE);
        pos++;
        continue;
      }
    }
    if (/[0-9.]/.test(ch) || ((ch === "+" || ch === "-") && /[0-9.]/.test(s[pos + 1] ?? ""))) {
      const match = SIDE_SCALAR_NUMBER_RE.exec(s.slice(pos));
      if (!match) throw new QutritProofError("syntax", "Invalid scalar in matrix expression.", "Escalar no válido en la expresión matricial.");
      pos += match[0].length;
      scalar = qwMul(scalar, parseQW(match[0]));
      continue;
    }
    if (ch === "ω" || s.slice(pos).toLowerCase().startsWith("\\omega")) {
      const len = ch === "ω" ? 1 : 6;
      pos += len;
      let value = QW_W;
      if (s[pos] === "²") {
        pos++;
        value = QW_W2;
      } else {
        const pw = /^\s*\^\s*(\d+)/.exec(s.slice(pos));
        if (pw) {
          pos += pw[0].length;
          value = qwPowInt(value, Number(pw[1]));
        }
      }
      scalar = qwMul(scalar, value);
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const match = /^[A-Za-z][A-Za-z0-9_]*/.exec(s.slice(pos));
      if (!match) throw new QutritProofError("syntax", "Invalid token in matrix expression.", "Token no válido en la expresión matricial.");
      const token = match[0];
      pos += token.length;
      const lower = token.toLowerCase();
      if (lower === "w" || lower === "omega") {
        let value = QW_W;
        if (s[pos] === "²") {
          pos++;
          value = QW_W2;
        } else {
          const pw = /^\s*\^\s*(\d+)/.exec(s.slice(pos));
          if (pw) {
            pos += pw[0].length;
            value = qwPowInt(value, Number(pw[1]));
          }
        }
        scalar = qwMul(scalar, value);
        continue;
      }
      const upper = token.toUpperCase();
      if (upper === "I" || upper === "IDENTITY" || upper === "IDENTIDAD") {
        const ident = makeScaled(identityQW(3), r1);
        acc = acc === null ? ident : makeScaled(matMulQW(acc.m, ident.m), ratMul(acc.scaleSq, ident.scaleSq));
        continue;
      }
      const resolved = resolveBaseToken(token);
      if (!resolved) {
        throw new QutritProofError(
          "syntax",
          `Unknown matrix token "${token}".`,
          `Token matricial desconocido "${token}".`,
        );
      }
      if (resolved.base in PARAMETRIC_GATES) {
        throw new QutritProofError(
          "unsupported",
          `Parametric gate ${resolved.base} is not supported in exact matrix identities.`,
          `La compuerta paramétrica ${resolved.base} no se admite en identidades matriciales exactas.`,
        );
      }
      let dag = resolved.dag;
      const suffix = DAGGER_SUFFIX_RE.exec(s.slice(pos));
      if (suffix) {
        dag = !dag;
        pos += suffix[0].length;
      }
      const base = EXACT_BASE_GATES[resolved.base];
      let matrix = dag ? daggerScaled(base) : base;
      const pw = POWER_SUFFIX_RE.exec(s.slice(pos));
      if (pw) {
        pos += pw[0].length;
        const exp = Number(pw[1]);
        matrix = makeScaled(matPowQW(matrix.m, exp), ratPowRational(matrix.scaleSq, exp));
      }
      acc = acc === null
        ? matrix
        : makeScaled(
            matMulQW(acc.m, matrix.m),
            ratMul(acc.scaleSq, matrix.scaleSq),
          );
      continue;
    }
    throw new QutritProofError(
      "syntax",
      `Unexpected character "${ch}" in matrix expression.`,
      `Carácter inesperado "${ch}" en la expresión matricial.`,
    );
  }
  if (acc === null) {
    throw new QutritProofError(
      "syntax",
      "Matrix expression has no matrix factor.",
      "La expresión matricial no tiene ningún factor matricial.",
    );
  }
  return makeScaled(scaleQWMat(acc.m, scalar), acc.scaleSq);
}

function ratPowRational(base: Rational, exp: number): Rational {
  if (!Number.isInteger(exp) || exp < 0 || exp > CALC_LIMITS.maxExponent) {
    throw new QutritProofError("limit", "Exponent out of range.", "Exponente fuera de rango.");
  }
  let result = r1;
  let factor = base;
  let e = exp;
  while (e > 0) {
    if (e % 2 === 1) result = ratMul(result, factor);
    factor = ratMul(factor, factor);
    e = Math.floor(e / 2);
  }
  return result;
}

function bigintSqrt(n: bigint): bigint | null {
  if (n < 0n) return null;
  if (n === 0n) return 0n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x * x === n ? x : null;
}

function rationalSqrt(r: Rational): Rational | null {
  if (r.n < 0n) return null;
  const sn = bigintSqrt(r.n);
  const sd = bigintSqrt(r.d);
  if (sn === null || sd === null) return null;
  return rat(sn, sd);
}

function solveMatrixEquation(statement: string, raw: string): CalcResult | null {
  const eq = splitEquality(statement);
  if (!eq) return null;
  if (!hasGateMention(statement) && !/^\[\[/.test(eq[0]) && !/^\[\[/.test(eq[1])) return null;
  const left = parseMatrixSide(eq[0]);
  const right = parseMatrixSide(eq[1]);
  const query = queryOf(statement, raw);
  if (left.m.length !== right.m.length || left.m[0]?.length !== right.m[0]?.length) {
    throw new QutritProofError(
      "domain",
      "Matrix dimensions do not match.",
      "Las dimensiones de las matrices no coinciden.",
    );
  }
  const n = left.m.length;
  const cols = left.m[0]?.length ?? 0;
  if (n !== cols) {
    throw new QutritProofError("domain", "Matrices must be square.", "Las matrices deben ser cuadradas.");
  }

  let compareLeft = left.m;
  let compareRight = right.m;
  let commonFactorNote: Localized | null = null;
  if (!ratEq(left.scaleSq, right.scaleSq)) {
    const ratio = rationalSqrt(ratDiv(left.scaleSq, right.scaleSq));
    if (ratio === null) {
      throw new QutritProofError(
        "unsupported",
        "Cannot compare matrices with incompatible radical scaling factors.",
        "No se pueden comparar matrices con factores de escala radicales incompatibles.",
      );
    }
    compareLeft = scaleQWMatRational(left.m, ratio);
    commonFactorNote = bi(
      `Left side scaled by ${ratToPlainString(ratio)} to match the right-side factor.`,
      `El lado izquierdo se escaló por ${ratToPlainString(ratio)} para igualar el factor del lado derecho.`,
    );
  }
  let badRow = -1;
  let badCol = -1;
  for (let i = 0; i < n && badRow === -1; i++) {
    for (let j = 0; j < cols; j++) {
      if (!qwEq(compareLeft[i][j], compareRight[i][j])) {
        badRow = i;
        badCol = j;
        break;
      }
    }
  }
  const method = bi(
    "Exact matrix arithmetic in Q(ω) (ω² + ω + 1 = 0)",
    "Aritmética matricial exacta en Q(ω) (ω² + ω + 1 = 0)",
  );
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        `Matrix identity over Q(ω): ${statement}.`,
        `Identidad matricial sobre Q(ω): ${statement}.`,
      ),
    },
    {
      title: bi("Evaluate left side", "Evaluar lado izquierdo"),
      detail: bi(`Left side: ${scaledMatrixPlain(left)}.`, `Lado izquierdo: ${scaledMatrixPlain(left)}.`),
      latex: matrixLatexQW(compareLeft),
    },
    {
      title: bi("Evaluate right side", "Evaluar lado derecho"),
      detail: bi(`Right side: ${scaledMatrixPlain(right)}.`, `Lado derecho: ${scaledMatrixPlain(right)}.`),
      latex: matrixLatexQW(compareRight),
    },
  ];
  if (commonFactorNote) {
    steps.push({
      title: bi("Scale factor", "Factor de escala"),
      detail: commonFactorNote,
    });
  }
  if (badRow === -1) {
    steps.push({
      title: bi("Compare entries", "Comparar entradas"),
      detail: bi(
        `All ${n}×${cols} entries match exactly in Q(ω).`,
        `Las ${n}×${cols} entradas coinciden exactamente en Q(ω).`,
      ),
    });
    const result = bi(
      `Proved: ${statement} holds entrywise (exact arithmetic in Q(ω)).`,
      `Demostrado: ${statement} se cumple entrada por entrada (aritmética exacta en Q(ω)).`,
    );
    steps.push({ title: bi("Conclusion", "Conclusión"), detail: result });
    return proofSuccess(
      query,
      bi(
        `Interpreted as: matrix identity ${statement}.`,
        `Interpretado como: identidad matricial ${statement}.`,
      ),
      result,
      steps,
      { verdict: "proved", method },
      { copyText: result.en },
    );
  }
  const ce = bi(
    `Counterexample entry (row ${badRow + 1}, column ${badCol + 1}): left = ${qwPlain(compareLeft[badRow][badCol])}, right = ${qwPlain(compareRight[badRow][badCol])}.`,
    `Entrada contraejemplo (fila ${badRow + 1}, columna ${badCol + 1}): izquierda = ${qwPlain(compareLeft[badRow][badCol])}, derecha = ${qwPlain(compareRight[badRow][badCol])}.`,
  );
  const result = bi(
    `False: ${statement} fails at entry (${badRow + 1}, ${badCol + 1}): left = ${qwPlain(compareLeft[badRow][badCol])}, right = ${qwPlain(compareRight[badRow][badCol])}.`,
    `Falso: ${statement} falla en la entrada (${badRow + 1}, ${badCol + 1}): izquierda = ${qwPlain(compareLeft[badRow][badCol])}, derecha = ${qwPlain(compareRight[badRow][badCol])}.`,
  );
  steps.push({ title: bi("Counterexample entry", "Entrada contraejemplo"), detail: ce });
  steps.push({ title: bi("Conclusion", "Conclusión"), detail: result });
  return proofSuccess(
    query,
    bi(
      `Interpreted as: matrix identity ${statement}.`,
      `Interpretado como: identidad matricial ${statement}.`,
    ),
    result,
    steps,
    { verdict: "false", method, counterexample: ce },
    { copyText: result.en },
  );
}

const NAMED_KETS: Record<string, { scaleSq: Rational; entries: QW[] }> = {
  "0": { scaleSq: r1, entries: [QW_ONE, QW_ZERO, QW_ZERO] },
  "1": { scaleSq: r1, entries: [QW_ZERO, QW_ONE, QW_ZERO] },
  "2": { scaleSq: r1, entries: [QW_ZERO, QW_ZERO, QW_ONE] },
  "+": { scaleSq: rat(1n, 3n), entries: [QW_ONE, QW_ONE, QW_ONE] },
  w: { scaleSq: rat(1n, 3n), entries: [QW_ONE, QW_W, QW_W2] },
  "ω": { scaleSq: rat(1n, 3n), entries: [QW_ONE, QW_W, QW_W2] },
  w2: { scaleSq: rat(1n, 3n), entries: [QW_ONE, QW_W2, QW_W] },
  "ω2": { scaleSq: rat(1n, 3n), entries: [QW_ONE, QW_W2, QW_W] },
  "ω²": { scaleSq: rat(1n, 3n), entries: [QW_ONE, QW_W2, QW_W] },
  "0+1": { scaleSq: rat(1n, 2n), entries: [QW_ONE, QW_ONE, QW_ZERO] },
};

type StateRep =
  | {
      readonly kind: "exact";
      readonly scaleSq: Rational;
      readonly entries: QW[];
      readonly norm2: Rational;
      readonly label: string;
    }
  | {
      readonly kind: "numeric";
      readonly entries: Complex[];
      readonly norm2: number;
      readonly label: string;
    };

function exactNorm2(scaleSq: Rational, entries: readonly QW[]): Rational {
  let sum = RAT_ZERO;
  for (const entry of entries) sum = ratAdd(sum, qwNorm(entry));
  return ratMul(scaleSq, sum);
}

function numericNorm2(entries: readonly Complex[]): number {
  let sum = 0;
  for (const entry of entries) sum += cAbs2(entry);
  return sum;
}

interface FoundState {
  readonly rep: StateRep;
  readonly label: string;
  readonly start: number;
  readonly end: number;
}

function findTupleState(text: string): FoundState | null {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "(") continue;
    const group = extractParenGroup(text, i);
    if (!group) continue;
    const parts = splitTopLevel(group.inner, ",");
    if (!parts || parts.length !== 3) continue;
    const cells = parts.map((part) => {
      try {
        return { exact: true as const, value: parseQW(part) };
      } catch {
        try {
          return { exact: false as const, value: parseComplexNumeric(part) };
        } catch {
          return null;
        }
      }
    });
    if (cells.some((cell) => cell === null)) continue;
    const label = `(${parts.join(", ")})`;
    if (cells.every((cell) => cell && cell.exact)) {
      const entries = cells.map((cell) =>
        cell && cell.exact ? cell.value : QW_ZERO,
      );
      return {
        rep: {
          kind: "exact",
          scaleSq: r1,
          entries,
          norm2: exactNorm2(r1, entries),
          label,
        },
        label,
        start: i,
        end: group.end,
      };
    }
    const entries = cells.map((cell) =>
      cell === null
        ? c(0)
        : cell.exact
          ? qwToComplex(cell.value)
          : cell.value,
    );
    return {
      rep: {
        kind: "numeric",
        entries,
        norm2: numericNorm2(entries),
        label,
      },
      label,
      start: i,
      end: group.end,
    };
  }
  return null;
}

function findKetState(text: string): FoundState | null {
  const match = /\|([^|<>⟩]+)[>⟩]/.exec(text);
  if (!match) return null;
  const key = match[1].replace(/\s+/g, "");
  const spec = NAMED_KETS[key];
  if (!spec) return null;
  const label = `|${key}⟩`;
  const entries = [...spec.entries];
  return {
    rep: {
      kind: "exact",
      scaleSq: spec.scaleSq,
      entries,
      norm2: exactNorm2(spec.scaleSq, entries),
      label,
    },
    label,
    start: match.index,
    end: match.index + match[0].length,
  };
}

function parseRationalToken(text: string): Rational | null {
  const trimmed = text.trim();
  const frac = /^(-?\d+)\s*\/\s*(\d+)$/.exec(trimmed);
  if (frac) {
    const d = BigInt(frac[2]);
    if (d === 0n) return null;
    return rat(BigInt(frac[1]), d);
  }
  if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
    try {
      return ratFromDecimalString(trimmed);
    } catch {
      return null;
    }
  }
  return null;
}

function rationalApprox(r: Rational): number {
  return Number(r.n) / Number(r.d);
}

function cleanStatePrefix(pre: string): string {
  let s = pre.trim();
  for (let i = 0; i < 5; i++) {
    const before = s;
    s = s
      .replace(/^(?:the|el|la|los|las)\s+/i, "")
      .replace(/^(?:state|estado|vector)\s+/i, "")
      .replace(
        /^(?:normalize[d]?|normalizing|normalizando|normalizar|normaliza|normalization|normalizaci[oó]n)(?:\s+(?:of|de))?(?:\s+|$)/i,
        "",
      )
      .trim();
    if (s === before) break;
  }
  return s.trim();
}

const ALLOWED_SUFFIX_WORDS = new Set([
  "is",
  "are",
  "es",
  "son",
  "está",
  "esta",
  "están",
  "estan",
  "normalized",
  "normalizado",
  "normalizada",
  "normalizados",
  "normalizadas",
  "has",
  "have",
  "with",
  "tiene",
  "tienen",
  "con",
  "norm",
  "norma",
  "unit",
  "unitaria",
  "unitario",
  "unitarias",
  "unitarios",
  "unitary",
  "state",
  "estado",
  "vector",
  "of",
  "de",
  "a",
  "an",
  "un",
  "una",
  "el",
  "la",
  "the",
  "normalize",
  "normalizing",
  "normalizando",
  "normalizar",
  "normaliza",
  "normalization",
  "normalización",
  "normalizacion",
  "squared",
  "al",
  "cuadrado",
  "cuadrada",
  "value",
  "valor",
]);

function validateStateSuffix(suffix: string): void {
  const words = suffix.toLowerCase().match(/[a-záéíóúñ_]+/gi) ?? [];
  for (const word of words) {
    if (!ALLOWED_SUFFIX_WORDS.has(word)) {
      throw new QutritProofError(
        "unsupported",
        `Unrecognized text after the qutrit state: "${word}".`,
        `Texto no reconocido después del estado qutrit: "${word}".`,
      );
    }
  }
}

function validateStatePrefix(prefix: string): GateRef[] {
  const refs = findGateRefs(prefix).sort((a, b) => a.start - b.start);
  let cursor = 0;
  let leftover = "";
  for (const ref of refs) {
    if (ref.start < cursor) continue;
    leftover += prefix.slice(cursor, ref.start);
    cursor = ref.end;
  }
  leftover += prefix.slice(cursor);
  const cleaned = leftover
    .replace(/\b(?:dagger|adjoint)\b/gi, "")
    .replace(/[\s()*·]/g, "");
  if (cleaned.length > 0) {
    throw new QutritProofError(
      "unsupported",
      `Unrecognized text before the qutrit state: "${leftover.trim()}".`,
      `Texto no reconocido antes del estado qutrit: "${leftover.trim()}".`,
    );
  }
  return refs;
}

function applyGateToExactState(
  rep: Extract<StateRep, { kind: "exact" }>,
  gate: ScaledMatrix,
): Extract<StateRep, { kind: "exact" }> {
  if (rep.entries.length !== gate.m[0]?.length) {
    throw new QutritProofError(
      "domain",
      "Gate and state dimensions do not match.",
      "Las dimensiones de la compuerta y el estado no coinciden.",
    );
  }
  const entries: QW[] = [];
  for (let i = 0; i < gate.m.length; i++) {
    let acc = QW_ZERO;
    for (let k = 0; k < gate.m[i].length; k++) {
      acc = qwAdd(acc, qwMul(gate.m[i][k], rep.entries[k]));
    }
    entries.push(acc);
  }
  const scaleSq = ratMul(rep.scaleSq, gate.scaleSq);
  return {
    kind: "exact",
    scaleSq,
    entries,
    norm2: exactNorm2(scaleSq, entries),
    label: rep.label,
  };
}

function applyGateRefs(rep: StateRep, refs: readonly GateRef[]): StateRep {
  if (refs.length === 0) return rep;
  if (rep.kind !== "exact") {
    throw new QutritProofError(
      "unsupported",
      "Gate prefixes are only supported for exact qutrit states.",
      "Los prefijos de compuerta solo se admiten para estados qutrit exactos.",
    );
  }
  let current = rep;
  for (let i = refs.length - 1; i >= 0; i--) {
    const target = targetFromRef(refs[i]);
    if (!target.exact) {
      throw new QutritProofError(
        "unsupported",
        `Parametric gate ${refs[i].base} is not supported in state norms.`,
        `La compuerta paramétrica ${refs[i].base} no se admite en normas de estado.`,
      );
    }
    current = applyGateToExactState(current, target.exact);
  }
  return current;
}

const CLAIMED_NORM_RE =
  /\b(?:norm|norma)\b\s*(?:=|is|es|of|de)?\s*(-?(?:\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*\d+)?)/i;

function solveStateNorm(statement: string, raw: string): CalcResult | null {
  const ket = findKetState(statement);
  const tuple = ket ? null : findTupleState(statement);
  const state = ket ?? tuple;
  if (!state) return null;

  const normAction =
    /\b(?:normali[sz]e|normalizar|normaliza|normalizing|normalizando|normalization|normalizaci[oó]n)\b/i.test(
      statement,
    );
  const normalizedWord =
    /\b(?:normalized|normalizado|normalizada|normalizados|normalizadas|unit\s+norm|norma\s+unitaria|unitary\s+norm|unit\s+state|unit\s+vector|estado\s+unitario|vector\s+unitario)\b/i.test(
      statement,
    );
  const hasNormWord = /\b(?:norm|norma)\b/i.test(statement);
  const claimedMatch = CLAIMED_NORM_RE.exec(statement);
  const claimedNorm = claimedMatch ? parseRationalToken(claimedMatch[1]) : null;
  if (!normAction && !normalizedWord && !hasNormWord) return null;

  validateStateSuffix(statement.slice(state.end));
  if (hasNormWord && !normalizedWord && !normAction && claimedNorm === null) {
    throw new QutritProofError(
      "unsupported",
      "Could not read the claimed norm value.",
      "No se pudo leer el valor de norma indicado.",
    );
  }

  const query = queryOf(statement, raw);
  let rep = state.rep;
  let label = state.label;
  const prefix = cleanStatePrefix(statement.slice(0, state.start));
  if (prefix.length > 0) {
    const refs = validateStatePrefix(prefix);
    if (refs.length === 0) {
      throw new QutritProofError(
        "unsupported",
        `Unrecognized text before the qutrit state: "${prefix}".`,
        `Texto no reconocido antes del estado qutrit: "${prefix}".`,
      );
    }
    rep = applyGateRefs(rep, refs);
    label = `${prefix.replace(/\s+/g, "")}${label}`;
    rep = { ...rep, label };
  }

  const methodExact = bi("Exact arithmetic in Q(ω)", "Aritmética exacta en Q(ω)");
  const methodNumeric = bi(
    `Numeric check (tolerance ${NUM_TOL})`,
    `Comprobación numérica (tolerancia ${NUM_TOL})`,
  );
  const method = rep.kind === "exact" ? methodExact : methodNumeric;

  if (normAction) {
    if (claimedNorm !== null && !ratEq(claimedNorm, RAT_ONE)) {
      const claimText = claimedMatch?.[1]?.trim() ?? ratToPlainString(claimedNorm);
      const ce = bi(
        `The normalized state has norm 1, not ${claimText}.`,
        `El estado normalizado tiene norma 1, no ${claimText}.`,
      );
      const result = bi(
        `False: normalizing ${label} yields unit norm, not ${claimText}.`,
        `Falso: normalizar ${label} produce norma unitaria, no ${claimText}.`,
      );
      return proofSuccess(
        query,
        bi(`Interpreted as: normalization of state ${label}.`, `Interpretado como: normalización del estado ${label}.`),
        result,
        [
          {
            title: bi("Normalized state", "Estado normalizado"),
            detail: bi(
              `Dividing a nonzero vector by its norm makes |v|² = 1.`,
              `Dividir un vector no nulo por su norma hace |v|² = 1.`,
            ),
            latex: `\\|v\\|^2 = 1`,
          },
          { title: bi("Counterexample", "Contraejemplo"), detail: ce },
        ],
        { verdict: "false", method, counterexample: ce },
        { copyText: result.en },
      );
    }
    if (rep.kind === "exact") {
      const norm2 = rep.norm2;
      if (ratCmp(norm2, RAT_ZERO) <= 0) {
        return calcError(
          query,
          "domain",
          bi("Cannot normalize the zero vector.", "No se puede normalizar el vector cero."),
        );
      }
      const normText = ratToPlainString(norm2);
      const result = bi(
        `Proved: the normalized state of ${label} has unit norm (squared norm ${normText}/${normText} = 1).`,
        `Demostrado: el estado normalizado de ${label} tiene norma unitaria (norma al cuadrado ${normText}/${normText} = 1).`,
      );
      const steps: CalcStep[] = [
        {
          title: bi("Interpretation", "Interpretación"),
          detail: bi(
            `Normalization of state ${label}: scale so the squared norm is 1.`,
            `Normalización del estado ${label}: escalar para que la norma al cuadrado sea 1.`,
          ),
        },
        {
          title: bi("Squared norm", "Norma al cuadrado"),
          detail: bi(
            `Compute |v|² = ${normText} (exact in Q(ω)).`,
            `Calcular |v|² = ${normText} (exacto en Q(ω)).`,
          ),
          latex: `\\|v\\|^2 = ${ratToLatex(norm2)}`,
        },
        {
          title: bi("Scale to unit norm", "Escalar a norma unitaria"),
          detail: bi(
            `Multiply by 1/√${normText}; the squared norm becomes ${normText}/${normText} = 1.`,
            `Multiplicar por 1/√${normText}; la norma al cuadrado queda ${normText}/${normText} = 1.`,
          ),
          latex: `\\left\\|\\frac{v}{\\|v\\|}\\right\\|^2 = \\frac{${ratToLatex(norm2)}}{${ratToLatex(norm2)}} = 1`,
        },
        { title: bi("Conclusion", "Conclusión"), detail: result },
      ];
      return proofSuccess(
        query,
        bi(`Interpreted as: normalization of state ${label}.`, `Interpretado como: normalización del estado ${label}.`),
        result,
        steps,
        { verdict: "proved", method: methodExact },
        { copyText: result.en },
      );
    }
    const norm2 = rep.norm2;
    if (norm2 <= 1e-12) {
      return calcError(
        query,
        "domain",
        bi("Cannot normalize the zero vector.", "No se puede normalizar el vector cero."),
      );
    }
    const normText = fmtRealNum(norm2);
    const result = bi(
      `Proved: the normalized state of ${label} has unit norm (numeric, tolerance ${NUM_TOL}).`,
      `Demostrado: el estado normalizado de ${label} tiene norma unitaria (numérico, tolerancia ${NUM_TOL}).`,
    );
    const steps: CalcStep[] = [
      {
        title: bi("Interpretation", "Interpretación"),
        detail: bi(
          `Normalization of state ${label}: scale so the squared norm is 1.`,
          `Normalización del estado ${label}: escala para que la norma al cuadrado sea 1.`,
        ),
      },
      {
        title: bi("Squared norm", "Norma al cuadrado"),
        detail: bi(`|v|² ≈ ${normText}.`, `|v|² ≈ ${normText}.`),
        latex: `\\|v\\|^2 \\approx ${normText}`,
      },
      {
        title: bi("Scale to unit norm", "Escalar a norma unitaria"),
        detail: bi(
          `Multiply by 1/√${normText}; the normalized squared norm is 1 within tolerance ${NUM_TOL}.`,
          `Multiplicar por 1/√${normText}; la norma al cuadrado normalizada es 1 dentro de la tolerancia ${NUM_TOL}.`,
        ),
      },
      { title: bi("Conclusion", "Conclusión"), detail: result },
    ];
    return proofSuccess(
      query,
      bi(`Interpreted as: normalization of state ${label}.`, `Interpretado como: normalización del estado ${label}.`),
      result,
      steps,
      { verdict: "proved", method: methodNumeric },
      { copyText: result.en },
    );
  }

  if (rep.kind === "exact") {
    const norm2 = rep.norm2;
    const normText = ratToPlainString(norm2);
    const target = claimedNorm ? ratMul(claimedNorm, claimedNorm) : RAT_ONE;
    const targetText = ratToPlainString(target);
    const claimText = claimedMatch?.[1]?.trim() ?? null;
    const negativeClaim = claimedNorm !== null && ratCmp(claimedNorm, RAT_ZERO) < 0;
    const holds = !negativeClaim && ratEq(norm2, target);
    const conditionEn = claimText
      ? `state ${label} has norm ${claimText}`
      : `state ${label} is normalized`;
    const conditionEs = claimText
      ? `el estado ${label} tiene norma ${claimText}`
      : `el estado ${label} está normalizado`;
    const steps: CalcStep[] = [
      {
        title: bi("Interpretation", "Interpretación"),
        detail: bi(
          claimText
            ? `Check whether ${conditionEn}.`
            : `Check whether state ${label} has unit norm.`,
          claimText
            ? `Comprobar si ${conditionEs}.`
            : `Comprobar si el estado ${label} tiene norma unitaria.`,
        ),
      },
      {
        title: bi("Squared norm", "Norma al cuadrado"),
        detail: bi(
          `Compute |v|² = ${normText} exactly in Q(ω).`,
          `Calcular |v|² = ${normText} exactamente en Q(ω).`,
        ),
        latex: `\\|v\\|^2 = ${ratToLatex(norm2)}`,
      },
    ];
    if (holds) {
      const result = bi(
        claimText
          ? `Proved: ${conditionEn} (|v|² = ${normText} = ${targetText}).`
          : `Proved: state ${label} is normalized (|v|² = 1).`,
        claimText
          ? `Demostrado: ${conditionEs} (|v|² = ${normText} = ${targetText}).`
          : `Demostrado: el estado ${label} está normalizado (|v|² = 1).`,
      );
      steps.push({
        title: bi("Conclusion", "Conclusión"),
        detail: result,
        latex: claimText ? `\\|v\\|^2 = ${ratToLatex(target)}` : `\\|v\\|^2 = 1`,
      });
      return proofSuccess(
        query,
        bi(
          claimText
            ? `Interpreted as: norm claim for state ${label}.`
            : `Interpreted as: normalization of state ${label}.`,
          claimText
            ? `Interpretado como: afirmación de norma para el estado ${label}.`
            : `Interpretado como: normalización del estado ${label}.`,
        ),
        result,
        steps,
        { verdict: "proved", method: methodExact },
        { copyText: result.en },
      );
    }
    const ce = bi(
      claimText
        ? `Counterexample: |v|² = ${normText}, so |v| ≠ ${claimText} for state ${label} (expected squared norm ${targetText}).`
        : `Counterexample: |v|² = ${normText} ≠ 1 for state ${label}.`,
      claimText
        ? `Contraejemplo: |v|² = ${normText}, así que |v| ≠ ${claimText} para el estado ${label} (norma al cuadrado esperada ${targetText}).`
        : `Contraejemplo: |v|² = ${normText} ≠ 1 para el estado ${label}.`,
    );
    const result = bi(
      claimText
        ? `False: ${conditionEn} is not true (|v|² = ${normText}).`
        : `False: state ${label} is not normalized (|v|² = ${normText} ≠ 1).`,
      claimText
        ? `Falso: ${conditionEs} no es cierto (|v|² = ${normText}).`
        : `Falso: el estado ${label} no está normalizado (|v|² = ${normText} ≠ 1).`,
    );
    steps.push({ title: bi("Counterexample", "Contraejemplo"), detail: ce });
    return proofSuccess(
      query,
      bi(
        claimText
          ? `Interpreted as: norm claim for state ${label}.`
          : `Interpreted as: normalization of state ${label}.`,
        claimText
          ? `Interpretado como: afirmación de norma para el estado ${label}.`
          : `Interpretado como: normalización del estado ${label}.`,
      ),
      result,
      steps,
      { verdict: "false", method: methodExact, counterexample: ce },
      { copyText: result.en },
    );
  }

  const norm2 = rep.norm2;
  const normText = fmtRealNum(norm2);
  const targetNum = claimedNorm
    ? rationalApprox(ratMul(claimedNorm, claimedNorm))
    : 1;
  const claimText = claimedMatch?.[1]?.trim() ?? null;
  const negativeClaim = claimedNorm !== null && ratCmp(claimedNorm, RAT_ZERO) < 0;
  const holds = !negativeClaim && Math.abs(norm2 - targetNum) <= NUM_TOL;
  const conditionEn = claimText
    ? `state ${label} has norm ${claimText}`
    : `state ${label} is normalized`;
  const conditionEs = claimText
    ? `el estado ${label} tiene norma ${claimText}`
    : `el estado ${label} está normalizado`;
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        claimText
          ? `Check whether ${conditionEn}.`
          : `Check whether state ${label} has unit norm.`,
        claimText
          ? `Comprobar si ${conditionEs}.`
          : `Comprobar si el estado ${label} tiene norma unitaria.`,
      ),
    },
    {
      title: bi("Squared norm", "Norma al cuadrado"),
      detail: bi(
        `|v|² ≈ ${normText}.`,
        `|v|² ≈ ${normText}.`,
      ),
      latex: `\\|v\\|^2 \\approx ${normText}`,
    },
  ];
  if (holds) {
    const result = bi(
      claimText
        ? `Proved: ${conditionEn} (|v|² ≈ ${normText} within tolerance ${NUM_TOL}).`
        : `Proved: state ${label} is normalized (|v|² ≈ 1 within tolerance ${NUM_TOL}).`,
      claimText
        ? `Demostrado: ${conditionEs} (|v|² ≈ ${normText} dentro de la tolerancia ${NUM_TOL}).`
        : `Demostrado: el estado ${label} está normalizado (|v|² ≈ 1 dentro de la tolerancia ${NUM_TOL}).`,
    );
    steps.push({ title: bi("Conclusion", "Conclusión"), detail: result });
    return proofSuccess(
      query,
      bi(
        claimText
          ? `Interpreted as: norm claim for state ${label}.`
          : `Interpreted as: normalization of state ${label}.`,
        claimText
          ? `Interpretado como: afirmación de norma para el estado ${label}.`
          : `Interpretado como: normalización del estado ${label}.`,
      ),
      result,
      steps,
      { verdict: "proved", method: methodNumeric },
      { copyText: result.en },
    );
  }
  const ce = bi(
    claimText
      ? `Counterexample: |v|² ≈ ${normText}, so |v| ≠ ${claimText} for state ${label} (tolerance ${NUM_TOL}).`
      : `Counterexample: |v|² ≈ ${normText} ≠ 1 for state ${label} (tolerance ${NUM_TOL}).`,
    claimText
      ? `Contraejemplo: |v|² ≈ ${normText}, así que |v| ≠ ${claimText} para el estado ${label} (tolerancia ${NUM_TOL}).`
      : `Contraejemplo: |v|² ≈ ${normText} ≠ 1 para el estado ${label} (tolerancia ${NUM_TOL}).`,
  );
  const result = bi(
    claimText
      ? `False: ${conditionEn} is not true (|v|² ≈ ${normText}).`
      : `False: state ${label} is not normalized (|v|² ≈ ${normText} ≠ 1).`,
    claimText
      ? `Falso: ${conditionEs} no es cierto (|v|² ≈ ${normText}).`
      : `Falso: el estado ${label} no está normalizado (|v|² ≈ ${normText} ≠ 1).`,
  );
  steps.push({ title: bi("Counterexample", "Contraejemplo"), detail: ce });
  return proofSuccess(
    query,
    bi(
      claimText
        ? `Interpreted as: norm claim for state ${label}.`
        : `Interpreted as: normalization of state ${label}.`,
      claimText
        ? `Interpretado como: afirmación de norma para el estado ${label}.`
        : `Interpretado como: normalización del estado ${label}.`,
    ),
    result,
    steps,
    { verdict: "false", method: methodNumeric, counterexample: ce },
    { copyText: result.en },
  );
}

function extractQutritNegation(statement: string): { inner: string; negated: boolean } {
  let s = statement;
  let negated = false;
  s = s.replace(
    /^\s*(?:it\s+is\s+not\s+true\s+that|no\s+es\s+cierto\s+que)\s+/i,
    () => {
      negated = !negated;
      return "";
    },
  );
  const notEqualMatches = s.match(/≠|!=/g);
  if (notEqualMatches) {
    if (notEqualMatches.length % 2 === 1) negated = !negated;
    s = s.replace(/≠|!=/g, "=");
  }
  s = s.replace(/\b(?:is|es)\s+not\s+true\b/gi, () => {
    negated = !negated;
    return "";
  });
  s = s.replace(/\b(?:is|are|isn't|aren't)\s+not\b|\b(?:isn't|aren't)\b/gi, (m) => {
    negated = !negated;
    const lower = m.toLowerCase();
    if (lower.startsWith("is") || lower.startsWith("isn")) return "is";
    return "are";
  });
  s = s.replace(/\bno\s+(?:es|son)\b/gi, (m) => {
    negated = !negated;
    return m.toLowerCase().includes("son") ? "son" : "es";
  });
  s = s.replace(/\bno\s+(?:está|esta)\b/gi, () => {
    negated = !negated;
    return "está";
  });
  s = s.replace(
    /\b(?:not|no)\s+(?=unitary|unitari|normaliz|normali|norm\b|norma\b|unit\b)/gi,
    () => {
      negated = !negated;
      return "";
    },
  );
  return { inner: s.replace(/\s+/g, " ").trim(), negated };
}

function invertProofResult(
  inner: CalcSuccess,
  raw: string,
  original: string,
): CalcSuccess {
  const proof = inner.proof;
  if (!proof) return inner;
  if (proof.verdict === "unproved") {
    return {
      ...inner,
      query: queryOf(original, raw),
      proof: { ...proof, verdict: "unproved" },
    };
  }
  const stripPrefix = (text: string, prefix: string): string => {
    const trimmed = text.trim();
    return trimmed.toLowerCase().startsWith(prefix.toLowerCase())
      ? trimmed.slice(prefix.length).trim()
      : trimmed;
  };
  if (proof.verdict === "proved") {
    const factEn = stripPrefix(inner.result.en, "Proved:");
    const factEs = stripPrefix(inner.result.es, "Demostrado:");
    const ce = bi(
      `Negation fails: ${factEn}`,
      `La negación falla: ${factEs}`,
    );
    const result = bi(
      `False: the negated statement does not hold; ${factEn}`,
      `Falso: la afirmación negada no se cumple; ${factEs}`,
    );
    return {
      ...inner,
      query: queryOf(original, raw),
      interpretation: bi(
        `Negated statement: ${inner.interpretation.en}`,
        `Afirmación negada: ${inner.interpretation.es}`,
      ),
      result,
      steps: capSteps([
        ...inner.steps,
        { title: bi("Negation", "Negación"), detail: result },
      ]),
      proof: { verdict: "false", method: proof.method, counterexample: ce },
      copyText: result.en,
    };
  }
  const evidenceEn =
    proof.counterexample?.en ?? stripPrefix(inner.result.en, "False:");
  const evidenceEs =
    proof.counterexample?.es ?? stripPrefix(inner.result.es, "Falso:");
  const result = bi(
    `Proved: the negated statement holds; ${evidenceEn}`,
    `Demostrado: la afirmación negada se cumple; ${evidenceEs}`,
  );
  return {
    ...inner,
    query: queryOf(original, raw),
    interpretation: bi(
      `Negated statement: ${inner.interpretation.en}`,
      `Afirmación negada: ${inner.interpretation.es}`,
    ),
    result,
    steps: capSteps([
      ...inner.steps,
      { title: bi("Negation", "Negación"), detail: result },
    ]),
    proof: { verdict: "proved", method: proof.method },
    copyText: result.en,
  };
}

function solveQutritPositive(statement: string, raw: string): CalcResult | null {
  const unitary = solveUnitarity(statement, raw);
  if (unitary) return unitary;
  const stateNorm = solveStateNorm(statement, raw);
  if (stateNorm) return stateNorm;
  return solveMatrixEquation(statement, raw);
}

export function solveProofQutrit(statement: string, raw: string): CalcResult | null {
  try {
    if (typeof statement !== "string") return null;
    const s = statement.trim();
    if (!s) return null;
    if (s.length > CALC_LIMITS.maxInputChars) return null;

    const parts = splitProofConjunction(s);
    if (parts) {
      const results = parts.map((part) => solveProofQutrit(part, raw));
      if (results.some((result) => result === null)) return null;
      return combineProofConjunction(queryOf(s, raw), parts, results as CalcResult[]);
    }
    const negation = extractQutritNegation(s);
    if (negation.negated) {
      const inner = solveQutritPositive(negation.inner, raw);
      if (!inner) return null;
      if (inner.ok && inner.proof) return invertProofResult(inner, raw, s);
      return inner;
    }
    return solveQutritPositive(s, raw);
  } catch (err) {
    const query =
      typeof raw === "string" && raw.trim().length > 0
        ? raw
        : typeof statement === "string"
          ? statement
          : "";
    if (err instanceof QutritProofError) {
      return calcError(query, err.code, err.localized);
    }
    return calcError(
      query,
      "syntax",
      bi("Invalid qutrit proof statement.", "Declaración de demostración qutrit no válida."),
    );
  }
}
