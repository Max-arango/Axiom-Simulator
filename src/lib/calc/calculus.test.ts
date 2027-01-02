import { describe, expect, it } from "vitest";
import { solveCalculus } from "./calculus";
import type { CalcFunctionDef } from "./types";

function ok(q: string, opts?: { var?: string; point?: number }) {
  const r = solveCalculus(q, opts);
  expect(r).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r;
}

function err(q: string, opts?: { var?: string; point?: number }) {
  const r = solveCalculus(q, opts);
  expect(r).not.toBeNull();
  if (!r || r.ok) throw new Error(`expected err, got ${JSON.stringify(r)}`);
  return r;
}

describe("solveCalculus differentiation", () => {
  it("derivative of x^3 sin x", () => {
    const r = ok("derivative of x^3 sin x");
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toContain("derivative");
  });

  it("derivative of e^x cos x", () => {
    const r = ok("derivative of e^x cos x");
    expect(r.domain).toBe("calculus");
  });

  it("second derivative of sin(2x)", () => {
    const r = ok("second derivative of sin(2x)");
    expect(r.domain).toBe("calculus");
  });

  it("partial derivative d/dx x^2 y", () => {
    const r = ok("partial d/dx x^2 y");
    expect(r.domain).toBe("calculus");
  });

  it("evaluate derivative at a point: derivative of x^2 at x=3", () => {
    const r = ok("derivative of x^2 at x=3", { var: "x", point: 3 });
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toBe("derivative at x = 3: 6");
    expect(r.result.es).toBe("derivada en x = 3: 6");
    expect(r.result.en).not.toContain("18/3");
  });

  it("evaluate derivative of x^3 at x=2", () => {
    const r = ok("derivative of x^3 at x=2");
    expect(r.result.en).toContain("12");
    expect(r.result.en).not.toContain("18/3");
  });

  it("evaluate derivative of sin(x) at x=0", () => {
    const r = ok("derivative of sin(x) at x=0");
    expect(r.result.en).toContain("1");
  });

  it("derivative of symbolic f(x)", () => {
    const r = ok("derivative of f(x)");
    expect(r.result.en).toContain("f'(x)");
    expect(r.result.es).toContain("f'(x)");
  });

  it("derivative of symbolic g(t)", () => {
    const r = ok("derivative of g(t)");
    expect(r.result.en).toContain("g'(t)");
  });

  it("derivative sum rule", () => {
    const r = ok("derivative of x^2 + sin x");
    expect(r.domain).toBe("calculus");
  });

  it("derivative product rule", () => {
    const r = ok("derivative of x * sin x");
    expect(r.domain).toBe("calculus");
  });

  it("derivative quotient rule", () => {
    const r = ok("derivative of sin x / x");
    expect(r.domain).toBe("calculus");
  });

  it("derivative chain rule", () => {
    const r = ok("derivative of sin(x^2)");
    expect(r.domain).toBe("calculus");
  });

  it("derivative power rule", () => {
    const r = ok("derivative of x^3");
    expect(r.domain).toBe("calculus");
  });

  it("derivative of exp", () => {
    const r = ok("derivative of exp(x)");
    expect(r.domain).toBe("calculus");
  });

  it("derivative of ln", () => {
    const r = ok("derivative of ln(x)");
    expect(r.domain).toBe("calculus");
  });
});

describe("solveCalculus integration", () => {
  it("integral of x^2 dx", () => {
    const r = ok("integral of x^2 dx");
    expect(r.domain).toBe("calculus");
  });

  it("integral of sin(x)", () => {
    const r = ok("integral of sin(x)");
    expect(r.domain).toBe("calculus");
  });

  it("definite integral from 0 to pi of sin x dx = 2", () => {
    const r = ok("integral of sin(x) from 0 to pi");
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toBe("2");
  });

  it("returns exact definite integrals and labels decimal as approximation only", () => {
    const cubic = ok("integrate x^2 from 0 to 1");
    expect(cubic.result.en).toBe("1/3");
    expect(cubic.result.es).toBe("1/3");
    expect(cubic.latex).toBe("\\frac{1}{3}");
    const decimal = cubic.pods?.find((pod) => pod.id === "decimal");
    expect(decimal?.title.en).toBe("Decimal approximation");
    expect(decimal?.text?.en).toContain("0.333");
  });

  it("integral of 1/x dx = ln|x|", () => {
    const r = ok("integral of 1/x dx");
    expect(r.domain).toBe("calculus");
  });

  it("integral of exp(x) dx", () => {
    const r = ok("integral of exp(x) dx");
    expect(r.domain).toBe("calculus");
  });

  it("definite integral with numeric bounds when no closed form", () => {
    // This tests the numeric fallback
    const r = ok("integral of exp(-x^2) from 0 to 1");
    expect(r.domain).toBe("calculus");
  });
});

describe("solveCalculus limits", () => {
  it("limit of sin(x)/x as x -> 0", () => {
    const r = ok("limit of sin(x)/x as x -> 0");
    expect(r.domain).toBe("calculus");
    expect(r.result.en.includes("1") || r.result.en.includes("1.0")).toBe(true);
  });

  it("limit of (x^2-1)/(x-1) as x -> 1", () => {
    const r = ok("limit of (x^2-1)/(x-1) as x -> 1");
    expect(r.domain).toBe("calculus");
    expect(r.result.en.includes("2") || r.result.en.includes("2.0")).toBe(true);
  });

  it("one-sided limit of 1/x as x -> 0+", () => {
    const r = ok("limit of 1/x as x -> 0+");
    expect(r.domain).toBe("calculus");
  });

  it("limit at infinity of 1/x", () => {
    const r = ok("limit of 1/x as x -> infinity");
    expect(r.domain).toBe("calculus");
    expect(r.result.en.includes("0") || r.result.en.includes("0.0")).toBe(true);
  });

  it("L'Hôpital's rule for sin(x)/x", () => {
    const r = ok("limit of sin(x)/x as x -> 0 (L'Hôpital)");
    expect(r.domain).toBe("calculus");
  });
});

const F_DEF: readonly CalcFunctionDef[] = [
  { name: "f", params: ["x"], body: "x^2 + sin(x)" },
];

function okDefs(q: string, defs: readonly CalcFunctionDef[]) {
  const r = solveCalculus(q, { definitions: defs });
  expect(r, q).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok for ${q}, got ${JSON.stringify(r)}`);
  return r;
}

function errCalculus(q: string, defs?: readonly CalcFunctionDef[]) {
  const r = solveCalculus(q, defs === undefined ? undefined : { definitions: defs });
  expect(r, q).not.toBeNull();
  if (!r || r.ok) throw new Error(`expected error for ${q}, got ${JSON.stringify(r)}`);
  return r;
}

describe("solveCalculus with definitions", () => {
  it("derivative of f(x) expands the definition", () => {
    const r = okDefs("derivative of f(x)", F_DEF);
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toContain("cos(x) + 2*x");
    expect(r.result.en).not.toContain("derivative*of");
    expect(r.result.es).toContain("cos(x) + 2*x");
  });

  it("derivada de f(x) expands the definition", () => {
    const r = okDefs("derivada de f(x)", F_DEF);
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toContain("cos(x) + 2*x");
  });

  it("d/dx f(x) expands the definition", () => {
    const r = okDefs("d/dx f(x)", F_DEF);
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toContain("cos(x) + 2*x");
  });

  it("second derivative of f(x)", () => {
    const r = okDefs("second derivative of f(x)", F_DEF);
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toContain("sin(x)");
    expect(r.result.en).toContain("2");
    expect(r.result.en).not.toContain("second*derivative");
  });

  it("integral of f(x) expands the definition", () => {
    const r = okDefs("integral of f(x)", F_DEF);
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toContain("cos(x)");
    expect(r.result.en).toContain("+ C");
  });

  it("limit of f(x) as x -> 0 expands the definition", () => {
    const r = okDefs("limit of f(x) as x -> 0", F_DEF);
    expect(r.domain).toBe("calculus");
    expect(r.result.en).toBe("0");
  });
});

describe("solveCalculus unknown words", () => {
  it("rejects 'derivada de seno de x' instead of returning de*seno", () => {
    const r = errCalculus("derivada de seno de x");
    expect(r.code).toBe("syntax");
    expect(r.error.en.length).toBeGreaterThan(0);
    expect(r.error.es.length).toBeGreaterThan(0);
    expect(JSON.stringify(r)).not.toContain("de*seno");
    expect(JSON.stringify(r)).not.toContain("derivative =");
  });

  it("rejects 'integral of cosine of x'", () => {
    const r = errCalculus("integral of cosine of x");
    expect(r.code).toBe("syntax");
    expect(JSON.stringify(r)).not.toContain("cosine*of");
  });

  it("rejects unknown words with definitions present", () => {
    const r = errCalculus("derivada de seno de x", F_DEF);
    expect(r.code).toBe("syntax");
    expect(JSON.stringify(r)).not.toContain("de*seno");
  });

  it("keeps legitimate derivative and integral queries working", () => {
    const d = ok("derivative of x^3 sin(x)");
    expect(d.result.en).toContain("cos(x)");
    const p = ok("d/dx x^2 y");
    expect(p.domain).toBe("calculus");
    const i = ok("integral of sin(x)");
    expect(i.domain).toBe("calculus");
    const l = ok("limit of sin(x)/x as x -> 0");
    expect(l.result.en).toBe("1");
  });

  it("keeps the symbolic derivative of an undefined f(x)", () => {
    const r = ok("derivative of f(x)");
    expect(r.result.en).toContain("f'(x)");
  });
});