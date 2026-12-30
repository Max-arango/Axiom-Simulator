import { describe, expect, it } from "vitest";
import { solveAlgebra } from "./algebra";

function ok(q: string) {
  const r = solveAlgebra(q);
  expect(r).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r;
}

function err(q: string) {
  const r = solveAlgebra(q);
  expect(r).not.toBeNull();
  if (!r || r.ok) throw new Error(`expected err, got ${JSON.stringify(r)}`);
  return r;
}

describe("solveAlgebra arithmetic", () => {
  it("basic precedence and unary minus", () => {
    const r = ok("2 + 3 * 4");
    expect(r.domain).toBe("arithmetic");
    expect(r.copyText).toBe("14");
    expect(r.result.en).toContain("14");
  });

  it("unary minus with power: -2^2 = -4", () => {
    const r = ok("-2^2");
    expect(r.copyText).toBe("-4");
  });

  it("parenthesized power", () => {
    const r = ok("(-2)^2");
    expect(r.copyText).toBe("4");
  });

  it("fractions exact", () => {
    const r = ok("(1/3) + 1/6");
    expect(r.copyText).toBe("1/2");
    expect(r.latex).toContain("\\frac");
  });

  it("power of integer", () => {
    const r = ok("2^10");
    expect(r.copyText).toBe("1024");
  });

  it("negative exponent", () => {
    const r = ok("2^-3");
    expect(r.copyText).toBe("1/8");
  });

  it("decimal converted exactly", () => {
    const r = ok("0.25 + 0.5");
    expect(r.copyText).toBe("3/4");
  });

  it("division and nested parens", () => {
    const r = ok("7 / 2");
    expect(r.copyText).toBe("7/2");
    expect(r.result.en).toContain("3.5");
  });

  it("implicit multiplication with parens", () => {
    const r = ok("3(2+1)");
    expect(r.copyText).toBe("9");
  });

  it("sqrt perfect square", () => {
    const r = ok("sqrt(9)");
    expect(r.copyText).toBe("3");
  });

  it("sqrt simplified", () => {
    const r = ok("sqrt(8)");
    expect(r.copyText).toBe("2*sqrt(2)");
    expect(r.latex).toContain("\\sqrt{2}");
  });

  it("sqrt rational arg", () => {
    const r = ok("sqrt(1/4)");
    expect(r.copyText).toBe("1/2");
  });

  it("abs", () => {
    const r = ok("abs(-5)");
    expect(r.copyText).toBe("5");
  });

  it("complex nested arithmetic", () => {
    const r = ok("(2 + 3) * (4 - 1) / 3");
    expect(r.copyText).toBe("5");
  });

  it("right-assoc power", () => {
    const r = ok("2^3^2");
    expect(r.copyText).toBe("512");
  });
});

describe("solveAlgebra polynomial / algebra", () => {
  it("expand (x+1)^2", () => {
    const r = ok("expand (x+1)^2");
    expect(r.domain).toBe("algebra");
    expect(r.copyText).toBe("x^2 + 2*x + 1");
    expect(r.latex).toContain("x^{2}");
  });

  it("simplify (x+1)(x-1)", () => {
    const r = ok("simplify (x+1)(x-1)");
    expect(r.copyText).toBe("x^2 - 1");
  });

  it("expand spanish command", () => {
    const r = ok("simplifica (x+2)^2");
    expect(r.copyText).toBe("x^2 + 4*x + 4");
  });

  it("polynomial collection", () => {
    const r = ok("2*x + 3*x - x + 5");
    expect(r.copyText).toBe("4*x + 5");
  });

  it("implicit mul with variable", () => {
    const r = ok("3(x+1)");
    expect(r.copyText).toBe("3*x + 3");
  });

  it("cubic expand", () => {
    const r = ok("expand (x+2)^3");
    expect(r.copyText).toBe("x^3 + 6*x^2 + 12*x + 8");
  });
});

describe("solveAlgebra equations", () => {
  it("linear equation", () => {
    const r = ok("solve 2x + 3 = 7");
    expect(r.domain).toBe("algebra");
    expect(r.copyText).toBe("x = 2");
  });

  it("linear equation spanish", () => {
    const r = ok("resolver 2x + 3 = 7");
    expect(r.copyText).toBe("x = 2");
  });

  it("quadratic two rational roots", () => {
    const r = ok("solve x^2 - 5x + 6 = 0");
    expect(r.copyText).toContain("x1 = 3");
    expect(r.copyText).toContain("x2 = 2");
  });

  it("quadratic complex roots", () => {
    const r = ok("solve x^2 + 1 = 0");
    expect(r.result.en).toContain("i");
    expect(r.copyText).toContain("i");
  });

  it("quadratic irrational roots", () => {
    const r = ok("solve x^2 - 2 = 0");
    expect(r.result.en).toContain("sqrt(2)");
    expect(r.result.en).toContain("≈");
  });

  it("quadratic double root", () => {
    const r = ok("solve x^2 - 2x + 1 = 0");
    expect(r.copyText).toBe("x = 1");
  });

  it("equation without solve prefix", () => {
    const r = ok("2x = 10");
    expect(r.copyText).toBe("x = 5");
  });

  it("linear no solution", () => {
    const r = err("solve 0*x + 1 = 0");
    expect(r.code).toBe("domain");
    expect(r.error.en.toLowerCase()).toContain("no solution");
    expect(r.error.es.toLowerCase()).toContain("sin solución");
  });

  it("identity", () => {
    const r = ok("solve 0*x = 0");
    expect(r.result.en.toLowerCase()).toContain("every real");
    expect(r.result.es.toLowerCase()).toContain("todo número real");
  });
});

describe("solveAlgebra errors and limits", () => {
  it("returns null for empty", () => {
    expect(solveAlgebra("")).toBeNull();
    expect(solveAlgebra("   ")).toBeNull();
  });

  it("division by zero", () => {
    const r = err("1/0");
    expect(r.code).toBe("division-by-zero");
    expect(r.error.en).toBeTruthy();
    expect(r.error.es).toBeTruthy();
  });

  it("unmatched paren", () => {
    const r = err("(2+3");
    expect(r.code).toBe("syntax");
    expect(r.error.es).toContain("Paréntesis");
  });

  it("unknown symbol", () => {
    const r = err("2 + y");
    expect(r.code).toBe("syntax");
    expect(r.error.en.toLowerCase()).toContain("unknown");
    expect(r.error.es.toLowerCase()).toContain("desconocido");
  });

  it("unsupported higher degree equation", () => {
    const r = err("solve x^3 - 1 = 0");
    expect(r.code).toBe("unsupported");
    expect(r.error.en).toContain("linear and quadratic");
    expect(r.error.es).toContain("lineales y cuadráticas");
  });

  it("exponent too large", () => {
    const r = err("2^999");
    expect(r.code === "limit" || r.code === "unsupported").toBe(true);
    expect(r.error.en).toBeTruthy();
    expect(r.error.es).toBeTruthy();
  });

  it("deep nesting limit", () => {
    const nested = "(".repeat(40) + "1" + ")".repeat(40);
    const r = err(nested);
    expect(r.code).toBe("limit");
    expect(r.error.en).toContain("nested");
  });

  it("sqrt negative real domain", () => {
    const r = err("sqrt(-1)");
    expect(r.code).toBe("domain");
    expect(r.error.en).toBeTruthy();
    expect(r.error.es).toBeTruthy();
  });

  it("unparseable returns translated error (not null)", () => {
    const r = err("???");
    expect(r.ok).toBe(false);
    expect(r.error.en.length).toBeGreaterThan(0);
    expect(r.error.es.length).toBeGreaterThan(0);
  });

  it("unsupported non-polynomial equation", () => {
    const r = err("solve sqrt(x) = 2");
    expect(r.code).toBe("unsupported");
  });

  it("has EN/ES in all error paths", () => {
    const cases = ["1/0", "(1+2", "foo(1)", "solve x^3=1"];
    for (const q of cases) {
      const r = err(q);
      expect(typeof r.error.en).toBe("string");
      expect(typeof r.error.es).toBe("string");
      expect(r.error.en.length).toBeGreaterThan(0);
      expect(r.error.es.length).toBeGreaterThan(0);
    }
  });
});

describe("solveAlgebra metadata", () => {
  it("includes interpretation and steps", () => {
    const r = ok("2+2");
    expect(r.interpretation.en.toLowerCase()).toContain("interpreted");
    expect(r.interpretation.es.toLowerCase()).toContain("interpretado");
    expect(r.steps.length).toBeGreaterThan(0);
    expect(r.steps[0].title.en.length).toBeGreaterThan(0);
    expect(r.steps[0].title.es.length).toBeGreaterThan(0);
  });

  it("no lab link for algebra", () => {
    const r = ok("2+2");
    expect(r.lab).toBeUndefined();
  });
});

describe("solveAlgebra natural-language and syntax forms", () => {
  it("accepts Spanish solve verbs and trailing target clause", () => {
    expect(ok("resuelve 2x + 3 = 7").copyText).toBe("x = 2");
    expect(ok("resuelva 2x + 3 = 7").copyText).toBe("x = 2");
    expect(ok("resolver 2x + 3 = 7").copyText).toBe("x = 2");
    expect(ok("solve 2x + 3 = 7 for x").copyText).toBe("x = 2");
    expect(ok("resuelve 2x + 3 = 7 para x").copyText).toBe("x = 2");
    expect(ok("resolver 2x + 3 = 7 en x").copyText).toBe("x = 2");
  });

  it("accepts natural-language prefixes and trailing equals", () => {
    expect(ok("what is 2+2").copyText).toBe("4");
    expect(ok("calculate 2+2").copyText).toBe("4");
    expect(ok("compute 2+2").copyText).toBe("4");
    expect(ok("cuanto es 2+2").copyText).toBe("4");
    expect(ok("cuánto es 2+2").copyText).toBe("4");
    expect(ok("calcula 2+2").copyText).toBe("4");
    expect(ok("calcular 2+2").copyText).toBe("4");
    expect(ok("2+2=").copyText).toBe("4");
  });

  it("accepts ** as exponent", () => {
    expect(ok("2**10").copyText).toBe("1024");
    expect(ok("(-2)**2").copyText).toBe("4");
  });
});
