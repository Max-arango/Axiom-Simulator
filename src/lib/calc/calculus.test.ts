import { describe, expect, it } from "vitest";
import { solveCalculus } from "./calculus";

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
    expect(r.result.en.includes("2") || r.result.en.includes("2.0")).toBe(true);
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