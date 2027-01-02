import { CALC_LIMITS, type CalcOptions, type CalcPod, type CalcResult, type CalcStep, type CalcTable, type Localized } from "./types";
import {
  isZero,
  rat,
  ratAbs,
  ratAdd,
  ratCmp,
  ratDiv,
  ratEq,
  ratFromDecimalString,
  ratMul,
  ratNeg,
  ratSub,
  ratToPlainString,
  type Rational,
} from "./rational";
import { parseSym, type Sym } from "./sym";
import { buildImplicitConicPlot } from "./plot";

type Coeffs = {
  readonly A: Rational;
  readonly B: Rational;
  readonly C: Rational;
  readonly D: Rational;
  readonly E: Rational;
  readonly F: Rational;
};

type Poly = readonly [Rational, Rational, Rational, Rational, Rational, Rational];

const ZERO = rat(0n);
const ONE = rat(1n);
const TWO = rat(2n);
const FOUR = rat(4n);
const ZERO_POLY: Poly = [ZERO, ZERO, ZERO, ZERO, ZERO, ZERO];

const DEG: readonly (readonly [number, number])[] = [[2, 0], [1, 1], [0, 2], [1, 0], [0, 1], [0, 0]];

function idxOf(di: number, dj: number): number {
  for (let i = 0; i < DEG.length; i++) {
    if (DEG[i][0] === di && DEG[i][1] === dj) return i;
  }
  return -1;
}

function polyFromCoeffs(c: Coeffs): Poly {
  return [c.A, c.B, c.C, c.D, c.E, c.F];
}

function polyAdd(p: Poly, q: Poly): Poly {
  return [
    ratAdd(p[0], q[0]),
    ratAdd(p[1], q[1]),
    ratAdd(p[2], q[2]),
    ratAdd(p[3], q[3]),
    ratAdd(p[4], q[4]),
    ratAdd(p[5], q[5]),
  ];
}

function polySub(p: Poly, q: Poly): Poly {
  return [
    ratSub(p[0], q[0]),
    ratSub(p[1], q[1]),
    ratSub(p[2], q[2]),
    ratSub(p[3], q[3]),
    ratSub(p[4], q[4]),
    ratSub(p[5], q[5]),
  ];
}

function polyScale(p: Poly, s: Rational): Poly {
  return [
    ratMul(p[0], s),
    ratMul(p[1], s),
    ratMul(p[2], s),
    ratMul(p[3], s),
    ratMul(p[4], s),
    ratMul(p[5], s),
  ];
}

function polyMul(p: Poly, q: Poly): Poly | null {
  const out: Rational[] = [ZERO, ZERO, ZERO, ZERO, ZERO, ZERO];
  for (let i = 0; i < 6; i++) {
    if (isZero(p[i])) continue;
    for (let j = 0; j < 6; j++) {
      if (isZero(q[j])) continue;
      const di = DEG[i][0] + DEG[j][0];
      const dj = DEG[i][1] + DEG[j][1];
      if (di > 2 || dj > 2) return null;
      const k = idxOf(di, dj);
      out[k] = ratAdd(out[k], ratMul(p[i], q[j]));
    }
  }
  return [out[0], out[1], out[2], out[3], out[4], out[5]];
}

function polyPow(p: Poly, exp: bigint): Poly | null {
  if (exp === 0n) return [ZERO, ZERO, ZERO, ZERO, ZERO, ONE];
  if (exp === 1n) return p;
  if (exp === 2n) return polyMul(p, p);
  return null;
}

function polyFromSym(sym: Sym, depth: number): Poly | null {
  if (depth > CALC_LIMITS.maxDepth) return null;
  switch (sym.kind) {
    case "num":
      return [ZERO, ZERO, ZERO, ZERO, ZERO, sym.value];
    case "const":
      return null;
    case "var":
      if (sym.name === "x") return [ZERO, ZERO, ZERO, ONE, ZERO, ZERO];
      if (sym.name === "y") return [ZERO, ZERO, ZERO, ZERO, ONE, ZERO];
      return null;
    case "neg": {
      const inner = polyFromSym(sym.arg, depth + 1);
      return inner ? polyScale(inner, ratNeg(ONE)) : null;
    }
    case "add": {
      let acc: Poly = ZERO_POLY;
      for (const arg of sym.args) {
        const next = polyFromSym(arg, depth + 1);
        if (!next) return null;
        acc = polyAdd(acc, next);
      }
      return acc;
    }
    case "mul": {
      let acc: Poly = [ZERO, ZERO, ZERO, ZERO, ZERO, ONE];
      for (const arg of sym.args) {
        const next = polyFromSym(arg, depth + 1);
        if (!next) return null;
        const prod = polyMul(acc, next);
        if (!prod) return null;
        acc = prod;
      }
      return acc;
    }
    case "div": {
      const num = polyFromSym(sym.left, depth + 1);
      const den = polyFromSym(sym.right, depth + 1);
      if (!num || !den) return null;
      if (!isZero(den[0]) || !isZero(den[1]) || !isZero(den[2]) || !isZero(den[3]) || !isZero(den[4]) || isZero(den[5])) return null;
      return polyScale(num, ratDiv(ONE, den[5]));
    }
    case "pow": {
      const expSym = sym.exp;
      if (expSym.kind !== "num" || expSym.value.d !== 1n) return null;
      const base = polyFromSym(sym.base, depth + 1);
      return base ? polyPow(base, expSym.value.n) : null;
    }
    case "call":
      return null;
  }
}

function normalizeConicSide(side: string): string {
  return side.toLowerCase().replace(/[a-z]+/g, (id) => {
    if (id === "xy" || id === "yx") return "x*y";
    const xPow = /^x(\d)$/.exec(id);
    if (xPow) return `x^${xPow[1]}`;
    const yPow = /^y(\d)$/.exec(id);
    if (yPow) return `y^${yPow[1]}`;
    return id;
  });
}

function parseConicEquation(eq: string): Coeffs | null {
  const parts = eq.split("=");
  if (parts.length !== 2) return null;
  const left = parseSym(normalizeConicSide(parts[0].trim()));
  const right = parseSym(normalizeConicSide(parts[1].trim()));
  if (!left.ok || !right.ok) return null;
  const lp = polyFromSym(left.expr, 0);
  const rp = polyFromSym(right.expr, 0);
  if (!lp || !rp) return null;
  const d = polySub(lp, rp);
  return { A: d[0], B: d[1], C: d[2], D: d[3], E: d[4], F: d[5] };
}

function allZero(c: Coeffs): boolean {
  return isZero(c.A) && isZero(c.B) && isZero(c.C) && isZero(c.D) && isZero(c.E) && isZero(c.F);
}

function signR(r: Rational): number {
  return r.n < 0n ? -1 : r.n > 0n ? 1 : 0;
}

function numR(r: Rational): number {
  return Number(r.n) / Number(r.d);
}

function isqrt(n: bigint): bigint {
  if (n < 0n) return 0n;
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) >> 1n;
  for (let i = 0; i < 256 && y < x; i++) {
    x = y;
    y = (x + n / x) >> 1n;
  }
  return x;
}

function sqrtRatExact(r: Rational): Rational | null {
  if (r.n < 0n) return null;
  const sn = isqrt(r.n);
  const sd = isqrt(r.d);
  if (sn * sn === r.n && sd * sd === r.d) return rat(sn, sd);
  return null;
}

function fmtNum(x: number): string {
  if (!Number.isFinite(x)) return "0";
  const v = Math.abs(x) < 1e-9 ? 0 : x;
  return Number(v.toFixed(6)).toString();
}

interface Radical {
  readonly coef: Rational;
  readonly rad: bigint;
}

function extractSquareFactor(n: bigint): { square: bigint; rest: bigint } {
  let m = n;
  let square = 1n;
  let odd = 1n;
  const limit = 10000n;
  for (let p = 2n; p <= limit && p * p <= m; p += p === 2n ? 1n : 2n) {
    if (m % p !== 0n) continue;
    let count = 0;
    while (m % p === 0n) {
      m /= p;
      count++;
    }
    const half = count >> 1;
    if (half > 0) {
      let factor = 1n;
      for (let i = 0; i < half; i++) factor *= p;
      square *= factor;
    }
    if ((count & 1) === 1) odd *= p;
  }
  if (m > 1n) {
    const root = isqrt(m);
    if (root * root === m) {
      square *= root;
    } else {
      odd *= m;
    }
  }
  return { square, rest: odd };
}

function radicalSqrt(r: Rational): Radical | null {
  if (r.n < 0n) return null;
  if (isZero(r)) return { coef: ZERO, rad: 1n };
  const num = extractSquareFactor(r.n);
  const den = extractSquareFactor(r.d);
  return {
    coef: rat(num.square, den.square * den.rest),
    rad: num.rest * den.rest,
  };
}

function radicalAbsString(absCoef: Rational, rad: bigint): string {
  if (rad === 1n) return ratToPlainString(absCoef);
  const n = absCoef.n;
  const d = absCoef.d;
  const surd = `sqrt(${rad.toString()})`;
  if (n === 1n && d === 1n) return surd;
  if (d === 1n) return `${n.toString()}*${surd}`;
  if (n === 1n) return `${surd}/${d.toString()}`;
  return `${n.toString()}*${surd}/${d.toString()}`;
}

function radicalToString(e: Radical): string {
  const sign = signR(e.coef);
  if (sign === 0) return "0";
  const body = radicalAbsString(ratAbs(e.coef), e.rad);
  return sign < 0 ? `-${body}` : body;
}

function radicalNeg(e: Radical): Radical {
  if (isZero(e.coef)) return { coef: ZERO, rad: 1n };
  return { coef: ratNeg(e.coef), rad: e.rad };
}

function radicalScale(e: Radical, s: Rational): Radical {
  const coef = ratMul(e.coef, s);
  return isZero(coef) ? { coef: ZERO, rad: 1n } : { coef, rad: e.rad };
}

function radicalMul(a: Radical, b: Radical): Radical {
  if (isZero(a.coef) || isZero(b.coef)) return { coef: ZERO, rad: 1n };
  const ex = extractSquareFactor(a.rad * b.rad);
  return {
    coef: ratMul(ratMul(a.coef, b.coef), rat(ex.square, 1n)),
    rad: ex.rest,
  };
}

function radicalDiv(a: Radical, b: Radical): Radical | null {
  if (isZero(b.coef)) return null;
  if (isZero(a.coef)) return { coef: ZERO, rad: 1n };
  const ratio = radicalSqrt(rat(a.rad, b.rad));
  if (ratio === null) return null;
  const coef = ratMul(ratDiv(a.coef, b.coef), ratio.coef);
  return isZero(coef) ? { coef: ZERO, rad: 1n } : { coef, rad: ratio.rad };
}

function radicalAdd(a: Radical, b: Radical): Radical | null {
  if (isZero(a.coef)) return b;
  if (isZero(b.coef)) return a;
  if (a.rad === b.rad) {
    const coef = ratAdd(a.coef, b.coef);
    return isZero(coef) ? { coef: ZERO, rad: 1n } : { coef, rad: a.rad };
  }
  if (a.rad === 1n && b.rad === 1n) {
    const coef = ratAdd(a.coef, b.coef);
    return isZero(coef) ? { coef: ZERO, rad: 1n } : { coef, rad: 1n };
  }
  return null;
}

function fmtSqrtRat(r: Rational): string {
  const radical = radicalSqrt(r);
  if (radical !== null) return radicalToString(radical);
  return fmtNum(Math.sqrt(numR(r)));
}

function fmtSumRadical(center: Rational, term: Radical, sign: "+" | "-"): string {
  const signed = sign === "+" ? term : radicalNeg(term);
  if (signed.rad === 1n) return ratToPlainString(ratAdd(center, signed.coef));
  if (isZero(signed.coef)) return ratToPlainString(center);
  if (isZero(center)) return radicalToString(signed);
  const termSign = signR(signed.coef);
  const body = radicalAbsString(ratAbs(signed.coef), signed.rad);
  return termSign > 0
    ? `${ratToPlainString(center)} + ${body}`
    : `${ratToPlainString(center)} - ${body}`;
}

function fmtFociOnAxis(cRad: Radical, h: Rational, k: Rational, horizontal: boolean): string {
  if (horizontal) {
    const x1 = fmtSumRadical(h, cRad, "-");
    const x2 = fmtSumRadical(h, cRad, "+");
    const y = ratToPlainString(k);
    return `(${x1}, ${y}) and (${x2}, ${y})`;
  }
  const x = ratToPlainString(h);
  const y1 = fmtSumRadical(k, cRad, "-");
  const y2 = fmtSumRadical(k, cRad, "+");
  return `(${x}, ${y1}) and (${x}, ${y2})`;
}

function fmtFociOffsets(h: Rational, k: Rational, offsetX: Radical, offsetY: Radical): string {
  const x1 = fmtSumRadical(h, offsetX, "-");
  const y1 = fmtSumRadical(k, offsetY, "-");
  const x2 = fmtSumRadical(h, offsetX, "+");
  const y2 = fmtSumRadical(k, offsetY, "+");
  return `(${x1}, ${y1}) and (${x2}, ${y2})`;
}

function fmtLineSlopeRadical(m: Radical, h: Rational, k: Rational): string {
  if (m.rad === 1n) return fmtLineSlope(m.coef, h, k);
  const xPart = `${radicalToString(m)}x`;
  const mh = radicalScale(m, h);
  const bPart = fmtSumRadical(k, mh, "-");
  if (bPart === "0") return `y = ${xPart}`;
  if (bPart.startsWith("-")) return `y = ${xPart} - ${bPart.slice(1)}`;
  return `y = ${xPart} + ${bPart}`;
}

function fmtSqrtOfSq(a: Rational, b: Rational): string {
  if (isZero(a)) return "0";
  return fmtSqrtRat(ratDiv(a, b));
}

function fmtSigned(value: number): string {
  return value < 0 ? `- ${fmtNum(-value)}` : `+ ${fmtNum(value)}`;
}

function fmtShift(varName: string, h: Rational): string {
  if (isZero(h)) return varName;
  return `${varName} ${h.n > 0n ? "-" : "+"} ${ratToPlainString(ratAbs(h))}`;
}

function fmtShiftLatex(varName: string, h: Rational): string {
  if (isZero(h)) return varName;
  const sign = h.n > 0n ? " - " : " + ";
  const a = ratAbs(h);
  const val = a.d === 1n ? a.n.toString() : `\\frac{${a.n.toString()}}{${a.d.toString()}}`;
  return `(${varName}${sign}${val})`;
}

function parseNum(s: string): Rational | null {
  const t = s.trim();
  if (t.length === 0 || t.length > 40) return null;
  try {
    return ratFromDecimalString(t);
  } catch {
    return null;
  }
}

function parsePoint(s: string): { x: Rational; y: Rational } | null {
  const t = s.trim().replace(/^\(/, "").replace(/\)$/, "");
  const parts = t.split(",");
  if (parts.length !== 2) return null;
  const x = parseNum(parts[0]);
  const y = parseNum(parts[1]);
  if (!x || !y) return null;
  return { x, y };
}

function localizeTableCell(cell: string): Localized {
  const match = /^(.*?) \/ (.*?)( = .+)?$/.exec(cell);
  if (match) {
    const [, enBase, esBase, suffix = ""] = match;
    return { en: `${enBase}${suffix}`, es: `${esBase}${suffix}` };
  }
  return { en: cell, es: cell.replace(/\s+and\s+/g, " y ") };
}

function tableFrom(headers: readonly [Localized, Localized], rows: readonly (readonly string[])[]): CalcTable {
  return {
    headers,
    rows: rows.map((row) => [...row]),
    localizedRows: rows.map((row) => row.map(localizeTableCell)),
  };
}

function spanishConnectors(text: string): string {
  return text.replace(/\s+and\s+/g, " y ");
}

function localizeStep(step: CalcStep): CalcStep {
  return {
    ...step,
    title: { en: step.title.en, es: spanishConnectors(step.title.es) },
    ...(step.detail ? { detail: { en: step.detail.en, es: spanishConnectors(step.detail.es) } } : {}),
  };
}

const PROP_HEADERS: readonly [Localized, Localized] = [
  { en: "Property", es: "Propiedad" },
  { en: "Value", es: "Valor" },
];

function inputPod(query: string, latex?: string): CalcPod {
  return {
    id: "input",
    title: { en: "Input interpretation", es: "Interpretación de la entrada" },
    text: { en: `Conic: ${query}`, es: `Cónica: ${query}` },
    ...(latex ? { latex } : {}),
  };
}

function plotPod(coeffs: Coeffs, label: string): CalcPod | null {
  try {
    const plot = buildImplicitConicPlot(
      {
        A: numR(coeffs.A), B: numR(coeffs.B), C: numR(coeffs.C),
        D: numR(coeffs.D), E: numR(coeffs.E), F: numR(coeffs.F),
      },
      label,
    );
    const finite = Number.isFinite(plot.xRange[0]) && Number.isFinite(plot.xRange[1])
      && Number.isFinite(plot.yRange[0]) && Number.isFinite(plot.yRange[1]);
    const hasData = (plot.implicit && plot.implicit.length > 0) || plot.curves.some((c) => c.segments.length > 0);
    if (!finite || !hasData) return null;
    return { id: "plot", title: { en: "Plot", es: "Gráfica" }, plot };
  } catch {
    return null;
  }
}

function buildResult(args: {
  readonly query: string;
  readonly interpretation: Localized;
  readonly result: Localized;
  readonly latex?: string;
  readonly steps: readonly CalcStep[];
  readonly copyText: string;
  readonly coeffs?: Coeffs | null;
  readonly plotLabel?: string;
  readonly table?: CalcTable;
  readonly extraPods?: readonly CalcPod[];
}): CalcResult {
  const interpretation: Localized = {
    en: args.interpretation.en,
    es: spanishConnectors(args.interpretation.es),
  };
  const result: Localized = {
    en: args.result.en,
    es: spanishConnectors(args.result.es),
  };
  const pods: CalcPod[] = [inputPod(args.query, args.latex)];
  pods.push({ id: "result", title: { en: "Result", es: "Resultado" }, text: result, ...(args.latex ? { latex: args.latex } : {}) });
  if (args.table) pods.push({ id: "properties", title: { en: "Properties", es: "Propiedades" }, table: args.table });
  if (args.extraPods) pods.push(...args.extraPods);
  if (args.coeffs && !allZero(args.coeffs)) {
    const pp = plotPod(args.coeffs, args.plotLabel || "Conic");
    if (pp) pods.push(pp);
  }
  return {
    ok: true,
    domain: "conics",
    query: args.query,
    interpretation,
    result,
    ...(args.latex ? { latex: args.latex } : {}),
    steps: args.steps.slice(0, CALC_LIMITS.maxSteps).map(localizeStep),
    copyText: args.copyText,
    pods,
  };
}

function emptyResult(q: string, c: Coeffs, disc: Rational, det4: Rational): CalcResult {
  return buildResult({
    query: q,
    interpretation: { en: "Empty set: no real points", es: "Conjunto vacío: no hay puntos reales" },
    result: { en: "Empty set: no real solutions", es: "Conjunto vacío: no hay soluciones reales" },
    steps: [
      discriminantStep(disc, det4),
      {
        title: { en: "No real solutions", es: "No hay soluciones reales" },
        detail: { en: "Completing the square gives a negative squared-distance, so the conic has no real points.", es: "Al completar el cuadrado se obtiene una distancia al cuadrado negativa, por lo que la cónica no tiene puntos reales." },
      },
    ],
    copyText: "Empty set: no real solutions",
  });
}

function centerOf(c: Coeffs, K: Rational): { h: Rational; k: Rational } | null {
  if (isZero(K)) return null;
  const h = ratDiv(ratSub(ratMul(c.B, c.E), ratMul(TWO, ratMul(c.C, c.D))), K);
  const k = ratDiv(ratSub(ratMul(c.B, c.D), ratMul(TWO, ratMul(c.A, c.E))), K);
  return { h, k };
}

function rhsAt(c: Coeffs, h: Rational, k: Rational): Rational {
  const quad = ratAdd(
    ratAdd(ratMul(c.A, ratMul(h, h)), ratMul(c.B, ratMul(h, k))),
    ratMul(c.C, ratMul(k, k)),
  );
  const lin = ratAdd(ratMul(c.D, h), ratMul(c.E, k));
  return ratNeg(ratAdd(ratAdd(quad, lin), c.F));
}

function discOf(c: Coeffs): Rational {
  return ratSub(ratMul(c.B, c.B), ratMul(FOUR, ratMul(c.A, c.C)));
}

function det4Of(c: Coeffs): Rational {
  return ratSub(
    ratSub(
      ratSub(ratSub(ratMul(FOUR, ratMul(ratMul(c.A, c.C), c.F)), ratMul(c.A, ratMul(c.E, c.E))), ratMul(ratMul(c.B, c.B), c.F)),
      ratMul(c.B, ratMul(c.D, c.E)),
    ),
    ratMul(c.C, ratMul(c.D, c.D)),
  );
}

function fmtPoint(x: Rational, y: Rational): string {
  return `(${ratToPlainString(x)}, ${ratToPlainString(y)})`;
}

function fmtPointNum(x: number, y: number): string {
  return `(${fmtNum(x)}, ${fmtNum(y)})`;
}

function fmtLineSlope(m: Rational, h: Rational, k: Rational): string {
  const mStr = ratEq(m, ONE) ? "" : ratEq(m, ratNeg(ONE)) ? "-" : `${ratToPlainString(m)}`;
  if (isZero(m)) return `y = ${ratToPlainString(k)}`;
  const b = ratSub(k, ratMul(m, h));
  if (isZero(b)) return `y = ${mStr}x`;
  return `y = ${mStr}x ${b.n > 0n ? "+" : "-"} ${ratToPlainString(ratAbs(b))}`;
}

function fmtLineSlopeNum(m: number, h: number, k: number): string {
  const b = k - m * h;
  if (Math.abs(b) < 1e-9) return `y = ${fmtNum(m)}x`;
  return `y = ${fmtNum(m)}x ${fmtSigned(b)}`;
}

function fmtCenterSteps(c: Coeffs, K: Rational, h: Rational, k: Rational): CalcStep {
  return {
    title: { en: "Find the center", es: "Hallar el centro" },
    detail: {
      en: `Solve 2Ax + By + D = 0 and Bx + 2Cy + E = 0 with K = 4AC - B² = ${ratToPlainString(K)} → center ${fmtPoint(h, k)}.`,
      es: `Resolver 2Ax + By + D = 0 y Bx + 2Cy + E = 0 con K = 4AC - B² = ${ratToPlainString(K)} → centro ${fmtPoint(h, k)}.`,
    },
    latex: `\\left(${fmtShiftLatex("x", h)}, ${fmtShiftLatex("y", k)}\\right)`,
  };
}

function completeSquareStep(c: Coeffs, h: Rational, k: Rational, rhs: Rational): CalcStep {
  return {
    title: { en: "Complete the square", es: "Completar el cuadrado" },
    detail: {
      en: `A(x - h)² + B(x - h)(y - k) + C(y - k)² = ${ratToPlainString(rhs)} with h = ${ratToPlainString(h)}, k = ${ratToPlainString(k)}.`,
      es: `A(x - h)² + B(x - h)(y - k) + C(y - k)² = ${ratToPlainString(rhs)} con h = ${ratToPlainString(h)}, k = ${ratToPlainString(k)}.`,
    },
    latex: `${fmtShiftLatex("x", h)}^2, ${fmtShiftLatex("y", k)}^2`,
  };
}

function discriminantStep(disc: Rational, det4: Rational): CalcStep {
  return {
    title: { en: "Classify via invariants", es: "Clasificar mediante invariantes" },
    detail: {
      en: `B² - 4AC = ${ratToPlainString(disc)}, 4·det(M₃) = ${ratToPlainString(det4)}.`,
      es: `B² - 4AC = ${ratToPlainString(disc)}, 4·det(M₃) = ${ratToPlainString(det4)}.`,
    },
    latex: `B^2 - 4AC = ${ratToPlainString(disc)}`,
  };
}

function degenerateResult(q: string, c: Coeffs, K: Rational, disc: Rational, det4: Rational): CalcResult | null {
  const steps = [discriminantStep(disc, det4)];
  const center = centerOf(c, K);

  if (center && K.n > 0n) {
    steps.push({
      title: { en: "Degenerate point", es: "Punto degenerado" },
      detail: {
        en: `The quadratic form is definite and det = 0, so the only real solution is the center ${fmtPoint(center.h, center.k)}.`,
        es: `La forma cuadrática es definida y det = 0, por lo que la única solución real es el centro ${fmtPoint(center.h, center.k)}.`,
      },
      latex: `(x - ${ratToPlainString(center.h)})^2 + (y - ${ratToPlainString(center.k)})^2 = 0`,
    });
    return buildResult({
      query: q,
      interpretation: { en: "Degenerate conic: point", es: "Cónica degenerada: punto" },
      result: { en: `Point: ${fmtPoint(center.h, center.k)}`, es: `Punto: ${fmtPoint(center.h, center.k)}` },
      steps,
      copyText: `Point: ${fmtPoint(center.h, center.k)}`,
      coeffs: c,
      plotLabel: "Point",
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "point / punto"],
        ["Point / Punto", fmtPoint(center.h, center.k)],
      ]),
    });
  }

  if (center && K.n < 0n) {
    const hN = numR(center.h);
    const kN = numR(center.k);
    const A = numR(c.A), B = numR(c.B), C = numR(c.C);
    const sqrtDisc = Math.sqrt(Math.max(0, disc.n === 0n ? 0 : numR(disc)));
    const slopes: number[] = [];
    if (Math.abs(C) > 1e-12) {
      slopes.push((-B + sqrtDisc) / (2 * C), (-B - sqrtDisc) / (2 * C));
    } else {
      slopes.push((-B - sqrtDisc) / (2 * C), (-B + sqrtDisc) / (2 * C));
    }
    const exactSqrt = sqrtRatExact(ratAbs(disc));
    if (!exactSqrt && Math.abs(C) < 1e-12) {
      steps.push({
        title: { en: "Factor the quadratic form", es: "Factorizar la forma cuadrática" },
        detail: {
          en: `After translating to ${fmtPoint(center.h, center.k)}, the equation factors into two lines through the center.`,
          es: `Tras trasladar a ${fmtPoint(center.h, center.k)}, la ecuación se factoriza en dos rectas que pasan por el centro.`,
        },
      });
    }
    const line1 = Math.abs(C) > 1e-12 ? fmtLineSlopeNum(slopes[0], hN, kN) : `x = ${fmtNum(hN)}`;
    const line2 = Math.abs(C) > 1e-12 ? fmtLineSlopeNum(slopes[1], hN, kN) : fmtLineSlopeNum(-A / B, hN, kN);
    if (exactSqrt && !isZero(c.C)) {
      const s = exactSqrt;
      const m1 = ratDiv(ratAdd(ratNeg(c.B), s), ratMul(TWO, c.C));
      const m2 = ratDiv(ratSub(ratNeg(c.B), s), ratMul(TWO, c.C));
      const l1 = fmtLineSlope(m1, center.h, center.k);
      const l2 = fmtLineSlope(m2, center.h, center.k);
      steps.push({
        title: { en: "Factor equation", es: "Factorizar ecuación" },
        detail: { en: `${l1} and ${l2}`, es: `${l1} y ${l2}` },
        latex: `\\left(${fmtShiftLatex("x", center.h)}\\right)\\left(${fmtShiftLatex("y", center.k)}\\right)=0`,
      });
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: intersecting lines", es: "Cónica degenerada: rectas intersectantes" },
        result: { en: `Intersecting lines: ${l1} and ${l2}`, es: `Rectas intersectantes: ${l1} y ${l2}` },
        steps,
        copyText: `Intersecting lines: ${l1} and ${l2}`,
        coeffs: c,
        plotLabel: "Intersecting lines",
        table: tableFrom(PROP_HEADERS, [
          ["Type / Tipo", "intersecting lines / rectas intersectantes"],
          ["Center / Centro", fmtPoint(center.h, center.k)],
          ["Line 1 / Recta 1", l1],
          ["Line 2 / Recta 2", l2],
        ]),
      });
    }
    steps.push({
      title: { en: "Intersecting lines", es: "Rectas intersectantes" },
      detail: { en: `${line1} and ${line2}`, es: `${line1} y ${line2}` },
    });
    return buildResult({
      query: q,
      interpretation: { en: "Degenerate conic: intersecting lines", es: "Cónica degenerada: rectas intersectantes" },
      result: { en: `Intersecting lines: ${line1} and ${line2}`, es: `Rectas intersectantes: ${line1} y ${line2}` },
      steps,
      copyText: `Intersecting lines: ${line1} and ${line2}`,
      coeffs: c,
      plotLabel: "Intersecting lines",
    });
  }

  if (isZero(c.B) && isZero(c.C) && !isZero(c.A)) {
    const quadDisc = ratSub(ratMul(c.D, c.D), ratMul(FOUR, ratMul(c.A, c.F)));
    const cmp = ratCmp(quadDisc, ZERO);
    const xv = ratDiv(ratNeg(c.D), ratMul(TWO, c.A));
    if (cmp < 0) {
      steps.push({ title: { en: "No real solutions", es: "No hay soluciones reales" }, detail: { en: `Discriminant ${ratToPlainString(quadDisc)} < 0.`, es: `Discriminante ${ratToPlainString(quadDisc)} < 0.` } });
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: empty set", es: "Cónica degenerada: conjunto vacío" },
        result: { en: "Empty set: no real solutions", es: "Conjunto vacío: no hay soluciones reales" },
        steps,
        copyText: "Empty set: no real solutions",
      });
    }
    if (cmp === 0) {
      steps.push({ title: { en: "Double line", es: "Recta doble" }, detail: { en: `x = ${ratToPlainString(xv)}`, es: `x = ${ratToPlainString(xv)}` } });
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: line", es: "Cónica degenerada: recta" },
        result: { en: `Line: x = ${ratToPlainString(xv)}`, es: `Recta: x = ${ratToPlainString(xv)}` },
        steps,
        copyText: `Line: x = ${ratToPlainString(xv)}`,
        coeffs: c,
      });
    }
    const sq = sqrtRatExact(quadDisc);
    const x1 = ratDiv(ratAdd(ratNeg(c.D), sq || ONE), ratMul(TWO, c.A));
    const x2 = ratDiv(ratSub(ratNeg(c.D), sq || ONE), ratMul(TWO, c.A));
    if (sq) {
      steps.push({
        title: { en: "Solve for x", es: "Resolver para x" },
        detail: { en: `${fmtShift("x", x1)} = 0 and ${fmtShift("x", x2)} = 0`, es: `${fmtShift("x", x1)} = 0 y ${fmtShift("x", x2)} = 0` },
      });
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: parallel lines", es: "Cónica degenerada: rectas paralelas" },
        result: { en: `Parallel lines: x = ${ratToPlainString(x1)} and x = ${ratToPlainString(x2)}`, es: `Rectas paralelas: x = ${ratToPlainString(x1)} y x = ${ratToPlainString(x2)}` },
        steps,
        copyText: `Parallel lines: x = ${ratToPlainString(x1)} and x = ${ratToPlainString(x2)}`,
        coeffs: c,
      });
    }
    const root = Math.sqrt(numR(quadDisc));
    const aN = numR(c.A), dN = numR(c.D);
    const v1 = (-dN + root) / (2 * aN);
    const v2 = (-dN - root) / (2 * aN);
    steps.push({ title: { en: "Solve for x", es: "Resolver para x" }, detail: { en: `x = ${fmtNum(v1)} or x = ${fmtNum(v2)}`, es: `x = ${fmtNum(v1)} o x = ${fmtNum(v2)}` } });
    return buildResult({
      query: q,
      interpretation: { en: "Degenerate conic: parallel lines", es: "Cónica degenerada: rectas paralelas" },
      result: { en: `Parallel lines: x = ${fmtNum(v1)} and x = ${fmtNum(v2)}`, es: `Rectas paralelas: x = ${fmtNum(v1)} y x = ${fmtNum(v2)}` },
      steps,
      copyText: `Parallel lines: x = ${fmtNum(v1)} and x = ${fmtNum(v2)}`,
      coeffs: c,
    });
  }

  if (isZero(c.B) && isZero(c.A) && !isZero(c.C)) {
    const quadDisc = ratSub(ratMul(c.E, c.E), ratMul(FOUR, ratMul(c.C, c.F)));
    const cmp = ratCmp(quadDisc, ZERO);
    const yv = ratDiv(ratNeg(c.E), ratMul(TWO, c.C));
    if (cmp < 0) {
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: empty set", es: "Cónica degenerada: conjunto vacío" },
        result: { en: "Empty set: no real solutions", es: "Conjunto vacío: no hay soluciones reales" },
        steps,
        copyText: "Empty set: no real solutions",
      });
    }
    if (cmp === 0) {
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: line", es: "Cónica degenerada: recta" },
        result: { en: `Line: y = ${ratToPlainString(yv)}`, es: `Recta: y = ${ratToPlainString(yv)}` },
        steps,
        copyText: `Line: y = ${ratToPlainString(yv)}`,
        coeffs: c,
      });
    }
    const sq = sqrtRatExact(quadDisc);
    const y1 = ratDiv(ratAdd(ratNeg(c.E), sq || ONE), ratMul(TWO, c.C));
    const y2 = ratDiv(ratSub(ratNeg(c.E), sq || ONE), ratMul(TWO, c.C));
    if (sq) {
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: parallel lines", es: "Cónica degenerada: rectas paralelas" },
        result: { en: `Parallel lines: y = ${ratToPlainString(y1)} and y = ${ratToPlainString(y2)}`, es: `Rectas paralelas: y = ${ratToPlainString(y1)} y y = ${ratToPlainString(y2)}` },
        steps,
        copyText: `Parallel lines: y = ${ratToPlainString(y1)} and y = ${ratToPlainString(y2)}`,
        coeffs: c,
      });
    }
    const root = Math.sqrt(numR(quadDisc));
    const cN = numR(c.C), eN = numR(c.E);
    const v1 = (-eN + root) / (2 * cN);
    const v2 = (-eN - root) / (2 * cN);
    return buildResult({
      query: q,
      interpretation: { en: "Degenerate conic: parallel lines", es: "Cónica degenerada: rectas paralelas" },
      result: { en: `Parallel lines: y = ${fmtNum(v1)} and y = ${fmtNum(v2)}`, es: `Rectas paralelas: y = ${fmtNum(v1)} y y = ${fmtNum(v2)}` },
      steps,
      copyText: `Parallel lines: y = ${fmtNum(v1)} and y = ${fmtNum(v2)}`,
      coeffs: c,
    });
  }

  const rot = rotateCoeffs(c);
  if (Math.abs(rot.A) > 1e-9 && Math.abs(rot.E) < 1e-7) {
    const aN = rot.A, dN = rot.D, fN = rot.F;
    const qd = dN * dN - 4 * aN * fN;
    const xv = -dN / (2 * aN);
    const fmtRotLine = (u: number): string => {
      const useX = Math.abs(rot.c) > 1e-6;
      const denom = useX ? rot.c : rot.s;
      const coef = (useX ? rot.s : rot.c) / denom;
      const rhsLine = u / denom;
      const coefStr = Math.abs(Math.abs(coef) - 1) < 1e-9 ? "" : fmtNum(Math.abs(coef));
      return `${useX ? "x" : "y"} ${coef < 0 ? "-" : "+"} ${coefStr}${useX ? "y" : "x"} = ${fmtNum(rhsLine)}`;
    };
    if (qd < -1e-7) {
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: empty set", es: "Cónica degenerada: conjunto vacío" },
        result: { en: "Empty set: no real solutions", es: "Conjunto vacío: no hay soluciones reales" },
        steps,
        copyText: "Empty set: no real solutions",
      });
    }
    if (Math.abs(qd) <= 1e-7) {
      const lineEq = fmtRotLine(xv);
      steps.push({ title: { en: "Single line", es: "Recta única" }, detail: { en: lineEq, es: lineEq } });
      return buildResult({
        query: q,
        interpretation: { en: "Degenerate conic: line", es: "Cónica degenerada: recta" },
        result: { en: `Line: ${lineEq}`, es: `Recta: ${lineEq}` },
        steps,
        copyText: `Line: ${lineEq}`,
        coeffs: c,
      });
    }
    const root = Math.sqrt(qd);
    const u1 = (-dN + root) / (2 * aN);
    const u2 = (-dN - root) / (2 * aN);
    const l1 = fmtRotLine(u1);
    const l2 = fmtRotLine(u2);
    steps.push({ title: { en: "Parallel lines", es: "Rectas paralelas" }, detail: { en: `${l1} and ${l2}`, es: `${l1} y ${l2}` } });
    return buildResult({
      query: q,
      interpretation: { en: "Degenerate conic: parallel lines", es: "Cónica degenerada: rectas paralelas" },
      result: { en: `Parallel lines: ${l1} and ${l2}`, es: `Rectas paralelas: ${l1} y ${l2}` },
      steps,
      copyText: `Parallel lines: ${l1} and ${l2}`,
      coeffs: c,
    });
  }

  return buildResult({
    query: q,
    interpretation: { en: "Degenerate conic", es: "Cónica degenerada" },
    result: { en: "Degenerate conic", es: "Cónica degenerada" },
    steps,
    copyText: "Degenerate conic",
    coeffs: c,
  });
}

function rotateCoeffs(c: Coeffs): { theta: number; c: number; s: number; A: number; C: number; D: number; E: number; F: number } {
  const A = numR(c.A), B = numR(c.B), C = numR(c.C), D = numR(c.D), E = numR(c.E), F = numR(c.F);
  const theta = 0.5 * Math.atan2(B, A - C);
  const co = Math.cos(theta);
  const si = Math.sin(theta);
  return {
    theta,
    c: co,
    s: si,
    A: A * co * co + B * co * si + C * si * si,
    C: A * si * si - B * co * si + C * co * co,
    D: D * co + E * si,
    E: -D * si + E * co,
    F,
  };
}

function circleResult(q: string, c: Coeffs, h: Rational, k: Rational, rhs: Rational): CalcResult {
  const r2 = ratDiv(rhs, c.A);
  const r = fmtSqrtRat(r2);
  const hStr = ratToPlainString(h);
  const kStr = ratToPlainString(k);
  const r2Str = ratToPlainString(r2);
  const standard = `(${fmtShift("x", h)})² + (${fmtShift("y", k)})² = ${r2Str}`;
  const latex = `${fmtShiftLatex("x", h)}^2 + ${fmtShiftLatex("y", k)}^2 = ${r2.d === 1n ? r2.n.toString() : `\\frac{${r2.n.toString()}}{${r2.d.toString()}}`}`;
  const steps: CalcStep[] = [
    discriminantStep(discOf(c), det4Of(c)),
    {
      title: { en: "Identify circle", es: "Identificar círculo" },
      detail: { en: "B = 0 and A = C, so the conic is a circle.", es: "B = 0 y A = C, por lo que la cónica es una circunferencia." },
    },
    completeSquareStep(c, h, k, rhs),
    {
      title: { en: "Read center and radius", es: "Leer centro y radio" },
      detail: { en: `Center (${hStr}, ${kStr}), radius² = ${r2Str}, radius = ${r}.`, es: `Centro (${hStr}, ${kStr}), radio² = ${r2Str}, radio = ${r}.` },
      latex,
    },
  ];
  return buildResult({
    query: q,
    interpretation: { en: "Circle", es: "Circunferencia" },
    result: { en: `Circle: center (${hStr}, ${kStr}), radius ${r}`, es: `Circunferencia: centro (${hStr}, ${kStr}), radio ${r}` },
    latex,
    steps,
    copyText: `Circle: center (${hStr}, ${kStr}), radius ${r}`,
    coeffs: c,
    plotLabel: "Circle",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "circle / circunferencia"],
      ["Standard form / Forma estándar", standard],
      ["Center / Centro", fmtPoint(h, k)],
      ["Radius / Radio", r],
      ["Eccentricity / Excentricidad", "0"],
    ]),
  });
}

function ellipseResult(q: string, c: Coeffs, h: Rational, k: Rational, rhs: Rational): CalcResult {
  const s = signR(ratMul(rhs, c.A)) >= 0 ? ONE : ratNeg(ONE);
  const rhsS = ratMul(s, rhs);
  const a2 = ratDiv(rhsS, ratMul(s, c.A));
  const b2 = ratDiv(rhsS, ratMul(s, c.C));
  const horizontal = ratCmp(a2, b2) >= 0;
  const major2 = horizontal ? a2 : b2;
  const minor2 = horizontal ? b2 : a2;
  const major = fmtSqrtRat(major2);
  const minor = fmtSqrtRat(minor2);
  const c2 = ratSub(major2, minor2);
  const cRad = radicalSqrt(c2);
  const focal = cRad !== null ? radicalToString(cRad) : fmtNum(Math.sqrt(numR(c2)));
  const eStr = fmtSqrtRat(ratDiv(c2, major2));
  const foci = cRad !== null
    ? fmtFociOnAxis(cRad, h, k, horizontal)
    : horizontal
      ? `${fmtPointNum(numR(h) - Math.sqrt(numR(c2)), numR(k))} and ${fmtPointNum(numR(h) + Math.sqrt(numR(c2)), numR(k))}`
      : `${fmtPointNum(numR(h), numR(k) - Math.sqrt(numR(c2)))} and ${fmtPointNum(numR(h), numR(k) + Math.sqrt(numR(c2)))}`;
  let directrix = "none / ninguna";
  if (major2.n !== 0n && !isZero(c2) && cRad !== null) {
    const offset = radicalScale(cRad, ratDiv(major2, c2));
    directrix = horizontal
      ? `x = ${fmtSumRadical(h, offset, "-")} and x = ${fmtSumRadical(h, offset, "+")}`
      : `y = ${fmtSumRadical(k, offset, "-")} and y = ${fmtSumRadical(k, offset, "+")}`;
  }
  const standard = `(${fmtShift("x", h)})²/${ratToPlainString(a2)} + (${fmtShift("y", k)})²/${ratToPlainString(b2)} = 1`;
  const latex = `\\frac{${fmtShiftLatex("x", h)}^2}{${ratToPlainString(a2)}} + \\frac{${fmtShiftLatex("y", k)}^2}{${ratToPlainString(b2)}} = 1`;
  const steps: CalcStep[] = [
    discriminantStep(discOf(c), det4Of(c)),
    {
      title: { en: "Identify ellipse", es: "Identificar elipse" },
      detail: { en: "B² - 4AC < 0 and the conic is non-degenerate → ellipse.", es: "B² - 4AC < 0 y la cónica no es degenerada → elipse." },
    },
    fmtCenterSteps(c, ratSub(ratMul(FOUR, ratMul(c.A, c.C)), ratMul(c.B, c.B)), h, k),
    completeSquareStep(c, h, k, rhs),
    {
      title: { en: "Divide to standard form", es: "Dividir para obtener la forma estándar" },
      detail: { en: `a² = ${ratToPlainString(a2)}, b² = ${ratToPlainString(b2)}, c² = |a² - b²| = ${ratToPlainString(c2)}.`, es: `a² = ${ratToPlainString(a2)}, b² = ${ratToPlainString(b2)}, c² = |a² - b²| = ${ratToPlainString(c2)}.` },
      latex,
    },
    {
      title: { en: "Foci and eccentricity", es: "Focos y excentricidad" },
      detail: { en: `c = ${focal}, e = c/a = ${eStr}, foci ${foci}.`, es: `c = ${focal}, e = c/a = ${eStr}, focos ${foci}.` },
    },
  ];
  const copyText = `Ellipse: center ${fmtPoint(h, k)}, foci ${foci}, e=${eStr}`;
  return buildResult({
    query: q,
    interpretation: { en: "Ellipse", es: "Elipse" },
    result: { en: `Ellipse: center ${fmtPoint(h, k)}, foci ${foci}, e = ${eStr}`, es: `Elipse: centro ${fmtPoint(h, k)}, focos ${foci}, e = ${eStr}` },
    latex,
    steps,
    copyText,
    coeffs: c,
    plotLabel: "Ellipse",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "ellipse / elipse"],
      ["Standard form / Forma estándar", standard],
      ["Center / Centro", fmtPoint(h, k)],
      ["Semi-axes / Semiejes", `${major}, ${minor}`],
      ["Foci / Focos", foci],
      ["Eccentricity / Excentricidad", eStr],
      ["Directrices / Directrices", directrix],
    ]),
  });
}

function hyperbolaResult(q: string, c: Coeffs, h: Rational, k: Rational, rhs: Rational): CalcResult {
  const a2 = ratAbs(ratDiv(rhs, c.A));
  const b2 = ratAbs(ratDiv(rhs, c.C));
  const transverseX = ratCmp(ratMul(rhs, c.A), ZERO) > 0;
  const a = fmtSqrtRat(a2);
  const b = fmtSqrtRat(b2);
  const c2 = ratAdd(a2, b2);
  const cRad = radicalSqrt(c2);
  const focal = cRad !== null ? radicalToString(cRad) : fmtNum(Math.sqrt(numR(c2)));
  const eStr = fmtSqrtRat(ratDiv(c2, a2));
  const foci = cRad !== null
    ? fmtFociOnAxis(cRad, h, k, transverseX)
    : transverseX
      ? `${fmtPointNum(numR(h) - Math.sqrt(numR(c2)), numR(k))} and ${fmtPointNum(numR(h) + Math.sqrt(numR(c2)), numR(k))}`
      : `${fmtPointNum(numR(h), numR(k) - Math.sqrt(numR(c2)))} and ${fmtPointNum(numR(h), numR(k) + Math.sqrt(numR(c2)))}`;
  const slopeRatio = transverseX ? ratDiv(b2, a2) : ratDiv(a2, b2);
  const slopeRad = radicalSqrt(slopeRatio);
  const slopeStr = slopeRad === null
    ? fmtNum(Math.sqrt(numR(slopeRatio)))
    : (slopeRad.rad === 1n && ratEq(slopeRad.coef, ONE) ? "" : radicalToString(slopeRad));
  const xShift = isZero(h) ? "x" : `x ${h.n > 0n ? "-" : "+"} ${ratToPlainString(ratAbs(h))}`;
  const yBase = isZero(k) ? "" : ` ${k.n > 0n ? "+ " : "- "}${ratToPlainString(ratAbs(k))}`;
  const a1 = `y =${yBase} ${slopeStr}(${xShift})`;
  const a2Line = `y =${yBase} - ${slopeStr}(${xShift})`;
  const standard = transverseX
    ? `(${fmtShift("x", h)})²/${ratToPlainString(a2)} - (${fmtShift("y", k)})²/${ratToPlainString(b2)} = 1`
    : `(${fmtShift("y", k)})²/${ratToPlainString(a2)} - (${fmtShift("x", h)})²/${ratToPlainString(b2)} = 1`;
  const latex = transverseX
    ? `\\frac{${fmtShiftLatex("x", h)}^2}{${ratToPlainString(a2)}} - \\frac{${fmtShiftLatex("y", k)}^2}{${ratToPlainString(b2)}} = 1`
    : `\\frac{${fmtShiftLatex("y", k)}^2}{${ratToPlainString(a2)}} - \\frac{${fmtShiftLatex("x", h)}^2}{${ratToPlainString(b2)}} = 1`;
  const asymptotes = `y = ±${slopeStr}x` + (isZero(h) && isZero(k) ? "" : ` around (${ratToPlainString(h)}, ${ratToPlainString(k)})`);
  const steps: CalcStep[] = [
    discriminantStep(discOf(c), det4Of(c)),
    {
      title: { en: "Identify hyperbola", es: "Identificar hipérbola" },
      detail: { en: "B² - 4AC > 0 and the conic is non-degenerate → hyperbola.", es: "B² - 4AC > 0 y la cónica no es degenerada → hipérbola." },
    },
    fmtCenterSteps(c, ratSub(ratMul(FOUR, ratMul(c.A, c.C)), ratMul(c.B, c.B)), h, k),
    completeSquareStep(c, h, k, rhs),
    {
      title: { en: "Standard form", es: "Forma estándar" },
      detail: { en: `a² = ${ratToPlainString(a2)}, b² = ${ratToPlainString(b2)}, c² = a² + b² = ${ratToPlainString(c2)}.`, es: `a² = ${ratToPlainString(a2)}, b² = ${ratToPlainString(b2)}, c² = a² + b² = ${ratToPlainString(c2)}.` },
      latex,
    },
    {
      title: { en: "Asymptotes and foci", es: "Asíntotas y focos" },
      detail: { en: `Asymptotes y = ±${slopeStr}x through the center; foci ${foci}; e = ${eStr}.`, es: `Asíntotas y = ±${slopeStr}x por el centro; focos ${foci}; e = ${eStr}.` },
    },
  ];
  return buildResult({
    query: q,
    interpretation: { en: "Hyperbola", es: "Hipérbola" },
    result: { en: `Hyperbola: asymptotes ${asymptotes}, foci ${foci}, e = ${eStr}`, es: `Hipérbola: asíntotas ${asymptotes}, focos ${foci}, e = ${eStr}` },
    latex,
    steps,
    copyText: `Hyperbola: asymptotes ${asymptotes}, foci ${foci}, e=${eStr}`,
    coeffs: c,
    plotLabel: "Hyperbola",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "hyperbola / hipérbola"],
      ["Standard form / Forma estándar", standard],
      ["Center / Centro", fmtPoint(h, k)],
      ["Semi-axes / Semiejes", `${a}, ${b}`],
      ["Foci / Focos", foci],
      ["Eccentricity / Excentricidad", eStr],
      ["Asymptotes / Asíntotas", `${a1}; ${a2Line}`],
    ]),
  });
}

function parabolaAxisAlignedResult(q: string, c: Coeffs): CalcResult {
  const horizontal = isZero(c.A) && !isZero(c.C) && !isZero(c.D);
  const vertical = isZero(c.C) && !isZero(c.A) && !isZero(c.E);
  if (!horizontal && !vertical) {
    return buildResult({
      query: q,
      interpretation: { en: "Parabola", es: "Parábola" },
      result: { en: "Parabola", es: "Parábola" },
      steps: [discriminantStep(discOf(c), det4Of(c))],
      copyText: "Parabola",
      coeffs: c,
    });
  }
  let p: Rational;
  let vertex: { x: Rational; y: Rational };
  let standard: string;
  let latex: string;
  let focus: string;
  let directrix: string;
  let openDir: Localized;
  if (horizontal) {
    const k = ratDiv(ratNeg(c.E), ratMul(TWO, c.C));
    p = ratDiv(ratNeg(c.D), ratMul(FOUR, c.C));
    vertex = { x: ratDiv(ratSub(ratMul(c.C, ratMul(k, k)), c.F), c.D), y: k };
    const fourP = ratMul(FOUR, p);
    standard = `(${fmtShift("y", k)})² = ${ratToPlainString(fourP)}(${fmtShift("x", vertex.x)})`;
    latex = `${fmtShiftLatex("y", k)}^2 = ${ratToPlainString(fourP)}\\,${fmtShiftLatex("x", vertex.x)}`;
    focus = fmtPoint(ratAdd(vertex.x, p), k);
    directrix = `x = ${ratToPlainString(ratSub(vertex.x, p))}`;
    openDir = p.n > 0n ? { en: "right", es: "derecha" } : { en: "left", es: "izquierda" };
  } else {
    const h = ratDiv(ratNeg(c.D), ratMul(TWO, c.A));
    p = ratDiv(ratNeg(c.E), ratMul(FOUR, c.A));
    vertex = { x: h, y: ratDiv(ratSub(ratMul(c.A, ratMul(h, h)), c.F), c.E) };
    const fourP = ratMul(FOUR, p);
    standard = `(${fmtShift("x", h)})² = ${ratToPlainString(fourP)}(${fmtShift("y", vertex.y)})`;
    latex = `${fmtShiftLatex("x", h)}^2 = ${ratToPlainString(fourP)}\\,${fmtShiftLatex("y", vertex.y)}`;
    focus = fmtPoint(h, ratAdd(vertex.y, p));
    directrix = `y = ${ratToPlainString(ratSub(vertex.y, p))}`;
    openDir = p.n > 0n ? { en: "up", es: "arriba" } : { en: "down", es: "abajo" };
  }
  const pStr = ratToPlainString(p);
  const steps: CalcStep[] = [
    discriminantStep(discOf(c), det4Of(c)),
    {
      title: { en: "Identify parabola", es: "Identificar parábola" },
      detail: { en: "B² - 4AC = 0 and the conic is non-degenerate → parabola.", es: "B² - 4AC = 0 y la cónica no es degenerada → parábola." },
    },
    {
      title: { en: "Complete the square", es: "Completar el cuadrado" },
      detail: {
        en: `Write in the form (y - k)² = 4p(x - h) or (x - h)² = 4p(y - k) with 4p = ${ratToPlainString(ratMul(FOUR, p))}.`,
        es: `Escribir en la forma (y - k)² = 4p(x - h) o (x - h)² = 4p(y - k) con 4p = ${ratToPlainString(ratMul(FOUR, p))}.`,
      },
      latex,
    },
    {
      title: { en: "Vertex, focus and directrix", es: "Vértice, foco y directriz" },
      detail: {
        en: `Vertex ${fmtPoint(vertex.x, vertex.y)}, p = ${pStr}, focus ${focus}, directrix ${directrix}.`,
        es: `Vértice ${fmtPoint(vertex.x, vertex.y)}, p = ${pStr}, foco ${focus}, directriz ${directrix}.`,
      },
    },
  ];
  return buildResult({
    query: q,
    interpretation: { en: "Parabola", es: "Parábola" },
    result: {
      en: `Parabola: opens ${openDir.en}, vertex ${fmtPoint(vertex.x, vertex.y)}, focus ${focus}, directrix ${directrix}`,
      es: `Parábola: se abre hacia ${openDir.es}, vértice ${fmtPoint(vertex.x, vertex.y)}, foco ${focus}, directriz ${directrix}`,
    },
    latex,
    steps,
    copyText: `Parabola: vertex ${fmtPoint(vertex.x, vertex.y)}, focus ${focus}, directrix ${directrix}, e=1`,
    coeffs: c,
    plotLabel: "Parabola",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "parabola / parábola"],
      ["Standard form / Forma estándar", standard],
      ["Vertex / Vértice", fmtPoint(vertex.x, vertex.y)],
      ["Focus / Foco", focus],
      ["Directrix / Directriz", directrix],
      ["Eccentricity / Excentricidad", "1"],
    ]),
  });
}

function rotatedParabolaResult(q: string, c: Coeffs, rhs: Rational): CalcResult {
  const rot = rotateCoeffs(c);
  const cN = numR(c.A), sN = numR(c.C), dN = numR(c.D), eN = numR(c.E), fN = numR(c.F);
  const avg = (cN + sN) / 2;
  const delta = Math.sqrt(((cN - sN) / 2) ** 2 + (dN / 2) ** 2);
  const lam1 = avg + delta;
  const lam2 = avg - delta;
  const horiz = Math.abs(lam2) < Math.abs(lam1);
  const A = horiz ? rot.A : rot.C;
  const E = horiz ? rot.E : rot.D;
  const D = horiz ? rot.D : rot.E;
  const theta = horiz ? rot.theta : rot.theta + Math.PI / 2;
  const co = Math.cos(theta);
  const si = Math.sin(theta);
  const xv = -D / (2 * A);
  const yv = (D * D / (4 * A) - fN) / E;
  const p = -E / (4 * A);
  const vx = xv * co - yv * si;
  const vy = xv * si + yv * co;
  const fx = (xv + p) * co - yv * si;
  const fy = (xv + p) * si + yv * co;
  const focus = fmtPointNum(fx, fy);
  const vertex = fmtPointNum(vx, vy);
  const directrix = `Y = ${fmtNum(yv - p)} in rotated frame (θ = ${fmtNum(theta * 180 / Math.PI)}°)`;
  const angleDeg = fmtNum(rot.theta * 180 / Math.PI);
  const steps: CalcStep[] = [
    discriminantStep(discOf(c), det4Of(c)),
    {
      title: { en: "Rotate axes", es: "Rotar los ejes" },
      detail: { en: `tan(2θ) = B/(A - C), θ = ${angleDeg}°.`, es: `tan(2θ) = B/(A - C), θ = ${angleDeg}°.` },
    },
    {
      title: { en: "Complete the square in rotated coordinates", es: "Completar el cuadrado en coordenadas rotadas" },
      detail: { en: `λ₁u² + λ₂v² = ${fmtNum(numR(rhs))} with λ₁ = ${fmtNum(lam1)}, λ₂ = ${fmtNum(lam2)}.`, es: `λ₁u² + λ₂v² = ${fmtNum(numR(rhs))} con λ₁ = ${fmtNum(lam1)}, λ₂ = ${fmtNum(lam2)}.` },
    },
    {
      title: { en: "Vertex, focus and directrix", es: "Vértice, foco y directriz" },
      detail: { en: `p = ${fmtNum(p)}, vertex ${vertex}, focus ${focus}, directrix ${directrix}.`, es: `p = ${fmtNum(p)}, vértice ${vertex}, foco ${focus}, directriz ${directrix}.` },
    },
  ];
  return buildResult({
    query: q,
    interpretation: { en: "Rotated parabola", es: "Parábola rotada" },
    result: { en: `Parabola (rotated ${angleDeg}°): vertex ${vertex}, focus ${focus}, directrix ${directrix}`, es: `Parábola (rotada ${angleDeg}°): vértice ${vertex}, foco ${focus}, directriz ${directrix}` },
    steps,
    copyText: `Parabola: vertex ${vertex}, focus ${focus}, directrix ${directrix}, e=1`,
    coeffs: c,
    plotLabel: "Parabola",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "rotated parabola / parábola rotada"],
      ["Rotation / Rotación", `${angleDeg}°`],
      ["Vertex / Vértice", vertex],
      ["Focus / Foco", focus],
      ["Directrix / Directriz", directrix],
      ["Eccentricity / Excentricidad", "1"],
    ]),
  });
}

function rotatedCentralExact(
  q: string,
  c: Coeffs,
  h: Rational,
  k: Rational,
  rhs: Rational,
  disc: Rational,
  det4: Rational,
): CalcResult | null {
  const dsq = ratAdd(
    ratMul(ratSub(c.A, c.C), ratSub(c.A, c.C)),
    ratMul(c.B, c.B),
  );
  const root = sqrtRatExact(dsq);
  if (root === null || isZero(root)) return null;
  const avg = ratDiv(ratAdd(c.A, c.C), TWO);
  const delta = ratDiv(root, TWO);
  const lam1 = ratAdd(avg, delta);
  const lam2 = ratSub(avg, delta);
  if (isZero(lam1) || isZero(lam2)) return null;
  const cosSq = ratDiv(ratAdd(root, ratSub(c.A, c.C)), ratMul(TWO, root));
  const sinSq = ratDiv(ratSub(root, ratSub(c.A, c.C)), ratMul(TWO, root));
  const cosRad = radicalSqrt(cosSq);
  let sinRad = radicalSqrt(sinSq);
  if (cosRad === null || sinRad === null) return null;
  if (c.B.n < 0n) sinRad = radicalNeg(sinRad);
  const theta = 0.5 * Math.atan2(numR(c.B), numR(ratSub(c.A, c.C)));
  const angleDeg = fmtNum(theta * 180 / Math.PI);
  const steps: CalcStep[] = [
    discriminantStep(disc, det4),
    {
      title: { en: "Rotate axes", es: "Rotar los ejes" },
      detail: {
        en: `cot(2θ) = (A - C)/B; θ = ${angleDeg}° eliminates the xy term.`,
        es: `cot(2θ) = (A - C)/B; θ = ${angleDeg}° elimina el término xy.`,
      },
      latex: `\\cot(2\\theta) = ${ratToPlainString(ratDiv(ratSub(c.A, c.C), c.B))}`,
    },
    fmtCenterSteps(c, ratSub(ratMul(FOUR, ratMul(c.A, c.C)), ratMul(c.B, c.B)), h, k),
    completeSquareStep(c, h, k, rhs),
    {
      title: { en: "Eigenvalues of the quadratic form", es: "Autovalores de la forma cuadrática" },
      detail: {
        en: `λ₁ = ${ratToPlainString(lam1)}, λ₂ = ${ratToPlainString(lam2)}; rotated equation λ₁u² + λ₂v² = ${ratToPlainString(rhs)}.`,
        es: `λ₁ = ${ratToPlainString(lam1)}, λ₂ = ${ratToPlainString(lam2)}; ecuación rotada λ₁u² + λ₂v² = ${ratToPlainString(rhs)}.`,
      },
    },
  ];

  if (disc.n < 0n) {
    const u2 = ratAbs(ratDiv(rhs, lam1));
    const v2 = ratAbs(ratDiv(rhs, lam2));
    const horizontal = ratCmp(u2, v2) >= 0;
    const major2 = horizontal ? u2 : v2;
    const minor2 = horizontal ? v2 : u2;
    const majorRad = radicalSqrt(major2);
    const minorRad = radicalSqrt(minor2);
    const focalRad = radicalSqrt(ratSub(major2, minor2));
    const eRad = radicalSqrt(ratDiv(ratSub(major2, minor2), major2));
    if (majorRad === null || minorRad === null || focalRad === null || eRad === null) return null;
    const major = radicalToString(majorRad);
    const minor = radicalToString(minorRad);
    const eStr = radicalToString(eRad);
    const dx = horizontal ? cosRad : radicalNeg(sinRad);
    const dy = horizontal ? sinRad : cosRad;
    const foci = fmtFociOffsets(
      h,
      k,
      radicalMul(focalRad, dx),
      radicalMul(focalRad, dy),
    );
    const dirAngleDeg = fmtNum((horizontal ? theta : theta + Math.PI / 2) * 180 / Math.PI);
    const axes = `semi-axes ${major}, ${minor} at ${dirAngleDeg}°`;
    const resultEn = `Ellipse (rotated ${angleDeg}°): center ${fmtPoint(h, k)}, ${axes}, foci ${foci}, e = ${eStr}`;
    const resultEs = `Elipse (rotada ${angleDeg}°): centro ${fmtPoint(h, k)}, semiejes ${major}, ${minor} a ${dirAngleDeg}°, focos ${foci}, e = ${eStr}`;
    steps.push({
      title: { en: "Semi-axes, foci and eccentricity", es: "Semiejes, focos y excentricidad" },
      detail: { en: `${axes}; foci ${foci}; e = ${eStr}.`, es: `Semiejes ${major}, ${minor}; focos ${foci}; e = ${eStr}.` },
    });
    return buildResult({
      query: q,
      interpretation: { en: "Rotated ellipse", es: "Elipse rotada" },
      result: { en: resultEn, es: resultEs },
      steps,
      copyText: `Rotated ellipse: center ${fmtPoint(h, k)}, foci ${foci}, e=${eStr}`,
      coeffs: c,
      plotLabel: "Rotated ellipse",
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "rotated ellipse / elipse rotada"],
        ["Rotation / Rotación", `${angleDeg}°`],
        ["Center / Centro", fmtPoint(h, k)],
        ["Semi-axes / Semiejes", `${major}, ${minor}`],
        ["Foci / Focos", foci],
        ["Eccentricity / Excentricidad", eStr],
      ]),
    });
  }

  const transverseAlongU = ratCmp(ratDiv(rhs, lam1), ZERO) > 0;
  const a2 = transverseAlongU ? ratAbs(ratDiv(rhs, lam1)) : ratAbs(ratDiv(rhs, lam2));
  const b2 = transverseAlongU ? ratAbs(ratDiv(rhs, lam2)) : ratAbs(ratDiv(rhs, lam1));
  const aRad = radicalSqrt(a2);
  const bRad = radicalSqrt(b2);
  const focalRad = radicalSqrt(ratAdd(a2, b2));
  const eRad = radicalSqrt(ratDiv(ratAdd(a2, b2), a2));
  const mRad = radicalSqrt(ratAbs(ratDiv(lam1, lam2)));
  if (aRad === null || bRad === null || focalRad === null || eRad === null || mRad === null) return null;
  const aStr = radicalToString(aRad);
  const bStr = radicalToString(bRad);
  const eStr = radicalToString(eRad);
  const dx = transverseAlongU ? cosRad : radicalNeg(sinRad);
  const dy = transverseAlongU ? sinRad : cosRad;
  const foci = fmtFociOffsets(
    h,
    k,
    radicalMul(focalRad, dx),
    radicalMul(focalRad, dy),
  );
  const asymptoteLines: (string | null)[] = [];
  for (const sign of [1n, -1n]) {
    const m = sign === 1n ? mRad : radicalNeg(mRad);
    const num = radicalAdd(sinRad, radicalMul(m, cosRad));
    const den = radicalAdd(cosRad, radicalNeg(radicalMul(m, sinRad)));
    if (num === null || den === null) {
      asymptoteLines.push(null);
      continue;
    }
    if (isZero(den.coef)) {
      asymptoteLines.push(`x = ${ratToPlainString(h)}`);
      continue;
    }
    const slope = radicalDiv(num, den);
    asymptoteLines.push(slope === null ? null : fmtLineSlopeRadical(slope, h, k));
  }
  let asymptotes: string;
  if (asymptoteLines.every((line): line is string => line !== null)) {
    asymptotes = asymptoteLines.join(" and ");
  } else {
    const co = Math.cos(theta), si = Math.sin(theta);
    const hN = numR(h), kN = numR(k);
    const lam1N = numR(lam1), lam2N = numR(lam2);
    const mNum = Math.sqrt(Math.abs(lam1N / lam2N));
    const lines = [mNum, -mNum].map((m) => {
      const den = co - m * si;
      return Math.abs(den) < 1e-9 ? Number.POSITIVE_INFINITY : (si + m * co) / den;
    }).map((m) => (Number.isFinite(m) ? fmtLineSlopeNum(m, hN, kN) : `x = ${fmtNum(hN)}`));
    asymptotes = lines.join(" and ");
  }
  steps.push({
    title: { en: "Semi-axes, foci and asymptotes", es: "Semiejes, focos y asíntotas" },
    detail: { en: `a = ${aStr}, b = ${bStr}, c = ${radicalToString(focalRad)}, e = ${eStr}, foci ${foci}, asymptotes ${asymptotes}.`, es: `a = ${aStr}, b = ${bStr}, c = ${radicalToString(focalRad)}, e = ${eStr}, focos ${foci}, asíntotas ${asymptotes}.` },
  });
  return buildResult({
    query: q,
    interpretation: { en: "Rotated hyperbola", es: "Hipérbola rotada" },
    result: { en: `Hyperbola (rotated ${angleDeg}°): center ${fmtPoint(h, k)}, asymptotes ${asymptotes}, foci ${foci}, e = ${eStr}`, es: `Hipérbola (rotada ${angleDeg}°): centro ${fmtPoint(h, k)}, asíntotas ${asymptotes}, focos ${foci}, e = ${eStr}` },
    steps,
    copyText: `Hyperbola (rotated): asymptotes ${asymptotes}, foci ${foci}, e=${eStr}`,
    coeffs: c,
    plotLabel: "Rotated hyperbola",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "rotated hyperbola / hipérbola rotada"],
      ["Rotation / Rotación", `${angleDeg}°`],
      ["Center / Centro", fmtPoint(h, k)],
      ["Semi-axes / Semiejes", `${aStr}, ${bStr}`],
      ["Foci / Focos", foci],
      ["Eccentricity / Excentricidad", eStr],
      ["Asymptotes / Asíntotas", asymptotes],
    ]),
  });
}

function rotatedCentralResult(q: string, c: Coeffs, h: Rational, k: Rational, rhs: Rational, disc: Rational, det4: Rational): CalcResult {
  const exact = rotatedCentralExact(q, c, h, k, rhs, disc, det4);
  if (exact !== null) return exact;
  const cN = numR(c.A), bN = numR(c.B), sN = numR(c.C);
  const avg = (cN + sN) / 2;
  const delta = Math.sqrt(((cN - sN) / 2) ** 2 + (bN / 2) ** 2);
  const lam1 = avg + delta;
  const lam2 = avg - delta;
  const theta = 0.5 * Math.atan2(bN, cN - sN);
  const angleDeg = fmtNum(theta * 180 / Math.PI);
  const rhsN = numR(rhs);
  const hN = numR(h), kN = numR(k);
  const co = Math.cos(theta), si = Math.sin(theta);
  const steps: CalcStep[] = [
    discriminantStep(disc, det4),
    {
      title: { en: "Rotate axes", es: "Rotar los ejes" },
      detail: {
        en: `cot(2θ) = (A - C)/B; θ = ${angleDeg}° eliminates the xy term.`,
        es: `cot(2θ) = (A - C)/B; θ = ${angleDeg}° elimina el término xy.`,
      },
      latex: `\\cot(2\\theta) = ${ratToPlainString(ratDiv(ratSub(c.A, c.C), c.B))}`,
    },
    fmtCenterSteps(c, ratSub(ratMul(FOUR, ratMul(c.A, c.C)), ratMul(c.B, c.B)), h, k),
    completeSquareStep(c, h, k, rhs),
    {
      title: { en: "Eigenvalues of the quadratic form", es: "Autovalores de la forma cuadrática" },
      detail: {
        en: `λ₁ = ${fmtNum(lam1)}, λ₂ = ${fmtNum(lam2)}; rotated equation λ₁u² + λ₂v² = ${fmtNum(rhsN)}.`,
        es: `λ₁ = ${fmtNum(lam1)}, λ₂ = ${fmtNum(lam2)}; ecuación rotada λ₁u² + λ₂v² = ${fmtNum(rhsN)}.`,
      },
    },
  ];

  if (disc.n < 0n) {
    const u2 = Math.abs(rhsN / lam1);
    const v2 = Math.abs(rhsN / lam2);
    const horizontal = u2 >= v2;
    const major2 = horizontal ? u2 : v2;
    const minor2 = horizontal ? v2 : u2;
    const major = Math.sqrt(major2), minor = Math.sqrt(minor2);
    const focal = Math.sqrt(Math.max(0, major2 - minor2));
    const e = major > 0 ? focal / major : 0;
    const dirAngle = horizontal ? theta : theta + Math.PI / 2;
    const dx = Math.cos(dirAngle), dy = Math.sin(dirAngle);
    const f1 = fmtPointNum(hN - focal * dx, kN - focal * dy);
    const f2 = fmtPointNum(hN + focal * dx, kN + focal * dy);
    const foci = `${f1} and ${f2}`;
    const axes = `semi-axes ${fmtNum(major)}, ${fmtNum(minor)} at ${fmtNum(dirAngle * 180 / Math.PI)}°`;
    const resultEn = `Ellipse (rotated ${angleDeg}°): center ${fmtPoint(h, k)}, ${axes}, foci ${foci}, e = ${fmtNum(e)}`;
    const resultEs = `Elipse (rotada ${angleDeg}°): centro ${fmtPoint(h, k)}, semiejes ${fmtNum(major)}, ${fmtNum(minor)} a ${fmtNum(dirAngle * 180 / Math.PI)}°, focos ${foci}, e = ${fmtNum(e)}`;
    steps.push({
      title: { en: "Semi-axes, foci and eccentricity", es: "Semiejes, focos y excentricidad" },
      detail: { en: `${axes}; foci ${foci}; e = ${fmtNum(e)}.`, es: `Semiejes ${fmtNum(major)}, ${fmtNum(minor)}; focos ${foci}; e = ${fmtNum(e)}.` },
    });
    return buildResult({
      query: q,
      interpretation: { en: "Rotated ellipse", es: "Elipse rotada" },
      result: { en: resultEn, es: resultEs },
      steps,
      copyText: `Rotated ellipse: center ${fmtPoint(h, k)}, foci ${foci}, e=${fmtNum(e)}`,
      coeffs: c,
      plotLabel: "Rotated ellipse",
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "rotated ellipse / elipse rotada"],
        ["Rotation / Rotación", `${angleDeg}°`],
        ["Center / Centro", fmtPoint(h, k)],
        ["Semi-axes / Semiejes", `${fmtNum(major)}, ${fmtNum(minor)}`],
        ["Foci / Focos", foci],
        ["Eccentricity / Excentricidad", fmtNum(e)],
      ]),
    });
  }

  const transverseAlongU = rhsN / lam1 > 0;
  const a2 = transverseAlongU ? Math.abs(rhsN / lam1) : Math.abs(rhsN / lam2);
  const b2 = transverseAlongU ? Math.abs(rhsN / lam2) : Math.abs(rhsN / lam1);
  const a = Math.sqrt(a2), b = Math.sqrt(b2);
  const focal = Math.sqrt(a2 + b2);
  const e = focal / a;
  const dirAngle = transverseAlongU ? theta : theta + Math.PI / 2;
  const dx = Math.cos(dirAngle), dy = Math.sin(dirAngle);
  const f1 = fmtPointNum(hN - focal * dx, kN - focal * dy);
  const f2 = fmtPointNum(hN + focal * dx, kN + focal * dy);
  const foci = `${f1} and ${f2}`;
  const mInFrame = Math.sqrt(Math.abs(lam1 / lam2));
  const slopes = [mInFrame, -mInFrame].map((m) => {
    const den = co - m * si;
    return Math.abs(den) < 1e-9 ? Number.POSITIVE_INFINITY : (si + m * co) / den;
  });
  const asymptotes = slopes.map((m) => (Number.isFinite(m) ? fmtLineSlopeNum(m, hN, kN) : `x = ${fmtNum(hN)}`)).join(" and ");
  steps.push({
    title: { en: "Semi-axes, foci and asymptotes", es: "Semiejes, focos y asíntotas" },
    detail: { en: `a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(focal)}, e = ${fmtNum(e)}, foci ${foci}, asymptotes ${asymptotes}.`, es: `a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(focal)}, e = ${fmtNum(e)}, focos ${foci}, asíntotas ${asymptotes}.` },
  });
  return buildResult({
    query: q,
    interpretation: { en: "Rotated hyperbola", es: "Hipérbola rotada" },
    result: { en: `Hyperbola (rotated ${angleDeg}°): center ${fmtPoint(h, k)}, asymptotes ${asymptotes}, foci ${foci}, e = ${fmtNum(e)}`, es: `Hipérbola (rotada ${angleDeg}°): centro ${fmtPoint(h, k)}, asíntotas ${asymptotes}, focos ${foci}, e = ${fmtNum(e)}` },
    steps,
    copyText: `Hyperbola (rotated): asymptotes ${asymptotes}, foci ${foci}, e=${fmtNum(e)}`,
    coeffs: c,
    plotLabel: "Rotated hyperbola",
    table: tableFrom(PROP_HEADERS, [
      ["Type / Tipo", "rotated hyperbola / hipérbola rotada"],
      ["Rotation / Rotación", `${angleDeg}°`],
      ["Center / Centro", fmtPoint(h, k)],
      ["Semi-axes / Semiejes", `${fmtNum(a)}, ${fmtNum(b)}`],
      ["Foci / Focos", foci],
      ["Eccentricity / Excentricidad", fmtNum(e)],
      ["Asymptotes / Asíntotas", asymptotes],
    ]),
  });
}

function descriptiveResult(q: string): CalcResult | null {
  const circleM = q.match(/^(?:circle|c[ií]rculo)\s+(?:centered\s+at|center|con centro|centro)\s*\(([^)]+)\)(?:,|\s+y)\s*(?:and\s+|with\s+)?(?:radius|radio)\s+([0-9./-]+)/i);
  if (circleM) {
    const center = parsePoint(circleM[1]);
    const radius = parseNum(circleM[2]);
    if (!center || !radius || radius.n <= 0n) return null;
    const r2 = ratMul(radius, radius);
    const standard = `(${fmtShift("x", center.x)})² + (${fmtShift("y", center.y)})² = ${ratToPlainString(r2)}`;
    const latex = `${fmtShiftLatex("x", center.x)}^2 + ${fmtShiftLatex("y", center.y)}^2 = ${ratToPlainString(r2)}`;
    const coeffs: Coeffs = {
      A: ONE, B: ZERO, C: ONE,
      D: ratMul(ratNeg(TWO), center.x),
      E: ratMul(ratNeg(TWO), center.y),
      F: ratSub(ratAdd(ratMul(center.x, center.x), ratMul(center.y, center.y)), r2),
    };
    const rStr = ratToPlainString(radius);
    return buildResult({
      query: q,
      interpretation: { en: "Circle from center and radius", es: "Circunferencia a partir del centro y el radio" },
      result: { en: `Circle: center ${fmtPoint(center.x, center.y)}, radius ${rStr}`, es: `Circunferencia: centro ${fmtPoint(center.x, center.y)}, radio ${rStr}` },
      latex,
      steps: [
        { title: { en: "Circle equation", es: "Ecuación de la circunferencia" }, detail: { en: "(x - h)² + (y - k)² = r²", es: "(x - h)² + (y - k)² = r²" }, latex: "(x-h)^2+(y-k)^2=r^2" },
        { title: { en: "Substitute center and radius", es: "Sustituir centro y radio" }, detail: { en: `h = ${ratToPlainString(center.x)}, k = ${ratToPlainString(center.y)}, r = ${rStr}`, es: `h = ${ratToPlainString(center.x)}, k = ${ratToPlainString(center.y)}, r = ${rStr}` }, latex },
      ],
      copyText: `Circle: center ${fmtPoint(center.x, center.y)}, radius ${rStr}`,
      coeffs,
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "circle / circunferencia"],
        ["Standard form / Forma estándar", standard],
        ["Center / Centro", fmtPoint(center.x, center.y)],
        ["Radius / Radio", rStr],
        ["Eccentricity / Excentricidad", "0"],
      ]),
    });
  }

  const ellipseM = q.match(/^(?:[eé]ll?ipse)\s+(?:with\s+|con\s+)?(?:center|centro)\s*\(([^)]+)\),\s*a\s*=\s*([0-9./-]+),\s*b\s*=\s*([0-9./-]+)/i);
  if (ellipseM) {
    const center = parsePoint(ellipseM[1]);
    const a = parseNum(ellipseM[2]);
    const b = parseNum(ellipseM[3]);
    if (!center || !a || !b || a.n <= 0n || b.n <= 0n) return null;
    const a2 = ratMul(a, a), b2 = ratMul(b, b);
    const standard = `(${fmtShift("x", center.x)})²/${ratToPlainString(a2)} + (${fmtShift("y", center.y)})²/${ratToPlainString(b2)} = 1`;
    const latex = `\\frac{${fmtShiftLatex("x", center.x)}^2}{${ratToPlainString(a2)}} + \\frac{${fmtShiftLatex("y", center.y)}^2}{${ratToPlainString(b2)}} = 1`;
    const horizontal = ratCmp(a2, b2) >= 0;
    const major = horizontal ? a : b;
    const minor = horizontal ? b : a;
    const major2 = horizontal ? a2 : b2;
    const minor2 = horizontal ? b2 : a2;
    const c2 = ratSub(major2, minor2);
    const eStr = fmtSqrtRat(ratDiv(c2, major2));
    const cRad = radicalSqrt(c2);
    const foci = cRad !== null
      ? fmtFociOnAxis(cRad, center.x, center.y, horizontal)
      : horizontal
        ? `${fmtPointNum(numR(center.x) - Math.sqrt(numR(c2)), numR(center.y))} and ${fmtPointNum(numR(center.x) + Math.sqrt(numR(c2)), numR(center.y))}`
        : `${fmtPointNum(numR(center.x), numR(center.y) - Math.sqrt(numR(c2)))} and ${fmtPointNum(numR(center.x), numR(center.y) + Math.sqrt(numR(c2)))}`;
    const mutable: Coeffs = {
      A: ratDiv(ONE, a2), B: ZERO, C: ratDiv(ONE, b2),
      D: ratMul(ratNeg(TWO), ratDiv(center.x, a2)),
      E: ratMul(ratNeg(TWO), ratDiv(center.y, b2)),
      F: ratSub(ratAdd(ratDiv(ratMul(center.x, center.x), a2), ratDiv(ratMul(center.y, center.y), b2)), ONE),
    };
    return buildResult({
      query: q,
      interpretation: { en: "Ellipse from center and semi-axes", es: "Elipse a partir del centro y los semiejes" },
      result: { en: `Ellipse: center ${fmtPoint(center.x, center.y)}, foci ${foci}, e = ${eStr}`, es: `Elipse: centro ${fmtPoint(center.x, center.y)}, focos ${foci}, e = ${eStr}` },
      latex,
      steps: [
        { title: { en: "Standard form", es: "Forma estándar" }, detail: { en: "(x - h)²/a² + (y - k)²/b² = 1", es: "(x - h)²/a² + (y - k)²/b² = 1" }, latex },
        { title: { en: "Foci and eccentricity", es: "Focos y excentricidad" }, detail: { en: `c² = a² - b² = ${ratToPlainString(c2)}, e = c/a = ${eStr}, foci ${foci}.`, es: `c² = a² - b² = ${ratToPlainString(c2)}, e = c/a = ${eStr}, focos ${foci}.` } },
      ],
      copyText: `Ellipse: center ${fmtPoint(center.x, center.y)}, foci ${foci}, e=${eStr}`,
      coeffs: mutable,
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "ellipse / elipse"],
        ["Standard form / Forma estándar", standard],
        ["Center / Centro", fmtPoint(center.x, center.y)],
        ["Semi-axes / Semiejes", `${ratToPlainString(major)}, ${ratToPlainString(minor)}`],
        ["Foci / Focos", foci],
        ["Eccentricity / Excentricidad", eStr],
      ]),
    });
  }

  const parabolaM = q.match(/^(?:parabola|par[aá]bola)\s+(?:with\s+|con\s+)?(?:vertex|v[eé]rtice)\s*\(([^)]+)\)(?:,|\s+y)\s*(?:and\s+)?(?:focus|foco)\s*\(([^)]+)\)/i);
  if (parabolaM) {
    const vertex = parsePoint(parabolaM[1]);
    const focus = parsePoint(parabolaM[2]);
    if (!vertex || !focus) return null;
    const dx = ratSub(focus.x, vertex.x);
    const dy = ratSub(focus.y, vertex.y);
    if (isZero(dx) === isZero(dy)) return null;
    const vertical = isZero(dx);
    const p = vertical ? dy : dx;
    const fourP = ratMul(FOUR, p);
    const latex = vertical
      ? `${fmtShiftLatex("x", vertex.x)}^2 = ${ratToPlainString(fourP)}\\,${fmtShiftLatex("y", vertex.y)}`
      : `${fmtShiftLatex("y", vertex.y)}^2 = ${ratToPlainString(fourP)}\\,${fmtShiftLatex("x", vertex.x)}`;
    const directrix = vertical
      ? `y = ${ratToPlainString(ratSub(vertex.y, p))}`
      : `x = ${ratToPlainString(ratSub(vertex.x, p))}`;
    const coeffs: Coeffs = vertical
      ? { A: ONE, B: ZERO, C: ZERO, D: ratMul(ratNeg(TWO), vertex.x), E: ratNeg(fourP), F: ratSub(ratMul(vertex.x, vertex.x), ratMul(fourP, vertex.y)) }
      : { A: ZERO, B: ZERO, C: ONE, D: ratNeg(fourP), E: ratMul(ratNeg(TWO), vertex.y), F: ratSub(ratMul(vertex.y, vertex.y), ratMul(fourP, vertex.x)) };
    const standard = vertical
      ? `(${fmtShift("x", vertex.x)})² = ${ratToPlainString(fourP)}(${fmtShift("y", vertex.y)})`
      : `(${fmtShift("y", vertex.y)})² = ${ratToPlainString(fourP)}(${fmtShift("x", vertex.x)})`;
    return buildResult({
      query: q,
      interpretation: { en: "Parabola from vertex and focus", es: "Parábola a partir del vértice y el foco" },
      result: { en: `Parabola: vertex ${fmtPoint(vertex.x, vertex.y)}, focus ${fmtPoint(focus.x, focus.y)}, directrix ${directrix}`, es: `Parábola: vértice ${fmtPoint(vertex.x, vertex.y)}, foco ${fmtPoint(focus.x, focus.y)}, directriz ${directrix}` },
      latex,
      steps: [
        { title: { en: "Find p", es: "Hallar p" }, detail: { en: `p = ${ratToPlainString(p)}, 4p = ${ratToPlainString(fourP)}.`, es: `p = ${ratToPlainString(p)}, 4p = ${ratToPlainString(fourP)}.` } },
        { title: { en: "Directrix", es: "Directriz" }, detail: { en: `${directrix}`, es: `${directrix}` }, latex },
      ],
      copyText: `Parabola: vertex ${fmtPoint(vertex.x, vertex.y)}, focus ${fmtPoint(focus.x, focus.y)}, directrix ${directrix}, e=1`,
      coeffs,
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "parabola / parábola"],
        ["Standard form / Forma estándar", standard],
        ["Vertex / Vértice", fmtPoint(vertex.x, vertex.y)],
        ["Focus / Foco", fmtPoint(focus.x, focus.y)],
        ["Directrix / Directriz", directrix],
        ["Eccentricity / Excentricidad", "1"],
      ]),
    });
  }

  const hyperbolaM = q.match(/^(?:hyperbola|hip[eé]rbola)\s+(?:with\s+|con\s+)?(?:center|centro)\s*\(([^)]+)\),\s*a\s*=\s*([0-9./-]+),\s*b\s*=\s*([0-9./-]+)/i);
  if (hyperbolaM) {
    const center = parsePoint(hyperbolaM[1]);
    const a = parseNum(hyperbolaM[2]);
    const b = parseNum(hyperbolaM[3]);
    if (!center || !a || !b || a.n <= 0n || b.n <= 0n) return null;
    const a2 = ratMul(a, a), b2 = ratMul(b, b);
    const c2 = ratAdd(a2, b2);
    const eStr = fmtSqrtRat(ratDiv(c2, a2));
    const cRad = radicalSqrt(c2);
    const slopeRad = radicalSqrt(ratDiv(b2, a2));
    const slope = slopeRad !== null ? radicalToString(slopeRad) : fmtNum(Math.sqrt(numR(ratDiv(b2, a2))));
    const foci = cRad !== null
      ? fmtFociOnAxis(cRad, center.x, center.y, true)
      : `${fmtPointNum(numR(center.x) - Math.sqrt(numR(c2)), numR(center.y))} and ${fmtPointNum(numR(center.x) + Math.sqrt(numR(c2)), numR(center.y))}`;
    const cy = ratToPlainString(center.y);
    const cxAbs = ratToPlainString(ratAbs(center.x));
    const asymptote1 = `y = ${cy} + ${slope}(x ${center.x.n < 0n ? "+" : "-"} ${cxAbs})`;
    const asymptote2 = `y = ${cy} - ${slope}(x ${center.x.n < 0n ? "+" : "-"} ${cxAbs})`;
    const latex = `\\frac{${fmtShiftLatex("x", center.x)}^2}{${ratToPlainString(a2)}} - \\frac{${fmtShiftLatex("y", center.y)}^2}{${ratToPlainString(b2)}} = 1`;
    const coeffs: Coeffs = {
      A: ratDiv(ONE, a2), B: ZERO, C: ratNeg(ratDiv(ONE, b2)),
      D: ratMul(ratNeg(TWO), ratDiv(center.x, a2)),
      E: ratMul(TWO, ratDiv(center.y, b2)),
      F: ratSub(ratDiv(ratMul(center.x, center.x), a2), ratAdd(ratDiv(ratMul(center.y, center.y), b2), ONE)),
    };
    const standard = `(${fmtShift("x", center.x)})²/${ratToPlainString(a2)} - (${fmtShift("y", center.y)})²/${ratToPlainString(b2)} = 1`;
    return buildResult({
      query: q,
      interpretation: { en: "Hyperbola from center and semi-axes", es: "Hipérbola a partir del centro y los semiejes" },
      result: { en: `Hyperbola: center ${fmtPoint(center.x, center.y)}, asymptotes y = ±${slope}x, foci ${foci}, e = ${eStr}`, es: `Hipérbola: centro ${fmtPoint(center.x, center.y)}, asíntotas y = ±${slope}x, focos ${foci}, e = ${eStr}` },
      latex,
      steps: [
        { title: { en: "Standard form", es: "Forma estándar" }, detail: { en: "(x - h)²/a² - (y - k)²/b² = 1", es: "(x - h)²/a² - (y - k)²/b² = 1" }, latex },
        { title: { en: "Asymptotes and foci", es: "Asíntotas y focos" }, detail: { en: `c² = a² + b² = ${ratToPlainString(c2)}, e = ${eStr}, foci ${foci}.`, es: `c² = a² + b² = ${ratToPlainString(c2)}, e = ${eStr}, focos ${foci}.` } },
      ],
      copyText: `Hyperbola: asymptotes y = ±${slope}x, foci ${foci}, e=${eStr}`,
      coeffs,
      table: tableFrom(PROP_HEADERS, [
        ["Type / Tipo", "hyperbola / hipérbola"],
        ["Standard form / Forma estándar", standard],
        ["Center / Centro", fmtPoint(center.x, center.y)],
        ["Semi-axes / Semiejes", `${ratToPlainString(a)}, ${ratToPlainString(b)}`],
        ["Foci / Focos", foci],
        ["Eccentricity / Excentricidad", eStr],
        ["Asymptotes / Asíntotas", `${asymptote1}; ${asymptote2}`],
      ]),
    });
  }

  return null;
}

export function solveConics(q: string, opts?: CalcOptions): CalcResult | null {
  void opts;
  try {
    const query = q.trim();
    if (query.length === 0 || query.length > Math.min(CALC_LIMITS.maxInputChars, 500)) return null;
    if (/^(?:solve|resolver|resuelve|resuelva|simplify|simplifica|expand|expande|expandir|factor|factoriza|derivative|derivada|diff|integrate|integral|limit|limite|lim|series|serie|sum|suma|plot|grafica|graph|define|delete|borra|prove|demuestra|run|ejecuta)\b/i.test(query)) return null;

    if (/^(?:circle|[eé]ll?ipse|par[aá]bola|hyperbola|hip[eé]rbola|c[ií]rculo)(?=\s|,|$)/i.test(query)) {
      const d = descriptiveResult(query);
      if (d) return d;
    }

    if (!query.includes("=") || !/[xX]/.test(query) || !/[yY]/.test(query)) return null;
    const c = parseConicEquation(query);
    if (!c || allZero(c)) return null;
    if (isZero(c.A) && isZero(c.B) && isZero(c.C)) return null;

    const disc = discOf(c);
    const K = ratNeg(disc);
    const det4 = det4Of(c);

    if (isZero(det4)) return degenerateResult(query, c, K, disc, det4);

    if (isZero(disc)) {
      if (isZero(c.B)) return parabolaAxisAlignedResult(query, c);
      return rotatedParabolaResult(query, c, ratNeg(c.F));
    }

    const center = centerOf(c, K);
    if (!center) return null;
    const rhs = rhsAt(c, center.h, center.k);

    if (disc.n < 0n) {
      if (signR(ratMul(rhs, c.A)) < 0) return emptyResult(query, c, disc, det4);
      if (isZero(c.B) && ratEq(c.A, c.C)) return circleResult(query, c, center.h, center.k, rhs);
      if (isZero(c.B)) return ellipseResult(query, c, center.h, center.k, rhs);
      return rotatedCentralResult(query, c, center.h, center.k, rhs, disc, det4);
    }
    if (isZero(c.B)) return hyperbolaResult(query, c, center.h, center.k, rhs);
    return rotatedCentralResult(query, c, center.h, center.k, rhs, disc, det4);
  } catch {
    return null;
  }
}
