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
  symCall,
  symNeg,
  evalSym,
  freeVars,
  substitute,
  countNodes,
  type Sym,
} from "./sym";
import {
  calcError,
  type CalcFunctionDef,
  type CalcResult,
  type CalcSuccess,
  type CalcStep,
  type CalcPod,
  type Localized,
  CALC_LIMITS,
} from "./types";
import { expandDefinedCalls, hasUnknownWords, unknownWordsError } from "./functions";

export interface CalculusOptions {
  readonly var?: string;
  readonly point?: number;
  readonly definitions?: readonly CalcFunctionDef[];
}

function createStep(
  titleEN: string,
  titleES: string,
  detailEN: string,
  detailES: string,
): CalcStep {
  return {
    title: { en: titleEN, es: titleES },
    detail: { en: detailEN, es: detailES },
  };
}

function buildSuccess(args: {
  readonly query: string;
  readonly interpretation: Localized;
  readonly result: Localized;
  readonly steps: readonly CalcStep[];
  readonly inputLatex: string;
  readonly latex?: string;
  readonly copyText?: string;
  readonly extraPods?: readonly CalcPod[];
}): CalcSuccess {
  const pods: CalcPod[] = [
    {
      id: "input",
      title: { en: "Input interpretation", es: "Interpretación de la entrada" },
      latex: args.inputLatex,
    },
    {
      id: "result",
      title: { en: "Result", es: "Resultado" },
      text: args.result,
      ...(args.latex !== undefined ? { latex: args.latex } : {}),
    },
    ...(args.extraPods ?? []),
  ];
  return {
    ok: true,
    domain: "calculus",
    query: args.query,
    interpretation: args.interpretation,
    result: args.result,
    ...(args.latex !== undefined ? { latex: args.latex } : {}),
    steps: args.steps,
    copyText: args.copyText ?? args.result.en,
    pods,
  };
}

function formatNumber(value: number): string {
  if (Number.isNaN(value)) return "undefined";
  if (value === Infinity) return "+infinity";
  if (value === -Infinity) return "-infinity";
  if (Object.is(value, -0)) return "0";
  const rounded = Math.round(value * 1e9) / 1e9;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
  return String(parseFloat(value.toPrecision(10)));
}

function isIndependent(e: Sym, varName: string): boolean {
  return !freeVars(e).includes(varName);
}

function diffOne(e: Sym, varName: string): Sym {
  switch (e.kind) {
    case "num":
    case "const":
      return symNum(0);
    case "var":
      return e.name === varName ? symNum(1) : symNum(0);
    case "neg":
      return symNeg(diffOne(e.arg, varName));
    case "add":
      return symAdd(...e.args.map((a) => diffOne(a, varName)));
    case "mul": {
      const terms: Sym[] = [];
      for (let i = 0; i < e.args.length; i++) {
        const factors = e.args.map((a, j) => (i === j ? diffOne(a, varName) : a));
        terms.push(symMul(...factors));
      }
      return symAdd(...terms);
    }
    case "div": {
      const u = e.left;
      const v = e.right;
      const uPrime = diffOne(u, varName);
      const vPrime = diffOne(v, varName);
      return symDiv(
        symAdd(symMul(uPrime, v), symNeg(symMul(u, vPrime))),
        symPow(v, symNum(2)),
      );
    }
    case "pow": {
      const base = e.base;
      const exp = e.exp;
      const db = diffOne(base, varName);
      const de = diffOne(exp, varName);
      if (isIndependent(exp, varName)) {
        return symMul(symMul(exp, symPow(base, symAdd(exp, symNum(-1)))), db);
      }
      if (isIndependent(base, varName)) {
        return symMul(symMul(e, symCall("ln", base)), de);
      }
      return symMul(
        e,
        symAdd(symMul(de, symCall("ln", base)), symDiv(symMul(exp, db), base)),
      );
    }
    case "call": {
      const u = e.args[0];
      if (u === undefined) return symNum(0);
      const du = diffOne(u, varName);
      const name = e.name.toLowerCase();
      let outer: Sym;
      switch (name) {
        case "sin":
          outer = symCall("cos", u);
          break;
        case "cos":
          outer = symNeg(symCall("sin", u));
          break;
        case "tan":
          outer = symPow(symCall("sec", u), symNum(2));
          break;
        case "cot":
          outer = symNeg(symPow(symCall("csc", u), symNum(2)));
          break;
        case "sec":
          outer = symMul(symCall("sec", u), symCall("tan", u));
          break;
        case "csc":
          outer = symNeg(symMul(symCall("csc", u), symCall("cot", u)));
          break;
        case "asin":
          outer = symDiv(symNum(1), symCall("sqrt", symAdd(symNum(1), symNeg(symPow(u, symNum(2))))));
          break;
        case "acos":
          outer = symNeg(
            symDiv(symNum(1), symCall("sqrt", symAdd(symNum(1), symNeg(symPow(u, symNum(2)))))),
          );
          break;
        case "atan":
          outer = symDiv(symNum(1), symAdd(symNum(1), symPow(u, symNum(2))));
          break;
        case "sinh":
          outer = symCall("cosh", u);
          break;
        case "cosh":
          outer = symCall("sinh", u);
          break;
        case "tanh":
          outer = symDiv(symNum(1), symPow(symCall("cosh", u), symNum(2)));
          break;
        case "exp":
          outer = symCall("exp", u);
          break;
        case "ln":
          outer = symDiv(symNum(1), u);
          break;
        case "log10":
          outer = symDiv(symNum(1), symMul(u, symCall("ln", symNum(10))));
          break;
        case "sqrt":
          outer = symDiv(symNum(1), symMul(symNum(2), symCall("sqrt", u)));
          break;
        case "abs":
          outer = symDiv(u, symCall("abs", u));
          break;
        case "deg":
          outer = symDiv(symNum(Math.PI), symNum(180));
          break;
        default:
          if (e.args.length === 1) {
            return symMul(symCall(`${e.name}'`, u), du);
          }
          return symNum(0);
      }
      return symMul(outer, du);
    }
  }
}

function linearCoeff(e: Sym, varName: string): Sym | null {
  if (!freeVars(e).includes(varName)) return null;
  switch (e.kind) {
    case "var":
      return e.name === varName ? symNum(1) : null;
    case "neg": {
      const c = linearCoeff(e.arg, varName);
      return c === null ? null : symNeg(c);
    }
    case "mul": {
      let coeff: Sym = symNum(1);
      let found = false;
      for (const a of e.args) {
        if (!freeVars(a).includes(varName)) {
          coeff = symMul(coeff, a);
          continue;
        }
        if (found) return null;
        const sub = linearCoeff(a, varName);
        if (sub === null) return null;
        coeff = symMul(coeff, sub);
        found = true;
      }
      return found ? coeff : null;
    }
    case "add": {
      let coeff: Sym = symNum(0);
      for (const a of e.args) {
        if (!freeVars(a).includes(varName)) continue;
        const c = linearCoeff(a, varName);
        if (c === null) return null;
        coeff = symAdd(coeff, c);
      }
      return coeff;
    }
    case "div": {
      if (freeVars(e.right).includes(varName)) return null;
      const c = linearCoeff(e.left, varName);
      return c === null ? null : symDiv(c, e.right);
    }
    default:
      return null;
  }
}

function integrateOne(e: Sym, varName: string): Sym | null {
  switch (e.kind) {
    case "num":
    case "const":
      return symMul(e, symVar(varName));
    case "var":
      if (e.name === varName) {
        return symDiv(symPow(symVar(varName), symNum(2)), symNum(2));
      }
      return symMul(e, symVar(varName));
    case "neg": {
      const inner = integrateOne(e.arg, varName);
      return inner === null ? null : symNeg(inner);
    }
    case "add": {
      const parts: Sym[] = [];
      for (const a of e.args) {
        const p = integrateOne(a, varName);
        if (p === null) return null;
        parts.push(p);
      }
      return symAdd(...parts);
    }
    case "mul": {
      if (!freeVars(e).includes(varName)) return symMul(e, symVar(varName));
      const constFactors: Sym[] = [];
      const depFactors: Sym[] = [];
      for (const a of e.args) {
        if (freeVars(a).includes(varName)) depFactors.push(a);
        else constFactors.push(a);
      }
      if (depFactors.length === 0) return symMul(e, symVar(varName));
      if (depFactors.length !== 1) return null;
      const inner = integrateOne(depFactors[0], varName);
      if (inner === null) return null;
      return symMul(...constFactors, inner);
    }
    case "div": {
      if (!freeVars(e).includes(varName)) return symMul(e, symVar(varName));
      if (!freeVars(e.right).includes(varName)) {
        const inner = integrateOne(e.left, varName);
        return inner === null ? null : symDiv(inner, e.right);
      }
      const a = linearCoeff(e.right, varName);
      if (a !== null && !freeVars(e.left).includes(varName)) {
        const ln = symCall("ln", symCall("abs", e.right));
        return symDiv(symMul(e.left, ln), a);
      }
      return null;
    }
    case "pow": {
      if (!freeVars(e).includes(varName)) return symMul(e, symVar(varName));
      if (
        !freeVars(e.exp).includes(varName) &&
        e.exp.kind === "num" &&
        e.exp.value.d === 1n
      ) {
        const n = Number(e.exp.value.n);
        if (!Number.isFinite(n) || Math.abs(n) > CALC_LIMITS.maxExponent) return null;
        const a = linearCoeff(e.base, varName);
        if (a !== null) {
          if (n === -1) {
            return symDiv(symCall("ln", symCall("abs", e.base)), a);
          }
          const np1 = symNum(n + 1);
          return symDiv(symPow(e.base, np1), symMul(np1, a));
        }
      }
      return null;
    }
    case "call": {
      if (!freeVars(e).includes(varName)) return symMul(e, symVar(varName));
      if (e.args.length !== 1) return null;
      const u = e.args[0];
      const a = linearCoeff(u, varName);
      if (a === null) return null;
      const name = e.name.toLowerCase();
      switch (name) {
        case "sin":
          return symDiv(symNeg(symCall("cos", u)), a);
        case "cos":
          return symDiv(symCall("sin", u), a);
        case "tan":
          return symDiv(symNeg(symCall("ln", symCall("abs", symCall("cos", u)))), a);
        case "exp":
          return symDiv(symCall("exp", u), a);
        case "ln":
          return symDiv(symAdd(symMul(u, symCall("ln", u)), symNeg(u)), a);
        case "sqrt":
          return symDiv(
            symMul(symNum(2), symPow(u, symNum(3))),
            symMul(symNum(3), symCall("sqrt", u), a),
          );
        default:
          return null;
      }
    }
  }
}

function evalAt(expr: Sym, varName: string, point: number): number {
  return evalSym(expr, { [varName]: point });
}

function simpsonStep(
  a: number,
  b: number,
  fa: number,
  fm: number,
  fb: number,
): number {
  return ((b - a) / 6) * (fa + 4 * fm + fb);
}

function adaptiveSimpsonRec(
  f: (x: number) => number,
  a: number,
  b: number,
  fa: number,
  fm: number,
  fb: number,
  whole: number,
  eps: number,
  depth: number,
  maxDepth: number,
  counter: { count: number },
): number {
  const m = (a + b) / 2;
  const lm = (a + m) / 2;
  const rm = (m + b) / 2;
  const flm = f(lm);
  const frm = f(rm);
  const left = ((m - a) / 6) * (fa + 4 * flm + fm);
  const right = ((b - m) / 6) * (fm + 4 * frm + fb);
  const delta = left + right - whole;
  counter.count++;
  if (
    depth >= maxDepth ||
    Math.abs(delta) <= 15 * eps ||
    counter.count >= CALC_LIMITS.maxIntegrationIterations
  ) {
    return left + right + delta / 15;
  }
  return (
    adaptiveSimpsonRec(f, a, m, fa, flm, fm, left, eps / 2, depth + 1, maxDepth, counter) +
    adaptiveSimpsonRec(f, m, b, fm, frm, fb, right, eps / 2, depth + 1, maxDepth, counter)
  );
}

function numericIntegral(expr: Sym, varName: string, a: number, b: number): number {
  const f = (x: number): number => evalSym(expr, { [varName]: x });
  const fa = f(a);
  const fb = f(b);
  const m = (a + b) / 2;
  const fm = f(m);
  if (!Number.isFinite(fa) || !Number.isFinite(fb) || !Number.isFinite(fm)) return NaN;
  const whole = simpsonStep(a, b, fa, fm, fb);
  return adaptiveSimpsonRec(
    f,
    a,
    b,
    fa,
    fm,
    fb,
    whole,
    1e-9,
    0,
    CALC_LIMITS.maxSimpsonDepth,
    { count: 0 },
  );
}

function polyCoeffs(e: Sym, varName: string): Map<number, number> | null {
  if (!freeVars(e).includes(varName)) {
    const v = evalSym(e);
    if (!Number.isFinite(v)) return null;
    return new Map([[0, v]]);
  }
  switch (e.kind) {
    case "var":
      return e.name === varName ? new Map([[1, 1]]) : null;
    case "neg": {
      const inner = polyCoeffs(e.arg, varName);
      if (inner === null) return null;
      const out = new Map<number, number>();
      for (const [d, c] of inner) out.set(d, -c);
      return out;
    }
    case "add": {
      const out = new Map<number, number>();
      for (const a of e.args) {
        const part = polyCoeffs(a, varName);
        if (part === null) return null;
        for (const [d, c] of part) out.set(d, (out.get(d) ?? 0) + c);
      }
      return out;
    }
    case "mul": {
      let acc = new Map<number, number>([[0, 1]]);
      for (const a of e.args) {
        const part = polyCoeffs(a, varName);
        if (part === null) return null;
        const next = new Map<number, number>();
        for (const [da, ca] of acc) {
          for (const [db, cb] of part) {
            const d = da + db;
            if (d > CALC_LIMITS.maxExponent) return null;
            next.set(d, (next.get(d) ?? 0) + ca * cb);
          }
        }
        acc = next;
      }
      return acc;
    }
    case "div": {
      if (freeVars(e.right).includes(varName)) return null;
      const inner = polyCoeffs(e.left, varName);
      const den = evalSym(e.right);
      if (inner === null || !Number.isFinite(den) || den === 0) return null;
      const out = new Map<number, number>();
      for (const [d, c] of inner) out.set(d, c / den);
      return out;
    }
    case "pow": {
      if (freeVars(e.exp).includes(varName) || e.exp.kind !== "num" || e.exp.value.d !== 1n) {
        return null;
      }
      const n = Number(e.exp.value.n);
      if (!Number.isFinite(n) || n < 0 || n > CALC_LIMITS.maxExponent) return null;
      const base = polyCoeffs(e.base, varName);
      if (base === null) return null;
      let acc = new Map<number, number>([[0, 1]]);
      for (let i = 0; i < n; i++) {
        const next = new Map<number, number>();
        for (const [da, ca] of acc) {
          for (const [db, cb] of base) {
            const d = da + db;
            if (d > CALC_LIMITS.maxExponent) return null;
            next.set(d, (next.get(d) ?? 0) + ca * cb);
          }
        }
        acc = next;
      }
      return acc;
    }
    default:
      return null;
  }
}

function polyDegreeAndLead(map: Map<number, number>): { degree: number; lead: number } | null {
  let degree = -1;
  for (const [d, c] of map) {
    if (Math.abs(c) > 1e-12 && d > degree) degree = d;
  }
  if (degree < 0) return null;
  const lead = map.get(degree) ?? 0;
  return { degree, lead };
}

function limitAtInfinity(
  expr: Sym,
  varName: string,
  sign: 1 | -1,
): number | "inf" | "-inf" | null {
  if (expr.kind === "div") {
    const num = polyCoeffs(expr.left, varName);
    const den = polyCoeffs(expr.right, varName);
    if (num !== null && den !== null) {
      const n = polyDegreeAndLead(num);
      const d = polyDegreeAndLead(den);
      if (n !== null && d !== null) {
        if (n.degree < d.degree) return 0;
        if (n.degree === d.degree) return n.lead / d.lead;
        const ratioSign = Math.sign(n.lead / d.lead);
        const infSign = sign > 0 ? ratioSign : ratioSign * (n.degree % 2 === 0 ? 1 : -1) * (d.degree % 2 === 0 ? 1 : -1);
        return infSign >= 0 ? "inf" : "-inf";
      }
    }
  }
  const f = (x: number): number => evalSym(expr, { [varName]: x });
  const big = sign * 1e6;
  const v1 = f(big);
  const v2 = f(big * 10);
  if (!Number.isFinite(v1) || !Number.isFinite(v2)) return null;
  if (Math.abs(v1 - v2) < 1e-4) return v2;
  return null;
}

function lhopitalAt(expr: Sym, varName: string, point: number): number | null {
  if (expr.kind !== "div") return null;
  let left = expr.left;
  let right = expr.right;
  for (let i = 0; i < 8; i++) {
    const lv = evalAt(left, varName, point);
    const rv = evalAt(right, varName, point);
    if (Number.isFinite(lv) && Number.isFinite(rv) && Math.abs(rv) > 1e-12) {
      return lv / rv;
    }
    const leftBad = lv === 0 || !Number.isFinite(lv);
    const rightBad = rv === 0 || !Number.isFinite(rv);
    if (!leftBad || !rightBad) return null;
    const nextLeft = simplifySym(diffOne(left, varName));
    const nextRight = simplifySym(diffOne(right, varName));
    left = nextLeft;
    right = nextRight;
  }
  return null;
}

function handleDerivativeQuery(
  raw: string,
  opts: CalculusOptions | undefined,
): CalcResult | null {
  let order = 1;
  let exprText = raw.trim();
  if (/second\s+derivative|segunda\s+derivada/i.test(exprText)) order = 2;
  exprText = exprText.replace(/^\s*(second|segunda)\s+(derivative|derivada)\s+(of|de)\s+/i, "");
  exprText = exprText.replace(/^\s*(partial|parcial)\s+/i, "");
  exprText = exprText.replace(/^\s*(derivative|derivada)\s+(of|de)\s+/i, "");
  exprText = exprText.replace(/^\s*(derive|differentiate|diff|deriva)\s+/i, "");

  let varName = opts?.var ?? "x";
  let explicitVar = opts?.var !== undefined;
  const dMatch = /^\s*d\s*\/\s*d([A-Za-z])\s*/i.exec(exprText);
  if (dMatch) {
    varName = dMatch[1];
    explicitVar = true;
    exprText = exprText.slice(dMatch[0].length);
  }
  const wrtMatch = /\s+(?:with\s+respect\s+to|respecto\s+a)\s+([A-Za-z])\s*$/i.exec(exprText);
  if (wrtMatch) {
    varName = wrtMatch[1];
    explicitVar = true;
    exprText = exprText.slice(0, wrtMatch.index).trim();
  }

  let point = opts?.point;
  const atMatch = /\s+(?:at|en)\s+([A-Za-z]+)\s*=\s*([-+]?\d+(?:\.\d+)?)\s*$/i.exec(exprText);
  if (atMatch) {
    varName = atMatch[1];
    explicitVar = true;
    if (point === undefined) point = parseFloat(atMatch[2]);
    exprText = exprText.slice(0, atMatch.index).trim();
  }

  const parsed = parseSym(exprText.trim());
  if (!parsed.ok) return calcError(raw, parsed.code, parsed.error);

  const expr = parsed.expr;
  if (hasUnknownWords(expr, opts?.definitions)) return unknownWordsError(raw);
  const expanded = expandDefinedCalls(expr, opts?.definitions ?? []);
  if (expanded === null) return null;
  if (!explicitVar && varName === "x") {
    const vars = freeVars(expanded);
    if (!vars.includes(varName) && vars.length === 1 && vars[0] !== undefined) {
      varName = vars[0];
    }
  }
  let derivative = expanded;
  for (let i = 0; i < order; i++) derivative = diffOne(derivative, varName);
  const simplified = simplifySym(derivative);
  const inputLatex = symToLatex(expr);

  if (point !== undefined && Number.isFinite(point)) {
    const value = evalSym(simplified, { [varName]: point });
    if (Number.isFinite(value)) {
      const valueText = formatNumber(value);
      const resultEn = `derivative at ${varName} = ${point}: ${valueText}`;
      const resultEs = `derivada en ${varName} = ${point}: ${valueText}`;
      const steps: CalcStep[] = [
        createStep(
          `Derivative (order ${order})`,
          `Derivada (orden ${order})`,
          `Differentiate and evaluate at ${varName} = ${point}`,
          `Derivar y evaluar en ${varName} = ${point}`,
        ),
      ];
      return buildSuccess({
        query: raw,
        interpretation: {
          en: "Interpreted as: derivative evaluated at a point",
          es: "Interpretado como: derivada evaluada en un punto",
        },
        result: { en: resultEn, es: resultEs },
        steps,
        inputLatex,
        latex: symToLatex(simplified),
      });
    }
  }

  const resultPlain = symToPlain(simplified);
  const inputPlain = symToPlain(expr);
  const steps: CalcStep[] = [
    createStep(
      `Derivative (order ${order}) of ${inputPlain}`,
      `Derivada (orden ${order}) de ${inputPlain}`,
      "Apply sum, product, quotient, chain, power, trig, exp and ln rules",
      "Aplicar reglas de suma, producto, cociente, cadena, potencia, trig, exp y ln",
    ),
  ];
  return buildSuccess({
    query: raw,
    interpretation: {
      en: `Interpreted as: derivative${order > 1 ? ` (order ${order})` : ""}`,
      es: `Interpretado como: derivada${order > 1 ? ` (orden ${order})` : ""}`,
    },
    result: { en: `derivative = ${resultPlain}`, es: `derivada = ${resultPlain}` },
    steps,
    inputLatex,
    latex: symToLatex(simplified),
  });
}

function handleIntegralQuery(
  raw: string,
  opts: CalculusOptions | undefined,
): CalcResult | null {
  let text = raw.trim();
  text = text.replace(/^\s*(?:integral(?:\s+of)?|integrate|integrar|integral\s+de)\s*/i, "");

  let bounds: readonly [string, string] | null = null;
  const fromMatch = /\s+from\s+([^\s]+)\s+to\s+([^\s]+)\s*$/i.exec(text);
  if (fromMatch) {
    bounds = [fromMatch[1], fromMatch[2]];
    text = text.slice(0, fromMatch.index).trim();
  }

  let varName = opts?.var ?? "x";
  const dVarMatch = /\s*d([A-Za-z])\s*$/i.exec(text);
  if (dVarMatch) {
    if (opts?.var === undefined) varName = dVarMatch[1];
    text = text.slice(0, dVarMatch.index).trim();
  }
  text = text.trim();
  if (text.length === 0) {
    return calcError(raw, "syntax", {
      en: "Could not parse expression.",
      es: "No se pudo interpretar la expresión.",
    });
  }

  const parsed = parseSym(text);
  if (!parsed.ok) return calcError(raw, parsed.code, parsed.error);
  const expr = parsed.expr;
  if (hasUnknownWords(expr, opts?.definitions)) return unknownWordsError(raw);
  const expanded = expandDefinedCalls(expr, opts?.definitions ?? []);
  if (expanded === null) return null;
  const inputLatex = symToLatex(expr);

  if (bounds !== null) {
    const parsedA = parseSym(bounds[0]);
    const parsedB = parseSym(bounds[1]);
    if (!parsedA.ok || !parsedB.ok) {
      return calcError(raw, "syntax", {
        en: "Could not parse integration bounds.",
        es: "No se pudieron interpretar los límites de integración.",
      });
    }
    const a = evalSym(parsedA.expr);
    const b = evalSym(parsedB.expr);
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return calcError(raw, "syntax", {
        en: "Integration bounds must be finite numbers.",
        es: "Los límites de integración deben ser números finitos.",
      });
    }

    const antiderivative = integrateOne(expanded, varName);
    if (antiderivative !== null) {
      const simplified = simplifySym(antiderivative);
      const exactA = simplifySym(substitute(simplified, { [varName]: parsedA.expr }));
      const exactB = simplifySym(substitute(simplified, { [varName]: parsedB.expr }));
      const exactValue = simplifySym(symAdd(exactB, symNeg(exactA)));
      if (
        freeVars(exactValue).length === 0 &&
        countNodes(exactValue) <= 200
      ) {
        const exactText = symToPlain(exactValue);
        if (exactText.length > 0 && exactText.length <= 80) {
          const steps: CalcStep[] = [
            createStep(
              "Definite integral via antiderivative",
              "Integral definida mediante antiderivada",
              `Compute F(x) = ${symToPlain(simplified)}, then evaluate F(b) - F(a) exactly.`,
              `Calcular F(x) = ${symToPlain(simplified)}, luego evaluar F(b) - F(a) de forma exacta.`,
            ),
          ];
          const approxValue = evalSym(exactValue);
          const approxText = formatNumber(approxValue);
          const extraPods: CalcPod[] = Number.isFinite(approxValue) && approxText !== exactText
            ? [{
                id: "decimal",
                title: {
                  en: "Decimal approximation",
                  es: "Aproximación decimal",
                },
                text: { en: approxText, es: approxText },
              }]
            : [];
          return buildSuccess({
            query: raw,
            interpretation: {
              en: "Interpreted as: definite integral",
              es: "Interpretado como: integral definida",
            },
            result: { en: exactText, es: exactText },
            steps,
            inputLatex,
            latex: symToLatex(exactValue),
            extraPods,
          });
        }
      }
      const valA = evalSym(simplified, { [varName]: a });
      const valB = evalSym(simplified, { [varName]: b });
      const value = valB - valA;
      if (Number.isFinite(value)) {
        const resultText = formatNumber(value);
        const steps: CalcStep[] = [
          createStep(
            "Definite integral via antiderivative",
            "Integral definida mediante antiderivada",
            "Compute F(x), then evaluate F(b) - F(a)",
            "Calcular F(x), luego evaluar F(b) - F(a)",
          ),
        ];
        return buildSuccess({
          query: raw,
          interpretation: {
            en: "Interpreted as: definite integral",
            es: "Interpretado como: integral definida",
          },
          result: { en: resultText, es: resultText },
          steps,
          inputLatex,
          latex: symToLatex(simplified),
        });
      }
    }

    const numeric = numericIntegral(expanded, varName, a, b);
    if (Number.isFinite(numeric)) {
      const resultText = formatNumber(numeric);
      const steps: CalcStep[] = [
        createStep(
          "Numeric integration (adaptive Simpson)",
          "Integración numérica (Simpson adaptativo)",
          `No closed form found; numeric value with max depth ${CALC_LIMITS.maxSimpsonDepth}`,
          `No se encontró forma cerrada; valor numérico con profundidad máxima ${CALC_LIMITS.maxSimpsonDepth}`,
        ),
      ];
      return buildSuccess({
        query: raw,
        interpretation: {
          en: "Interpreted as: definite integral (numeric)",
          es: "Interpretado como: integral definida (numérico)",
        },
        result: {
          en: `numeric ≈ ${resultText}`,
          es: `numérico ≈ ${resultText}`,
        },
        steps,
        inputLatex,
        copyText: resultText,
      });
    }
    return calcError(raw, "unsupported", {
      en: "No closed-form integral found and numeric approximation failed.",
      es: "No se encontró forma cerrada integral y la aproximación numérica falló.",
    });
  }

  const antiderivative = integrateOne(expanded, varName);
  if (antiderivative === null) {
    return calcError(raw, "unsupported", {
      en: "No closed-form integral found.",
      es: "No se encontró una forma cerrada integral.",
    });
  }
  const simplified = simplifySym(antiderivative);
  const resultPlain = symToPlain(simplified);
  const steps: CalcStep[] = [
    createStep(
      "Indefinite integration",
      "Integración indefinida",
      "Apply standard integration rules and add the constant of integration",
      "Aplicar reglas de integración estándar y añadir la constante de integración",
    ),
  ];
  return buildSuccess({
    query: raw,
    interpretation: {
      en: "Interpreted as: indefinite integral",
      es: "Interpretado como: integral indefinida",
    },
    result: {
      en: `integral = ${resultPlain} + C`,
      es: `integral = ${resultPlain} + C`,
    },
    steps,
    inputLatex,
    latex: symToLatex(simplified),
  });
}

function handleLimitQuery(
  raw: string,
  opts: CalculusOptions | undefined,
): CalcResult | null {
  let text = raw.trim();
  text = text.replace(/^\s*(?:limit(?:\s+of)?|l[íi]mite\s+de|lim)\s*/i, "");

  let exprText = text;
  let varName = opts?.var ?? "x";
  let target = "";

  const asMatch = /\s+(?:as|cuando)\s+(.+)$/i.exec(text);
  if (asMatch) {
    exprText = text.slice(0, asMatch.index).trim();
    const rest = asMatch[1];
    const dirMatch = /^\s*([A-Za-z]+)\s*(?:->|→|tiende\s+a|approaches?)\s*(.+)$/i.exec(rest);
    if (dirMatch) {
      varName = dirMatch[1];
      target = dirMatch[2].trim().split(/[\s(]+/)[0] ?? "";
    }
  }

  const parsed = parseSym(exprText.trim());
  if (!parsed.ok) return calcError(raw, parsed.code, parsed.error);
  const expr = parsed.expr;
  if (hasUnknownWords(expr, opts?.definitions)) return unknownWordsError(raw);
  const expanded = expandDefinedCalls(expr, opts?.definitions ?? []);
  if (expanded === null) return null;
  const inputLatex = symToLatex(expr);

  let point: number | "inf" | "-inf" | null = null;
  let direction: "+" | "-" | null = null;
  let targetText = target.toLowerCase();
  if (targetText.endsWith("+")) {
    direction = "+";
    targetText = targetText.slice(0, -1);
  } else if (targetText.endsWith("-") && targetText !== "-infinity" && targetText !== "-inf") {
    direction = "-";
    targetText = targetText.slice(0, -1);
  }
  if (targetText === "infinity" || targetText === "inf" || targetText === "∞") {
    point = "inf";
  } else if (targetText === "-infinity" || targetText === "-inf" || targetText === "-∞") {
    point = "-inf";
  } else if (targetText.length > 0) {
    const parsedPoint = parseSym(targetText);
    if (parsedPoint.ok) {
      const val = evalSym(parsedPoint.expr);
      if (Number.isFinite(val)) point = val;
    }
  }
  if (point === null && opts?.point !== undefined && Number.isFinite(opts.point)) {
    point = opts.point;
  }
  if (point === null) {
    return calcError(raw, "syntax", {
      en: "Could not parse the limit point.",
      es: "No se pudo interpretar el punto del límite.",
    });
  }

  if (point === "inf" || point === "-inf") {
    const value = limitAtInfinity(expanded, varName, point === "inf" ? 1 : -1);
    if (value === null) {
      return calcError(raw, "unsupported", {
        en: "Limit could not be computed symbolically.",
        es: "No se pudo computar el límite simbólicamente.",
      });
    }
    const resultText = typeof value === "number" ? formatNumber(value) : value === "inf" ? "+infinity" : "-infinity";
    const steps: CalcStep[] = [
      createStep(
        "Limit at infinity",
        "Límite en infinito",
        "Compare leading terms as the variable grows without bound",
        "Comparar términos dominantes cuando la variable crece sin límite",
      ),
    ];
    return buildSuccess({
      query: raw,
      interpretation: { en: "Interpreted as: limit", es: "Interpretado como: límite" },
      result: { en: resultText, es: resultText },
      steps,
      inputLatex,
      latex: symToLatex(expanded),
    });
  }

  const direct = evalAt(expanded, varName, point);
  let value: number | "inf" | "-inf" | null = null;
  if (Number.isFinite(direct)) {
    value = direct;
  } else if (Number.isNaN(direct)) {
    value = lhopitalAt(expanded, varName, point);
  } else {
    const eps = 1e-6;
    const side = direction === "-" ? -eps : eps;
    const probe = evalAt(expanded, varName, point + side);
    value = probe >= 0 ? "inf" : "-inf";
  }

  if (value === null) {
    return calcError(raw, "unsupported", {
      en: "Limit could not be computed symbolically.",
      es: "No se pudo computar el límite simbólicamente.",
    });
  }

  const resultText = typeof value === "number" ? formatNumber(value) : value === "inf" ? "+infinity" : "-infinity";
  const steps: CalcStep[] = [
    createStep(
      "Limit evaluation",
      "Evaluación de límite",
      "Substitute the limit point; apply L'Hôpital's rule when indeterminate",
      "Sustituir el punto; aplicar la regla de L'Hôpital cuando es indeterminado",
    ),
  ];
  return buildSuccess({
    query: raw,
    interpretation: { en: "Interpreted as: limit", es: "Interpretado como: límite" },
    result: { en: resultText, es: resultText },
    steps,
    inputLatex,
    latex: symToLatex(expr),
  });
}

export function solveCalculus(q: string, opts?: CalculusOptions): CalcResult | null {
  const raw = q.trim();
  if (raw.length === 0) return null;
  const lower = raw.toLowerCase();

  const isDerivative =
    /\bderivative\b/.test(lower) ||
    lower.includes("derivada") ||
    lower.includes("d/d") ||
    /^\s*(partial|parcial)\b/.test(lower) ||
    /^\s*(diff|derive|differentiate|deriva)\s+/.test(lower);
  if (isDerivative) return handleDerivativeQuery(raw, opts);

  const isIntegral =
    lower.includes("integral") ||
    lower.includes("integrar") ||
    /^\s*integrate\s+/.test(lower);
  if (isIntegral) return handleIntegralQuery(raw, opts);

  const isLimit =
    lower.includes("limit") ||
    lower.includes("límite") ||
    lower.includes("limite") ||
    /^\s*lim\s+/.test(lower) ||
    /\blim\s+/.test(lower);
  if (isLimit) return handleLimitQuery(raw, opts);

  return null;
}
