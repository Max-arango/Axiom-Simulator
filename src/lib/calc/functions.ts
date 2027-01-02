import {
  CALC_LIMITS,
  calcError,
  capSteps,
  type CalcErrorCode,
  type CalcFailure,
  type CalcFunctionDef,
  type CalcOptions,
  type CalcPod,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type Localized,
} from "./types";
import {
  evalSym,
  freeVars,
  parseSym,
  simplifySym,
  substitute,
  symAdd,
  symDiv,
  symMul,
  symNeg,
  symNum,
  symPow,
  symToLatex,
  symToPlain,
  type Sym,
} from "./sym";
import { normalizeQuery } from "./normalize";

function locale(en: string, es: string): Localized {
  return { en, es };
}

const RESERVED_NAMES = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc",
  "asin", "acos", "atan", "atan2",
  "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
  "log", "log10", "logb", "ln", "exp", "sqrt", "root", "cbrt", "abs",
  "pi", "e", "deg",
]);

function isReservedName(name: string): boolean {
  const lower = name.toLowerCase();
  for (const reserved of RESERVED_NAMES) {
    if (lower === reserved || lower.startsWith(`${reserved}_`)) return true;
  }
  return false;
}

// Queries owned by calculus/plot/NL: functions must not swallow them as
// implicit multiplication (e.g. "derivative of f(x)" -> f(x)*derivative*of).
const FOREIGN_PHRASE =
  /^(?:(?:first|second|third|fourth|higher|partial|segunda|tercera|cuarta|parcial)\s+)*(?:derivative|derivada|integral|integrate|integrar|limit|l[ií]mite|lim|diff|derive|differentiate|deriva)(?![A-Za-z0-9_(])|^d\s*\/\s*d[a-z]|^(?:plot|grafica|gr[aá]fica|graph)(?![A-Za-z0-9_(])/i;

function hasForeignPhrase(q: string): boolean {
  return FOREIGN_PHRASE.test(q);
}

function inputPod(query: string, fallbackLatex?: string): CalcPod {
  const normalized = normalizeQuery(query);
  const parsed = parseSym(normalized);
  const title = locale("Input interpretation", "Interpretación de la entrada");
  if (parsed.ok) return { id: "input", title, latex: symToLatex(parsed.expr) };
  if (fallbackLatex !== undefined) return { id: "input", title, latex: fallbackLatex };
  return { id: "input", title, mono: normalized };
}

function makeSuccess(args: {
  readonly q: string;
  readonly interpretation: Localized;
  readonly result: Localized;
  readonly latex?: string;
  readonly copyText: string;
  readonly steps?: readonly CalcStep[];
  readonly pods: readonly CalcPod[];
  readonly definitions?: readonly CalcFunctionDef[];
  readonly definitionsChanged?: boolean;
}): CalcSuccess {
  return {
    ok: true,
    domain: "functions",
    query: args.q,
    interpretation: args.interpretation,
    result: args.result,
    ...(args.latex !== undefined ? { latex: args.latex } : {}),
    steps: capSteps(args.steps ?? []),
    copyText: args.copyText,
    pods: args.pods,
    ...(args.definitions !== undefined ? { definitions: args.definitions } : {}),
    ...(args.definitionsChanged !== undefined ? { definitionsChanged: args.definitionsChanged } : {}),
  };
}

function formatDecimal(value: number): string {
  if (!Number.isFinite(value)) return "undefined";
  const v = Object.is(value, -0) ? 0 : value;
  return Number(v.toPrecision(12)).toString();
}

interface ParsedDefine {
  readonly name: string;
  readonly params: readonly string[];
  readonly body: string;
  readonly bodyExpr: Sym;
}

type DefineOutcome =
  | { readonly ok: true; readonly def: ParsedDefine }
  | { readonly ok: false; readonly code: CalcErrorCode; readonly error: Localized }
  | null;

function parseDefineQuery(q: string): DefineOutcome {
  const defineRegex = /^(?:define|como|sea|let)\s+([a-zA-Z_][a-zA-Z0-9_]*)\(([^)]*)\)\s*(?:as|como|=)\s*(.+)$/i;
  const equalsRegex = /^([a-zA-Z_][a-zA-Z0-9_]*)\(([^)]*)\)\s*=\s*(.+)$/i;
  const match = defineRegex.exec(q) ?? equalsRegex.exec(q);
  if (!match) return null;

  const name = match[1];
  const paramsStr = match[2];
  const body = match[3];
  if (name === undefined || paramsStr === undefined || body === undefined) return null;

  if (isReservedName(name)) {
    return {
      ok: false,
      code: "domain",
      error: locale("Name reserved", "Nombre reservado"),
    };
  }
  if (name.length > 20) {
    return {
      ok: false,
      code: "domain",
      error: locale("Invalid function name", "Nombre de función inválido"),
    };
  }

  const params: string[] = [];
  if (paramsStr.trim().length > 0) {
    for (const raw of paramsStr.split(",")) {
      const param = raw.trim();
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(param) || param.length > 20) {
        return {
          ok: false,
          code: "domain",
          error: locale("Invalid parameter name", "Nombre de parámetro inválido"),
        };
      }
      if (isReservedName(param)) {
        return {
          ok: false,
          code: "domain",
          error: locale("Name reserved", "Nombre reservado"),
        };
      }
      params.push(param);
    }
  }

  if (params.length > 3) {
    return {
      ok: false,
      code: "limit",
      error: locale("Maximum 3 parameters allowed", "Máximo 3 parámetros permitidos"),
    };
  }
  if (body.length > 100) {
    return {
      ok: false,
      code: "limit",
      error: locale("Body length exceeds maximum", "La longitud del cuerpo excede el máximo"),
    };
  }

  const bodyParsed = parseSym(normalizeQuery(body));
  if (!bodyParsed.ok) {
    return {
      ok: false,
      code: bodyParsed.code,
      error: bodyParsed.error,
    };
  }

  return { ok: true, def: { name, params, body, bodyExpr: bodyParsed.expr } };
}

function callsName(expr: Sym, name: string): boolean {
  const lower = name.toLowerCase();
  const walk = (e: Sym): boolean => {
    switch (e.kind) {
      case "call":
        return e.name.toLowerCase() === lower || e.args.some(walk);
      case "neg":
        return walk(e.arg);
      case "add":
      case "mul":
        return e.args.some(walk);
      case "div":
        return walk(e.left) || walk(e.right);
      case "pow":
        return walk(e.base) || walk(e.exp);
      default:
        return false;
    }
  };
  return walk(expr);
}

function hasRecursion(name: string, bodyExpr: Sym, defs: readonly CalcFunctionDef[], visited: Set<string> = new Set()): boolean {
  const lower = name.toLowerCase();
  if (visited.has(lower)) return false;
  const nextVisited = new Set(visited);
  nextVisited.add(lower);
  if (callsName(bodyExpr, lower)) return true;
  for (const def of defs) {
    if (def.name.toLowerCase() !== lower && callsName(bodyExpr, def.name)) {
      const parsed = parseSym(normalizeQuery(def.body));
      if (parsed.ok && hasRecursion(lower, parsed.expr, defs, nextVisited)) return true;
    }
  }
  return false;
}

function findDef(name: string, defs: readonly CalcFunctionDef[]): CalcFunctionDef | undefined {
  const lower = name.toLowerCase();
  return defs.find((d) => d.name.toLowerCase() === lower);
}

class ExpandError extends Error {
  readonly code: "domain" | "limit";
  readonly error: Localized;

  constructor(code: "domain" | "limit", error: Localized) {
    super(error.en);
    this.code = code;
    this.error = error;
  }
}

interface ExpandState {
  readonly steps: CalcStep[];
  count: number;
}

function walkExpr(
  expr: Sym,
  defs: readonly CalcFunctionDef[],
  stack: readonly string[],
  depth: number,
  state: ExpandState,
): Sym {
  switch (expr.kind) {
    case "num":
    case "const":
    case "var":
      return expr;
    case "neg":
      return symNeg(walkExpr(expr.arg, defs, stack, depth, state));
    case "add":
      return symAdd(...expr.args.map((a) => walkExpr(a, defs, stack, depth, state)));
    case "mul":
      return symMul(...expr.args.map((a) => walkExpr(a, defs, stack, depth, state)));
    case "div":
      return symDiv(
        walkExpr(expr.left, defs, stack, depth, state),
        walkExpr(expr.right, defs, stack, depth, state),
      );
    case "pow":
      return symPow(
        walkExpr(expr.base, defs, stack, depth, state),
        walkExpr(expr.exp, defs, stack, depth, state),
      );
    case "call": {
      const args = expr.args.map((a) => walkExpr(a, defs, stack, depth, state));
      const lower = expr.name.toLowerCase();
      const def = findDef(expr.name, defs);
      if (def === undefined) return { kind: "call", name: expr.name, args };
      if (stack.includes(lower)) {
        throw new ExpandError("domain", locale("Recursive definition detected", "Se detectó definición recursiva"));
      }
      if (depth >= CALC_LIMITS.maxDefinitionDepth) {
        throw new ExpandError("limit", locale("Definition depth exceeded", "Se excedió la profundidad de definición"));
      }
      if (args.length !== def.params.length) {
        const expected = def.params.length;
        throw new ExpandError("domain", locale(
          `Function ${def.name} expects ${expected} argument(s)`,
          `La función ${def.name} espera ${expected} argumento(s)`,
        ));
      }
      const bodyParsed = parseSym(normalizeQuery(def.body));
      if (!bodyParsed.ok) {
        throw new ExpandError("domain", locale("Invalid function body", "Cuerpo de función inválido"));
      }
      const bindings: Record<string, Sym> = {};
      for (let i = 0; i < def.params.length; i++) {
        const param = def.params[i];
        const arg = args[i];
        if (param === undefined || arg === undefined) continue;
        bindings[param] = arg;
        if (param.toLowerCase() !== param) bindings[param.toLowerCase()] = arg;
      }
      const substituted = substitute(bodyParsed.expr, bindings);
      const callText = `${def.name}(${args.map(symToPlain).join(", ")})`;
      const subText = symToPlain(substituted);
      state.steps.push({
        title: locale(`Expand ${def.name}`, `Expandir ${def.name}`),
        detail: locale(`${callText} = ${subText}`, `${callText} = ${subText}`),
        latex: `${callText} = ${symToLatex(substituted)}`,
      });
      state.count++;
      return simplifySym(walkExpr(substituted, defs, [...stack, lower], depth + 1, state));
    }
  }
}

function expandExpression(expr: Sym, defs: readonly CalcFunctionDef[]): { readonly expr: Sym; readonly steps: readonly CalcStep[]; readonly count: number } {
  const state: ExpandState = { steps: [], count: 0 };
  const result = walkExpr(expr, defs, [], 0, state);
  return { expr: simplifySym(result), steps: state.steps, count: state.count };
}

/**
 * Substitute every call to a user-defined function with its body.
 * Returns null when expansion fails (arity, recursion, depth).
 */
export function expandDefinedCalls(
  expr: Sym,
  defs: readonly CalcFunctionDef[],
): Sym | null {
  if (defs.length === 0) return expr;
  try {
    return expandExpression(expr, defs).expr;
  } catch {
    return null;
  }
}

/**
 * True when the expression contains a multi-letter bare variable that is not a
 * defined function name or parameter (e.g. "de"/"seno" in "derivada de seno de x").
 * Calls such as f(x) are always allowed: they may be symbolic functions.
 */
export function hasUnknownWords(
  expr: Sym,
  defs: readonly CalcFunctionDef[] = [],
): boolean {
  const allowed = new Set<string>();
  for (const def of defs) {
    allowed.add(def.name.toLowerCase());
    for (const param of def.params) allowed.add(param.toLowerCase());
  }
  return freeVars(expr).some(
    (name) => name.length > 1 && !allowed.has(name.toLowerCase()),
  );
}

/** Translated error for expressions that mix commands with unknown words. */
export function unknownWordsError(query: string): CalcFailure {
  return calcError(
    query,
    "syntax",
    {
      en: "Could not parse this expression: it contains words that are not known functions, constants or variables.",
      es: "No se pudo interpretar esta expresión: contiene palabras que no son funciones, constantes o variables conocidas.",
    },
  );
}

function derivative(expr: Sym, variable: string): Sym | null {
  switch (expr.kind) {
    case "num":
    case "const":
      return symNum(0n);
    case "var":
      return symNum(expr.name === variable ? 1n : 0n);
    case "neg": {
      const arg = derivative(expr.arg, variable);
      return arg === null ? null : symNeg(arg);
    }
    case "add": {
      const terms: Sym[] = [];
      for (const a of expr.args) {
        const d = derivative(a, variable);
        if (d === null) return null;
        terms.push(d);
      }
      return symAdd(...terms);
    }
    case "mul": {
      let sum: Sym = symNum(0n);
      for (let i = 0; i < expr.args.length; i++) {
        const parts: Sym[] = [];
        for (let j = 0; j < expr.args.length; j++) {
          const a = expr.args[j];
          if (a === undefined) return null;
          if (j === i) {
            const d = derivative(a, variable);
            if (d === null) return null;
            parts.push(d);
          } else {
            parts.push(a);
          }
        }
        sum = symAdd(sum, symMul(...parts));
      }
      return sum;
    }
    case "div": {
      const dn = derivative(expr.left, variable);
      const dd = derivative(expr.right, variable);
      if (dn === null || dd === null) return null;
      return symDiv(
        symAdd(symMul(dn, expr.right), symNeg(symMul(expr.left, dd))),
        symPow(expr.right, symNum(2n)),
      );
    }
    case "pow": {
      if (expr.exp.kind === "num") {
        const db = derivative(expr.base, variable);
        if (db === null) return null;
        return symMul(
          symMul(expr.exp, symPow(expr.base, symAdd(expr.exp, symNum(-1n)))),
          db,
        );
      }
      if (expr.base.kind === "const" && expr.base.name === "e") {
        const de = derivative(expr.exp, variable);
        return de === null ? null : symMul(expr, de);
      }
      return null;
    }
    case "call": {
      const fn = expr.name.toLowerCase();
      if (expr.args.length !== 1) return null;
      const inner = expr.args[0];
      if (inner === undefined) return null;
      const di = derivative(inner, variable);
      if (di === null) return null;
      switch (fn) {
        case "sin":
          return symMul({ kind: "call", name: "cos", args: [inner] }, di);
        case "cos":
          return symMul(symNeg({ kind: "call", name: "sin", args: [inner] }), di);
        case "tan":
          return symMul(symPow({ kind: "call", name: "sec", args: [inner] }, symNum(2n)), di);
        case "exp":
          return symMul(expr, di);
        case "ln":
          return symDiv(di, inner);
        case "sqrt":
          return symDiv(di, symMul(symNum(2n), expr));
        case "sinh":
          return symMul({ kind: "call", name: "cosh", args: [inner] }, di);
        case "cosh":
          return symMul({ kind: "call", name: "sinh", args: [inner] }, di);
        case "tanh":
          return symDiv(di, symPow({ kind: "call", name: "cosh", args: [inner] }, symNum(2n)));
        default:
          return null;
      }
    }
  }
}

function buildEvalResult(
  q: string,
  exact: Sym,
  defs: readonly CalcFunctionDef[],
  steps: readonly CalcStep[],
  interpretation: Localized,
): CalcSuccess {
  const simplified = simplifySym(exact);
  const plain = symToPlain(simplified);
  const latex = symToLatex(simplified);
  const pods: CalcPod[] = [
    inputPod(q),
    { id: "exact", title: locale("Exact result", "Resultado exacto"), text: locale(plain, plain), latex },
  ];
  if (freeVars(simplified).length === 0) {
    const value = evalSym(simplified);
    if (Number.isFinite(value)) {
      const decimal = formatDecimal(value);
      pods.push({
        id: "decimal",
        title: locale("Decimal approximation", "Aproximación decimal"),
        text: locale(decimal, decimal),
        mono: decimal,
      });
    }
  }
  return makeSuccess({
    q,
    interpretation,
    result: locale(plain, plain),
    latex,
    copyText: plain,
    steps,
    pods,
    definitions: [...defs],
    definitionsChanged: false,
  });
}

function solveDerivative(q: string, defs: readonly CalcFunctionDef[]): CalcResult | null {
  const match = /^([a-zA-Z_][a-zA-Z0-9_]*)('+)\s*\(([^)]*)\)$/.exec(q);
  if (!match) return null;
  const name = match[1];
  const order = match[2]?.length ?? 0;
  const argsStr = match[3];
  if (name === undefined || argsStr === undefined || order < 1 || order > 3) return null;
  const def = findDef(name, defs);
  if (def === undefined) return null;

  const argTexts = argsStr.split(",").map((s) => s.trim());
  if (argTexts.length !== def.params.length) {
    return calcError(q, "domain", locale(
      `Function ${def.name} expects ${def.params.length} argument(s)`,
      `La función ${def.name} espera ${def.params.length} argumento(s)`,
    ));
  }
  const argSyms: Sym[] = [];
  for (const text of argTexts) {
    const parsed = parseSym(normalizeQuery(text));
    if (!parsed.ok) return calcError(q, parsed.code, parsed.error);
    argSyms.push(parsed.expr);
  }

  try {
    const expandedArgs = argSyms.map((a) => expandExpression(a, defs).expr);
    const bodyParsed = parseSym(normalizeQuery(def.body));
    if (!bodyParsed.ok) return calcError(q, bodyParsed.code, bodyParsed.error);
    const bindings: Record<string, Sym> = {};
    for (let i = 0; i < def.params.length; i++) {
      const param = def.params[i];
      const arg = expandedArgs[i];
      if (param === undefined || arg === undefined) continue;
      bindings[param] = arg;
    }
    let current = substitute(bodyParsed.expr, bindings);
    const variable = def.params[0];
    if (variable === undefined) return null;
    const steps: CalcStep[] = [];
    for (let k = 0; k < order; k++) {
      const d = derivative(current, variable);
      if (d === null) return null;
      current = simplifySym(d);
      steps.push({
        title: locale(`Derivative order ${k + 1}`, `Derivada de orden ${k + 1}`),
        detail: locale(`d/${variable} (${symToPlain(current)})`, `d/${variable} (${symToPlain(current)})`),
        latex: `${symToLatex(current)}`,
      });
    }
    const final = expandExpression(current, defs);
    return buildEvalResult(
      q,
      final.expr,
      defs,
      [...steps, ...final.steps],
      locale("Interpreted as: derivative of defined function", "Interpretado como: derivada de función definida"),
    );
  } catch (err) {
    if (err instanceof ExpandError) return calcError(q, err.code, err.error);
    return null;
  }
}

function solveFunctions(q: string, opts?: CalcOptions): CalcResult | null {
  const normalized = normalizeQuery(q);
  const defs: readonly CalcFunctionDef[] = opts?.definitions ?? [];

  const outcome = parseDefineQuery(normalized);
  if (outcome !== null) {
    if (!outcome.ok) return calcError(q, outcome.code, outcome.error);
    const def = outcome.def;
    if (defs.length >= CALC_LIMITS.maxDefinitions) {
      return calcError(q, "limit", locale(
        `Maximum ${CALC_LIMITS.maxDefinitions} definitions reached`,
        `Máximo ${CALC_LIMITS.maxDefinitions} definiciones alcanzado`,
      ));
    }
    if (findDef(def.name, defs) !== undefined) {
      return calcError(q, "domain", locale(
        `Function ${def.name} is already defined`,
        `La función ${def.name} ya está definida`,
      ));
    }
    if (hasRecursion(def.name, def.bodyExpr, defs)) {
      return calcError(q, "domain", locale(
        "Recursive definition detected",
        "Se detectó definición recursiva",
      ));
    }

    const newDef: CalcFunctionDef = { name: def.name, params: def.params, body: def.body };
    const newDefs = [...defs, newDef];
    const lhs = `${def.name}(${def.params.join(", ")})`;
    const latex = `${lhs} = ${symToLatex(def.bodyExpr)}`;
    const plain = `${lhs} = ${def.body}`;
    const definitionPod: CalcPod = {
      id: "definition",
      title: locale("Definition", "Definición"),
      text: locale(plain, plain),
    };
    return makeSuccess({
      q,
      interpretation: locale("Interpreted as: function definition", "Interpretado como: definición de función"),
      result: locale(`Function ${def.name} defined`, `Función ${def.name} definida`),
      latex,
      copyText: plain,
      steps: [{ title: locale("Definition", "Definición"), detail: locale(plain, plain), latex }],
      pods: [
        {
          id: "input",
          title: locale("Input interpretation", "Interpretación de la entrada"),
          text: locale("Function definition", "Definición de función"),
        },
        definitionPod,
      ],
      definitions: newDefs,
      definitionsChanged: true,
    });
  }

  const lowerQ = normalized.toLowerCase();
  const deleteMatch = /^(?:delete|borra)\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i.exec(lowerQ);
  if (deleteMatch) {
    const nameToDelete = deleteMatch[1];
    if (nameToDelete === undefined) return null;
    const newDefs = defs.filter((d) => d.name.toLowerCase() !== nameToDelete.toLowerCase());
    const changed = newDefs.length !== defs.length;
    const text = changed
      ? locale(`Function ${nameToDelete} deleted`, `Función ${nameToDelete} eliminada`)
      : locale(`Function ${nameToDelete} not found`, `Función ${nameToDelete} no encontrada`);
    return makeSuccess({
      q,
      interpretation: locale("Interpreted as: function deletion", "Interpretado como: eliminación de función"),
      result: text,
      copyText: text.en,
      pods: [
        inputPod(q),
        {
          id: "definition",
          title: locale("Definition deleted", "Definición eliminada"),
          text,
        },
      ],
      definitions: newDefs,
      definitionsChanged: changed,
    });
  }

  if (lowerQ === "clear definitions" || lowerQ === "borrar definiciones") {
    const text = locale("All definitions cleared", "Todas las definiciones limpiadas");
    return makeSuccess({
      q,
      interpretation: locale("Interpreted as: clear all definitions", "Interpretado como: limpiar todas las definiciones"),
      result: text,
      copyText: text.en,
      pods: [
        inputPod(q),
        {
          id: "definition",
          title: locale("Definitions cleared", "Definiciones limpiadas"),
          text,
        },
      ],
      definitions: [],
      definitionsChanged: true,
    });
  }

  if (hasForeignPhrase(normalized)) return null;

  if (defs.length > 0) {
    const derived = solveDerivative(normalized, defs);
    if (derived !== null) return derived;
  }

  const parsed = parseSym(normalized);
  if (!parsed.ok) return calcError(q, parsed.code, parsed.error);
  if (defs.length === 0) return null;

  try {
    const expanded = expandExpression(parsed.expr, defs);
    if (expanded.count === 0) return null;
    return buildEvalResult(
      q,
      expanded.expr,
      defs,
      expanded.steps,
      locale("Interpreted as: function evaluation", "Interpretado como: evaluación de función"),
    );
  } catch (err) {
    if (err instanceof ExpandError) return calcError(q, err.code, err.error);
    return null;
  }
}

export { solveFunctions };
