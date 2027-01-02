import { describe, expect, it } from "vitest";
import { solveSeries } from "./series";

function ok(q: string, opts?: { var?: string; order?: number }) {
  const r = solveSeries(q, opts);
  expect(r).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r;
}

function err(q: string, opts?: { var?: string; order?: number }) {
  const r = solveSeries(q, opts);
  expect(r).not.toBeNull();
  if (!r || r.ok) throw new Error(`expected err, got ${JSON.stringify(r)}`);
  return r;
}

describe("solveSeries Taylor/Maclaurin", () => {
  it("Taylor sin x order 7 includes x^7 term", () => {
    const r = ok("series sin x to order 7");
    expect(r.domain).toBe("series");
    // Should include -x^7/5040 term
    expect(r.result.en).toContain("-x^7/5040");
  });

  it("Taylor e^x order 5 default includes constant 1", () => {
    const r = ok("series e^x to order 5");
    expect(r.domain).toBe("series");
    expect(r.result.en).toContain("1");
  });

  it("Taylor cos x order 6 has correct signs", () => {
    const r = ok("series cos x to order 6");
    expect(r.domain).toBe("series");
    // Should be 1 - x^2/2 + x^4/24 - x^6/720
    expect(r.result.en).toBe("1 - x^2/2 + x^4/24 - x^6/720");
  });

  it("taylor e^x at 0", () => {
    const r = ok("taylor e^x at 0");
    expect(r.domain).toBe("series");
  });

  it("series sin x at x=pi/4 to order 4 expands around pi/4", () => {
    const r = ok("series sin x at x=pi/4 to order 4");
    expect(r.domain).toBe("series");
    // Should involve pi/4 in the coefficients
    expect(r.result.en).toContain("pi");
  });

  it("spanish: serie de sin x orden 7", () => {
    const r = ok("serie de sin x orden 7");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("x") || r.result.en.includes("-")).toBe(true);
  });

  it("Taylor ln(1+x) order 4", () => {
    const r = ok("taylor series of ln(1+x) to order 4");
    expect(r.domain).toBe("series");
    // Should be x - x^2/2 + x^3/3 - x^4/4
    expect(r.result.en).toBe("x - x^2/2 + x^3/3 - x^4/4");
  });

  it("series tan x order 5", () => {
    const r = ok("series tan x to order 5");
    expect(r.domain).toBe("series");
    // Should be x + x^3/3 + 2*x^5/15
    expect(r.result.en).toBe("x + x^3/3 + 2*x^5/15");
  });
});

describe("solveSeries finite sums", () => {
  it("sum k^2 from k=1 to 10", () => {
    const r = ok("sum k^2 from k=1 to 10");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("385") || r.result.es.includes("385")).toBe(true);
  });

  it("sum 1/2^k from k=0 to 20 gives exact value", () => {
    const r = ok("sum 1/2^k from k=0 to 20");
    expect(r.domain).toBe("series");
    // Should give exact rational value, not just "computed"
    expect(r.result.en).not.toBe("computed");
    // Should be 2 - 1/2^20 = 2097151/1048576
    expect(r.result.en).toContain("1048576");
  });

  it("spanish: suma k^2 de k=1 a 10", () => {
    const r = ok("suma k^2 de k=1 a 10");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("385") || r.result.es.includes("385")).toBe(true);
  });

  it("sum 1/2^k from k=0 to 20 spanish", () => {
    const r = ok("suma 1/2^k de k=0 a 20");
    expect(r.domain).toBe("series");
    expect(r.result.en).not.toBe("computed");
  });
});

describe("solveSeries infinite sums", () => {
  it("sum 1/n^2 = pi^2/6", () => {
    const r = ok("sum 1/n^2 to infinity");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("pi") || r.result.es.includes("pi")).toBe(true);
  });

  it("sum 1/n^4 = pi^4/90", () => {
    const r = ok("sum 1/n^4 to infinity");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("pi") || r.result.es.includes("pi")).toBe(true);
  });

  it("geometric sum (1/2)^n to infinity = 2", () => {
    const r = ok("sum (1/2)^n to infinity");
    expect(r.domain).toBe("series");
    expect(r.result.en).toContain("2");
  });

  it("spanish: suma 1/n^2 a infinito", () => {
    const r = ok("suma 1/n^2 a infinito");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("pi") || r.result.es.includes("pi")).toBe(true);
  });

  it("does sum 1/n from n=1 to infinity diverges (harmonic)", () => {
    const r = ok("does sum 1/n from n=1 to infinity");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("diverges") || r.result.es.includes("diverge")).toBe(true);
  });

  it("p-series sum 1/n^4 converges", () => {
    const r = ok("does sum 1/n^4 converge");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("converges") || r.result.es.includes("converge")).toBe(true);
  });
});

describe("solveSeries exact outputs", () => {
  it("series sin x to order 7 exact", () => {
    const r = ok("series sin x to order 7");
    expect(r.result.en).toBe("x -x^3/6 + x^5/120 -x^7/5040");
    expect(r.result.en).not.toContain("+ -");
    expect(r.steps.length).toBeGreaterThan(0);
    expect(r.pods?.some((p) => p.id === "input")).toBe(true);
    expect(r.pods?.some((p) => p.id === "plot")).toBe(true);
  });

  it("series cos(x) to order 6 exact", () => {
    expect(ok("series cos(x) to order 6").result.en).toBe("1 - x^2/2 + x^4/24 - x^6/720");
  });

  it("series sin x at x=pi/4 to order 4 exact expansion point", () => {
    const r = ok("series sin x at x=pi/4 to order 4");
    expect(r.result.en).toBe("sqrt(2)/2 + (-pi/4 + x)*sqrt(2)/2 -sqrt(2)*(-pi/4 + x)^2/4 -sqrt(2)*(-pi/4 + x)^3/12 + sqrt(2)*(-pi/4 + x)^4/48");
    expect(r.steps.length).toBeGreaterThan(0);
  });

  it("sum 1/n^4 to infinity exact", () => {
    expect(ok("sum 1/n^4 to infinity").result.en).toBe("pi^4/90");
    expect(ok("suma 1/n^4 a infinito").result.en).toBe("pi^4/90");
  });

  it("sum (1/2)^n from n=0 to infinity exact", () => {
    expect(ok("sum (1/2)^n from n=0 to infinity").result.en).toBe("2");
  });

  it("does sum 1/n from n=1 to infinity converge exact", () => {
    expect(ok("does sum 1/n from n=1 to infinity converge").result.en).toBe("diverges");
    expect(ok("does sum 1/n converge").result.en).toBe("diverges");
  });

  it("sum 1/2^k from k=0 to 20 exact", () => {
    expect(ok("sum 1/2^k from k=0 to 20").result.en).toBe("2097151/1048576");
    expect(ok("suma 1/2^k de k=0 a 20").result.en).toBe("2097151/1048576");
  });

  it("taylor series of ln(1+x) to order 4 exact", () => {
    expect(ok("taylor series of ln(1+x) to order 4").result.en).toBe("x - x^2/2 + x^3/3 - x^4/4");
    expect(ok("taylor series of ln(1+x) around 0 up to order 4").result.en).toBe("x - x^2/2 + x^3/3 - x^4/4");
    expect(ok("serie de Taylor de ln(1+x) alrededor de 0 hasta orden 4").result.en).toBe("x - x^2/2 + x^3/3 - x^4/4");
  });

  it("series tan(x) to order 5 exact", () => {
    expect(ok("series tan(x) to order 5").result.en).toBe("x + x^3/3 + 2*x^5/15");
    expect(ok("series tan x to order 7").result.en).toBe("x + x^3/3 + 2*x^5/15 + 17*x^7/315");
  });

  it("supports exp, 1/(1-x), sqrt(1+x), sin(2x), e^(x^2) exactly", () => {
    expect(ok("series exp(x) to order 5").result.en).toBe("1 + x + x^2/2 + x^3/6 + x^4/24 + x^5/120");
    expect(ok("series 1/(1-x) to order 5").result.en).toBe("1 + x + x^2 + x^3 + x^4 + x^5");
    expect(ok("series sqrt(1+x) to order 4").result.en).toBe("1 + x/2 - x^2/8 + x^3/16 - 5*x^4/128");
    expect(ok("series sin(2x) to order 5").result.en).toBe("2*x -4*x^3/3 + 4*x^5/15");
    expect(ok("series e^(x^2) to order 6").result.en).toBe("1 + x^2 + x^4/2 + x^6/6");
  });

  it("default order 5 stated in assumptions, order capped at 20", () => {
    const def = ok("series e^x");
    expect(def.result.en).toBe("1 + x + x^2/2 + x^3/6 + x^4/24 + x^5/120");
    expect(def.pods?.some((p) => p.id === "assuming" && p.text?.en.includes("default"))).toBe(true);
    const capped = ok("series sin x to order 100");
    expect(capped.pods?.some((p) => p.id === "assuming" && p.text?.en.includes("capped at 20"))).toBe(true);
    expect(capped.result.en).toContain("-x^19/121645100408832000");
    expect(capped.result.en).not.toContain("x^21");
  });

  it("geometric, finite and convergence verdicts exact", () => {
    expect(ok("sum (1/3)^n from n=0 to infinity").result.en).toBe("3/2");
    expect(ok("sum (1/2)^n from n=2 to infinity").result.en).toBe("1/2");
    expect(ok("sum k^2 from k=1 to 10").result.en).toBe("385");
    expect(ok("does sum 1/n^4 converge").result.en).toBe("converges");
    expect(ok("does sum 1/n^2 converge").result.en).toBe("converges");
    expect(ok("ratio test sum n/2^n").result.en).toBe("converges");
    expect(ok("converge suma 1/n").result.en).toBe("diverges");
  });

  it("unsupported results are bilingual errors, never wrong answers", () => {
    const r = err("sum 1/n^3 to infinity");
    expect(r.code).toBe("unsupported");
    expect(r.error.en.length).toBeGreaterThan(0);
    expect(r.error.es.length).toBeGreaterThan(0);
    expect(r.hint?.en.length).toBeGreaterThan(0);
    expect(r.hint?.es.length).toBeGreaterThan(0);
    const s = err("series foo(x) to order 3");
    expect(s.code).toBe("unsupported");
    expect(s.error.es.length).toBeGreaterThan(0);
  });
});

describe("solveSeries convergence tests", () => {
  it("harmonic diverges", () => {
    const r = ok("does sum 1/n converge");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("diverges") || r.result.es.includes("diverge")).toBe(true);
  });

  it("p-series converges (p=2)", () => {
    const r = ok("does sum 1/n^2 converge");
    expect(r.domain).toBe("series");
    expect(r.result.en.includes("converges") || r.result.es.includes("converge")).toBe(true);
  });

  it("ratio test", () => {
    const r = ok("ratio test sum n/2^n");
    expect(r.domain).toBe("series");
  });

  it("root test", () => {
    const r = ok("root test");
    expect(r.domain).toBe("series");
  });
});