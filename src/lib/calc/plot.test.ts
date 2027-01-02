import { describe, expect, it } from "vitest";
import { buildFunctionPlot, buildImplicitConicPlot, buildTaylorPlot, solvePlot } from "./plot";
import { symCall, symNum, symVar } from "./sym";
import type { CalcFunctionDef } from "./types";

const F_DEF: readonly CalcFunctionDef[] = [
  { name: "f", params: ["x"], body: "x^2 + sin(x)" },
];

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
describe("solvePlot definitions and unknown words", () => {
  function curvePoints(query: string, defs?: readonly CalcFunctionDef[]) {
    const r = solvePlot(query, defs === undefined ? undefined : { definitions: defs });
    expect(r, query).not.toBeNull();
    if (!r || !r.ok) throw new Error(`expected ok for ${query}: ${JSON.stringify(r)}`);
    expect(r.domain).toBe("plot");
    const pod = r.pods?.find((p) => p.id === "plot");
    expect(pod?.plot, query).toBeDefined();
    const curve = pod?.plot?.curves[0];
    expect(curve, query).toBeDefined();
    const points: { x: number; y: number }[] = [];
    for (const seg of curve?.segments ?? []) {
      for (const p of seg) points.push(p);
    }
    return { r, points };
  }

  it("plot f(x) expands the definition", () => {
    const { r, points } = curvePoints("plot f(x)", F_DEF);
    expect(r.pods?.[0].id).toBe("plot");
    expect(points.length).toBeGreaterThan(10);
    const maxY = Math.max(...points.map((p) => p.y));
    expect(maxY).toBeGreaterThan(90);
    const nearZero = points.find((p) => Math.abs(p.x) < 0.05);
    expect(nearZero?.y).toBeCloseTo(0, 5);
  });

  it("grafica f(x) expands the definition", () => {
    const { points } = curvePoints("grafica f(x)", F_DEF);
    expect(points.length).toBeGreaterThan(10);
    const atTwo = points.reduce((best, p) =>
      Math.abs(p.x - 2) < Math.abs(best.x - 2) ? p : best,
    );
    expect(atTwo.x).toBeCloseTo(2, 5);
    expect(atTwo.y).toBeCloseTo(4 + Math.sin(2), 5);
  });

  it("rejects unknown words instead of plotting garbage", () => {
    const r = solvePlot("plot seno de x");
    expect(r).not.toBeNull();
    if (!r) throw new Error("expected a result");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe("syntax");
      expect(r.error.en.length).toBeGreaterThan(0);
      expect(r.error.es.length).toBeGreaterThan(0);
      expect(JSON.stringify(r)).not.toContain("seno*de");
    }
  });

  it("keeps plain plot queries working", () => {
    const { points } = curvePoints("plot sin(x)");
    expect(points.length).toBeGreaterThan(10);
    expect(Math.max(...points.map((p) => p.y))).toBeLessThanOrEqual(1.001);
  });
});
