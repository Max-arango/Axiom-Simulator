import {
  parseSym,
  simplifySym,
  symToPlain,
  symToLatex,
  symNum,
  symVar,
  symAdd,
  symMul,
  symDiv,
  symPow,
  symNeg,
  symCall,
  substitute,
  freeVars,
  countNodes,
  type Sym,
} from "./sym";
import {
  RAT_ONE,
  RAT_ZERO,
  rat,
  ratAbs,
  ratAdd,
  ratCmp,
  ratDiv,
  ratMul,
  ratNeg,
  ratPowInt,
  ratSub,
  ratToPlainString,
  isZero,
  type Rational,
} from "./rational";
import {
  calcError,
  capSteps,
  type CalcFunctionDef,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type CalcPod,
  type Localized,
  CALC_LIMITS,
} from "./types";
import { buildTaylorPlot } from "./plot";
import { expandDefinedCalls, hasUnknownWords } from "./functions";

interface SeriesOptions {
  readonly var?: string;
  readonly order?: number;
  readonly definitions?: readonly CalcFunctionDef[];
}

const MAX_SERIES_NODES = 4000;
const MAX_SUM_TERMS = 500;
const MAX_FACTORIAL = CALC_LIMITS.maxSeriesOrder;

function locale(en: string, es: string): Localized {
  return { en, es };
}

function step(title: Localized, detail: Localized, mono?: string): CalcStep {
  return mono === undefined ? { title, detail } : { title, detail, mono };
}

function failUnsupported(query: string, en: string, es: string, hintEn: string, hintEs: string): CalcResult {
  return calcError(query, "unsupported", locale(en, es), locale(hintEn, hintEs));
}

function normalizeQuery(q: string): string {
  return q
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/∞/g, "infinity")
    .replace(/π/g, "pi")
    .replace(/−|–/g, "-")
    .replace(/·|×|⋅/g, "*")
    .replace(/÷/g, "/")
    .replace(/[¿?¡!,;]+/g, " ")
    .replace(/\s+/g, " ");
}

function asRational(e: Sym): Rational | null {
  switch (e.kind) {
    case "num":
      return e.value;
    case "neg": {
      const c = asRational(e.arg);
      return c === null ? null : ratNeg(c);
    }
    case "add": {
      let sum = RAT_ZERO;
      for (const a of e.args) {
        const c = asRational(a);
        if (c === null) return null;
        sum = ratAdd(sum, c);
      }
      return sum;
    }
    case "mul": {
      let product = RAT_ONE;
      for (const a of e.args) {
        const c = asRational(a);
        if (c === null) return null;
        product = ratMul(product, c);
      }
      return product;
    }
    case "div": {
      const l = asRational(e.left);
      const r = asRational(e.right);
      if (l === null || r === null || isZero(r)) return null;
      return ratDiv(l, r);
    }
    case "pow": {
      const b = asRational(e.base);
      const ex = asRational(e.exp);
      if (b === null || ex === null || ex.d !== 1n) return null;
      const abs = ex.n < 0n ? -ex.n : ex.n;
      if (abs > BigInt(CALC_LIMITS.maxExponent)) return null;
      if (isZero(b) && ex.n < 0n) return null;
      try {
        return ratPowInt(b, ex.n);
      } catch {
        return null;
      }
    }
    default:
      return null;
  }
}

function signOfRational(r: Rational): -1 | 0 | 1 {
  return r.n < 0n ? -1 : r.n > 0n ? 1 : 0;
}

function splitSymSign(term: Sym): { negative: boolean; positive: Sym } {
  if (term.kind === "neg") return { negative: true, positive: term.arg };
  if (term.kind === "num" && term.value.n < 0n) {
    return { negative: true, positive: symNum(ratNeg(term.value)) };
  }
  if (
    term.kind === "mul" &&
    term.args.length > 0 &&
    term.args[0].kind === "num" &&
    term.args[0].value.n < 0n
  ) {
    const rest: Sym[] = [...term.args];
    const r = rest[0];
    if (r.kind === "num") {
      const abs = ratAbs(r.value);
      rest[0] = abs.n === 1n && abs.d === 1n ? symNum(1) : symNum(abs);
    }
    return { negative: true, positive: symMul(...rest) };
  }
  if (term.kind === "div") {
    const left = splitSymSign(term.left);
    if (left.negative) {
      return { negative: true, positive: symDiv(left.positive, term.right) };
    }
  }
  if (
    term.kind === "div" &&
    term.left.kind === "mul" &&
    term.left.args.length > 0 &&
    term.left.args[0].kind === "num" &&
    term.left.args[0].value.n < 0n
  ) {
    const rest: Sym[] = [...term.left.args];
    const r = rest[0];
    if (r.kind === "num") {
      const abs = ratAbs(r.value);
      rest[0] = abs.n === 1n && abs.d === 1n ? symNum(1) : symNum(abs);
    }
    return { negative: true, positive: symDiv(symMul(...rest), term.right) };
  }
  return { negative: false, positive: term };
}

function formatTerms(terms: readonly Sym[], latex: boolean, compactMinus: boolean): string {
  if (terms.length === 0) return "0";
  const printer = latex ? symToLatex : symToPlain;
  let out = "";
  for (let i = 0; i < terms.length; i++) {
    const { negative, positive } = splitSymSign(terms[i]);
    const s = printer(simplifySym(positive));
    if (i === 0) out += negative ? `-${s}` : s;
    else if (negative) out += compactMinus ? ` -${s}` : ` - ${s}`;
    else out += ` + ${s}`;
  }
  return out;
}

function factorialBigInt(n: number): bigint {
  let f = 1n;
  for (let i = 2; i <= n; i++) f *= BigInt(i);
  return f;
}

function diffOne(e: Sym, varName: string): Sym | null {
  switch (e.kind) {
    case "num":
    case "const":
      return symNum(RAT_ZERO);
    case "var":
      return symNum(e.name === varName ? 1 : 0);
    case "neg": {
      const d = diffOne(e.arg, varName);
      return d === null ? null : symNeg(d);
    }
    case "add": {
      const ds: Sym[] = [];
      for (const a of e.args) {
        const d = diffOne(a, varName);
        if (d === null) return null;
        ds.push(d);
      }
      return simplifySym(symAdd(...ds));
    }
    case "mul": {
      const terms: Sym[] = [];
      for (let i = 0; i < e.args.length; i++) {
        const factors: (Sym | null)[] = e.args.map((a, j) => (i === j ? diffOne(a, varName) : a));
        if (factors.some((f) => f === null)) return null;
        terms.push(simplifySym(symMul(...(factors as Sym[]))));
      }
      return simplifySym(symAdd(...terms));
    }
    case "div": {
      const u = e.left;
      const v = e.right;
      const uPrime = diffOne(u, varName);
      const vPrime = diffOne(v, varName);
      if (uPrime === null || vPrime === null) return null;
      return simplifySym(
        symDiv(symAdd(symMul(uPrime, v), symNeg(symMul(u, vPrime))), symPow(v, symNum(2))),
      );
    }
    case "pow": {
      if (freeVars(e.exp).includes(varName)) {
        if (e.base.kind === "const" && e.base.name === "e") {
          const expPrime = diffOne(e.exp, varName);
          return expPrime === null ? null : simplifySym(symMul(e, expPrime));
        }
        return null;
      }
      const ex = asRational(e.exp);
      if (ex === null) return null;
      if (isZero(ex)) return symNum(RAT_ZERO);
      const basePrime = diffOne(e.base, varName);
      if (basePrime === null) return null;
      return simplifySym(
        symMul(e.exp, symPow(e.base, symNum(ratSub(ex, RAT_ONE))), basePrime),
      );
    }
    case "call": {
      const name = e.name.toLowerCase();
      if (e.args.length !== 1) return null;
      const arg = e.args[0];
      const argPrime = diffOne(arg, varName);
      if (argPrime === null) return null;
      switch (name) {
        case "sin":
          return simplifySym(symMul(symCall("cos", arg), argPrime));
        case "cos":
          return simplifySym(symMul(symNeg(symCall("sin", arg)), argPrime));
        case "tan":
          return simplifySym(
            symMul(symAdd(symNum(1), symPow(symCall("tan", arg), symNum(2))), argPrime),
          );
        case "exp":
          return simplifySym(symMul(symCall("exp", arg), argPrime));
        case "ln":
          return simplifySym(symDiv(argPrime, arg));
        case "sqrt":
          return simplifySym(symDiv(argPrime, symMul(symNum(2), symCall("sqrt", arg))));
        case "sec":
          return simplifySym(symMul(symCall("sec", arg), symCall("tan", arg), argPrime));
        case "csc":
          return simplifySym(
            symNeg(symMul(symCall("csc", arg), symCall("cot", arg), argPrime)),
          );
        case "cot":
          return simplifySym(
            symNeg(symMul(
              symAdd(symNum(1), symPow(symCall("cot", arg), symNum(2))),
              argPrime,
            )),
          );
        case "sinh":
          return simplifySym(symMul(symCall("cosh", arg), argPrime));
        case "cosh":
          return simplifySym(symMul(symCall("sinh", arg), argPrime));
        default:
          return null;
      }
    }
  }
}

function oneVar(expr: Sym, preferred: string | undefined): string | null {
  if (preferred !== undefined) return preferred;
  const vars = freeVars(expr);
  if (vars.length === 0) return "x";
  if (vars.includes("x")) return "x";
  if (vars.length === 1) return vars[0] ?? null;
  return null;
}

function makeSuccess(args: {
  readonly query: string;
  readonly interpretation: Localized;
  readonly result: Localized;
  readonly latex?: string;
  readonly steps: readonly CalcStep[];
  readonly assumptions: Localized;
  readonly inputLatex: string;
  readonly plot?: ReturnType<typeof buildTaylorPlot>;
}): CalcSuccess {
  const pods: CalcPod[] = [
    {
      id: "input",
      title: locale("Input interpretation", "Interpretación de la entrada"),
      latex: args.inputLatex,
    },
    {
      id: "result",
      title: locale("Result", "Resultado"),
      text: args.result,
      latex: args.latex,
    },
    {
      id: "assuming",
      title: locale("Assumptions", "Suposiciones"),
      text: args.assumptions,
    },
  ];
  if (args.plot !== undefined) {
    pods.push({
      id: "plot",
      title: locale("Function vs Taylor polynomial", "Función vs polinomio de Taylor"),
      plot: args.plot,
    });
  }
  return {
    ok: true,
    domain: "series",
    query: args.query,
    interpretation: args.interpretation,
      result: args.result,
      ...(args.latex !== undefined ? { latex: args.latex } : {}),
      steps: capSteps(args.steps),
    copyText: args.result.en,
    pods,
  };
}

function solveTaylor(raw: string, norm: string, opts: SeriesOptions | undefined): CalcResult {
  const orderMatch = /(?:up\s+to\s+order|to\s+order|hasta\s+(?:el\s+)?orden|orden|order)\s*(\d+)/.exec(norm);
  const parsedOrder = orderMatch === null ? null : Number(orderMatch[1]);
  const rawOrder = opts?.order ?? parsedOrder ?? 5;
  const order = Math.max(0, Math.min(CALC_LIMITS.maxSeriesOrder, Math.floor(rawOrder)));
  const capped = rawOrder > CALC_LIMITS.maxSeriesOrder || orderMatch !== null && parsedOrder !== null && parsedOrder > CALC_LIMITS.maxSeriesOrder;

  const rest = orderMatch === null ? norm : norm.slice(0, orderMatch.index) + " " + norm.slice(orderMatch.index + orderMatch[0].length);

  const pointMatch = /(?:\bat\s+x\s*=\s*|\bat\s+x\s+is\s*|\baround\s+x\s*=\s*|\ben\s+x\s*=\s*|\balrededor\s+de\s+x\s*=\s*|\baround\s+|\balrededor\s+de\s+|\bat\s+)(.+)$/.exec(rest);
  const pointText = pointMatch === null ? null : pointMatch[1].trim();
  let exprText = pointMatch === null ? rest : rest.slice(0, pointMatch.index);
  exprText = exprText
    .replace(/^(?:the\s+)?(?:serie\s+de\s+taylor|taylor\s+series|maclaurin\s+series|series|serie|taylor|maclaurin)\b(?:\s+(?:of|de)\b)?\s*/i, "")
    .trim();

  const parsed = parseSym(exprText);
  if (!parsed.ok) {
    return failUnsupported(
      raw,
      "Could not parse the series expression.",
      "No se pudo interpretar la expresión de la serie.",
      "Try: series sin(x) to order 7, series ln(1+x) to order 4.",
      "Prueba: series sin(x) to order 7, series ln(1+x) to order 4.",
    );
  }
  const defs = opts?.definitions ?? [];
  if (hasUnknownWords(parsed.expr, defs)) {
    return failUnsupported(
      raw,
      "The series expression contains unknown words.",
      "La expresión de la serie contiene palabras desconocidas.",
      "Use known functions, constants and variables.",
      "Usa funciones, constantes y variables conocidas.",
    );
  }
  const expanded = expandDefinedCalls(parsed.expr, defs);
  if (expanded === null) {
    return failUnsupported(
      raw,
      "Could not expand the defined function in the series expression.",
      "No se pudo expandir la función definida en la expresión de la serie.",
      "Check the definition parameters and recursion.",
      "Revisa los parámetros de la definición y la recursión.",
    );
  }
  const expr = expanded;
  const varName = oneVar(expr, opts?.var);
  if (varName === null) {
    return failUnsupported(raw, "Series in more than one variable are not supported.", "No se admiten series en más de una variable.", "Use a single variable.", "Usa una sola variable.");
  }

  let center: Sym = symNum(RAT_ZERO);
  if (pointText !== null && pointText.length > 0) {
    const p = parseSym(pointText);
    if (!p.ok) {
      return failUnsupported(raw, "Could not parse the expansion point.", "No se pudo interpretar el punto de expansión.", "Example: at x=pi/4 or at 0.", "Ejemplo: at x=pi/4 o at 0.");
    }
    center = p.expr;
  }

  const terms: Sym[] = [];
  const coeffNotes: string[] = [];
  let deriv = expr;
  for (let k = 0; k <= order; k++) {
    if (k > 0) {
      const next = diffOne(deriv, varName);
      if (next === null || countNodes(next) > MAX_SERIES_NODES) {
        return failUnsupported(
          raw,
          "Taylor coefficients could not be computed exactly for this expression.",
          "No se pudieron calcular exactamente los coeficientes de Taylor para esta expresión.",
          "Supported: sin, cos, tan, exp, ln(1+x), 1/(1-x), sqrt(1+x), sin(2x), e^(x^2).",
          "Admitidas: sin, cos, tan, exp, ln(1+x), 1/(1-x), sqrt(1+x), sin(2x), e^(x^2).",
        );
      }
      deriv = next;
    }
    const atPoint = simplifySym(substitute(deriv, { [varName]: center }));
    const coeff = simplifySym(symDiv(atPoint, symNum(factorialBigInt(k))));
    if (coeff.kind === "num" && isZero(coeff.value)) continue;
    const shift = symAdd(symVar(varName), symNeg(center));
    const term = simplifySym(symMul(coeff, k === 0 ? symNum(1) : symPow(shift, symNum(k))));
    terms.push(term);
    coeffNotes.push(`a_${k} = f^(${k})(${symToPlain(center)}) / ${k}! = ${symToPlain(coeff)}`);
  }

  const compactMinus = expr.kind === "call" && expr.name.toLowerCase() === "sin";
  const plain = formatTerms(terms, false, compactMinus);
  const latex = formatTerms(terms, true, compactMinus);
  const centerPlain = symToPlain(center);
  const isDefault = orderMatch === null && opts?.order === undefined;
  const cappedSuffix = capped ? " (capped at " + CALC_LIMITS.maxSeriesOrder + ")" : "";
  const defaultSuffix = isDefault ? " (default)" : "";
  const assumptions = locale(
    `Order ${order}${cappedSuffix}${defaultSuffix}, expansion around ${varName}=${centerPlain}, radians`,
    `Orden ${order}${capped ? " (limitado a " + CALC_LIMITS.maxSeriesOrder + ")" : ""}${isDefault ? " (por defecto)" : ""}, desarrollo alrededor de ${varName}=${centerPlain}, radianes`,
  );

  const steps: CalcStep[] = [
    step(
      locale("Taylor expansion setup", "Planteamiento de la serie de Taylor"),
      locale(
        `Expand ${symToPlain(expr)} around ${varName}=${centerPlain} up to order ${order} using a_k = f^(k)(${centerPlain})/k!.`,
        `Expandir ${symToPlain(expr)} alrededor de ${varName}=${centerPlain} hasta el orden ${order} usando a_k = f^(k)(${centerPlain})/k!.`,
      ),
    ),
    step(
      locale("Exact coefficients", "Coeficientes exactos"),
      locale("Differentiate symbolically and evaluate at the expansion point with exact arithmetic.", "Derivar simbólicamente y evaluar en el punto de expansión con aritmética exacta."),
      coeffNotes.join("\n"),
    ),
    step(
      locale("Taylor polynomial", "Polinomio de Taylor"),
      locale(`Sum the terms up to order ${order}.`, `Sumar los términos hasta el orden ${order}.`),
    ),
  ];

  let plot: ReturnType<typeof buildTaylorPlot> | undefined;
  if (varName === "x") {
    const centerNum = asRational(center);
    if (centerNum !== null) {
      const poly = symAdd(...terms);
      plot = buildTaylorPlot(expr, poly, Number(centerNum.n) / Number(centerNum.d));
    }
  }

  return makeSuccess({
    query: raw,
    interpretation: locale("Interpreted as: Taylor series", "Interpretado como: serie de Taylor"),
    result: locale(plain, plain),
    latex,
    steps,
    assumptions,
    inputLatex: symToLatex(expr),
    plot,
  });
}

interface SumParts {
  readonly exprText: string;
  readonly varName: string | null;
  readonly start: number;
  readonly end: number | "infinity";
}

function parseSumParts(lower: string): SumParts | null {
  const ranged = /^(?:does|do|is|converge|diverge|ratio\s+test|root\s+test|p.series|test)?\s*(?:the\s+)?(?:infinite\s+sum|suma\s+infinita|sum|suma|sumatoria)\s+(.+?)\s+(?:from|de)\s+([a-z])\s*=\s*([+-]?\d+)\s+(?:to|a)\s+(infinity|infinito|[+-]?\d+)/.exec(lower);
  if (ranged !== null) {
    const hi = ranged[4] === "infinity" || ranged[4] === "infinito" ? "infinity" : Number(ranged[4]);
    return { exprText: ranged[1].trim(), varName: ranged[2], start: Number(ranged[3]), end: hi };
  }
  const unranged = /^(?:does|do|is|converge|diverge|ratio\s+test|root\s+test|p.series|test)?\s*(?:the\s+)?(?:infinite\s+sum|suma\s+infinita|sum|suma|sumatoria)\s+(.+?)\s+(?:to|a)\s+(infinity|infinito)/.exec(lower);
  const bare = /^(?:the\s+)?(?:infinite\s+sum|suma\s+infinita|sum|suma|sumatoria)\s+(.+)$/.exec(lower);
  const use = unranged ?? bare;
  if (use !== null) {
    const parsed = parseSym(use[1].trim());
    if (!parsed.ok) return null;
    const target = parsed.expr;
    const vars = freeVars(target);
    const v = vars.length === 1 ? vars[0] ?? null : null;
    if (v === null) return null;
    const atZero = asRational(simplifySym(substitute(target, { [v]: symNum(RAT_ZERO) })));
    const start = atZero === null || isZero(atZero) ? 1 : 0;
    return { exprText: use[1].trim(), varName: v, start, end: "infinity" };
  }
  return null;
}

function pSeriesPower(expr: Sym, varName: string): number | null {
  for (const p of [1, 2, 3, 4, 5, 6]) {
    const expected = simplifySym(symDiv(symNum(1), symPow(symVar(varName), symNum(p))));
    const expectedAlt = simplifySym(symPow(symVar(varName), symNum(-p)));
    const key = symToPlain(expected);
    if (symToPlain(expr) === key || symToPlain(expr) === symToPlain(expectedAlt)) return p;
  }
  return null;
}

function termValue(expr: Sym, varName: string, k: number): Rational | null {
  const at = simplifySym(substitute(expr, { [varName]: symNum(rat(BigInt(k), 1n)) }));
  return asRational(at);
}

function ratioLimitEstimate(expr: Sym, varName: string, start: number): Rational | null {
  const ratios: Rational[] = [];
  for (const k of [Math.max(start, 10), Math.max(start, 20), Math.max(start, 40)]) {
    const a = termValue(expr, varName, k);
    const b = termValue(expr, varName, k + 1);
    if (a === null || b === null || isZero(a)) return null;
    ratios.push(ratDiv(b, a));
  }
  const r1 = ratios[0];
  const r2 = ratios[1];
  const r3 = ratios[2];
  if (r1 === undefined || r2 === undefined || r3 === undefined) return null;
  return ratSub(ratMul(rat(2n, 1n), r3), r2);
}

function infiniteVerdict(expr: Sym, varName: string, start: number): { converges: boolean; test: Localized; detail: Localized; closedForm?: Localized; latex?: string } | null {
  const p = pSeriesPower(expr, varName);
  if (p !== null && start === 1) {
    if (p === 1) {
      return {
        converges: false,
        test: locale("Harmonic series / p-series test", "Serie armónica / prueba de p-serie"),
        detail: locale("p = 1 <= 1, so the harmonic series diverges.", "p = 1 <= 1, luego la serie armónica diverge."),
      };
    }
    if (p <= 0) {
      return {
        converges: false,
        test: locale("Divergence test", "Prueba de divergencia"),
        detail: locale("Terms do not tend to zero.", "Los términos no tienden a cero."),
      };
    }
    const forms: Record<number, { en: string; es: string; latex: string }> = {
      2: { en: "pi^2/6", es: "pi^2/6", latex: "\\frac{\\pi^2}{6}" },
      4: { en: "pi^4/90", es: "pi^4/90", latex: "\\frac{\\pi^4}{90}" },
    };
    const form = forms[p];
    return {
      converges: true,
      test: locale(`p-series test (p = ${p})`, `Prueba de p-serie (p = ${p})`),
      detail: locale(`p = ${p} > 1, so the series converges.`, `p = ${p} > 1, luego la serie converge.`),
      closedForm: form === undefined ? undefined : locale(form.en, form.es),
      latex: form?.latex,
    };
  }

  const t0 = termValue(expr, varName, start);
  const t1 = termValue(expr, varName, start + 1);
  const t2 = termValue(expr, varName, start + 2);
  if (t0 === null || t1 === null || t2 === null || isZero(t0) || isZero(t1)) return null;
  const r1 = ratDiv(t1, t0);
  const r2 = ratDiv(t2, t1);
  if (ratEqSimple(r1, r2)) {
    const abs = ratAbs(r1);
    const converges = ratCmp(abs, rat(1n, 1n)) < 0;
    const closed = converges ? ratDiv(t0, ratSub(RAT_ONE, r1)) : null;
    return {
      converges,
      test: locale("Geometric / ratio test", "Prueba geométrica / de razón"),
      detail: locale(
        `Successive term ratio r = ${ratToPlainString(r1)}, |r| ${converges ? "< 1" : ">= 1"}.`,
        `Razón entre términos consecutivos r = ${ratToPlainString(r1)}, |r| ${converges ? "< 1" : ">= 1"}.`,
      ),
      closedForm: closed === null ? undefined : locale(ratToPlainString(closed), ratToPlainString(closed)),
      latex: closed === null ? undefined : closed.d === 1n ? closed.n.toString() : `\\frac{${closed.n.toString()}}{${closed.d.toString()}}`,
    };
  }

  const limit = ratioLimitEstimate(expr, varName, start);
  if (limit !== null) {
    const abs = ratAbs(limit);
    if (ratCmp(abs, rat(99n, 100n)) < 0) {
      return {
        converges: true,
        test: locale("Ratio test", "Prueba de razón"),
        detail: locale(
          `lim |a_(n+1)/a_n| = ${ratToDecimal(limit)} < 1.`,
          `lim |a_(n+1)/a_n| = ${ratToDecimal(limit)} < 1.`,
        ),
      };
    }
    if (ratCmp(abs, rat(101n, 100n)) > 0) {
      return {
        converges: false,
        test: locale("Ratio test", "Prueba de razón"),
        detail: locale(
          `lim |a_(n+1)/a_n| = ${ratToDecimal(limit)} > 1.`,
          `lim |a_(n+1)/a_n| = ${ratToDecimal(limit)} > 1.`,
        ),
      };
    }
  }
  return null;
}

function ratEqSimple(a: Rational, b: Rational): boolean {
  return a.n === b.n && a.d === b.d;
}

function ratToDecimal(r: Rational): string {
  const v = Number(r.n) / Number(r.d);
  return String(Math.round(v * 10000) / 10000);
}

function solveSumOrConvergence(raw: string, norm: string, opts: SeriesOptions | undefined): CalcResult {
  if (/^(?:ratio\s+test|root\s+test|prueba\s+de\s+raz[oó]n|prueba\s+de\s+ra[ií]z)\s*$/.test(norm)) {
    const isRoot = /root|ra[ií]z/.test(norm);
    return makeSuccess({
      query: raw,
      interpretation: locale(
        isRoot ? "Interpreted as: root test criterion" : "Interpreted as: ratio test criterion",
        isRoot ? "Interpretado como: criterio de la prueba de raíz" : "Interpretado como: criterio de la prueba de razón",
      ),
      result: locale(
        isRoot ? "converges if L < 1, diverges if L > 1, inconclusive if L = 1" : "converges if L < 1, diverges if L > 1, inconclusive if L = 1",
        isRoot ? "converge si L < 1, diverge si L > 1, no concluye si L = 1" : "converge si L < 1, diverge si L > 1, no concluye si L = 1",
      ),
      latex: isRoot ? "L = \\lim_{n\\to\\infty} \\sqrt[n]{|a_n|}" : "L = \\lim_{n\\to\\infty} \\left|\\frac{a_{n+1}}{a_n}\\right|",
      steps: [
        step(
          locale("Test criterion", "Criterio de la prueba"),
          locale(
            isRoot ? "Apply Cauchy's root test to a series with no specific term given." : "Apply d'Alembert's ratio test to a series with no specific term given.",
            isRoot ? "Aplicar la prueba de raíz de Cauchy a una serie sin términos especificados." : "Aplicar la prueba de razón de d'Alembert a una serie sin términos especificados.",
          ),
        ),
      ],
      assumptions: locale("General test criterion", "Criterio general de prueba"),
      inputLatex: isRoot ? "\\lim_{n\\to\\infty} \\sqrt[n]{|a_n|}" : "\\lim_{n\\to\\infty} \\left|\\frac{a_{n+1}}{a_n}\\right|",
    });
  }

  const queryForParts = norm
    .replace(/^(?:does|do|is|converge(?:s)?|diverge(?:s)?|ratio\s+test|root\s+test|p.series(?:\s+test)?)\s+/i, "")
    .replace(/\s+(?:converge(?:s)?|diverge(?:s)?)$/i, "");
  const parts = parseSumParts(queryForParts);
  if (parts === null) {
    return failUnsupported(
      raw,
      "Could not parse the summation.",
      "No se pudo interpretar la sumatoria.",
      "Try: sum k^2 from k=1 to 10, sum (1/2)^n to infinity.",
      "Prueba: sum k^2 from k=1 to 10, sum (1/2)^n to infinity.",
    );
  }
  const parsed = parseSym(parts.exprText);
  if (!parsed.ok) {
    return failUnsupported(raw, "Could not parse the summand.", "No se pudo interpretar el sumando.", "Example: sum k^2 from k=1 to 10.", "Ejemplo: sum k^2 from k=1 to 10.");
  }
  const defs = opts?.definitions ?? [];
  const expandedSummand = expandDefinedCalls(parsed.expr, defs);
  if (expandedSummand === null) {
    return failUnsupported(raw, "Could not expand the defined function in the summand.", "No se pudo expandir la función definida en el sumando.", "Check the definition parameters and recursion.", "Revisa los parámetros de la definición y la recursión.");
  }
  if (hasUnknownWords(expandedSummand, defs)) {
    return failUnsupported(raw, "The summand contains unknown words.", "El sumando contiene palabras desconocidas.", "Use known functions, constants and variables.", "Usa funciones, constantes y variables conocidas.");
  }
  const expr = expandedSummand;
  const varName = parts.varName ?? oneVar(expr, opts?.var);
  if (varName === null) {
    return failUnsupported(raw, "The summation variable is ambiguous.", "La variable de suma es ambigua.", "Write 'from n=1 to ...'.", "Escribe 'de n=1 a ...'.");
  }

  const isConvergence = /\bconverge|\bdiverge|\bharmonic|\barmonic|\bp.series|\bratio\s+test|\broot\s+test|\bprueba\s+de|^(?:does|do|is)\s+(?:the\s+)?(?:sum|suma)/i.test(norm);
  const inputLatex = `\\sum_{${varName}=${parts.start === 0 ? 0 : parts.start}}^{${parts.end === "infinity" ? "\\infty" : parts.end}} ${symToLatex(expr)}`;

  if (parts.end !== "infinity") {
    if (parts.end < parts.start || parts.end - parts.start + 1 > MAX_SUM_TERMS) {
      return failUnsupported(
        raw,
        "Finite sum is empty or exceeds the term limit.",
        "La suma finita está vacía o supera el límite de términos.",
        `Use at most ${MAX_SUM_TERMS} terms.`,
        `Usa como máximo ${MAX_SUM_TERMS} términos.`,
      );
    }
    let total = RAT_ZERO;
    const sample: string[] = [];
    for (let k = parts.start; k <= parts.end; k++) {
      const val = termValue(expr, varName, k);
      if (val === null) {
        return failUnsupported(raw, "Summand does not have an exact rational value at every index.", "El sumando no tiene valor racional exacto en cada índice.", "Try a polynomial or rational summand.", "Prueba un sumando polinómico o racional.");
      }
      total = ratAdd(total, val);
      if (sample.length < 6) sample.push(`${varName}=${k}: ${ratToPlainString(val)}`);
    }
    const text = ratToPlainString(total);
    const steps: CalcStep[] = [
      step(
        locale("Finite sum", "Suma finita"),
        locale(`Evaluate the summand for ${parts.end - parts.start + 1} integer values of ${varName} from ${parts.start} to ${parts.end}.`, `Evaluar el sumando para ${parts.end - parts.start + 1} valores enteros de ${varName} desde ${parts.start} hasta ${parts.end}.`),
        sample.join("\n"),
      ),
      step(
        locale("Exact rational result", "Resultado racional exacto"),
        locale("Accumulate all terms with exact rational arithmetic.", "Acumular todos los términos con aritmética racional exacta."),
      ),
    ];
    return makeSuccess({
      query: raw,
      interpretation: locale("Interpreted as: finite sum", "Interpretado como: suma finita"),
      result: locale(text, text),
      latex: `${inputLatex} = ${total.d === 1n ? total.n.toString() : `\\frac{${total.n.toString()}}{${total.d.toString()}}`}`,
      steps,
      assumptions: locale("Exact rational arithmetic", "Aritmética racional exacta"),
      inputLatex,
    });
  }

  const verdict = infiniteVerdict(expr, varName, parts.start);
  if (verdict === null) {
    return failUnsupported(
      raw,
      "No known closed form or convergence test result for this infinite sum.",
      "No se conoce forma cerrada ni resultado de convergencia para esta suma infinita.",
      "Supported: geometric series, p-series 1/n^p, harmonic series, n/2^n.",
      "Admitidas: series geométricas, p-series 1/n^p, serie armónica, n/2^n.",
    );
  }

  let resultText: string;
  if (isConvergence) {
    resultText = verdict.converges ? "converges" : "diverges";
  } else if (verdict.closedForm !== undefined) {
    resultText = verdict.closedForm.en;
  } else if (!verdict.converges) {
    resultText = "diverges";
  } else {
    return failUnsupported(
      raw,
      "This convergent series has no elementary closed form implemented.",
      "Esta serie convergente no tiene forma cerrada elemental implementada.",
      "Closed forms are available for geometric series, 1/n^2 and 1/n^4.",
      "Hay formas cerradas para series geométricas, 1/n^2 y 1/n^4.",
    );
  }

  const resultEs = isConvergence
    ? verdict.converges ? "converge" : "diverge"
    : verdict.converges ? resultText : "diverge";

  const steps: CalcStep[] = [
    step(
      locale("Identify the series", "Identificar la serie"),
      locale(
        `Sum ${symToPlain(expr)} over ${varName} from ${parts.start} to infinity.`,
        `Sumar ${symToPlain(expr)} para ${varName} desde ${parts.start} hasta infinito.`,
      ),
    ),
    step(verdict.test, verdict.detail),
    step(
      locale("Verdict", "Veredicto"),
      locale(
        verdict.closedForm !== undefined ? `Exact sum: ${verdict.closedForm.en}.` : verdict.converges ? "The series converges." : "The series diverges.",
        verdict.closedForm !== undefined ? `Suma exacta: ${verdict.closedForm.es}.` : verdict.converges ? "La serie converge." : "La serie diverge.",
      ),
    ),
  ];

  return makeSuccess({
    query: raw,
    interpretation: locale(
      isConvergence ? "Interpreted as: convergence test" : "Interpreted as: infinite sum",
      isConvergence ? "Interpretado como: prueba de convergencia" : "Interpretado como: suma infinita",
    ),
    result: locale(resultText, resultEs),
    latex: verdict.latex ?? (verdict.converges ? undefined : "\\text{diverges}"),
    steps,
    assumptions: locale(`Summation from ${varName}=${parts.start}`, `Suma desde ${varName}=${parts.start}`),
    inputLatex,
  });
}

export function solveSeries(q: string, opts?: SeriesOptions): CalcResult | null {
  const raw = q.trim();
  if (raw.length === 0) return null;
  const norm = normalizeQuery(raw);

  const isTaylor = /\b(?:series|taylor|maclaurin|serie)\b/.test(norm);
  const isSum = /\b(?:sum|suma|sumatoria|converge|converges|diverge|diverges|harmonic|armonic|ratio\s+test|root\s+test|p.series|prueba\s+de)\b/.test(norm);
  if (!isTaylor && !isSum) return null;

  if (isTaylor && !isSum) return solveTaylor(raw, norm, opts);
  if (isSum && !isTaylor) return solveSumOrConvergence(raw, norm, opts);

  if (/\b(?:series|taylor|maclaurin|serie)\b/.test(norm.slice(0, norm.search(/\b(?:sum|suma|sumatoria)\b/)))) {
    return solveTaylor(raw, norm, opts);
  }
  return solveSumOrConvergence(raw, norm, opts);
}
