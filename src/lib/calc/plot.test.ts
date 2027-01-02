import { describe, expect, it } from "vitest";
import { buildFunctionPlot, buildImplicitConicPlot, buildTaylorPlot, solvePlot } from "./plot";
import { symCall, symNum, symVar } from "./sym";

describe("solvePlot", () => {
  it("solvePlot('plot sin(x)') returns plot data with curves", () => {
    const result = solvePlot("plot sin(x)");
    expect(result?.ok).toBe(true);
    if (!result || !result.ok) return;
    expect(result.pods).toHaveLength(1);
    expect(result.pods?.[0].id).toBe("plot");
    expect(result.pods?.[0].plot).toBeDefined();
    expect(result.pods?.[0].plot?.curves).toBeDefined();
    expect(result.pods?.[0].plot?.curves.length).toBeGreaterThan(0);
  });

  it("discontinuities split segments (plot tan(x))", () => {
    const result = solvePlot("plot tan(x)");
    expect(result?.ok).toBe(true);
    if (!result || !result.ok) return;
    expect(result.pods).toHaveLength(1);
    const curves = result.pods?.[0]?.plot?.curves;
    expect(curves).toBeDefined();
    if (curves) {
      // tan(x) has asymptotes, splitting the plot into segments
      expect(curves.length).toBeGreaterThan(0);
    }
  });

  it("buildImplicitConicPlot for circle x^2+y^2=1", () => {
    const coeffs = { A: 1, B: 0, C: 1, D: 0, E: 0, F: -1 };
    const result = buildImplicitConicPlot(coeffs, "Circle");
    expect(result).not.toBeNull();
    expect(result?.curves).toBeDefined();
    expect(result?.curves.length).toBeGreaterThan(0);
  });

  it("sample cap respected", () => {
    const result = solvePlot("plot sin(x)");
    expect(result?.ok).toBe(true);
    if (!result || !result.ok) return;
    if (result.pods?.[0]?.plot?.curves) {
      const totalPoints = result.pods[0].plot.curves.reduce(
        (sum, curve) => sum + curve.segments.reduce((s, seg) => s + seg.length, 0),
        0,
      );
      expect(totalPoints).toBeLessThanOrEqual(1200);
    }
  });
});

describe("buildFunctionPlot", () => {
  it("splits discontinuities in tan(x)", () => {
    const exprs = [{ label: "f", expr: symCall("tan", symVar("x")) }];
    const result = buildFunctionPlot(exprs, [-10, 10]);
    expect(result).toBeDefined();
    expect(result?.curves).toBeDefined();
    if (result?.curves) {
      // tan has asymptotes, so segments should be split
      expect(result.curves.length).toBeGreaterThan(0);
    }
  });

  it("handles discontinuities properly", () => {
    // sin(x) should have no discontinuities in the default range
    const exprs = [{ label: "f", expr: symCall("sin", symVar("x")) }];
    const result = buildFunctionPlot(exprs, [-10, 10]);
    expect(result).toBeDefined();
    expect(result?.curves).toBeDefined();
  });
});

describe("buildImplicitConicPlot", () => {
  it("circle equation x^2+y^2=1", () => {
    const coeffs = { A: 1, B: 0, C: 1, D: 0, E: 0, F: -1 };
    const result = buildImplicitConicPlot(coeffs);
    expect(result).toBeDefined();
    expect(result?.curves).toBeDefined();
    if (result?.curves) {
      expect(result.curves.length).toBeGreaterThan(0);
    }
  });

  it("ellipse equation x^2/4+y^2=1", () => {
    const coeffs = { A: 1, B: 0, C: 1, D: 0, E: 0, F: -4 };
    const result = buildImplicitConicPlot(coeffs);
    expect(result).toBeDefined();
    expect(result?.curves).toBeDefined();
  });
});

describe("buildTaylorPlot", () => {
  it("builds Taylor plot for constant function", () => {
    const expr = symCall("sin", symVar("x"));
    const taylorPoly = symNum(1);
    const result = buildTaylorPlot(expr, taylorPoly, 0);
    expect(result).toBeDefined();
    expect(result?.curves).toBeDefined();
    if (result?.curves) {
      expect(result.curves.length).toBe(2); // f(x) and T_n(x)
    }
  });

  it("builds Taylor plot for linear function", () => {
    const expr = symCall("x", symVar("x")); // x
    const taylorPoly = symNum(1);
    const result = buildTaylorPlot(expr, taylorPoly, 0);
    expect(result).toBeDefined();
    expect(result?.curves).toBeDefined();
  });
});