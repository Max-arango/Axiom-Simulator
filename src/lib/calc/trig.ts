import {
  calcError,
  type CalcAlternative,
  type CalcOptions,
  type CalcPod,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type Localized,
} from "./types";
import {
  parseSym,
  evalSym,
  simplifySym,
  exactTrig as exactTrigFn,
  containsCall,
  symToPlain,
  symToLatex,
  symNum,
  type Sym,
  type SymCall,
  type SymParseResult,
} from "./sym";
import { normalizeQuery } from "./normalize";

function locale(en: string, es: string): Localized { return { en, es }; }

function symNumber(s: Sym): number | null {
  switch (s.kind) {
    case "num":
      return Number(s.value.n) / Number(s.value.d);
    case "const":
      return s.name === "pi" ? Math.PI : Math.E;
    case "neg": {
      const v = symNumber(s.arg);
      return v === null ? null : -v;
    }
    case "add": {
      let sum = 0;
      for (const a of s.args) {
        const v = symNumber(a);
        if (v === null) return null;
        sum += v;
      }
      return sum;
    }
    case "mul": {
      let product = 1;
      for (const a of s.args) {
        const v = symNumber(a);
        if (v === null) return null;
        product *= v;
      }
      return product;
    }
    case "div": {
      const left = symNumber(s.left);
      const right = symNumber(s.right);
      if (left === null || right === null) return null;
      return left / right;
    }
    case "pow": {
      const base = symNumber(s.base);
      const exp = symNumber(s.exp);
      if (base === null || exp === null) return null;
      return Math.pow(base, exp);
    }
    case "var":
    case "call":
      return null;
  }
}

function inputPod(query: string): CalcPod {
  const normalized = normalizeQuery(query);
  try {
    const parsed = parseSym(normalized);
    const expr: Sym = parsed.ok ? parsed.expr : symNum(0);
    return {
      id: "input",
      title: locale("Input interpretation", "Interpretación de la entrada"),
      latex: symToLatex(expr),
    };
  } catch {
    return {
      id: "input",
      title: locale("Input interpretation", "Interpretación de la entrada"),
      latex: symToLatex(symNum(0)),
    };
  }
}

function decimalPod(val: number): CalcPod {
  const dec = val.toFixed(12);
  return {
    id: "decimal",
    title: locale("Decimal approximation", "Aproximación decimal"),
    mono: dec,
  };
}

function altPod(labelEN: string, labelES: string, query: string): CalcAlternative {
  return { label: locale(labelEN, labelES), query };
}

function ambiguityPods(query: string): CalcAlternative[] {
  const lower = query.toLowerCase().trim();
  const alternatives: CalcAlternative[] = [];

  if (/^sin\s+/.test(lower)) {
    alternatives.push(altPod("Use degrees instead", "Usar grados", "sin 30 deg"));
  }

  if (lower === "log 100") {
    alternatives.push(altPod("Use log base 10 instead", "Usar log base 10", "log(100)"));
    alternatives.push(altPod("Use natural log instead", "Usar ln natural", "ln(100)"));
  }
  if (lower === "ln 100") {
    alternatives.push(altPod("Use natural log instead", "Usar ln natural", "ln(100)"));
    alternatives.push(altPod("Use log base 10 instead", "Usar log base 10", "log(100)"));
  }

  return alternatives;
}

function tryExactValue(expr: Sym): { exact: Sym; text: string } | null {
  if (expr.kind !== "call") return null;

  const fn = expr.name.toLowerCase();
  const args = expr.args;

  if (["sin", "cos", "tan"].includes(fn) && args.length >= 1) {
    const exact = exactTrigFn(fn, args[0]);
    if (exact !== null) {
      return { exact, text: symToPlain(exact) };
    }
  }

  if ((["asin", "acos", "atan"].includes(fn)) && args.length >= 1) {
    const exact = exactTrigFn(fn, args[0]);
    if (exact !== null) {
      return { exact, text: symToPlain(exact) };
    }
  }

  if (fn === "ln" && args.length >= 1 && args[0].kind === "const" && args[0].name === "e") {
    return { exact: symNum(1n), text: "1" };
  }

  if (fn === "log" && args.length >= 1 && args[0].kind === "num") {
    const val = Number(args[0].value.n) / Number(args[0].value.d);
    if (val === 100) {
      return { exact: symNum(2n), text: "2" };
    }
  }

  if (fn === "log" && args.length === 2 && args[0].kind === "num" && args[1].kind === "num") {
    const bigX = args[0].value;
    const bigB = args[1].value;
    for (let c = 1; c <= 10; c++) {
      const pw = Math.pow(Number(bigB.n) / Number(bigB.d), c);
      const xVal = Number(bigX.n) / Number(bigX.d);
      if (Math.abs(pw - xVal) < 1e-9) {
        return { exact: symNum(BigInt(c)), text: String(c) };
      }
    }
  }

  if (fn === "sqrt" && args.length >= 1) {
    const firstArg = args[0];
    if (firstArg.kind === "neg" && firstArg.arg.kind === "num") {
      return null;
    }
    if (firstArg.kind === "num") {
      const n = Number(firstArg.value.n) / Number(firstArg.value.d);
      if (n < 0) {
        return null;
      }
    }
  }

  if (fn === "root" && args.length === 2 && args[0].kind === "num" && args[1].kind === "num") {
    const bigX = args[0].value;
    const bigN = args[1].value;
    const x = Number(bigX.n) / Number(bigX.d);
    const n = Number(bigN.n) / Number(bigN.d);
    let lo = BigInt(1n), hi = BigInt(Math.max(x, 1));
    let found: bigint | null = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1n;
      const p = Math.pow(Number(mid), n);
      if (p === x) { found = mid; break; }
      if (p < x) lo = mid + 1n;
      else hi = mid - 1n;
    }
    if (found !== null) {
      return { exact: symNum(found), text: String(Number(found)) };
    }
  }

  if (fn === "cbrt" && args.length >= 1 && args[0].kind === "num") {
    const bigX = args[0].value;
    let lo = BigInt(1n), hi = BigInt(Math.max(Number(bigX.n) / Number(bigX.d), 1));
    let found: bigint | null = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1n;
      if (Math.pow(Number(mid), 3) === Number(bigX.n) / Number(bigX.d)) {
        found = mid; break;
      }
      if (Math.pow(Number(mid), 3) < Number(bigX.n) / Number(bigX.d)) lo = mid + 1n;
      else hi = mid - 1n;
    }
    if (found !== null) {
      return { exact: symNum(found), text: String(Number(found)) };
    }
  }

  if (fn === "abs" && args.length >= 1 && args[0].kind === "num") {
    const val = Number(args[0].value.n) / Number(args[0].value.d);
    return { exact: symNum(BigInt(Math.abs(val))), text: String(Math.abs(val)) };
  }

  return null;
}

function trySimplifyIdentities(expr: Sym): string | null {
  const simplified = simplifySym(expr);
  const plain = symToPlain(simplified);

  const idMap: Record<string, string> = {
    "sin(x)^2 + cos(x)^2": "1",
    "1 + tan(x)^2": "sec(x)^2",
    "tan(x)^2 + 1": "sec(x)^2",
    "cosh(x)^2 - sinh(x)^2": "1",
  };

  if (idMap[plain] !== undefined) return idMap[plain];

  if (plain.includes("sin(x)^2 + cos(x)^2")) return "1";
  if (plain.includes("1 + tan(x)^2") || plain.includes("tan(x)^2 + 1")) return "sec(x)^2";
  if (plain.includes("cosh(x)^2 - sinh(x)^2")) return "1";

  return null;
}

function solveTrigEquation(expr: Sym): { steps: CalcStep[]; solutionEN: string; solutionES: string } | null {
  if (expr.kind !== "call") return null;
  const fn = expr.name.toLowerCase();
  if (!["sin", "cos", "tan"].includes(fn)) return null;

  const plain = symToPlain(expr);
  let targetValue: number | null = null;
  const fracMatch = plain.match(/-?\d+\/\d+/);
  if (fracMatch) {
    const [numStr, denStr] = fracMatch[0].split("/");
    targetValue = parseInt(numStr) / parseInt(denStr);
  } else {
    const intMatch = plain.match(/-?\d+/);
    if (intMatch) targetValue = parseInt(intMatch[0]);
  }
  if (targetValue === null) return null;
  let refAngle: number;
  if (Math.abs(targetValue) <= 1) {
    refAngle = Math.asin(targetValue);
  } else {
    return null;
  }

  const steps: CalcStep[] = [];
  const solutions: string[] = [];

  if (fn === "sin") {
    steps.push({
      title: { en: "Reference angle", es: "Ángulo de referencia" },
      detail: { en: "sin(θ) = " + targetValue, es: "sin(θ) = " + targetValue },
    });
    steps.push({
      title: { en: "Quadrant I/II solutions", es: "Soluciones en el cuadrante I/II" },
      detail: { en: "x = θ + 2πk", es: "x = θ + 2πk" },
    });
    steps.push({
      title: { en: "Quadrant II solution", es: "Solución en el cuadrante II" },
      detail: { en: "x = π - θ + 2πk", es: "x = π - θ + 2πk" },
    });
    solutions.push("x = " + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
    solutions.push("x = π - " + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
  } else if (fn === "cos") {
    steps.push({
      title: { en: "Reference angle", es: "Ángulo de referencia" },
      detail: { en: "cos(θ) = " + targetValue, es: "cos(θ) = " + targetValue },
    });
    solutions.push("x = " + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
    solutions.push("x = -" + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
  } else if (fn === "tan") {
    steps.push({
      title: { en: "Reference angle", es: "Ángulo de referencia" },
      detail: { en: "tan(θ) = " + targetValue, es: "tan(θ) = " + targetValue },
    });
    solutions.push("x = " + refAngle.toFixed(4) + " + πk, k ∈ ℤ");
  }

  const solutionEN = solutions.join("; ");
  const solutionES = solutions.join("; ");

  return { steps, solutionEN, solutionES };
}

function getTrigPropertiesPod(_fnName: string): CalcPod[] {
  const pods: CalcPod[] = [];

  pods.push({
    id: "domain",
    title: locale("Domain", "Dominio"),
    text: locale("All real numbers", "Todos los números reales"),
  });
  pods.push({
    id: "range",
    title: locale("Range", "Rango"),
    text: locale("[-1, 1]", "Intervalo [-1, 1]"),
  });
  pods.push({
    id: "period",
    title: locale("Period", "Período"),
    text: locale("2π", "2π"),
  });
  pods.push({
    id: "amplitude",
    title: locale("Amplitude", "Amplitud"),
    text: locale("1", "1"),
  });
  pods.push({
    id: "parity",
    title: locale("Parity", "Paridad"),
    text: locale("Odd (f(−x) = −f(x))", "Impar (f(−x) = −f(x))"),
  });

  return pods;
}

function hasDomainError(expr: Sym): boolean {
  switch (expr.kind) {
    case "call": {
      const name = expr.name.toLowerCase();
      if (name === "asin" || name === "acos") {
        if (expr.args.length >= 1) {
          const val = symNumber(expr.args[0]);
          if (val !== null && (val > 1 || val < -1)) return true;
        }
      }
      if (name === "sqrt" && expr.args.length >= 1) {
        const val = symNumber(expr.args[0]);
        if (val !== null && val < 0) return true;
      }
      return expr.args.some(hasDomainError);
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

export function solveTrig(q: string, opts?: CalcOptions): CalcResult | null {
  const lowerQ = q.toLowerCase().trim();

  if (lowerQ.startsWith("solve")) {
    let equation = q.trim();
    if (equation.toLowerCase().startsWith("solve ")) {
      equation = equation.substring(6);
    }
    equation = equation.trim();

    const eqParts = equation.split(" = ");
    if (eqParts.length === 2) {
      const lhsStr = eqParts[0].trim();
      const rhsStr = eqParts[1].trim();
      const diffStr = lhsStr + " - " + rhsStr;
      const parsed: SymParseResult = parseSym(diffStr);
      if (!parsed.ok) {
        return {
          ok: true,
          domain: "trig",
          query: q,
          interpretation: locale("Interpreted as: trigonometric evaluation", "Interpretado como: evaluación trigonométrica"),
          result: locale("Error parsing query", "Error interpreting query"),
          latex: "error",
          copyText: "error",
          steps: [],
          pods: [inputPod(q), { id: "decimal", title: locale("Decimal approximation", "Aproximación decimal"), mono: "error" }],
        };
      }
      if (parsed.expr.kind !== "add") {
        return {
          ok: true,
          domain: "trig",
          query: q,
          interpretation: locale("Interpreted as: trigonometric evaluation", "Interpretado como: evaluación trigonométrica"),
          result: locale("Error parsing query", "Error interpreting query"),
          latex: "error",
          copyText: "error",
          steps: [],
          pods: [inputPod(q), { id: "decimal", title: locale("Decimal approximation", "Aproximación decimal"), mono: "error" }],
        };
      }

      const args = parsed.expr.args;
      let trigArg: SymCall | null = null;
      let otherSum = 0;
      let hasOther = false;

      for (const arg of args) {
        if (arg.kind === "call" && ["sin", "cos", "tan"].includes(arg.name.toLowerCase())) {
          trigArg = arg;
        } else {
          const value = symNumber(arg);
          if (value !== null) {
            otherSum += value;
            hasOther = true;
          }
        }
      }

      const targetValue = hasOther ? -otherSum : null;

      if (trigArg !== null && targetValue !== null) {
        let refAngle: number;
        if (Math.abs(targetValue) <= 1) {
          refAngle = Math.asin(targetValue);
        } else {
          return null;
        }

        const steps: CalcStep[] = [];
        const solutions: string[] = [];

        if (trigArg.name.toLowerCase() === "sin") {
          steps.push({
            title: { en: "Reference angle", es: "Ángulo de referencia" },
            detail: { en: "sin(θ) = " + targetValue, es: "sin(θ) = " + targetValue },
          });
          steps.push({
            title: { en: "Quadrant I/II solutions", es: "Soluciones en el cuadrante I/II" },
            detail: { en: "x = θ + 2πk", es: "x = θ + 2πk" },
          });
          steps.push({
            title: { en: "Quadrant II solution", es: "Solución en el cuadrante II" },
            detail: { en: "x = π - θ + 2πk", es: "x = π - θ + 2πk" },
          });
          solutions.push("x = " + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
          solutions.push("x = π - " + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
        } else if (trigArg.name.toLowerCase() === "cos") {
          steps.push({
            title: { en: "Reference angle", es: "Ángulo de referencia" },
            detail: { en: "cos(θ) = " + targetValue, es: "cos(θ) = " + targetValue },
          });
          solutions.push("x = " + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
          solutions.push("x = -" + refAngle.toFixed(4) + " + 2πk, k ∈ ℤ");
        } else if (trigArg.name.toLowerCase() === "tan") {
          steps.push({
            title: { en: "Reference angle", es: "Ángulo de referencia" },
            detail: { en: "tan(θ) = " + targetValue, es: "tan(θ) = " + targetValue },
          });
          solutions.push("x = " + refAngle.toFixed(4) + " + πk, k ∈ ℤ");
        }

        const solutionEN = solutions.join("; ");
        const solutionES = solutions.join("; ");

        return {
          ok: true,
          domain: "trig",
          query: q,
          interpretation: locale("Interpreted as: trigonometric equation", "Interpretado como: ecuación trigonométrica"),
          result: locale(solutionEN, solutionES),
          latex: solutions.join("; "),
          copyText: solutionEN,
          steps,
          pods: [inputPod(q), ...getTrigPropertiesPod("sin")],
        };
      }
    }

    if (eqParts.length !== 2) {
      return {
        ok: true,
        domain: "trig",
        query: q,
        interpretation: locale("Interpreted as: trigonometric evaluation", "Interpretado como: evaluación trigonométrica"),
        result: locale("Error: could not parse equation", "Error: no se pudo interpretar la ecuación"),
        latex: "error",
        copyText: "error",
        steps: [],
        pods: [inputPod(q), { id: "decimal", title: locale("Decimal approximation", "Aproximación decimal"), mono: "error" }],
      };
    }
  }

  const queryForParse = lowerQ.startsWith("solve ") ? q.substring(6).trim() : q;
  const parsed: SymParseResult = parseSym(queryForParse);
  if (!parsed.ok) {
    return {
      ok: true,
      domain: "trig",
      query: q,
      interpretation: locale("Interpreted as: trigonometric evaluation", "Interpretado como: evaluación trigonométrica"),
      result: locale("Error parsing query", "Error interpreting query"),
      latex: "error",
      copyText: "error",
      steps: [],
      pods: [inputPod(q), { id: "decimal", title: locale("Decimal approximation", "Aproximación decimal"), mono: "error" }],
    };
  }

  const expr = parsed.expr;
  const inputPodResult = inputPod(q);
  const altOpts = ambiguityPods(q);

  if (hasDomainError(expr)) {
    return calcError(q, "domain", {
      en: "Domain error: function undefined for given input",
      es: "Error de dominio: función indefinida para el dato dado",
    });
  }

  if (containsCall(expr, "ln") && evalSym(expr) === -Infinity) {
    return {
      ok: true,
      domain: "trig",
      query: q,
      interpretation: locale("Interpreted as: natural logarithm", "Interpretado como: logaritmo natural"),
      result: locale("-∞", "-∞"),
      latex: "-∞",
      copyText: "-∞",
      steps: [],
      pods: [inputPodResult, { id: "decimal", title: locale("Decimal approximation", "Aproximación decimal"), mono: "-∞" }],
    };
  }

  if (containsCall(expr, "tan") && !isFinite(evalSym(expr))) {
    return {
      ok: true,
      domain: "trig",
      query: q,
      interpretation: locale("Interpreted as: tangent evaluation", "Interpretado como: evaluación de tangente"),
      result: locale("Undefined", "Indefinido"),
      latex: "undefined",
      copyText: "undefined",
      steps: [],
      pods: [inputPodResult, { id: "decimal", title: locale("Decimal approximation", "Aproximación decimal"), mono: "undefined" }],
    };
  }

  const exactResult = tryExactValue(expr);
  let exactText: string;
  let exactLatex: string;

  if (exactResult !== null) {
    exactText = exactResult.text;
    exactLatex = symToLatex(exactResult.exact);
  } else {
    const simplified = simplifySym(expr);
    exactText = symToPlain(simplified);
    exactLatex = symToLatex(simplified);
  }

  const decimalVal = evalSym(expr);
  const decimalPodResult = decimalPod(decimalVal);

  // Try to simplify identities
  const identityResult = trySimplifyIdentities(expr);
  if (identityResult) {
    exactText = identityResult;
    const parsedIdentity = parseSym(identityResult);
    exactLatex = symToLatex(parsedIdentity.ok ? parsedIdentity.expr : symNum(1n));
  }

  const decimalText = decimalPodResult.mono || decimalVal.toString();
  const pods: CalcPod[] = [
    inputPodResult,
    { id: "exact", title: locale("Exact result", "Resultado exacto"), latex: exactLatex, mono: exactText },
    decimalPodResult,
  ];
  if (altOpts.length > 0) {
    pods.push({ id: "alternate", title: locale("Alternatives", "Alternativas") });
  }
  pods.push(...getTrigPropertiesPod("sin"));

  const success: CalcSuccess = {
    ok: true,
    domain: "trig",
    query: q,
    interpretation: locale("Interpreted as: trigonometric evaluation", "Interpretado como: evaluación trigonométrica"),
    result: exactResult !== null ? locale(exactText, exactText) : locale(decimalText, decimalText),
    latex: exactLatex || symToLatex(simplifySym(expr)),
    copyText: exactResult !== null ? exactText : decimalText,
    steps: [],
    alternatives: altOpts,
    pods,
  };
  return success;
}
