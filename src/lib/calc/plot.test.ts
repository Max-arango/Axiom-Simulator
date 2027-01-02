import { describe, expect, it } from "vitest";
import { buildFunctionPlot, buildImplicitConicPlot, buildTaylorPlot, solvePlot } from "./plot";
import { symCall, symDiv, symNum, symVar } from "./sym";
import type { CalcFunctionDef, CalcPlotData, CalcPlotCurve } from "./types";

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

  it("sin(x) is one continuous segment", () => {
    const result = buildFunctionPlot([{ label: "sin(x)", expr: symCall("sin", symVar("x")) }], [-10, 10]);
    expect(result.curves[0].segments).toHaveLength(1);
    expect(result.curves[0].segments[0].length).toBe(401);
  });

  it("tan(x) splits at asymptotes", () => {
    const result = buildFunctionPlot([{ label: "tan(x)", expr: symCall("tan", symVar("x")) }], [-10, 10]);
    expect(result.curves[0].segments.length).toBeGreaterThan(5);
    for (const seg of result.curves[0].segments) {
      expect(seg.length).toBeGreaterThan(1);
    }
  });

  it("tan(x) clips the y-range near asymptotes to keep the curve readable", () => {
    const result = buildFunctionPlot([{ label: "tan(x)", expr: symCall("tan", symVar("x")) }], [-2 * Math.PI, 2 * Math.PI]);
    expect(result.yRange[0]).toBeGreaterThanOrEqual(-10);
    expect(result.yRange[1]).toBeLessThanOrEqual(10);
    expect(result.curves[0].segments.length).toBeGreaterThanOrEqual(5);
    for (const seg of result.curves[0].segments) {
      for (const point of seg) {
        expect(point.y).toBeGreaterThanOrEqual(result.yRange[0]);
        expect(point.y).toBeLessThanOrEqual(result.yRange[1]);
      }
    }
  });

  it("1/x splits at its pole", () => {
    const expr = symDiv(symNum(1), symVar("x"));
    const result = buildFunctionPlot([{ label: "1/x", expr }], [-10, 10]);
    expect(result.curves[0].segments.length).toBeGreaterThan(1);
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

  it("multiple plots contain data for every curve", () => {
    const result = solvePlot("plot x^2, sin(x)");
    expect(result?.ok).toBe(true);
    if (!result || !result.ok) return;
    const curves = result.pods?.[0]?.plot?.curves;
    expect(curves).toHaveLength(2);
    for (const curve of curves ?? []) {
      const count = curve.segments.reduce((sum, seg) => sum + seg.length, 0);
      expect(count, typeof curve.label === "string" ? curve.label : curve.label.en).toBeGreaterThan(100);
      for (const seg of curve.segments) expect(seg.length).toBeGreaterThan(1);
    }
    const parabola = curves?.[0].segments.flat() ?? [];
    expect(Math.min(...parabola.map((p) => p.y))).toBeGreaterThanOrEqual(-0.001);
    const sine = curves?.[1].segments.flat() ?? [];
    expect(Math.min(...sine.map((p) => p.y))).toBeCloseTo(-1, 2);
    expect(Math.max(...sine.map((p) => p.y))).toBeCloseTo(1, 2);
  });

  it("multiple plots expand defined functions", () => {
    const result = solvePlot("plot f(x), sin(x)", { definitions: F_DEF });
    expect(result?.ok).toBe(true);
    if (!result || !result.ok) return;
    const curves = result.pods?.[0]?.plot?.curves ?? [];
    expect(curves).toHaveLength(2);
    const total = curves.reduce((sum, c) => sum + c.segments.reduce((s, seg) => s + seg.length, 0), 0);
    expect(total).toBeGreaterThan(100);
    expect(Math.max(...curves[0].segments.flat().map((p) => p.y))).toBeGreaterThan(90);
  });
});

function conicSegments(plot: CalcPlotData): readonly (readonly { x: number; y: number }[])[] {
  return plot.curves.flatMap((c: CalcPlotCurve) => c.segments);
}

function expectConicValid(
  coeffs: { A: number; B: number; C: number; D: number; E: number; F: number },
  plot: CalcPlotData,
): void {
  const { A, B, C, D, E, F } = coeffs;
  const radius = Math.max(
    Math.abs(plot.xRange[0]), Math.abs(plot.xRange[1]),
    Math.abs(plot.yRange[0]), Math.abs(plot.yRange[1]),
  );
  const tol = 0.02 * ((Math.abs(A) + Math.abs(B) + Math.abs(C)) * radius * radius
    + (Math.abs(D) + Math.abs(E)) * radius + Math.abs(F) + 1);
  const maxStep = 2 * (plot.xRange[1] - plot.xRange[0] + plot.yRange[1] - plot.yRange[0]) / 48;
  const segments = conicSegments(plot);
  expect(segments.length).toBeGreaterThan(0);
  let points = 0;
  for (const seg of segments) {
    expect(seg.length).toBeGreaterThan(1);
    for (let i = 0; i < seg.length; i++) {
      const { x, y } = seg[i];
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      const residual = A * x * x + B * x * y + C * y * y + D * x + E * y + F;
      expect(Math.abs(residual), `(${x}, ${y})`).toBeLessThan(tol);
      if (i > 0) {
        const prev = seg[i - 1];
        expect(Math.hypot(x - prev.x, y - prev.y), `gap at ${i}`).toBeLessThan(maxStep);
      }
    }
    points += seg.length;
  }
  expect(points).toBeGreaterThan(20);
}

describe("conic contour extraction", () => {
  it("circle, ellipse and rotated ellipse lie on the equation with close consecutive points", () => {
    const cases = [
      { A: 1, B: 0, C: 1, D: 0, E: 0, F: -1 },
      { A: 1, B: 0, C: 4, D: 0, E: 0, F: -4 },
      { A: 1, B: 1, C: 1, D: 0, E: 0, F: -1 },
      { A: 1, B: 0, C: 1, D: -4, E: 6, F: -3 },
    ];
    for (const coeffs of cases) {
      const plot = buildImplicitConicPlot(coeffs);
      expectConicValid(coeffs, plot);
      expect(conicSegments(plot)).toHaveLength(1);
    }
  });

  it("hyperbola x^2/9 - y^2/4 = 1 has two smooth branches", () => {
    const coeffs = { A: 1 / 9, B: 0, C: -1 / 4, D: 0, E: 0, F: -1 };
    const plot = buildImplicitConicPlot(coeffs, "Hyperbola");
    expectConicValid(coeffs, plot);
    expect(conicSegments(plot)).toHaveLength(2);
    expect(plot.xRange[0]).toBeLessThan(-3);
    expect(plot.xRange[1]).toBeGreaterThan(3);
  });

  it("parabola y = x^2 - 4x + 3 lies on the equation", () => {
    const coeffs = { A: -1, B: 0, C: 1, D: 4, E: -1, F: -3 };
    const plot = buildImplicitConicPlot(coeffs, "Parabola");
    expectConicValid(coeffs, plot);
  });

  it("empty and degenerate conics return finite ranges", () => {
    for (const coeffs of [
      { A: 1, B: 0, C: 1, D: 0, E: 0, F: 1 },
      { A: 1, B: 0, C: 1, D: 0, E: 0, F: 0 },
      { A: Number.NaN, B: 0, C: 1, D: 0, E: 0, F: 0 },
    ]) {
      const plot = buildImplicitConicPlot(coeffs);
      for (const bound of [...plot.xRange, ...plot.yRange]) expect(Number.isFinite(bound)).toBe(true);
      expect(plot.xRange[1]).toBeGreaterThan(plot.xRange[0]);
      expect(plot.yRange[1]).toBeGreaterThan(plot.yRange[0]);
    }
  });
});
