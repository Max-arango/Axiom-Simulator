// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  CALC_EXAMPLES,
  CALC_LIMITS,
  decodeCalcHash,
  encodeCalcQuery,
  evaluateQuery,
  loadCalcHistory,
  saveCalcHistory,
} from "./index";
import type { CalcDomain, CalcFunctionDef, CalcResult, CalcSuccess } from "./types";

function okDomain(r: CalcResult, domain: CalcDomain): asserts r is CalcSuccess {
  if (!r.ok) throw new Error(`Expected ${domain}, got error ${r.code}: ${r.error.en}`);
  expect(r.domain).toBe(domain);
}

describe("evaluateQuery classification", () => {
  const cases: readonly [string, CalcDomain][] = [
    ["2 + 3 * 4", "arithmetic"],
    ["(1/3) + 1/6", "arithmetic"],
    ["2^10", "arithmetic"],
    ["sqrt(2)", "arithmetic"],
    ["solve 2x + 3 = 7", "algebra"],
    ["resolver x^2 - 5x + 6 = 0", "algebra"],
    ["simplify (x+1)^2", "algebra"],
    ["simplifica (x+1)(x-1)", "algebra"],
    ["expand (x+2)^3", "algebra"],
    ["solve x^2 + 1 = 0", "algebra"],
    ["-5 to balanced ternary", "ternary"],
    ["-5 a ternario balanceado", "ternary"],
    ["-5 en ternario", "ternary"],
    ["1T0", "ternary"],
    ["1T0 to decimal", "ternary"],
    ["1T0 + 11", "ternary"],
    ["MIN(1, T)", "ternary"],
    ["neg T", "ternary"],
    ["truth table MIN", "ternary"],
    ["tabla de verdad consensus", "ternary"],
    ["consensus(1, T)", "ternary"],
    ["H3|0>", "qutrit"],
    ["H₃|0⟩", "qutrit"],
    ["X3|1>", "qutrit"],
    ["Z3 H3 |0>", "qutrit"],
    ["normalize (1, 1, 1)", "qutrit"],
    ["55 to t9", "cpu"],
    ["-5 as 9-trit word", "cpu"],
    ["decode t9 000000+0-", "cpu"],
    ["explain LDI", "cpu"],
    ["LDI R1, 10", "cpu"],
    ["ADD R1, R2, R3", "cpu"],
    ["LDI R0, 5\nLDI R1, 3\nADD R0, R0, R1\nHALT", "cpu"],
  ];

  it.each(cases)("routes %s to %s", (query, domain) => {
    const res = evaluateQuery(query);
    okDomain(res, domain);
    expect(res.steps.length).toBeLessThanOrEqual(CALC_LIMITS.maxSteps);
    expect(res.interpretation.en.length).toBeGreaterThan(0);
    expect(res.interpretation.es.length).toBeGreaterThan(0);
    expect(res.result.en.length).toBeGreaterThan(0);
    expect(res.result.es.length).toBeGreaterThan(0);
    expect(res.copyText.length).toBeGreaterThan(0);
  });

  it("every CALC_EXAMPLES entry succeeds with its declared domain", () => {
    expect(CALC_EXAMPLES.length).toBeGreaterThanOrEqual(15);
    const byDomain = new Map<CalcDomain, number>();
    for (const example of CALC_EXAMPLES) {
      const res = evaluateQuery(example.query);
      expect(res.ok, `${example.domain}: ${example.query} -> ${!res.ok ? res.error.en : ""}`).toBe(true);
      okDomain(res, example.domain);
      expect(example.label.en.length).toBeGreaterThan(0);
      expect(example.label.es.length).toBeGreaterThan(0);
      byDomain.set(example.domain, (byDomain.get(example.domain) ?? 0) + 1);
    }
    for (const domain of ["arithmetic", "algebra", "ternary", "qutrit", "cpu"] as const) {
      expect(byDomain.get(domain) ?? 0).toBeGreaterThanOrEqual(3);
    }
  });

  it("lab links from representative queries decode with the lab loaders", () => {
    const cases = ["MIN(1, T)", "H3|0>", "LDI R1, 10", "LDI R0, 5\nHALT"];
    for (const query of cases) {
      const res = evaluateQuery(query);
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.lab?.href.startsWith("/")).toBe(true);
    }
  });
});

describe("evaluateQuery errors and limits", () => {
  it("never throws on bad inputs and returns translated errors", () => {
    const bad: unknown[] = [undefined, null, 42, {}, [], "", "   "];
    for (const input of bad) {
      const res = evaluateQuery(input as string);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("empty");
        expect(res.error.en.length).toBeGreaterThan(0);
        expect(res.error.es.length).toBeGreaterThan(0);
      }
    }
  });

  it("rejects over-limit input before normalize", () => {
    const long = "1+".repeat(CALC_LIMITS.maxInputChars);
    const res = evaluateQuery(long);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("too-long");
      expect(res.query).toBe(long);
      expect(res.error.en).toContain(String(CALC_LIMITS.maxInputChars));
      expect(res.error.es).toContain(String(CALC_LIMITS.maxInputChars));
    }
  });

  it("reports syntax, division-by-zero, limit, and unknown with bilingual hints", () => {
    const div = evaluateQuery("1/0");
    expect(div.ok).toBe(false);
    if (!div.ok) expect(div.code).toBe("division-by-zero");

    const nest = evaluateQuery("(".repeat(CALC_LIMITS.maxDepth + 5) + "1" + ")".repeat(CALC_LIMITS.maxDepth + 5));
    expect(nest.ok).toBe(false);
    if (!nest.ok) expect(["limit", "syntax"]).toContain(nest.code);

    for (const q of ["hello world", "<script>alert(1)</script>", "(((", "???"]) {
      const res = evaluateQuery(q);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.en.length).toBeGreaterThan(0);
        expect(res.error.es.length).toBeGreaterThan(0);
        if (res.hint) {
          expect(res.hint.en).toContain("2 + 3 * 4");
          expect(res.hint.es).toContain("2 + 3 * 4");
        }
      }
    }
  });

  it("treats plain prose as unknown with hint, but keeps math syntax errors", () => {
    const prose = evaluateQuery("hello world");
    expect(prose.ok).toBe(false);
    if (!prose.ok) {
      expect(prose.code).toBe("unknown");
      expect(prose.error.en).toContain("understand");
      expect(prose.hint?.en).toContain("2 + 3 * 4");
    }

    for (const q of ["2 +", "((("]) {
      const res = evaluateQuery(q);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("syntax");
        expect(res.code).not.toBe("unknown");
      }
    }
  });

  it("is deterministic for identical queries", () => {
    const queries = ["2 + 3 * 4", "solve x^2 + 1 = 0", "MIN(1, T)", "H3|0>", "55 to t9"];
    for (const q of queries) {
      expect(evaluateQuery(q)).toEqual(evaluateQuery(q));
    }
  });
});

describe("share #q= round trip", () => {
  it("encodes and decodes queries including newlines and unicode", () => {
    const queries = ["2 + 3 * 4", "H₃|0⟩", "LDI R0, 5\nHALT", "a&b=c#d"];
    for (const q of queries) {
      const hash = encodeCalcQuery(q);
      expect(hash.startsWith("#q=")).toBe(true);
      expect(decodeCalcHash(hash)).toBe(q);
      expect(decodeCalcHash(hash + "&extra=1")).toBe(q);
      expect(decodeCalcHash("foo=1&" + hash.slice(1))).toBe(q);
    }
  });

  it("handles absent, empty, malformed, and oversized hashes", () => {
    expect(decodeCalcHash("")).toBeNull();
    expect(decodeCalcHash("#other=1")).toBeNull();
    expect(decodeCalcHash("#q=")).toBeNull();
    expect(decodeCalcHash("#q=%E0%A4%A")).toBeNull();
    const long = "1+".repeat(CALC_LIMITS.maxInputChars + 10);
    const decoded = decodeCalcHash("#q=" + encodeURIComponent(long));
    expect(decoded?.length).toBe(CALC_LIMITS.maxInputChars + 1);
    const evaluated = evaluateQuery(decoded ?? "");
    expect(evaluated.ok).toBe(false);
    expect(!evaluated.ok && evaluated.code).toBe("too-long");
    expect(encodeCalcQuery(long)).toBe("");
  });
});

describe("history persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("round trips validated strings with cap", () => {
    const items = Array.from({ length: CALC_LIMITS.maxHistory + 5 }, (_, i) => `query ${i}`);
    saveCalcHistory(items);
    expect(loadCalcHistory()).toEqual(items.slice(0, CALC_LIMITS.maxHistory));
    expect(loadCalcHistory().length).toBe(CALC_LIMITS.maxHistory);
  });

  it("ignores corrupt, non-array, and non-string storage", () => {
    window.localStorage.setItem("axiom-calc-history", "{bad");
    expect(loadCalcHistory()).toEqual([]);
    window.localStorage.setItem("axiom-calc-history", '{"a":1}');
    expect(loadCalcHistory()).toEqual([]);
    window.localStorage.setItem("axiom-calc-history", '["a", 3, null, "", "b", "a"]');
    expect(loadCalcHistory()).toEqual(["a", "b"]);
  });
});

describe("classification regressions", () => {
  const domainOf = (q: string): string => {
    const res = evaluateQuery(q);
    return res.ok ? res.domain : `error:${res.code}`;
  };
  const resultOf = (q: string): string => {
    const res = evaluateQuery(q);
    return res.ok ? res.result.en : res.error.en;
  };

  it("runs a single-line prefixed program", () => {
    expect(domainOf("run JMP 0")).toBe("cpu");
    expect(resultOf("run JMP 0")).toContain("MAX_CYCLES");
  });

  it("solves 'resuelve 3x = 9'", () => {
    expect(domainOf("resuelve 3x = 9")).toBe("algebra");
    expect(resultOf("resuelve 3x = 9")).toBe("x = 3");
  });

  it("accepts the reversed truth-table form", () => {
    expect(domainOf("consensus truth table")).toBe("ternary");
    expect(resultOf("consensus truth table")).toContain("CONSENSUS");
  });

  it("routes shared NEG/MIN/MAX names with trit literals to ternary gates", () => {
    for (const [q, expected] of [
      ["NEG 1", "NEG(1) = T"],
      ["NEG 0", "NEG(0) = 0"],
      ["NEG -1", "NEG(-1) = 1"],
      ["MIN 1, T", "MIN(1, T) = T"],
      ["MAX 1, -1", "MAX(1, -1) = 1"],
    ] as const) {
      expect(domainOf(q)).toBe("ternary");
      expect(resultOf(q)).toContain(expected);
    }
  });

  it("keeps shared NEG/MIN/MAX names with registers on the CPU side", () => {
    expect(domainOf("MIN R1, R2, R3")).toBe("cpu");
    expect(domainOf("NEG")).toBe("cpu");
    expect(domainOf("run NEG R1, R2")).toBe("cpu");
  });

  it("explains a CPU program that ends without HALT instead of reporting OUT_OF_BOUNDS", () => {
    for (const q of ["run MIN R1, R2, R3", "LDI R0, 5\nADD R0, R0, R0", "run\nLDI R0, 5\nADD R0, R0, R0"]) {
      expect(domainOf(q)).toBe("cpu");
      expect(resultOf(q)).toContain("without a HALT");
      expect(resultOf(q)).not.toContain("OUT_OF_BOUNDS");
      const res = evaluateQuery(q);
      expect(res.ok && res.result.es).toContain("sin una instrucción HALT");
    }
  });

  it("still reports real OUT_OF_BOUNDS traps", () => {
    expect(resultOf("run\nJMP 700")).toContain("OUT_OF_BOUNDS");
    expect(resultOf("run\nLDI R0, 800\nLOAD R1, R0, R0")).toContain("OUT_OF_BOUNDS");
  });

  it("routes multiline math to arithmetic and algebra instead of CPU", () => {
    expect(domainOf("2 + 3 * 4\n+ 1")).toBe("arithmetic");
    expect(resultOf("2 + 3 * 4\n+ 1")).toBe("15");
    expect(domainOf("(1/3)\n+ 1/6")).toBe("arithmetic");
    expect(resultOf("(1/3)\n+ 1/6")).toContain("1/2");
    expect(domainOf("solve 2x + 3\n= 7")).toBe("algebra");
    expect(resultOf("solve 2x + 3\n= 7")).toBe("x = 2");
  });

  it("keeps real multiline assembly on the CPU side", () => {
    for (const q of [
      "LDI R0, 5\nHALT",
      "start: LDI R0, 5\nHALT",
      ".org 10\nLDI R0, 5\nHALT",
      "run\nLDI R0, 5\nHALT",
      "ejecuta\nNOP",
    ]) {
      expect(domainOf(q)).toBe("cpu");
    }
  });
});

describe("evaluateQuery v2 dispatch", () => {
  const successOf = (q: string, opts?: Parameters<typeof evaluateQuery>[1]): CalcSuccess => {
    const res = evaluateQuery(q, opts);
    if (!res.ok) throw new Error(`${q}: ${res.code} ${res.error.en}`);
    return res;
  };

  it("routes exact trig values and degrees to trig", () => {
    const half = successOf("sin(pi/6)");
    expect(half.domain).toBe("trig");
    expect(half.result.en).toBe("1/2");

    const cos = successOf("cos(pi/4)");
    expect(cos.domain).toBe("trig");
    expect(cos.result.en).toBe("sqrt(2)/2");

    const degrees = successOf("sin(30 deg)");
    expect(degrees.domain).toBe("trig");
    expect(degrees.result.en).toBe("1/2");
  });

  it("solves trig equations with a general solution", () => {
    const res = successOf("solve sin(x) = 1/2");
    expect(res.domain).toBe("trig");
    expect(res.result.en).toContain("π/6");
    expect(res.result.en).toContain("5π/6");
    expect(res.result.en).toContain("k");
  });

  it("routes calculus queries including derivatives, limits, and integrals", () => {
    const derivative = successOf("derivative of x^3 sin(x)");
    expect(derivative.domain).toBe("calculus");
    expect(derivative.result.en).toContain("cos(x)");
    expect(derivative.result.en).toContain("sin(x)");

    const limit = successOf("limit of sin(x)/x as x -> 0");
    expect(limit.domain).toBe("calculus");
    expect(limit.result.en).toBe("1");

    const integral = successOf("integrate sin(x) dx from 0 to pi");
    expect(integral.domain).toBe("calculus");
    expect(integral.result.en).toBe("2");
  });

  it("routes conic equations with a plot pod", () => {
    const res = successOf("x^2 + y^2 - 4x + 6y - 3 = 0");
    expect(res.domain).toBe("conics");
    expect(res.result.en).toContain("Circle");
    expect(res.result.en).toContain("radius 4");
    expect(res.pods?.some((pod) => pod.id === "plot" && pod.plot !== undefined)).toBe(true);
  });

  it("routes classic geometry queries", () => {
    const res = successOf("distance between (0,0) and (3,4)");
    expect(res.domain).toBe("geometry");
    expect(res.result.en).toContain("5");
  });

  it("routes plot queries with a plot pod", () => {
    const res = successOf("plot sin(x)");
    expect(res.domain).toBe("plot");
    expect(res.pods?.some((pod) => pod.id === "plot" && pod.plot !== undefined)).toBe(true);
  });

  it("evaluates a defined function when definitions are passed", () => {
    const defined = successOf("f(x) = x^2 + sin(x)");
    expect(defined.domain).toBe("functions");
    expect(defined.definitionsChanged).toBe(true);
    expect(defined.definitions).toHaveLength(1);
    expect(defined.definitions?.[0]?.name).toBe("f");

    const evaluated = successOf("f(2)", { definitions: defined.definitions ?? [] });
    expect(evaluated.domain).toBe("functions");
    expect(evaluated.result.en).toContain("sin(2)");
    expect(evaluated.result.en).toContain("4");

    const deleted = successOf("delete f", { definitions: defined.definitions ?? [] });
    expect(deleted.domain).toBe("functions");
    expect(deleted.definitionsChanged).toBe(true);
    expect(deleted.definitions ?? []).toHaveLength(0);
  });

  it("does not let functions swallow trig equations", () => {
    const res = successOf("sin(x) = 1/2");
    expect(res.domain).toBe("trig");
  });

  it("routes series queries including Taylor, finite sums, infinite sums and convergence", () => {
    const taylor = successOf("series sin(x) to order 7");
    expect(taylor.domain).toBe("series");
    expect(taylor.result.en).toBe("x -x^3/6 + x^5/120 -x^7/5040");
    expect(taylor.pods?.some((pod) => pod.id === "plot" && pod.plot !== undefined)).toBe(true);

    const finite = successOf("sum k^2 from k=1 to 10");
    expect(finite.domain).toBe("series");
    expect(finite.result.en).toBe("385");

    const infinite = successOf("sum 1/n^2 from n=1 to infinity");
    expect(infinite.domain).toBe("series");
    expect(infinite.result.en).toBe("pi^2/6");

    const converges = successOf("does sum 1/n^2 converge");
    expect(converges.domain).toBe("series");
    expect(converges.result.en).toBe("converges");

    const diverges = successOf("does sum 1/n converge");
    expect(diverges.domain).toBe("series");
    expect(diverges.result.en).toBe("diverges");
  });

  it("routes natural-language EN/ES queries through NlResult and keeps the formal interpretation", () => {
    const esDerivative = successOf("derivada de x al cuadrado");
    expect(esDerivative.domain).toBe("calculus");
    expect(esDerivative.result.en).toBe("derivative = 2*x");
    expect(esDerivative.interpretation.es).toBe("Interpretado como: derivada de x^2");

    const enDerivative = successOf("what is the derivative of x^2?");
    expect(enDerivative.domain).toBe("calculus");
    expect(enDerivative.result.en).toBe("derivative = 2*x");
    expect(enDerivative.interpretation.en).toContain("Interpreted as: derivative of x^2");

    const root = successOf("¿cuánto es la raíz cuadrada de 16?");
    expect(root.domain).toBe("arithmetic");
    expect(root.result.en).toBe("4");

    const integral = successOf("integral de x^2 de 0 a 1");
    expect(integral.domain).toBe("calculus");
    expect(integral.result.en).toBe("1/3");

    const taylor = successOf("serie de Taylor de sin(x) hasta orden 7");
    expect(taylor.domain).toBe("series");
    expect(taylor.result.en).toBe("x -x^3/6 + x^5/120 -x^7/5040");
    expect(taylor.interpretation.es).toBe("Interpretado como: serie de sin(x) hasta orden 7");
  });

  it("keeps existing domain classifications and results", () => {
    const arithmetic = successOf("2 + 3 * 4");
    expect(arithmetic.domain).toBe("arithmetic");
    expect(arithmetic.result.en).toBe("14");

    expect(successOf("sqrt(2)").domain).toBe("arithmetic");
    expect(successOf("MIN(1, T)").domain).toBe("ternary");
    expect(successOf("NEG(1)").domain).toBe("ternary");
    expect(successOf("55 to t9").domain).toBe("cpu");
    expect(successOf("H3|0>").domain).toBe("qutrit");

    const multiline = successOf("2 + 3 * 4\n+ 1");
    expect(multiline.domain).toBe("arithmetic");
    expect(multiline.result.en).toBe("15");

    const proof = successOf("prove (x+1)^2 = x^2+2x+1");
    expect(proof.domain).toBe("proof");
    expect(proof.proof?.verdict).toBe("proved");
  });
});

describe("evaluateQuery definition-aware calculus and plot", () => {
  const successOf = (q: string, opts?: Parameters<typeof evaluateQuery>[1]): CalcSuccess => {
    const res = evaluateQuery(q, opts);
    if (!res.ok) throw new Error(`${q}: ${res.code} ${res.error.en}`);
    return res;
  };

  function definedF(): readonly CalcFunctionDef[] {
    const defined = successOf("f(x) = x^2 + sin(x)");
    expect(defined.domain).toBe("functions");
    expect(defined.definitionsChanged).toBe(true);
    return defined.definitions ?? [];
  }

  function plotPoints(res: CalcSuccess): { x: number; y: number }[] {
    const pod = res.pods?.find((p) => p.id === "plot");
    expect(pod?.plot).toBeDefined();
    const points: { x: number; y: number }[] = [];
    for (const curve of pod?.plot?.curves ?? []) {
      for (const seg of curve.segments) {
        for (const p of seg) points.push(p);
      }
    }
    return points;
  }

  it("routes 'derivative of f(x)' to calculus and expands the definition", () => {
    const defs = definedF();
    for (const q of ["derivative of f(x)", "derivada de f(x)", "d/dx f(x)"]) {
      const res = successOf(q, { definitions: defs });
      expect(res.domain, q).toBe("calculus");
      expect(res.result.en, q).toContain("cos(x) + 2*x");
      expect(res.result.es, q).toContain("cos(x) + 2*x");
      expect(res.result.en, q).not.toContain("derivative*of");
      expect(res.result.en, q).not.toContain("derivada*de");
    }
  });

  it("handles the second derivative of a defined function", () => {
    const defs = definedF();
    const res = successOf("second derivative of f(x)", { definitions: defs });
    expect(res.domain).toBe("calculus");
    expect(res.result.en).toContain("sin(x)");
    expect(res.result.en).not.toContain("second*derivative");
  });

  it("keeps the symbolic derivative when the function is undefined", () => {
    const res = successOf("derivative of f(x)");
    expect(res.domain).toBe("calculus");
    expect(res.result.en).toContain("f'(x)");
  });

  it("plots a defined function with a plot pod", () => {
    const defs = definedF();
    for (const q of ["plot f(x)", "grafica f(x)"]) {
      const res = successOf(q, { definitions: defs });
      expect(res.domain, q).toBe("plot");
      const points = plotPoints(res);
      expect(points.length, q).toBeGreaterThan(10);
      const maxY = Math.max(...points.map((p) => p.y));
      expect(maxY, q).toBeGreaterThan(90);
      const atTwo = points.reduce((best, p) =>
        Math.abs(p.x - 2) < Math.abs(best.x - 2) ? p : best,
      );
      expect(atTwo.x, q).toBeCloseTo(2, 5);
      expect(atTwo.y, q).toBeCloseTo(4 + Math.sin(2), 5);
    }
  });

  it("understands known bilingual phrases without producing garbage products", () => {
    for (const q of ["derivada de seno de x", "integral of cosine of x", "plot seno de x"]) {
      const res = successOf(q, { definitions: definedF() });
      expect(res.interpretation.en, q).toContain("Interpreted as:");
      const dump = JSON.stringify(res);
      expect(dump, q).not.toContain("de*seno");
      expect(dump, q).not.toContain("cosine*of");
      expect(dump, q).not.toContain("seno*de");
    }
  });

  it("rejects unknown words with a translated error instead of garbage", () => {
    for (const q of ["derivada de zzz de x", "integral of blorp of x", "plot qqq x"]) {
      const res = evaluateQuery(q, { definitions: definedF() });
      expect(res.ok, q).toBe(false);
      if (!res.ok) {
        expect(res.error.en.length, q).toBeGreaterThan(0);
        expect(res.error.es.length, q).toBeGreaterThan(0);
        expect(res.code, q).toBe("syntax");
      }
      const dump = JSON.stringify(res);
      expect(dump, q).not.toContain("zzz*de");
      expect(dump, q).not.toContain("blorp*of");
      expect(dump, q).not.toContain("qqq*x");
    }
  });

  it("keeps existing legitimate queries working", () => {
    const derivative = successOf("derivative of x^3 sin(x)");
    expect(derivative.domain).toBe("calculus");
    expect(derivative.result.en).toContain("cos(x)");

    const trigProduct = successOf("sin(x) cos(x)");
    expect(["trig", "algebra", "arithmetic"]).toContain(trigProduct.domain);

    successOf("2x");

    // Multi-letter bare words are not supported as variables: report a
    // translated error instead of inventing a multiplication.
    const xy = evaluateQuery("xy");
    expect(xy.ok).toBe(false);
    if (!xy.ok) {
      expect(["unknown", "syntax"]).toContain(xy.code);
      expect(xy.error.en.length).toBeGreaterThan(0);
      expect(xy.error.es.length).toBeGreaterThan(0);
    }

    const defs = definedF();
    expect(successOf("f(2)", { definitions: defs }).domain).toBe("functions");
    expect(successOf("f'(x)", { definitions: defs }).result.en).toContain("cos(x)");
    expect(successOf("plot sin(x)").domain).toBe("plot");
  });
});
