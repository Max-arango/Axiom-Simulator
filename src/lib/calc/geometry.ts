import { CALC_LIMITS, type CalcOptions, type CalcPod, type CalcResult, type CalcStep, type CalcTable, type Localized } from "./types";
import {
  isZero,
  rat,
  ratAbs,
  ratAdd,
  ratDiv,
  ratMul,
  ratNeg,
  ratFromDecimalString,
  ratSub,
  ratToPlainString,
  type Rational,
} from "./rational";
import { parseSym, type Sym } from "./sym";

type Point = { readonly x: Rational; readonly y: Rational };
type Quad = { readonly a: Rational; readonly b: Rational; readonly c: Rational };

const ZERO = rat(0n);
const ONE = rat(1n);
const TWO = rat(2n);
const FOUR = rat(4n);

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

function numR(r: Rational): number {
  return Number(r.n) / Number(r.d);
}

function fmtNum(x: number): string {
  if (!Number.isFinite(x)) return "0";
  const v = Math.abs(x) < 1e-9 ? 0 : x;
  return Number(v.toFixed(6)).toString();
}

function fmtSqrt(r: Rational): string {
  const exact = sqrtRatExact(r);
  if (exact) return ratToPlainString(exact);
  return `√${ratToPlainString(r)}`;
}

function fmtPoint(p: Point): string {
  return `(${ratToPlainString(p.x)}, ${ratToPlainString(p.y)})`;
}

function fmtLinear(m: Rational, b: Rational): string {
  const ms = m.d === 1n ? m.n.toString() : `(${ratToPlainString(m)})`;
  if (isZero(b)) return `y = ${ms}x`;
  return `y = ${ms}x ${b.n > 0n ? "+" : "-"} ${ratToPlainString(ratAbs(b))}`;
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

function parsePointText(s: string): Point | null {
  const t = s.trim();
  const inner = t.startsWith("(") && t.endsWith(")") ? t.slice(1, -1) : t;
  const parts = inner.split(",");
  if (parts.length !== 2) return null;
  const x = parseNum(parts[0]);
  const y = parseNum(parts[1]);
  if (!x || !y) return null;
  return { x, y };
}

function findPoints(q: string, count: number): readonly Point[] {
  const re = /\(?\s*(-?\d+(?:\.\d+)?(?:\/\d+)?)\s*,\s*(-?\d+(?:\.\d+)?(?:\/\d+)?)\s*\)?/g;
  const pts: Point[] = [];
  let m: RegExpExecArray | null;
  while (pts.length < count && (m = re.exec(q)) !== null) {
    const p = parsePointText(`${m[1]}, ${m[2]}`);
    if (p) pts.push(p);
  }
  return pts;
}

const HEADERS: readonly [Localized, Localized] = [
  { en: "Property", es: "Propiedad" },
  { en: "Value", es: "Valor" },
];

function localizeTableCell(cell: string): Localized {
  const match = /^(.*?) \/ (.*?)( = .+)?$/.exec(cell);
  if (match) {
    const [, enBase, esBase, suffix = ""] = match;
    return { en: `${enBase}${suffix}`, es: `${esBase}${suffix}` };
  }
  return { en: cell, es: cell.replace(/\s+and\s+/g, " y ") };
}

function table(rows: readonly (readonly string[])[]): CalcTable {
  return {
    headers: HEADERS,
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

function resultOf(args: {
  readonly query: string;
  readonly interpretation: Localized;
  readonly result: Localized;
  readonly latex?: string;
  readonly steps: readonly CalcStep[];
  readonly copyText: string;
  readonly table?: CalcTable;
}): CalcResult {
  const interpretation: Localized = {
    en: args.interpretation.en,
    es: spanishConnectors(args.interpretation.es),
  };
  const result: Localized = {
    en: args.result.en,
    es: spanishConnectors(args.result.es),
  };
  const pods: CalcPod[] = [
    {
      id: "input",
      title: { en: "Input interpretation", es: "Interpretación de la entrada" },
      text: interpretation,
      ...(args.latex ? { latex: args.latex } : {}),
    },
    {
      id: "result",
      title: { en: "Result", es: "Resultado" },
      text: result,
      ...(args.latex ? { latex: args.latex } : {}),
    },
  ];
  if (args.table) pods.push({ id: "properties", title: { en: "Properties", es: "Propiedades" }, table: args.table });
  return {
    ok: true,
    domain: "geometry",
    query: args.query,
    interpretation,
    result,
    ...(args.latex ? { latex: args.latex } : {}),
    steps: args.steps.slice(0, CALC_LIMITS.maxSteps).map(localizeStep),
    copyText: args.copyText,
    pods,
  };
}

function distanceResult(q: string, p1: Point, p2: Point): CalcResult {
  const dx = ratSub(p2.x, p1.x);
  const dy = ratSub(p2.y, p1.y);
  const d2 = ratAdd(ratMul(dx, dx), ratMul(dy, dy));
  const exact = sqrtRatExact(d2);
  const dist = exact ? ratToPlainString(exact) : `${fmtSqrt(d2)} ≈ ${fmtNum(Math.sqrt(numR(d2)))}`;
  const latex = `d = \\sqrt{(${ratToPlainString(dx)})^2 + (${ratToPlainString(dy)})^2}`;
  return resultOf({
    query: q,
    interpretation: { en: `Distance between ${fmtPoint(p1)} and ${fmtPoint(p2)}`, es: `Distancia entre ${fmtPoint(p1)} y ${fmtPoint(p2)}` },
    result: { en: `Distance: ${dist}`, es: `Distancia: ${dist}` },
    latex,
    steps: [
      { title: { en: "Distance formula", es: "Fórmula de la distancia" }, detail: { en: "d = √((x₂ - x₁)² + (y₂ - y₁)²)", es: "d = √((x₂ - x₁)² + (y₂ - y₁)²)" }, latex: "d = \\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}" },
      { title: { en: "Substitute", es: "Sustituir" }, detail: { en: `Δx = ${ratToPlainString(dx)}, Δy = ${ratToPlainString(dy)}, d² = ${ratToPlainString(d2)}`, es: `Δx = ${ratToPlainString(dx)}, Δy = ${ratToPlainString(dy)}, d² = ${ratToPlainString(d2)}` }, latex },
      { title: { en: "Compute", es: "Calcular" }, detail: { en: `d = ${dist}`, es: `d = ${dist}` }, latex: `d = ${dist.replace("√", "\\sqrt{").replace(" ≈", "} \\approx")}` },
    ],
    copyText: exact ? ratToPlainString(exact) : fmtNum(Math.sqrt(numR(d2))),
    table: table([
      ["Distance / Distancia", dist],
      ["Δx", ratToPlainString(dx)],
      ["Δy", ratToPlainString(dy)],
    ]),
  });
}

function midpointResult(q: string, p1: Point, p2: Point): CalcResult {
  const m: Point = {
    x: ratDiv(ratAdd(p1.x, p2.x), TWO),
    y: ratDiv(ratAdd(p1.y, p2.y), TWO),
  };
  const coordStr = fmtPoint(m);
  const latex = `M = \\left(\\frac{${ratToPlainString(p1.x)}+${ratToPlainString(p2.x)}}{2}, \\frac{${ratToPlainString(p1.y)}+${ratToPlainString(p2.y)}}{2}\\right) = \\left(${ratToPlainString(m.x)}, ${ratToPlainString(m.y)}\\right)`;
  return resultOf({
    query: q,
    interpretation: { en: `Midpoint between ${fmtPoint(p1)} and ${fmtPoint(p2)}`, es: `Punto medio entre ${fmtPoint(p1)} y ${fmtPoint(p2)}` },
    result: { en: `Midpoint: ${coordStr}`, es: `Punto medio: ${coordStr}` },
    latex,
    steps: [
      { title: { en: "Midpoint formula", es: "Fórmula del punto medio" }, detail: { en: "M = ((x₁ + x₂)/2, (y₁ + y₂)/2)", es: "M = ((x₁ + x₂)/2, (y₁ + y₂)/2)" }, latex: "M = \\left(\\frac{x_1+x_2}{2},\\frac{y_1+y_2}{2}\\right)" },
      { title: { en: "Substitute and simplify", es: "Sustituir y simplificar" }, detail: { en: `${fmtPoint(p1)} and ${fmtPoint(p2)} → ${coordStr}`, es: `${fmtPoint(p1)} y ${fmtPoint(p2)} → ${coordStr}` }, latex },
    ],
    copyText: `(${ratToDecimal(m.x)}, ${ratToDecimal(m.y)})`,
    table: table([["Midpoint / Punto medio", coordStr]]),
  });
}

function ratToDecimal(r: Rational): string {
  if (r.d === 1n) return r.n.toString();
  return fmtNum(numR(r));
}

function slopeResult(q: string, p1: Point, p2: Point): CalcResult {
  const dx = ratSub(p2.x, p1.x);
  const dy = ratSub(p2.y, p1.y);
  const latex = `m = \\frac{${ratToPlainString(dy)}}{${ratToPlainString(dx)}}`;
  const steps: CalcStep[] = [
    { title: { en: "Slope formula", es: "Fórmula de la pendiente" }, detail: { en: "m = (y₂ - y₁)/(x₂ - x₁)", es: "m = (y₂ - y₁)/(x₂ - y₁)" }, latex: "m = \\frac{y_2-y_1}{x_2-x_1}" },
    { title: { en: "Substitute", es: "Sustituir" }, detail: { en: `Δy = ${ratToPlainString(dy)}, Δx = ${ratToPlainString(dx)}`, es: `Δy = ${ratToPlainString(dy)}, Δx = ${ratToPlainString(dx)}` }, latex },
  ];
  if (isZero(dx)) {
    const xLine = `x = ${ratToPlainString(p1.x)}`;
    steps.push({ title: { en: "Vertical line", es: "Recta vertical" }, detail: { en: "Δx = 0, the slope is undefined.", es: "Δx = 0, la pendiente es indefinida." }, latex: xLine });
    return resultOf({
      query: q,
      interpretation: { en: `Slope of line through ${fmtPoint(p1)} and ${fmtPoint(p2)}`, es: `Pendiente de la recta por ${fmtPoint(p1)} y ${fmtPoint(p2)}` },
      result: { en: "Slope: undefined (vertical line)", es: "Pendiente: indefinida (recta vertical)" },
      steps,
      copyText: "undefined",
      table: table([["Line / Recta", xLine], ["Slope / Pendiente", "undefined / indefinida"]]),
    });
  }
  const m = ratDiv(dy, dx);
  const mStr = ratToPlainString(m);
  steps.push({ title: { en: "Compute", es: "Calcular" }, detail: { en: `m = ${mStr}`, es: `m = ${mStr}` }, latex: `m = ${mStr}` });
  return resultOf({
    query: q,
    interpretation: { en: `Slope of line through ${fmtPoint(p1)} and ${fmtPoint(p2)}`, es: `Pendiente de la recta por ${fmtPoint(p1)} y ${fmtPoint(p2)}` },
    result: { en: `Slope: ${mStr}`, es: `Pendiente: ${mStr}` },
    latex: `m = ${mStr}`,
    steps,
    copyText: mStr,
    table: table([["Slope / Pendiente", mStr], ["Δx", ratToPlainString(dx)], ["Δy", ratToPlainString(dy)]]),
  });
}

function lineResult(q: string, p1: Point, p2: Point): CalcResult {
  const dx = ratSub(p2.x, p1.x);
  const dy = ratSub(p2.y, p1.y);
  if (isZero(dx)) {
    const equation = `x = ${ratToPlainString(p1.x)}`;
    return resultOf({
      query: q,
      interpretation: { en: `Line through ${fmtPoint(p1)} and ${fmtPoint(p2)}`, es: `Recta que pasa por ${fmtPoint(p1)} y ${fmtPoint(p2)}` },
      result: { en: `Line: ${equation}`, es: `Recta: ${equation}` },
      latex: `x = ${ratToPlainString(p1.x)}`,
      steps: [
        { title: { en: "Vertical line", es: "Recta vertical" }, detail: { en: `Both points have x = ${ratToPlainString(p1.x)}.`, es: `Ambos puntos tienen x = ${ratToPlainString(p1.x)}.` }, latex: `x = ${ratToPlainString(p1.x)}` },
      ],
      copyText: equation,
      table: table([["Equation / Ecuación", equation], ["Slope / Pendiente", "undefined / indefinida"]]),
    });
  }
  const m = ratDiv(dy, dx);
  const b = ratSub(p1.y, ratMul(m, p1.x));
  const equation = fmtLinear(m, b);
  const genC = ratSub(ratMul(dx, p1.y), ratMul(dy, p1.x));
  const gen = `${ratToPlainString(dy)}x - (${ratToPlainString(dx)})y ${genC.n >= 0n ? "+" : "-"} ${ratToPlainString(ratAbs(genC))} = 0`;
  const latex = `y = ${ratToPlainString(m)}x ${b.n >= 0n ? "+" : "-"} ${ratToPlainString(ratAbs(b))}`;
  return resultOf({
    query: q,
    interpretation: { en: `Line through ${fmtPoint(p1)} and ${fmtPoint(p2)}`, es: `Recta que pasa por ${fmtPoint(p1)} y ${fmtPoint(p2)}` },
    result: { en: `Line: ${equation}`, es: `Recta: ${equation}` },
    latex,
    steps: [
      { title: { en: "Slope", es: "Pendiente" }, detail: { en: `m = (${ratToPlainString(p2.y)} - ${ratToPlainString(p1.y)})/(${ratToPlainString(p2.x)} - ${ratToPlainString(p1.x)}) = ${ratToPlainString(m)}`, es: `m = (${ratToPlainString(p2.y)} - ${ratToPlainString(p1.y)})/(${ratToPlainString(p2.x)} - ${ratToPlainString(p1.x)}) = ${ratToPlainString(m)}` }, latex: `m = \\frac{${ratToPlainString(dy)}}{${ratToPlainString(dx)}} = ${ratToPlainString(m)}` },
      { title: { en: "Point-slope form", es: "Forma punto-pendiente" }, detail: { en: `y - (${ratToPlainString(p1.y)}) = ${ratToPlainString(m)}(x - (${ratToPlainString(p1.x)}))`, es: `y - (${ratToPlainString(p1.y)}) = ${ratToPlainString(m)}(x - (${ratToPlainString(p1.x)}))` }, latex: `y - ${ratToPlainString(p1.y)} = ${ratToPlainString(m)}\\left(x - ${ratToPlainString(p1.x)}\\right)` },
      { title: { en: "Slope-intercept form", es: "Forma pendiente-intercepto" }, detail: { en: `y = ${ratToPlainString(m)}x ${b.n >= 0n ? "+" : "-"} ${ratToPlainString(ratAbs(b))}`, es: `y = ${ratToPlainString(m)}x ${b.n >= 0n ? "+" : "-"} ${ratToPlainString(ratAbs(b))}` }, latex },
      { title: { en: "General form", es: "Forma general" }, detail: { en: gen, es: gen }, latex: `${ratToPlainString(dy)}x - ${ratToPlainString(dx)}y + ${ratToPlainString(genC)} = 0` },
    ],
    copyText: equation,
    table: table([
      ["Equation / Ecuación", equation],
      ["Slope / Pendiente", ratToPlainString(m)],
      ["y-intercept / Ordenada al origen", ratToPlainString(b)],
      ["General form / Forma general", gen],
    ]),
  });
}

function circleThreePointsResult(q: string, pts: readonly [Point, Point, Point]): CalcResult {
  const [p1, p2, p3] = pts;
  const a1 = ratMul(TWO, ratSub(p2.x, p1.x));
  const b1 = ratMul(TWO, ratSub(p2.y, p1.y));
  const c1 = ratSub(
    ratAdd(ratMul(p2.x, p2.x), ratMul(p2.y, p2.y)),
    ratAdd(ratMul(p1.x, p1.x), ratMul(p1.y, p1.y)),
  );
  const a2 = ratMul(TWO, ratSub(p3.x, p1.x));
  const b2 = ratMul(TWO, ratSub(p3.y, p1.y));
  const c2 = ratSub(
    ratAdd(ratMul(p3.x, p3.x), ratMul(p3.y, p3.y)),
    ratAdd(ratMul(p1.x, p1.x), ratMul(p1.y, p1.y)),
  );
  const det = ratSub(ratMul(a1, b2), ratMul(a2, b1));
  if (isZero(det)) {
    return {
      ok: false,
      query: q,
      code: "domain",
      error: { en: "The three points are collinear; no circle passes through them.", es: "Los tres puntos son colineales; ninguna circunferencia pasa por ellos." },
    };
  }
  const h = ratDiv(ratSub(ratMul(c1, b2), ratMul(c2, b1)), det);
  const k = ratDiv(ratSub(ratMul(a1, c2), ratMul(a2, c1)), det);
  const r2 = ratAdd(ratMul(ratSub(p1.x, h), ratSub(p1.x, h)), ratMul(ratSub(p1.y, k), ratSub(p1.y, k)));
  const r = fmtSqrt(r2);
  const center = `(${ratToPlainString(h)}, ${ratToPlainString(k)})`;
  const latex = `\\left(x ${h.n >= 0n ? "-" : "+"} ${ratToPlainString(ratAbs(h))}\\right)^2 + \\left(y ${k.n >= 0n ? "-" : "+"} ${ratToPlainString(ratAbs(k))}\\right)^2 = ${ratToPlainString(r2)}`;
  return resultOf({
    query: q,
    interpretation: { en: `Circle through ${fmtPoint(p1)}, ${fmtPoint(p2)}, ${fmtPoint(p3)}`, es: `Circunferencia por ${fmtPoint(p1)}, ${fmtPoint(p2)}, ${fmtPoint(p3)}` },
    result: { en: `Circle: center ${center}, radius ${r}`, es: `Circunferencia: centro ${center}, radio ${r}` },
    latex,
    steps: [
      { title: { en: "Set up the linear system", es: "Plantear el sistema lineal" }, detail: { en: `${ratToPlainString(a1)}h + ${ratToPlainString(b1)}k = ${ratToPlainString(c1)} and ${ratToPlainString(a2)}h + ${ratToPlainString(b2)}k = ${ratToPlainString(c2)}`, es: `${ratToPlainString(a1)}h + ${ratToPlainString(b1)}k = ${ratToPlainString(c1)} y ${ratToPlainString(a2)}h + ${ratToPlainString(b2)}k = ${ratToPlainString(c2)}` }, latex: `\\begin{cases}${ratToPlainString(a1)}h + ${ratToPlainString(b1)}k = ${ratToPlainString(c1)} \\\\ ${ratToPlainString(a2)}h + ${ratToPlainString(b2)}k = ${ratToPlainString(c2)}\\end{cases}` },
      { title: { en: "Solve for the center", es: "Resolver el centro" }, detail: { en: `det = ${ratToPlainString(det)} ≠ 0 → center ${center}`, es: `det = ${ratToPlainString(det)} ≠ 0 → centro ${center}` }, latex: `(h, k) = ${center}` },
      { title: { en: "Compute the radius", es: "Calcular el radio" }, detail: { en: `r² = ${ratToPlainString(r2)}, r = ${r}`, es: `r² = ${ratToPlainString(r2)}, r = ${r}` }, latex },
    ],
    copyText: `Circle: center ${center}, radius ${r}`,
    table: table([
      ["Center / Centro", center],
      ["Radius / Radio", r],
      ["Radius² / Radio²", ratToPlainString(r2)],
    ]),
  });
}

function quadFromSym(sym: Sym, depth: number): Quad | null {
  if (depth > CALC_LIMITS.maxDepth) return null;
  const Z: Quad = { a: ZERO, b: ZERO, c: ZERO };
  switch (sym.kind) {
    case "num":
      return { a: ZERO, b: ZERO, c: sym.value };
    case "const":
      return null;
    case "var":
      return sym.name === "x" ? { a: ZERO, b: ONE, c: ZERO } : null;
    case "neg": {
      const q = quadFromSym(sym.arg, depth + 1);
      return q ? { a: ratNeg(q.a), b: ratNeg(q.b), c: ratNeg(q.c) } : null;
    }
    case "add": {
      let acc = Z;
      for (const arg of sym.args) {
        const q = quadFromSym(arg, depth + 1);
        if (!q) return null;
        acc = { a: ratAdd(acc.a, q.a), b: ratAdd(acc.b, q.b), c: ratAdd(acc.c, q.c) };
      }
      return acc;
    }
    case "mul": {
      let acc: Quad = { a: ZERO, b: ZERO, c: ONE };
      for (const arg of sym.args) {
        const q = quadFromSym(arg, depth + 1);
        if (!q) return null;
        const next = quadMul(acc, q);
        if (!next) return null;
        acc = next;
      }
      return acc;
    }
    case "div": {
      const num = quadFromSym(sym.left, depth + 1);
      const den = quadFromSym(sym.right, depth + 1);
      if (!num || !den || !isZero(den.a) || !isZero(den.b) || isZero(den.c)) return null;
      return { a: ratDiv(num.a, den.c), b: ratDiv(num.b, den.c), c: ratDiv(num.c, den.c) };
    }
    case "pow": {
      if (sym.exp.kind !== "num" || sym.exp.value.d !== 1n) return null;
      const base = quadFromSym(sym.base, depth + 1);
      if (!base) return null;
      if (sym.exp.value.n === 0n) return { a: ZERO, b: ZERO, c: ONE };
      if (sym.exp.value.n === 1n) return base;
      if (sym.exp.value.n === 2n) return quadMul(base, base);
      return null;
    }
    case "call":
      return null;
  }
}

function quadMul(p: Quad, q: Quad): Quad | null {
  if (!isZero(ratMul(p.a, q.a))) return null;
  return {
    a: ratAdd(ratAdd(ratMul(p.a, q.c), ratMul(p.b, q.b)), ratMul(p.c, q.a)),
    b: ratAdd(ratMul(p.b, q.c), ratMul(p.c, q.b)),
    c: ratMul(p.c, q.c),
  };
}

function vertexFormResult(q: string): CalcResult | null {
  const m = q.match(/^(?:vertex form of|forma (?:de )?v[eé]rtice de)\s+(.+)$/i);
  if (!m) return null;
  let expr = m[1].trim();
  const yEq = /^(?:y\s*=\s*|f\(x\)\s*=\s*)(.+)$/i.exec(expr);
  if (yEq) expr = yEq[1].trim();
  const parsed = parseSym(expr.toLowerCase());
  if (!parsed.ok) return null;
  const quad = quadFromSym(parsed.expr, 0);
  if (!quad || isZero(quad.a)) return null;
  const h = ratDiv(ratNeg(quad.b), ratMul(TWO, quad.a));
  const k = ratSub(quad.c, ratDiv(ratMul(quad.b, quad.b), ratMul(FOUR, quad.a)));
  const p = ratDiv(ONE, ratMul(FOUR, quad.a));
  const vertex: Point = { x: h, y: k };
  const aStr = ratToPlainString(quad.a);
  const hShift = h.n >= 0n ? `- ${ratToPlainString(h)}` : `+ ${ratToPlainString(ratAbs(h))}`;
  const kSign = k.n >= 0n ? "+" : "-";
  const standard = `${aStr}(x ${hShift})² ${kSign} ${ratToPlainString(ratAbs(k))}`;
  const latex = `${aStr === "1" ? "" : aStr}\\left(x ${hShift}\\right)^2 ${kSign} ${ratToPlainString(ratAbs(k))}`;
  const focus: Point = { x: h, y: ratAdd(k, p) };
  const directrix = `y = ${ratToPlainString(ratSub(k, p))}`;
  const extremum = quad.a.n > 0n
    ? { en: "minimum", es: "mínimo" }
    : { en: "maximum", es: "máximo" };
  return resultOf({
    query: q,
    interpretation: { en: `Vertex form of ${expr}`, es: `Forma vértice de ${expr}` },
    result: { en: `Vertex form: ${standard}, vertex ${fmtPoint(vertex)}`, es: `Forma vértice: ${standard}, vértice ${fmtPoint(vertex)}` },
    latex,
    steps: [
      { title: { en: "Identify coefficients", es: "Identificar coeficientes" }, detail: { en: `a = ${aStr}, b = ${ratToPlainString(quad.b)}, c = ${ratToPlainString(quad.c)}`, es: `a = ${aStr}, b = ${ratToPlainString(quad.b)}, c = ${ratToPlainString(quad.c)}` } },
      { title: { en: "Complete the square", es: "Completar el cuadrado" }, detail: { en: `h = -b/(2a) = ${ratToPlainString(h)}, k = c - b²/(4a) = ${ratToPlainString(k)}`, es: `h = -b/(2a) = ${ratToPlainString(h)}, k = c - b²/(4a) = ${ratToPlainString(k)}` }, latex },
      { title: { en: "Read vertex", es: "Leer el vértice" }, detail: { en: `Vertex ${fmtPoint(vertex)}, axis x = ${ratToPlainString(h)}, ${extremum.en} ${ratToPlainString(k)}.`, es: `Vértice ${fmtPoint(vertex)}, eje x = ${ratToPlainString(h)}, ${extremum.es} ${ratToPlainString(k)}.` } },
    ],
    copyText: `${standard}, vertex ${fmtPoint(vertex)}`,
    table: table([
      ["Vertex form / Forma vértice", standard],
      ["Vertex / Vértice", fmtPoint(vertex)],
      ["Axis / Eje", `x = ${ratToPlainString(h)}`],
      ["Extremum / Extremo", `${extremum.en} / ${extremum.es} = ${ratToPlainString(k)}`],
      ["Focus / Foco", fmtPoint(focus)],
      ["Directrix / Directriz", directrix],
    ]),
  });
}

function circleAreaResult(q: string, r: Rational): CalcResult {
  const r2 = ratMul(r, r);
  const coeff = ratToPlainString(r2);
  const area = coeff === "1" ? "π" : `${coeff}π`;
  const latex = `A = ${coeff === "1" ? "" : coeff}\\pi \\approx ${fmtNum(Math.PI * numR(r2))}`;
  return resultOf({
    query: q,
    interpretation: { en: `Area of a circle with radius ${ratToPlainString(r)}`, es: `Área de un círculo de radio ${ratToPlainString(r)}` },
    result: { en: `Area: ${area}`, es: `Área: ${area}` },
    latex,
    steps: [
      { title: { en: "Area formula", es: "Fórmula del área" }, detail: { en: "A = πr²", es: "A = πr²" }, latex: "A = \\pi r^2" },
      { title: { en: "Substitute", es: "Sustituir" }, detail: { en: `r = ${ratToPlainString(r)} → A = π · ${ratToPlainString(r2)}`, es: `r = ${ratToPlainString(r)} → A = π · ${ratToPlainString(r2)}` }, latex },
      { title: { en: "Compute", es: "Calcular" }, detail: { en: `A = ${area} ≈ ${fmtNum(Math.PI * numR(r2))}`, es: `A = ${area} ≈ ${fmtNum(Math.PI * numR(r2))}` } },
    ],
    copyText: area,
    table: table([
      ["Exact / Exacto", area],
      ["Approximate / Aproximado", fmtNum(Math.PI * numR(r2))],
    ]),
  });
}

function sphereVolumeResult(q: string, r: Rational): CalcResult {
  const r3 = ratMul(ratMul(r, r), r);
  const num = ratMul(FOUR, r3);
  const vol = num.d === 1n ? `${num.n.toString()}π/3` : `(${ratToPlainString(num)})π/3`;
  const latex = `V = \\frac{4}{3}\\pi (${ratToPlainString(r)})^3 = \\frac{${ratToPlainString(num)}\\pi}{3} \\approx ${fmtNum(4 * Math.PI * numR(r3) / 3)}`;
  return resultOf({
    query: q,
    interpretation: { en: `Volume of a sphere with radius ${ratToPlainString(r)}`, es: `Volumen de una esfera de radio ${ratToPlainString(r)}` },
    result: { en: `Volume: ${vol}`, es: `Volumen: ${vol}` },
    latex,
    steps: [
      { title: { en: "Volume formula", es: "Fórmula del volumen" }, detail: { en: "V = (4/3)πr³", es: "V = (4/3)πr³" }, latex: "V = \\frac{4}{3}\\pi r^3" },
      { title: { en: "Substitute and compute", es: "Sustituir y calcular" }, detail: { en: `r³ = ${ratToPlainString(r3)} → V = ${vol}`, es: `r³ = ${ratToPlainString(r3)} → V = ${vol}` }, latex },
    ],
    copyText: vol,
    table: table([
      ["Exact / Exacto", vol],
      ["Approximate / Aproximado", fmtNum(4 * Math.PI * numR(r3) / 3)],
    ]),
  });
}

export function solveGeometry(q: string, opts?: CalcOptions): CalcResult | null {
  void opts;
  try {
    const query = q.trim();
    if (query.length === 0 || query.length > Math.min(CALC_LIMITS.maxInputChars, 500)) return null;
    const low = query.toLowerCase();

    if (/^(?:vertex form of|forma (?:de )?v[eé]rtice de)\b/i.test(query)) {
      return vertexFormResult(query);
    }

    if (/^(?:distance|distancia)\b/i.test(query)) {
      const pts = findPoints(query, 2);
      if (pts.length === 2) return distanceResult(query, pts[0], pts[1]);
      return null;
    }

    if (/^(?:midpoint|punto medio)\b/i.test(query)) {
      const pts = findPoints(query, 2);
      if (pts.length === 2) return midpointResult(query, pts[0], pts[1]);
      return null;
    }

    if (/^(?:slope|pendiente)\b/i.test(query)) {
      const pts = findPoints(query, 2);
      if (pts.length === 2) return slopeResult(query, pts[0], pts[1]);
      return null;
    }

    if (/^(?:line through|recta que pasa|recta por)\b/i.test(query)) {
      const pts = findPoints(query, 2);
      if (pts.length === 2) return lineResult(query, pts[0], pts[1]);
      return null;
    }

    if (/^(?:circle through|c[ií]rculo que pasa)\b/i.test(query)) {
      const pts = findPoints(query, 3);
      if (pts.length === 3) return circleThreePointsResult(query, [pts[0], pts[1], pts[2]]);
      return null;
    }

    const areaM = /^(?:area of a circle with radius|area of a circle of radius|[aá]rea de un c[ií]rculo de radio)\s+([0-9./-]+)$/i.exec(query);
    if (areaM) {
      const r = parseNum(areaM[1]);
      if (r && r.n > 0n) return circleAreaResult(query, r);
      return null;
    }

    const volM = /^(?:volume of a sphere with radius|volume of a sphere of radius|volumen de una esfera de radio)\s+([0-9./-]+)$/i.exec(query);
    if (volM) {
      const r = parseNum(volM[1]);
      if (r && r.n > 0n) return sphereVolumeResult(query, r);
      return null;
    }

    void low;
    return null;
  } catch {
    return null;
  }
}
