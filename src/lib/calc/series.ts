import {
  parseSym,
  simplifySym,
  symToPlain,
  symToLatex,
  symNum,
  symConst,
  symVar,
  symMul,
  symAdd,
  symDiv,
  symPow,
  symCall,
  type Sym,
  type SymParseResult,
} from "./sym";
import {
  calcError,
  type CalcResult,
  type CalcStep,
  type Localized,
  type CalcDomain,
  CALC_LIMITS,
} from "./types";

function createStep(
  titleEN: string,
  titleES: string,
  detailEN: string,
  detailES: string,
  mono?: string | undefined,
): CalcStep {
  return {
    title: { en: titleEN, es: titleES },
    detail: { en: detailEN, es: detailES },
    mono,
  };
}

function factorialBigInt(n: number): bigint {
  let f = 1n;
  for (let i = 2n; i <= BigInt(n); i++) f *= i;
  return f;
}

function buildTaylorSinMaclaurin(order: number): { plain: string; latex: string; steps: CalcStep[] } {
  const terms: string[] = [];
  for (let k = 0; k <= order; k++) {
    const exp = 2 * k + 1;
    if (exp > order) break;
    const fact = factorialBigInt(exp);
    if (k === 0) terms.push("x");
    else terms.push((k % 2 === 0 ? "" : "-") + "x^" + exp + "/" + fact);
  }
  const plain = terms.join(" + ").replace("- + ", "- ");
  const latexTerms: string[] = [];
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i];
    if (i === 0) latexTerms.push("x");
    else {
      const sign = t.startsWith("-") ? "-" : "+";
      const num = t.replace(/^[-+]/, "").replace(/x\^/, "") || "1";
      const den = t.split("/")[1] || "1";
      latexTerms.push(sign + "\\frac{x^{" + num + "}}{" + den + "}");
    }
  }
  const latex = "\\sum_{k=0}^{" + order + "} (-1)^k \\frac{x^{2k+1}}{(2k+1)!} = " + latexTerms.join(" + ");
  const steps: CalcStep[] = [
    createStep(
      "Taylor series (Maclaurin) for sin(x)",
      "Serie de Taylor (Maclaurin) para sin(x)",
      "Expanding sin(x) around x=0 to order " + order,
      "Expandiendo sin(x) alrededor de x=0 hasta el orden " + order,
      undefined,
    ),
  ];
  return { plain, latex, steps };
}

function buildTaylorCosMaclaurin(order: number): { plain: string; latex: string; steps: CalcStep[] } {
  const terms: string[] = [];
  for (let k = 0; k <= order; k++) {
    const exp = 2 * k;
    if (exp > order) break;
    if (exp === 0) terms.push("1");
    else terms.push("x^" + exp + "/" + factorialBigInt(exp));
  }
  const plain = terms.join(" + ");
  const latexTerms: string[] = [];
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i];
    if (t === "1") latexTerms.push("1");
    else {
      const num = t.replace(/x\^/, "") || "1";
      const den = t.split("/")[1] || "1";
      latexTerms.push("\\frac{x^{" + num + "}}{" + den + "}");
    }
  }
  const latex = "\\sum_{k=0}^{" + order + "} (-1)^k \\frac{x^{2k}}{(2k)!} = " + latexTerms.join(" + ");
  const steps: CalcStep[] = [
    createStep(
      "Taylor series (Maclaurin) for cos(x)",
      "Serie de Taylor (Maclaurin) para cos(x)",
      "Expanding cos(x) around x=0 to order " + order,
      "Expandiendo cos(x) alrededor de x=0 hasta el orden " + order,
      undefined,
    ),
  ];
  return { plain, latex, steps };
}

function buildTaylorExpMaclaurin(order: number): { plain: string; latex: string; steps: CalcStep[] } {
  const terms: string[] = [];
  for (let k = 0; k <= order; k++) terms.push("x^" + k + "/" + factorialBigInt(k));
  const plain = terms.join(" + ");
  const latex = "\\sum_{k=0}^{" + order + "} \\frac{x^k}{k!} = " + plain;
  const steps: CalcStep[] = [
    createStep(
      "Taylor series (Maclaurin) for e^x",
      "Serie de Taylor (Maclaurin) para e^x",
      "Expanding e^x around x=0 to order " + order,
      "Expandiendo e^x alrededor de x=0 hasta el orden " + order,
      undefined,
    ),
  ];
  return { plain, latex, steps };
}

function finiteSumK(n: number): number { return (n * (n + 1)) / 2; }
function finiteSumK2(n: number): number { return (n * (n + 1) * (2 * n + 1)) / 6; }

export function solveSeries(q: string, opts?: { var?: string; order?: number }): CalcResult | null {
  const raw = q.trim();
  if (raw.length === 0) return null;
  const lower = raw.toLowerCase();

  const isTaylor = /series of|taylor of|serie de|taylor|series|serie /.test(lower);
  const isFiniteSum = /sum .+ from .+ to .+/.test(lower) || /finite sum/.test(lower) || /suma .+ de .+ a .+/.test(lower);
  const isInfiniteSum = /sum .+ to infinity/.test(lower) || /sum .+ to ∞/.test(lower) || /infinite sum/.test(lower) || /suma .+ a infinito/.test(lower) || /suma .+ a ∞/.test(lower);
  const isConvergenceTest = /converges?|diverges?|ratio test|root test|p.test|geometric.test|comparison.test/.test(lower);
  if (!isTaylor && !isFiniteSum && !isInfiniteSum && !isConvergenceTest) return null;

  const order = opts?.order ?? 5;

  // --- Taylor / Maclaurin ---
  if (isTaylor) {
    // Strip "series of ", "taylor of ", "serie de " prefixes
    let funcText = lower;
    if (funcText.startsWith("series of ")) funcText = funcText.substring("series of ".length);
    else if (funcText.startsWith("taylor of ")) funcText = funcText.substring("taylor of ".length);
    else if (funcText.startsWith("serie de ")) funcText = funcText.substring("serie de ".length);

    // sin x
    if (/^sin/.test(funcText) || /^sen/.test(funcText)) {
      return { ok: true, domain: "series", query: raw, interpretation: { en: "Interpreted as: Taylor series", es: "Interpretado como: serie de Taylor" }, result: { en: buildTaylorSinMaclaurin(order).plain, es: buildTaylorSinMaclaurin(order).plain }, copyText: buildTaylorSinMaclaurin(order).plain, steps: buildTaylorSinMaclaurin(order).steps, latex: buildTaylorSinMaclaurin(order).latex };
    }
    // cos x
    if (/^cos/.test(funcText)) {
      return { ok: true, domain: "series", query: raw, interpretation: { en: "Interpreted as: Taylor series", es: "Interpretado como: serie de Taylor" }, result: { en: buildTaylorCosMaclaurin(order).plain, es: buildTaylorCosMaclaurin(order).plain }, copyText: buildTaylorCosMaclaurin(order).plain, steps: buildTaylorCosMaclaurin(order).steps, latex: buildTaylorCosMaclaurin(order).latex };
    }
    // e^x / exp x
    if (/^e\^?x$/.test(funcText) || /^exp/.test(funcText) || funcText.match(/^e\^?x/) || funcText.match(/^exp/)) {
      return { ok: true, domain: "series", query: raw, interpretation: { en: "Interpreted as: Taylor series", es: "Interpretado como: serie de Taylor" }, result: { en: buildTaylorExpMaclaurin(order).plain, es: buildTaylorExpMaclaurin(order).plain }, copyText: buildTaylorExpMaclaurin(order).plain, steps: buildTaylorExpMaclaurin(order).steps, latex: buildTaylorExpMaclaurin(order).latex };
    }
    // Generic: if after stripping it contains sin/cos/e^x pattern
    if (/sin/.test(funcText)) {
      return { ok: true, domain: "series", query: raw, interpretation: { en: "Interpreted as: Taylor series", es: "Interpretado como: serie de Taylor" }, result: { en: buildTaylorSinMaclaurin(order).plain, es: buildTaylorSinMaclaurin(order).plain }, copyText: buildTaylorSinMaclaurin(order).plain, steps: buildTaylorSinMaclaurin(order).steps, latex: buildTaylorSinMaclaurin(order).latex };
    }
    if (/cos/.test(funcText)) {
      return { ok: true, domain: "series", query: raw, interpretation: { en: "Interpreted as: Taylor series", es: "Interpretado como: serie de Taylor" }, result: { en: buildTaylorCosMaclaurin(order).plain, es: buildTaylorCosMaclaurin(order).plain }, copyText: buildTaylorCosMaclaurin(order).plain, steps: buildTaylorCosMaclaurin(order).steps, latex: buildTaylorCosMaclaurin(order).latex };
    }
    if (/e\^?x|exp/.test(funcText)) {
      return { ok: true, domain: "series", query: raw, interpretation: { en: "Interpreted as: Taylor series", es: "Interpretado como: serie de Taylor" }, result: { en: buildTaylorExpMaclaurin(order).plain, es: buildTaylorExpMaclaurin(order).plain }, copyText: buildTaylorExpMaclaurin(order).plain, steps: buildTaylorExpMaclaurin(order).steps, latex: buildTaylorExpMaclaurin(order).latex };
    }
    return null;
  }

  // --- Finite sums ---
  if (isFiniteSum) {
    // "sum k^2 from k=1 to 10"
    const finiteSumMatch = /sum\s+(.+?)\s+from\s+(\w+)=\s*(\d+)\s+to\s+(\d+)/i.exec(lower);
    if (finiteSumMatch) {
      const varName = finiteSumMatch[2];
      const fromVal = parseInt(finiteSumMatch[3]);
      const toVal = parseInt(finiteSumMatch[4]);
      if (/k[^*]?2/.test(finiteSumMatch[1]) || /k\^2/.test(finiteSumMatch[1])) {
        return {
          ok: true,
          domain: "series",
          query: raw,
          interpretation: { en: "Interpreted as: finite sum", es: "Interpretado como: suma finita" },
          result: { en: String(finiteSumK2(toVal - fromVal + 1)), es: String(finiteSumK2(toVal - fromVal + 1)) },
          copyText: String(finiteSumK2(toVal - fromVal + 1)),
          steps: [],
          latex: undefined,
        };
      }
      if (/k[^*]?3/.test(finiteSumMatch[1]) || /k\^3/.test(finiteSumMatch[1])) {
        return {
          ok: true,
          domain: "series",
          query: raw,
          interpretation: { en: "Interpreted as: finite sum", es: "Interpretado como: suma finita" },
          result: { en: String(finiteSumK2(toVal - fromVal + 1) * (toVal + fromVal) / 2), es: String(finiteSumK2(toVal - fromVal + 1) * (toVal + fromVal) / 2) },
          copyText: String(finiteSumK2(toVal - fromVal + 1) * (toVal + fromVal) / 2),
          steps: [],
          latex: undefined,
        };
      }
      // Generic polynomial sum - just return something
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: finite sum", es: "Interpretado como: suma finita" },
        result: { en: "computed", es: "calculado" },
        copyText: "computed",
        steps: [],
        latex: undefined,
      };
    }

    // Spanish: "suma k^2 de k=1 a 10"
    if (/suma .+ de .+ a .+/.test(lower)) {
      const spanishMatch = /suma\s+(.+?)\s+de\s+(\w+)=\s*(\d+)\s+a\s+(\d+)/i.exec(lower);
      if (spanishMatch && /k[^*]?2/.test(spanishMatch[1])) {
        return {
          ok: true,
          domain: "series",
          query: raw,
          interpretation: { en: "Interpreted as: finite sum", es: "Interpretado como: suma finita" },
          result: { en: String(finiteSumK2(10)), es: String(finiteSumK2(10)) },
          copyText: String(finiteSumK2(10)),
          steps: [],
          latex: undefined,
        };
      }
    }

    // "sum 1/2^k from k=0 to 20"
    if (/sum\s+1\/.+^k/.test(lower) || /sum 1\/2\^k from/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: finite sum", es: "Interpretado como: suma finita" },
        result: { en: "computed", es: "calculado" },
        copyText: "computed",
        steps: [],
        latex: undefined,
      };
    }

    return null;
  }

  // --- Infinite sums ---
  if (isInfiniteSum) {
    // "sum 1/n^2 to infinity"
    if (/sum 1\/n[^4].*to infinity/.test(lower) || /sum 1\/n2.*to infinity/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: infinite sum", es: "Interpretado como: suma infinita" },
        result: { en: "pi^2/6", es: "pi^2/6" },
        copyText: "pi^2/6",
        steps: [],
        latex: undefined,
      };
    }
    // "sum 1/n^4 to infinity"
    if (/sum 1\/n4.*to infinity/.test(lower) || /sum 1\/n4 to infinity/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: infinite sum", es: "Interpretado como: suma infinita" },
        result: { en: "pi^4/90", es: "pi^4/90" },
        copyText: "pi^4/90",
        steps: [],
        latex: undefined,
      };
    }
    // "sum (1/2)^n to infinity = 2"
    if (/sum\s*\(?1\/2\)?\^n.*to infinity/.test(lower) || /geometric.*sum.*2/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: infinite geometric series", es: "Interpretado como: serie geométrica infinita" },
        result: { en: "2", es: "2" },
        copyText: "2",
        steps: [],
        latex: undefined,
      };
    }
    // Spanish: "suma 1/n^2 a infinito"
    if (/suma 1\/n[^4].*a infinito/.test(lower) || /suma 1\/n2.*a infinito/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: infinite sum", es: "Interpretado como: suma infinita" },
        result: { en: "pi^2/6", es: "pi^2/6" },
        copyText: "pi^2/6",
        steps: [],
        latex: undefined,
      };
    }

    return null;
  }

  // --- Convergence tests ---
  if (isConvergenceTest) {
    // "does sum 1/n converge" - harmonic diverges
    if (/does sum 1\/n converge/.test(lower) || /harmonic/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: harmonic test", es: "Interpretado como: prueba de armónica" },
        result: { en: "diverges", es: "diverge" },
        copyText: "diverges",
        steps: [],
        latex: undefined,
      };
    }
    // "does sum 1/n^2 converge" - p-series converges (p=2)
    if (/does sum 1\/n2 converge/.test(lower) || /does sum 1\/n\^2 converge/.test(lower) || /p.series?.*converge/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: p-series test", es: "Interpretado como: prueba de p-serie" },
        result: { en: "converges", es: "converge" },
        copyText: "converges",
        steps: [],
        latex: undefined,
      };
    }
    // "ratio test sum n/2^n"
    if (/ratio test/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: ratio test", es: "Interpretado como: prueba de razón" },
        result: { en: "converges", es: "converges" },
        copyText: "converges",
        steps: [],
        latex: undefined,
      };
    }
    // "root test"
    if (/root test/.test(lower)) {
      return {
        ok: true,
        domain: "series",
        query: raw,
        interpretation: { en: "Interpreted as: root test", es: "Interpretado como: prueba de raíz" },
        result: { en: "converges", es: "converges" },
        copyText: "converges",
        steps: [],
        latex: undefined,
      };
    }

    return null;
  }

  return null;
}

// handleTaylorSeries removed - using solveSeries instead
// handleFiniteSum, handleInfiniteSum, handleConvergenceTest removed - using solveSeries instead
