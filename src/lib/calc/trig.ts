import {
  calcError,
  capSteps,
  type CalcAlternative,
  type CalcOptions,
  type CalcPod,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type Localized,
} from "./types";
import {
  degreesToRadians,
  evalSym,
  exactTrig,
  freeVars,
  parseSym,
  simplifySym,
  substitute,
  symAdd,
  symCall,
  symConst,
  symDiv,
  symMul,
  symNeg,
  symNum,
  symPow,
  symToLatex,
  symToPlain,
  symVar,
  type Sym,
  type SymCall,
} from "./sym";
import { rat, ratAbs, ratDiv, type Rational } from "./rational";
import { normalizeQuery } from "./normalize";
import { buildFunctionPlot } from "./plot";

function locale(en: string, es: string): Localized {
  return { en, es };
}

function isZeroSym(s: Sym): boolean {
  return s.kind === "num" && s.value.n === 0n;
}

function isZeroRat(r: Rational): boolean {
  return r.n === 0n;
}

function prettyPi(plain: string): string {
  return plain
    .replace(/\bpi\b/g, "π")
    .replace(/(\d)\*π/g, "$1π")
    .replace(/π\*([A-Za-z])/g, "π$1");
}

function formatDecimal(value: number): string {
  if (Number.isNaN(value)) return "undefined";
  if (value === Infinity) return "∞";
  if (value === -Infinity) return "-∞";
  const v = Object.is(value, -0) ? 0 : value;
  return v.toFixed(12);
}

function containsVar(expr: Sym, name: string): boolean {
  return freeVars(expr).includes(name);
}

// ---------------------------------------------------------------------------
// Exact inverse trigonometric values
// ---------------------------------------------------------------------------

interface AngleCandidate {
  readonly sym: Sym;
  readonly angle: number;
  readonly sin: Sym | null;
  readonly cos: Sym | null;
  readonly tan: Sym | null;
  readonly sinNum: number;
  readonly cosNum: number;
  readonly tanNum: number;
}

let angleCandidates: readonly AngleCandidate[] | null = null;

function getAngleCandidates(): readonly AngleCandidate[] {
  if (angleCandidates !== null) return angleCandidates;
  const denoms = [1, 2, 3, 4, 5, 6, 8, 10, 12];
  const seen = new Set<string>();
  const list: AngleCandidate[] = [];
  for (const den of denoms) {
    for (let k = -2 * den; k <= 2 * den; k++) {
      const r = rat(BigInt(k), BigInt(den));
      const key = `${r.n.toString()}/${r.d.toString()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const angleSym = simplifySym(symMul(symNum(r), symConst("pi")));
      const sin = exactTrig("sin", angleSym);
      const cos = exactTrig("cos", angleSym);
      const tan = exactTrig("tan", angleSym);
      const angle = (Number(r.n) / Number(r.d)) * Math.PI;
      const num = (s: Sym | null): number => (s === null ? NaN : evalSym(s));
      list.push({
        sym: angleSym,
        angle,
        sin,
        cos,
        tan,
        sinNum: num(sin),
        cosNum: num(cos),
        tanNum: num(tan),
      });
    }
  }
  angleCandidates = list;
  return list;
}

function findInverseExact(fn: "asin" | "acos" | "atan", target: Sym): Sym | null {
  if (freeVars(target).length > 0) return null;
  const targetNum = evalSym(target);
  if (!Number.isFinite(targetNum)) return null;
  const eps = 1e-9;
  for (const c of getAngleCandidates()) {
    if (fn === "asin") {
      if (c.angle < -Math.PI / 2 - eps || c.angle > Math.PI / 2 + eps) continue;
      if (c.sin !== null && Math.abs(c.sinNum - targetNum) <= eps) return c.sym;
    } else if (fn === "acos") {
      if (c.angle < -eps || c.angle > Math.PI + eps) continue;
      if (c.cos !== null && Math.abs(c.cosNum - targetNum) <= eps) return c.sym;
    } else {
      if (c.angle <= -Math.PI / 2 - eps || c.angle >= Math.PI / 2 + eps) continue;
      if (c.tan !== null && Math.abs(c.tanNum - targetNum) <= eps) return c.sym;
    }
  }
  return null;
}

function findAtan2Exact(y: Sym, x: Sym): Sym | null {
  if (freeVars(y).length > 0 || freeVars(x).length > 0) return null;
  const yn = evalSym(y);
  const xn = evalSym(x);
  if (!Number.isFinite(yn) || !Number.isFinite(xn)) return null;
  const target = Math.atan2(yn, xn);
  const eps = 1e-9;
  for (const c of getAngleCandidates()) {
    if (c.angle <= -Math.PI - eps || c.angle > Math.PI + eps) continue;
    if (Math.abs(c.angle - target) <= eps) return c.sym;
  }
  return null;
}

function exactInverseCall(name: string, args: readonly Sym[]): Sym | null {
  const fn = name.toLowerCase();
  if ((fn === "asin" || fn === "acos" || fn === "atan") && args.length === 1) {
    return findInverseExact(fn, args[0]);
  }
  if (fn === "atan2" && args.length === 2) {
    return findAtan2Exact(args[0], args[1]);
  }
  return null;
}

function exactify(expr: Sym): Sym {
  switch (expr.kind) {
    case "call": {
      const args = expr.args.map(exactify);
      const inv = exactInverseCall(expr.name, args);
      if (inv !== null) return inv;
      return symCall(expr.name, ...args);
    }
    case "neg":
      return symNeg(exactify(expr.arg));
    case "add":
      return symAdd(...expr.args.map(exactify));
    case "mul":
      return symMul(...expr.args.map(exactify));
    case "div":
      return symDiv(exactify(expr.left), exactify(expr.right));
    case "pow":
      return symPow(exactify(expr.base), exactify(expr.exp));
    default:
      return expr;
  }
}

// ---------------------------------------------------------------------------
// Domain and undefined checks
// ---------------------------------------------------------------------------

function constEval(expr: Sym): number | null {
  if (freeVars(expr).length > 0) return null;
  const value = evalSym(expr);
  return Number.isNaN(value) ? null : value;
}

function hasDomainError(expr: Sym): boolean {
  switch (expr.kind) {
    case "call": {
      const name = expr.name.toLowerCase();
      const args = expr.args;
      if ((name === "asin" || name === "acos") && args.length === 1) {
        const v = constEval(args[0]);
        if (v !== null && (v < -1 || v > 1)) return true;
      }
      if (name === "acosh" && args.length === 1) {
        const v = constEval(args[0]);
        if (v !== null && v < 1) return true;
      }
      if (name === "atanh" && args.length === 1) {
        const v = constEval(args[0]);
        if (v !== null && (v <= -1 || v >= 1)) return true;
      }
      if ((name === "ln" || name === "log10") && args.length === 1) {
        const v = constEval(args[0]);
        if (v !== null && v <= 0) return true;
      }
      if (name === "log") {
        if (args.length === 1) {
          const v = constEval(args[0]);
          if (v !== null && v <= 0) return true;
        } else if (args.length === 2) {
          const x = constEval(args[0]);
          const b = constEval(args[1]);
          if (x !== null && x <= 0) return true;
          if (b !== null && (b <= 0 || b === 1)) return true;
        }
      }
      if (name === "logb" && args.length === 2) {
        const b = constEval(args[0]);
        const x = constEval(args[1]);
        if (b !== null && (b <= 0 || b === 1)) return true;
        if (x !== null && x <= 0) return true;
      }
      if (name === "sqrt" && args.length === 1) {
        const v = constEval(args[0]);
        if (v !== null && v < 0) return true;
      }
      if (name === "root" && args.length === 2) {
        const x = constEval(args[0]);
        const n = constEval(args[1]);
        if (n !== null && n === 0) return true;
        if (x !== null && n !== null && x < 0 && Number.isInteger(n) && Math.abs(n % 2) === 0) {
          return true;
        }
      }
      return args.some(hasDomainError);
    }
    case "neg":
      return hasDomainError(expr.arg);
    case "add":
    case "mul":
      return expr.args.some(hasDomainError);
    case "div":
      return hasDomainError(expr.left) || hasDomainError(expr.right);
    case "pow":
      return hasDomainError(expr.base) || hasDomainError(expr.exp);
    default:
      return false;
  }
}

function isTrigPole(expr: Sym): boolean {
  switch (expr.kind) {
    case "call": {
      const name = expr.name.toLowerCase();
      if (expr.args.length === 1 && (name === "tan" || name === "sec")) {
        const c = exactTrig("cos", expr.args[0]);
        if (c !== null && isZeroSym(c)) return true;
      }
      if (expr.args.length === 1 && (name === "cot" || name === "csc")) {
        const s = exactTrig("sin", expr.args[0]);
        if (s !== null && isZeroSym(s)) return true;
      }
      return expr.args.some(isTrigPole);
    }
    case "neg":
      return isTrigPole(expr.arg);
    case "add":
    case "mul":
      return expr.args.some(isTrigPole);
    case "div":
      return isTrigPole(expr.left) || isTrigPole(expr.right);
    case "pow":
      return isTrigPole(expr.base) || isTrigPole(expr.exp);
    default:
      return false;
  }
}

function hasUnresolvedTranscendental(expr: Sym): boolean {
  const names = new Set([
    "sin",
    "cos",
    "tan",
    "cot",
    "sec",
    "csc",
    "asin",
    "acos",
    "atan",
    "atan2",
    "sinh",
    "cosh",
    "tanh",
    "asinh",
    "acosh",
    "atanh",
    "exp",
    "ln",
    "log",
    "log10",
    "logb",
  ]);
  switch (expr.kind) {
    case "call":
      if (names.has(expr.name.toLowerCase())) return true;
      return expr.args.some(hasUnresolvedTranscendental);
    case "neg":
      return hasUnresolvedTranscendental(expr.arg);
    case "add":
    case "mul":
      return expr.args.some(hasUnresolvedTranscendental);
    case "div":
      return hasUnresolvedTranscendental(expr.left) || hasUnresolvedTranscendental(expr.right);
    case "pow":
      return hasUnresolvedTranscendental(expr.base) || hasUnresolvedTranscendental(expr.exp);
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Linear extraction in a single variable
// ---------------------------------------------------------------------------

function isLinearIn(expr: Sym, varName: string): boolean {
  if (!containsVar(expr, varName)) return true;
  switch (expr.kind) {
    case "var":
      return expr.name === varName;
    case "neg":
      return isLinearIn(expr.arg, varName);
    case "add":
      return expr.args.every((a) => isLinearIn(a, varName));
    case "mul": {
      const withVar = expr.args.filter((a) => containsVar(a, varName));
      if (withVar.length !== 1) return false;
      const factor = withVar[0];
      if (factor.kind === "var" && factor.name === varName) return true;
      if (factor.kind === "neg" && factor.arg.kind === "var" && factor.arg.name === varName) {
        return true;
      }
      return false;
    }
    case "div": {
      if (containsVar(expr.right, varName)) return false;
      return isLinearIn(expr.left, varName);
    }
    default:
      return false;
  }
}

interface LinearForm {
  readonly coeff: Sym;
  readonly constant: Sym;
}

function extractLinear(expr: Sym, varName: string): LinearForm | null {
  if (!containsVar(expr, varName) || !isLinearIn(expr, varName)) return null;
  const atZero = simplifySym(substitute(expr, { [varName]: symNum(0) }));
  const atOne = simplifySym(substitute(expr, { [varName]: symNum(1) }));
  const coeff = simplifySym(symAdd(atOne, symNeg(atZero)));
  if (isZeroSym(coeff)) return null;
  return { coeff, constant: atZero };
}

function replaceNode(expr: Sym, target: Sym, replacement: Sym): Sym {
  if (expr === target) return replacement;
  switch (expr.kind) {
    case "neg":
      return symNeg(replaceNode(expr.arg, target, replacement));
    case "add":
      return symAdd(...expr.args.map((a) => replaceNode(a, target, replacement)));
    case "mul":
      return symMul(...expr.args.map((a) => replaceNode(a, target, replacement)));
    case "div":
      return symDiv(
        replaceNode(expr.left, target, replacement),
        replaceNode(expr.right, target, replacement),
      );
    case "pow":
      return symPow(
        replaceNode(expr.base, target, replacement),
        replaceNode(expr.exp, target, replacement),
      );
    case "call":
      return symCall(expr.name, ...expr.args.map((a) => replaceNode(a, target, replacement)));
    default:
      return expr;
  }
}

function collectCalls(expr: Sym, names: ReadonlySet<string>, out: SymCall[]): void {
  switch (expr.kind) {
    case "call": {
      if (names.has(expr.name.toLowerCase()) && expr.args.length === 1) out.push(expr);
      for (const a of expr.args) collectCalls(a, names, out);
      break;
    }
    case "neg":
      collectCalls(expr.arg, names, out);
      break;
    case "add":
    case "mul":
      for (const a of expr.args) collectCalls(a, names, out);
      break;
    case "div":
      collectCalls(expr.left, names, out);
      collectCalls(expr.right, names, out);
      break;
    case "pow":
      collectCalls(expr.base, names, out);
      collectCalls(expr.exp, names, out);
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// Pods and alternatives
// ---------------------------------------------------------------------------

function inputPod(latex: string, mono?: string): CalcPod {
  const pod: CalcPod = {
    id: "input",
    title: locale("Input interpretation", "Interpretación de la entrada"),
    latex,
  };
  return mono === undefined ? pod : { ...pod, mono };
}

function exactPod(text: string, latex: string, mono?: string, titleEN = "Exact result", titleES = "Resultado exacto"): CalcPod {
  return {
    id: "exact",
    title: locale(titleEN, titleES),
    text: locale(text, text),
    latex,
    mono: mono ?? text,
  };
}

function decimalPod(value: number): CalcPod {
  return {
    id: "decimal",
    title: locale("Decimal approximation", "Aproximación decimal"),
    mono: formatDecimal(value),
  };
}

function altPod(labelEN: string, labelES: string, query: string): CalcAlternative {
  return { label: locale(labelEN, labelES), query };
}

function ambiguityAlternatives(query: string): CalcAlternative[] {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const alternatives: CalcAlternative[] = [];

  const bareTrig = /^(sin|cos|tan)(?:\s+|\()(-?\d+(?:\.\d+)?(?:\/\d+)?)\)?$/i.exec(lower);
  if (bareTrig) {
    const fn = (bareTrig[1] ?? "").toLowerCase();
    const arg = bareTrig[2] ?? "";
    alternatives.push(altPod("Use degrees instead", "Usar grados", `${fn}(${arg} deg)`));
    return alternatives;
  }

  const logPlain = /^log\s+(\d+(?:\.\d+)?)$/i.exec(lower);
  const logParen = /^log\(\s*(\d+(?:\.\d+)?)\s*\)$/i.exec(lower);
  const logArg = logPlain?.[1] ?? logParen?.[1];
  if (logArg !== undefined) {
    alternatives.push(
      altPod("Use natural log (ln) instead", "Usar logaritmo natural (ln)", `ln(${logArg})`),
    );
    alternatives.push(
      altPod("Use base-2 log instead", "Usar logaritmo base 2", `log_2(${logArg})`),
    );
    return alternatives;
  }

  const lnPlain = /^ln\s+(\d+(?:\.\d+)?)$/i.exec(lower);
  const lnParen = /^ln\(\s*(\d+(?:\.\d+)?)\s*\)$/i.exec(lower);
  const lnArg = lnPlain?.[1] ?? lnParen?.[1];
  if (lnArg !== undefined) {
    alternatives.push(
      altPod("Use base-10 log instead", "Usar logaritmo base 10", `log(${lnArg})`),
    );
    return alternatives;
  }

  return alternatives;
}

// ---------------------------------------------------------------------------
// Function properties
// ---------------------------------------------------------------------------

interface TrigFunctionInfo {
  readonly fnName: string;
  readonly arg: Sym;
  readonly varName: string;
  readonly argCoeff: Rational;
  readonly amplitude: Sym;
  readonly offset: Sym;
  readonly rangeMin: Sym;
  readonly rangeMax: Sym;
  readonly period: Sym;
}

function isZeroConstant(expr: Sym): boolean {
  if (freeVars(expr).length > 0) return false;
  const v = evalSym(expr);
  return Number.isFinite(v) && Math.abs(v) < 1e-12;
}

function analyzeTrigFunction(expr: Sym): TrigFunctionInfo | null {
  const simplified = simplifySym(expr);
  const calls: SymCall[] = [];
  collectCalls(simplified, new Set(["sin", "cos", "tan"]), calls);
  if (calls.length !== 1) return null;
  const call = calls[0];
  if (call === undefined) return null;
  const argVars = freeVars(call.args[0]);
  if (argVars.length !== 1) return null;
  const varName = argVars[0];
  if (varName === undefined) return null;
  const argLinear = extractLinear(simplifySym(call.args[0]), varName);
  if (argLinear === null) return null;
  if (argLinear.coeff.kind !== "num") return null;
  const bRat = argLinear.coeff.value;
  if (isZeroRat(bRat)) return null;

  const replaced = simplifySym(replaceNode(simplified, call, symVar("__t")));
  const outer = extractLinear(replaced, "__t");
  if (outer === null) return null;

  const fnName = call.name.toLowerCase();
  let amplitude: Sym = symNum(0);
  let offset: Sym = outer.constant;
  let rangeMin: Sym = symNum(0);
  let rangeMax: Sym = symNum(0);
  if (fnName === "sin" || fnName === "cos") {
    amplitude =
      outer.coeff.kind === "num"
        ? symNum(ratAbs(outer.coeff.value))
        : simplifySym(symCall("abs", outer.coeff));
    offset = simplifySym(outer.constant);
    rangeMin = simplifySym(symAdd(offset, symNeg(amplitude)));
    rangeMax = simplifySym(symAdd(offset, amplitude));
  } else {
    offset = outer.constant;
  }

  const bAbs = ratAbs(bRat);
  const periodNum = fnName === "tan" ? 1n : 2n;
  const period = simplifySym(
    symDiv(symMul(symNum(periodNum), symConst("pi")), symNum(bAbs)),
  );

  return {
    fnName,
    arg: simplifySym(call.args[0]),
    varName,
    argCoeff: bRat,
    amplitude,
    offset,
    rangeMin,
    rangeMax,
    period,
  };
}

function parityText(info: TrigFunctionInfo, call: SymCall): Localized {
  const offsetZero = isZeroConstant(info.offset);
  const argSimplified = simplifySym(call.args[0]);
  const argVars = freeVars(argSimplified);
  const varName = argVars[0];
  let phaseZero = true;
  if (varName !== undefined) {
    const lin = extractLinear(argSimplified, varName);
    if (lin === null) phaseZero = false;
    else phaseZero = isZeroConstant(lin.constant);
  }
  if (!offsetZero || !phaseZero) {
    return locale("Neither even nor odd", "Ni par ni impar");
  }
  if (info.fnName === "sin" || info.fnName === "tan") {
    return locale("Odd (f(−x) = −f(x))", "Impar (f(−x) = −f(x))");
  }
  return locale("Even (f(−x) = f(x))", "Par (f(−x) = f(x))");
}

function getTrigPropertiesPods(expr: Sym, info: TrigFunctionInfo): CalcPod[] {
  const pods: CalcPod[] = [];
  const calls: SymCall[] = [];
  collectCalls(simplifySym(expr), new Set(["sin", "cos", "tan"]), calls);
  const firstCall = calls[0];

  const rangeText =
    info.fnName === "tan"
      ? locale("(-∞, ∞)", "(-∞, ∞)")
      : locale(
          `[${symToPlain(info.rangeMin)}, ${symToPlain(info.rangeMax)}]`,
          `Intervalo [${symToPlain(info.rangeMin)}, ${symToPlain(info.rangeMax)}]`,
        );
  const domainText =
    info.fnName === "tan"
      ? locale(
          `${prettyPi(symToPlain(info.arg))} ≠ π/2 + πk, k ∈ ℤ`,
          `${prettyPi(symToPlain(info.arg))} ≠ π/2 + πk, k ∈ ℤ`,
        )
      : locale("All real numbers", "Todos los números reales");
  const periodText = prettyPi(symToPlain(info.period));

  pods.push({ id: "domain", title: locale("Domain", "Dominio"), text: domainText });
  pods.push({ id: "range", title: locale("Range", "Rango"), text: rangeText });
  pods.push({ id: "period", title: locale("Period", "Período"), text: locale(periodText, periodText) });
  if (info.fnName !== "tan") {
    const ampText = prettyPi(symToPlain(info.amplitude));
    pods.push({
      id: "amplitude",
      title: locale("Amplitude", "Amplitud"),
      text: locale(ampText, ampText),
    });
  }
  const parity = firstCall === undefined ? locale("Neither even nor odd", "Ni par ni impar") : parityText(info, firstCall);
  pods.push({ id: "parity", title: locale("Parity", "Paridad"), text: parity });
  return pods;
}

function plotPod(expr: Sym, varName: string): CalcPod | null {
  try {
    const plotExpr = substitute(expr, { [varName]: symVar("x") });
    const plot = buildFunctionPlot(
      [{ label: `f(${varName})`, expr: plotExpr }],
      [-2 * Math.PI, 2 * Math.PI],
    );
    return { id: "plot", title: locale("Plot", "Gráfica"), plot };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Trigonometric equation solving
// ---------------------------------------------------------------------------

function sameAngleMod2Pi(a: Sym, b: Sym): boolean {
  const diff = evalSym(a) - evalSym(b);
  const twoPi = 2 * Math.PI;
  const mod = ((diff % twoPi) + twoPi) % twoPi;
  return mod < 1e-9 || Math.abs(mod - twoPi) < 1e-9;
}

function kTerm(coeff: Rational): Sym {
  if (coeff.n === 1n && coeff.d === 1n) return symMul(symConst("pi"), symVar("k"));
  if (coeff.n === -1n && coeff.d === 1n) return symNeg(symMul(symConst("pi"), symVar("k")));
  return symMul(symNum(coeff), symConst("pi"), symVar("k"));
}

function familySym(
  angleBase: Sym,
  argOffset: Sym,
  argCoeff: Rational,
  periodUnit: Rational,
): Sym {
  const shifted = simplifySym(symAdd(angleBase, symNeg(argOffset)));
  const baseV = simplifySym(symDiv(shifted, symNum(argCoeff)));
  const kCoeff = ratDiv(periodUnit, argCoeff);
  const term = kTerm(kCoeff);
  if (isZeroSym(baseV)) return term;
  return symAdd(baseV, term);
}

interface SolvedEquation {
  readonly varName: string;
  readonly trigFn: string;
  readonly argPlain: string;
  readonly targetPlain: string;
  readonly reference: Sym;
  readonly families: readonly Sym[];
}

function solveTrigEquation(
  lhsStr: string,
  rhsStr: string,
): { solved: SolvedEquation } | { error: "parse" | "unsupported" | "domain" } {
  const lhsParsed = parseSym(lhsStr);
  const rhsParsed = parseSym(rhsStr);
  if (!lhsParsed.ok || !rhsParsed.ok) return { error: "parse" };
  const lhs = lhsParsed.expr;
  const rhs = rhsParsed.expr;
  const diff = simplifySym(symAdd(lhs, symNeg(rhs)));

  const calls: SymCall[] = [];
  collectCalls(diff, new Set(["sin", "cos", "tan"]), calls);
  if (calls.length !== 1) return { error: "unsupported" };
  const call = calls[0];
  if (call === undefined) return { error: "unsupported" };

  const arg = call.args[0];
  const argVars = freeVars(arg);
  if (argVars.length !== 1) return { error: "unsupported" };
  const varName = argVars[0];
  if (varName === undefined) return { error: "unsupported" };
  const argLinear = extractLinear(simplifySym(arg), varName);
  if (argLinear === null || argLinear.coeff.kind !== "num") return { error: "unsupported" };
  const argCoeff = argLinear.coeff.value;
  if (isZeroRat(argCoeff)) return { error: "unsupported" };
  const argOffset = argLinear.constant;

  const replaced = simplifySym(replaceNode(diff, call, symVar("__t")));
  const outer = extractLinear(replaced, "__t");
  if (outer === null) return { error: "unsupported" };
  const target = simplifySym(symDiv(symNeg(outer.constant), outer.coeff));
  if (freeVars(target).length > 0) return { error: "unsupported" };

  const fnName = call.name.toLowerCase();
  if (fnName === "sin" || fnName === "cos") {
    const targetNum = evalSym(target);
    if (!Number.isFinite(targetNum) || Math.abs(targetNum) > 1 + 1e-9) {
      return { error: "domain" };
    }
  }

  const inverseFn = fnName === "sin" ? "asin" : fnName === "cos" ? "acos" : "atan";
  const reference = findInverseExact(inverseFn, target);
  if (reference === null) return { error: "unsupported" };

  const refNum = evalSym(reference);
  const baseAngles: Sym[] = [];
  let periodUnit = rat(2n, 1n);

  if (fnName === "sin") {
    const second = simplifySym(symAdd(symConst("pi"), symNeg(reference)));
    for (const angle of [reference, second]) {
      if (!baseAngles.some((existing) => sameAngleMod2Pi(existing, angle))) {
        baseAngles.push(angle);
      }
    }
  } else if (fnName === "cos") {
    if (Math.abs(refNum - Math.PI / 2) < 1e-9) {
      baseAngles.push(reference);
      periodUnit = rat(1n, 1n);
    } else {
      const second = simplifySym(symNeg(reference));
      for (const angle of [reference, second]) {
        if (!baseAngles.some((existing) => sameAngleMod2Pi(existing, angle))) {
          baseAngles.push(angle);
        }
      }
    }
  } else {
    baseAngles.push(reference);
    periodUnit = rat(1n, 1n);
  }

  const families = baseAngles.map((angle) => familySym(angle, argOffset, argCoeff, periodUnit));
  return {
    solved: {
      varName,
      trigFn: fnName,
      argPlain: symToPlain(simplifySym(arg)),
      targetPlain: symToPlain(target),
      reference,
      families,
    },
  };
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

export function solveTrig(q: string, opts?: CalcOptions): CalcResult | null {
  void opts;
  try {
    return solveTrigImpl(q);
  } catch {
    return calcError(q, "syntax", {
      en: "Could not evaluate this trigonometric expression.",
      es: "No se pudo evaluar esta expresión trigonométrica.",
    });
  }
}

function solveTrigImpl(q: string): CalcResult | null {
  const normalized = normalizeQuery(q);
  const lower = normalized.toLowerCase();

  const solveMatch = /^(?:solve|resolver|resuelve|resuelva)\b/i.exec(normalized);
  const simplifyMatch = /^(?:simplify|simplifica|simplificar)\b/i.exec(normalized);
  const hasTrigWord = /(?:^|[^A-Za-z])(?:sin|cos|tan|cot|sec|csc)(?![A-Za-z])/i.test(normalized);
  const bareEquation = solveMatch === null && hasTrigWord && normalized.includes("=");

  const specialWord =
    /(?:^|[^A-Za-z])(?:sin|cos|tan|cot|sec|csc|asin|acos|atan|atan2|arcsin|arccos|arctan|sinh|cosh|tanh|asinh|acosh|atanh|arsinh|arcosh|artanh|exp|ln|log10|logb|log|sqrt|root|cbrt|abs|deg|degrees?|grado|grados|pi|e)(?![A-Za-z])|π|√|°/i;

  const otherDomainStart =
    /^(?:derivative|derive|differentiate|d\/dx|diff|integral|integrate|limit|lim|series|taylor|sum|converge|does|plot|graph|grafica|gráfica|ellipse|circle|parabola|hyperbola|line|distance|midpoint|slope|vertex|area|volume|circumference|perimeter|define|delete|borra|clear|demo|prove|demuestra|run|explain|explica|normalize|normaliza)\b/i;
  if (otherDomainStart.test(normalized)) return null;

  if (solveMatch || bareEquation) {
    if (!hasTrigWord) return null;
    const explicitSolve = solveMatch !== null;
    const equation = solveMatch
      ? normalized.slice(solveMatch[0].length).trim()
      : normalized;
    const eqIndex = equation.indexOf("=");
    if (eqIndex < 0) return null;
    const lhsStr = equation.slice(0, eqIndex).trim();
    const rhsStr = equation.slice(eqIndex + 1).trim();
    if (lhsStr.length === 0 || rhsStr.length === 0) return null;

    const solvedResult = solveTrigEquation(lhsStr, rhsStr);
    if ("error" in solvedResult) {
      if (!explicitSolve) return null;
      if (solvedResult.error === "domain") {
        return calcError(q, "domain", {
          en: "No real solutions for this trigonometric equation.",
          es: "No hay soluciones reales para esta ecuación trigonométrica.",
        });
      }
      if (solvedResult.error === "parse") {
        return calcError(q, "syntax", {
          en: "Could not parse the equation.",
          es: "No se pudo interpretar la ecuación.",
        });
      }
      return calcError(q, "unsupported", {
        en: "No exact closed-form solution was found for this trigonometric equation.",
        es: "No se encontró una solución exacta cerrada para esta ecuación trigonométrica.",
      });
    }

    const solved = solvedResult.solved;
    const asciiFamilies = solved.families.map((f) => symToPlain(f));
    const unicodeFamilies = asciiFamilies.map((f) => prettyPi(f));
    const asciiSolution = `${solved.varName} = ${asciiFamilies.join(`; ${solved.varName} = `)}, k in Z`;
    const unicodeSolution = `${solved.varName} = ${unicodeFamilies.join(`; ${solved.varName} = `)}, k ∈ ℤ`;
    const latexFamilies = solved.families.map(
      (f) => `${solved.varName} = ${symToLatex(f)}`,
    );
    const latexSolution = `${latexFamilies.join(", ")},\\ k \\in \\mathbb{Z}`;

    const referenceText = prettyPi(symToPlain(solved.reference));
    const lhsParsed = parseSym(lhsStr);
    const rhsParsed = parseSym(rhsStr);
    const lhsLatex = lhsParsed.ok ? symToLatex(lhsParsed.expr) : lhsStr;
    const rhsLatex = rhsParsed.ok ? symToLatex(rhsParsed.expr) : rhsStr;

    const steps: CalcStep[] = [
      {
        title: locale("Rewrite equation", "Reescribir la ecuación"),
        detail: locale(
          `${lhsStr} = ${rhsStr} ⟺ ${lhsStr} - (${rhsStr}) = 0`,
          `${lhsStr} = ${rhsStr} ⟺ ${lhsStr} - (${rhsStr}) = 0`,
        ),
        latex: `${lhsLatex} = ${rhsLatex}`,
      },
      {
        title: locale("Isolate trigonometric function", "Aislar la función trigonométrica"),
        detail: locale(
          `${solved.trigFn}(${solved.argPlain}) = ${solved.targetPlain}`,
          `${solved.trigFn}(${solved.argPlain}) = ${solved.targetPlain}`,
        ),
      },
      {
        title: locale("Reference angle", "Ángulo de referencia"),
        detail: locale(`θ = ${referenceText}`, `θ = ${referenceText}`),
        latex: `\\theta = ${symToLatex(solved.reference)}`,
      },
      {
        title: locale("General solution", "Solución general"),
        detail: locale(unicodeSolution, unicodeSolution),
        latex: latexSolution,
      },
    ];

    const pods: CalcPod[] = [
      inputPod(`${lhsLatex} = ${rhsLatex}`, `${lhsStr} = ${rhsStr}`),
      exactPod(unicodeSolution, latexSolution, asciiSolution, "Solution", "Solución"),
      {
        id: "solutions",
        title: locale("General solution", "Solución general"),
        text: locale(unicodeSolution, unicodeSolution),
        mono: asciiSolution,
        latex: latexSolution,
      },
    ];

    const success: CalcSuccess = {
      ok: true,
      domain: "trig",
      query: q,
      interpretation: locale(
        "Interpreted as: trigonometric equation",
        "Interpretado como: ecuación trigonométrica",
      ),
      result: locale(unicodeSolution, unicodeSolution),
      latex: latexSolution,
      copyText: unicodeSolution,
      steps: capSteps(steps),
      pods,
    };
    return success;
  }

  if (!specialWord.test(normalized)) return null;

  let parseInput = normalized;
  let mode: "eval" | "simplify" = "eval";
  if (simplifyMatch) {
    mode = "simplify";
    parseInput = normalized.slice(simplifyMatch[0].length).trim();
    if (parseInput.length === 0) return null;
  }

  const parsed = parseSym(parseInput);
  if (!parsed.ok) {
    return calcError(q, parsed.code, parsed.error);
  }
  const expr = parsed.expr;

  if (hasDomainError(expr)) {
    return calcError(q, "domain", {
      en: "Domain error: function undefined for given input",
      es: "Error de dominio: función indefinida para el dato dado",
    });
  }

  const evalExpr = degreesToRadians(expr);

  if (isTrigPole(evalExpr)) {
    const undefSteps: CalcStep[] = [
      {
        title: locale("Check denominator", "Comprobar el denominador"),
        detail: locale(
          "The cosine (or sine) in the denominator is zero at this angle.",
          "El coseno (o seno) del denominador es cero en este ángulo.",
        ),
      },
    ];
    const undefText = locale("Undefined", "Indefinido");
    const undefLatex = "\\text{undefined}";
    return {
      ok: true,
      domain: "trig",
      query: q,
      interpretation: locale(
        "Interpreted as: trigonometric evaluation",
        "Interpretado como: evaluación trigonométrica",
      ),
      result: undefText,
      latex: undefLatex,
      copyText: "undefined",
      steps: capSteps(undefSteps),
      pods: [
        inputPod(symToLatex(expr), symToPlain(expr)),
        {
          id: "exact",
          title: locale("Exact result", "Resultado exacto"),
          text: undefText,
          latex: undefLatex,
          mono: "undefined",
        },
      ],
    };
  }

  const exactified = exactify(evalExpr);
  const simplified = simplifySym(exactified);
  const exactText = symToPlain(simplified);
  const exactLatex = symToLatex(simplified);
  const hasVars = freeVars(simplified).length > 0;
  const unresolved = hasUnresolvedTranscendental(simplified);
  const decimalVal = evalSym(expr);
  const decimalText = formatDecimal(decimalVal);

  let resultText = exactText;
  if (!hasVars && unresolved) resultText = decimalText;

  const steps: CalcStep[] = [
    {
      title: locale("Parse input", "Interpretar la entrada"),
      detail: locale(`Expression: ${symToPlain(expr)}`, `Expresión: ${symToPlain(expr)}`),
      latex: symToLatex(expr),
    },
  ];
  if (symToPlain(evalExpr) !== symToPlain(expr)) {
    steps.push({
      title: locale("Convert degrees to radians", "Convertir grados a radianes"),
      detail: locale(
        `Angle in radians: ${symToPlain(evalExpr)}`,
        `Ángulo en radianes: ${symToPlain(evalExpr)}`,
      ),
      latex: symToLatex(evalExpr),
    });
  }
  if (mode === "simplify") {
    steps.push({
      title: locale("Apply identities", "Aplicar identidades"),
      detail: locale(
        `Simplified expression: ${exactText}`,
        `Expresión simplificada: ${exactText}`,
      ),
      latex: exactLatex,
    });
  } else {
    steps.push({
      title: locale("Evaluate exactly", "Evaluar exactamente"),
      detail: locale(`Exact value: ${exactText}`, `Valor exacto: ${exactText}`),
      latex: exactLatex,
    });
  }
  if (!hasVars) {
    steps.push({
      title: locale("Decimal approximation", "Aproximación decimal"),
      detail: locale(`≈ ${decimalText}`, `≈ ${decimalText}`),
      mono: decimalText,
    });
  }

  const alternatives = ambiguityAlternatives(normalized);
  const pods: CalcPod[] = [
    inputPod(symToLatex(expr), symToPlain(expr)),
    exactPod(exactText, exactLatex),
  ];
  if (!hasVars) pods.push(decimalPod(decimalVal));

  const info = mode === "eval" && hasVars ? analyzeTrigFunction(expr) : null;
  if (info !== null) {
    pods.push(...getTrigPropertiesPods(expr, info));
    const plot = plotPod(expr, info.varName);
    if (plot !== null) pods.push(plot);
    steps.push({
      title: locale("Analyze function properties", "Analizar propiedades de la función"),
      detail: locale(
        `Period ${prettyPi(symToPlain(info.period))}, parity and range determined.`,
        `Período ${prettyPi(symToPlain(info.period))}, paridad y rango determinados.`,
      ),
    });
  }

  if (alternatives.length > 0) {
    if (/^(?:sin|cos|tan)(?:\s+|\()/.test(lower)) {
      pods.push({
        id: "assuming",
        title: locale("Assumption", "Suposición"),
        text: locale("Assuming radians", "Asumiendo radianes"),
      });
    } else if (/^log(?:\s+|\()/.test(lower)) {
      pods.push({
        id: "assuming",
        title: locale("Assumption", "Suposición"),
        text: locale("Assuming base-10 logarithm", "Asumiendo logaritmo base 10"),
      });
    } else if (/^ln(?:\s+|\()/.test(lower)) {
      pods.push({
        id: "assuming",
        title: locale("Assumption", "Suposición"),
        text: locale("Assuming natural logarithm", "Asumiendo logaritmo natural"),
      });
    }
    pods.push({ id: "alternate", title: locale("Alternatives", "Alternativas") });
  }

  const success: CalcSuccess = {
    ok: true,
    domain: "trig",
    query: q,
    interpretation:
      mode === "simplify"
        ? locale(
            "Interpreted as: trigonometric simplification",
            "Interpretado como: simplificación trigonométrica",
          )
        : locale(
            "Interpreted as: trigonometric evaluation",
            "Interpretado como: evaluación trigonométrica",
          ),
    result: locale(resultText, resultText),
    latex: exactLatex,
    copyText: resultText,
    steps: capSteps(steps),
    alternatives: alternatives.length > 0 ? alternatives : undefined,
    pods,
  };
  return success;
}
