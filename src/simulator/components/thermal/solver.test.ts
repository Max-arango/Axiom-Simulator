import { describe, expect, it } from "vitest";
import { heat2d } from "@/simulator/mathlab/pde/heat2d.ts";
import { InvalidInputError, NumericalInstabilityError, ResourceLimitError } from "@/simulator/mathlab/core/errors.ts";
import type { Grid1D } from "@/simulator/mathlab/pde/types.ts";
import { integrateField } from "@/thermal/invariants.ts";
import { adiabaticBox, dirichletBox, solveThermal } from "@/thermal/solver.ts";

const unitSquare: Grid1D = { xMin: 0, xMax: 1, nx: 21 };
const sinMode = (x: number, y: number) => Math.sin(Math.PI * x) * Math.sin(Math.PI * y);
const exact = (x: number, y: number, t: number) =>
  Math.exp(-2 * Math.PI * Math.PI * t) * Math.sin(Math.PI * x) * Math.sin(Math.PI * y);

function maxDiff(a: number[][], b: number[][]): number {
  let err = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a[i].length; j++) {
      const delta = Math.abs(a[i][j] - b[i][j]);
      if (delta > err) err = delta;
    }
  }
  return err;
}

describe("solveThermal Dirichlet FTCS", () => {
  it("matches the analytical mode and heat2d on the same grid", () => {
    const dt = 0.0005;
    const steps = 200;
    const shared = {
      gridX: unitSquare,
      gridY: unitSquare,
      alpha: 1,
      dt,
      steps,
      initial: sinMode,
      boundary: { bottom: 0, top: 0, left: 0, right: 0 },
    };
    const thermal = solveThermal({ ...shared, boundary: dirichletBox(0) });
    const classic = heat2d(shared);
    expect(thermal.stabilityNumber).toBeCloseTo(0.4, 12);
    expect(thermal.invariants.cfl.sum).toBeCloseTo(0.4, 12);
    expect(thermal.invariants.cfl.limit).toBe(0.5);
    expect(thermal.invariants.finite).toBe(true);
    expect(thermal.stable).toBe(true);
    expect(thermal.method).toBe("FTCS");
    const finalTime = thermal.t[thermal.t.length - 1];
    expect(finalTime).toBeCloseTo(0.1, 12);
    let analytical = 0;
    const last = thermal.u[thermal.u.length - 1];
    for (let i = 0; i < thermal.x.length; i++) {
      for (let j = 0; j < thermal.y.length; j++) {
        const delta = Math.abs(last[i][j] - exact(thermal.x[i], thermal.y[j], finalTime));
        if (delta > analytical) analytical = delta;
      }
    }
    expect(analytical).toBeLessThan(1.5e-3);
    expect(maxDiff(last, classic.u[classic.u.length - 1])).toBeLessThan(1e-12);
    expect(thermal.invariants.maximumPrinciple.held).toBe(true);
    expect(thermal.invariants.energy.applicable).toBe(false);
    for (const slice of thermal.u) {
      for (const row of slice) {
        for (const value of row) expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it("reproduces the uniform-field edge step T = 0.8 at rx = 0.2", () => {
    const grid: Grid1D = { xMin: -5, xMax: 5, nx: 50 };
    const alpha = 0.5;
    const dx = 10 / 49;
    const maxDt = 0.5 / (alpha * (2 / (dx * dx)));
    const result = solveThermal({
      gridX: grid,
      gridY: grid,
      alpha,
      dt: maxDt * 0.8,
      steps: 1,
      initial: () => 1,
      boundary: dirichletBox(0),
    });
    expect(result.rx).toBeCloseTo(0.2, 10);
    expect(result.u[1][48][20]).toBeCloseTo(0.8, 10);
    expect(result.u[1][49][20]).toBe(0);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
    expect(result.invariants.maximumPrinciple.observedMax).toBeLessThanOrEqual(1 + 1e-9);
    expect(result.invariants.maximumPrinciple.observedMin).toBeGreaterThanOrEqual(-1e-9);
  });

  it("accepts rx + ry = 1/2 and refuses a larger step", () => {
    const onLimit = solveThermal({
      gridX: unitSquare,
      gridY: unitSquare,
      alpha: 1,
      dt: 0.000625,
      steps: 2,
      initial: sinMode,
      boundary: dirichletBox(0),
    });
    expect(onLimit.stabilityNumber).toBeCloseTo(0.5, 12);
    expect(onLimit.invariants.maximumPrinciple.held).toBe(true);
    expect(() =>
      solveThermal({
        gridX: unitSquare,
        gridY: unitSquare,
        alpha: 1,
        dt: 0.001,
        steps: 2,
        initial: sinMode,
        boundary: dirichletBox(0),
      }),
    ).toThrow(NumericalInstabilityError);
  });

  it("rejects a non-finite initial value, a bad step count, and a non-positive diffusivity", () => {
    expect(() =>
      solveThermal({
        gridX: unitSquare,
        gridY: unitSquare,
        alpha: 1,
        dt: 0.0005,
        steps: 1,
        initial: () => Number.NaN,
        boundary: dirichletBox(0),
      }),
    ).toThrow(InvalidInputError);
    expect(() =>
      solveThermal({
        gridX: unitSquare,
        gridY: unitSquare,
        alpha: 0,
        dt: 0.0005,
        steps: 1,
        initial: sinMode,
        boundary: dirichletBox(0),
      }),
    ).toThrow(InvalidInputError);
    expect(() =>
      solveThermal({
        gridX: unitSquare,
        gridY: unitSquare,
        alpha: 1,
        dt: 0.0005,
        steps: 1.5,
        initial: sinMode,
        boundary: dirichletBox(0),
      }),
    ).toThrow(InvalidInputError);
  });
});

describe("solveThermal adiabatic energy and sources", () => {
  it("matches a hand-expanded reflected stencil on a 3×3 grid", () => {
    const table = [
      [1, 4, 2],
      [2, 5, 1],
      [3, 6, 0],
    ];
    const result = solveThermal({
      gridX: { xMin: 0, xMax: 1, nx: 3 },
      gridY: { xMin: 0, xMax: 1, nx: 3 },
      alpha: 1,
      dt: 0.05,
      steps: 1,
      initial: (x, y) => table[Math.round(x / 0.5)][Math.round(y / 0.5)],
      boundary: adiabaticBox(),
    });
    expect(result.rx).toBeCloseTo(0.2, 12);
    expect(result.u[1][1][1]).toBeCloseTo(3.6, 12);
    expect(result.u[1][0][1]).toBeCloseTo(3.4, 12);
    expect(result.u[1][0][0]).toBeCloseTo(2.6, 12);
    expect(result.invariants.energy.applicable).toBe(true);
    expect(result.invariants.energy.held).toBe(true);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
    const initial = fieldEnergy(result.u[0], result.x, result.y);
    const finalEnergy = fieldEnergy(result.u[1], result.x, result.y);
    expect(Math.abs(finalEnergy - initial)).toBeLessThan(1e-12);
  });

  it("holds a uniform adiabatic field fixed and conserves its energy", () => {
    const result = solveThermal({
      gridX: { xMin: 0, xMax: 1, nx: 7 },
      gridY: { xMin: -2, xMax: 2, nx: 9 },
      alpha: 0.3,
      dt: 0.01,
      steps: 15,
      initial: () => 3,
      boundary: adiabaticBox(),
    });
    for (const row of result.u[result.u.length - 1]) {
      for (const value of row) expect(value).toBeCloseTo(3, 12);
    }
    expect(result.invariants.energy.held).toBe(true);
    expect(result.invariants.energy.absoluteError).toBeLessThan(1e-9);
    expect(result.invariants.maximumPrinciple.observedMin).toBeCloseTo(3, 12);
    expect(result.invariants.maximumPrinciple.observedMax).toBeCloseTo(3, 12);
  });

  it("conserves energy of a non-uniform adiabatic field and does not enlarge its range", () => {
    const result = solveThermal({
      gridX: { xMin: 0, xMax: 1, nx: 15 },
      gridY: { xMin: 0, xMax: 1, nx: 13 },
      alpha: 0.2,
      dt: 0.002,
      steps: 25,
      initial: (x, y) => 2 + Math.sin(2 * Math.PI * x) * Math.cos(Math.PI * y),
      boundary: adiabaticBox(),
    });
    const initialRangeMin = Math.min(...result.u[0].flat());
    const initialRangeMax = Math.max(...result.u[0].flat());
    const last = result.u[result.u.length - 1];
    for (const row of last) {
      for (const value of row) {
        expect(value).toBeGreaterThanOrEqual(initialRangeMin - 1e-8);
        expect(value).toBeLessThanOrEqual(initialRangeMax + 1e-8);
        expect(Number.isFinite(value)).toBe(true);
      }
    }
    expect(result.invariants.energy.applicable).toBe(true);
    expect(result.invariants.energy.held).toBe(true);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
    const areaEnergy = integrateField(last, result.x[1] - result.x[0], result.y[1] - result.y[0]);
    expect(Math.abs(areaEnergy - result.invariants.energy.final)).toBeLessThan(1e-12);
  });

  it("raises a uniform field by s·t and the energy by s·area·t", () => {
    const rate = 2;
    const dt = 0.01;
    const steps = 4;
    const grid: Grid1D = { xMin: 0, xMax: 1, nx: 5 };
    const result = solveThermal({
      gridX: grid,
      gridY: grid,
      alpha: 0.1,
      dt,
      steps,
      initial: () => 3,
      boundary: adiabaticBox(),
      source: () => rate,
    });
    const expected = 3 + rate * dt * steps;
    for (const row of result.u[result.u.length - 1]) {
      for (const value of row) expect(value).toBeCloseTo(expected, 12);
    }
    const dx = result.x[1] - result.x[0];
    const area = (result.x.length - 1) * dx * (result.y.length - 1) * dx;
    expect(result.invariants.energy.expectedFinal).toBeCloseTo(3 * area + rate * area * dt * steps, 10);
    expect(result.invariants.energy.held).toBe(true);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
    expect(result.invariants.maximumPrinciple.observedMax).toBeGreaterThan(3);
  });

  it("cools a uniform field under a sink without claiming a frozen maximum", () => {
    const result = solveThermal({
      gridX: { xMin: 0, xMax: 1, nx: 5 },
      gridY: { xMin: 0, xMax: 1, nx: 5 },
      alpha: 0.1,
      dt: 0.01,
      steps: 5,
      initial: () => 1,
      boundary: adiabaticBox(),
      source: () => -0.5,
    });
    const last = result.u[result.u.length - 1][2][2];
    expect(last).toBeCloseTo(1 - 0.5 * 0.05, 12);
    expect(last).toBeLessThan(1);
    expect(result.invariants.energy.held).toBe(true);
    expect(result.invariants.energy.final).toBeLessThan(result.invariants.energy.initial);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
  });

  it("keeps the maximum principle on a mixed Dirichlet/adiabatic box and does not claim energy conservation", () => {
    const result = solveThermal({
      gridX: { xMin: 0, xMax: 1, nx: 11 },
      gridY: { xMin: 0, xMax: 1, nx: 11 },
      alpha: 0.25,
      dt: 0.004,
      steps: 10,
      initial: (x, y) => Math.sin(Math.PI * x) * (1 + y),
      boundary: {
        left: { kind: "dirichlet", value: 0 },
        right: { kind: "adiabatic" },
        bottom: { kind: "adiabatic" },
        top: { kind: "adiabatic" },
      },
    });
    expect(result.u[result.u.length - 1][0].every((value) => value === 0)).toBe(true);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
    expect(result.invariants.energy.applicable).toBe(false);
    for (const row of result.u[result.u.length - 1]) {
      for (const value of row) expect(Number.isFinite(value)).toBe(true);
    }
  });

  it("rejects a non-finite source sample", () => {
    expect(() =>
      solveThermal({
        gridX: { xMin: 0, xMax: 1, nx: 5 },
        gridY: { xMin: 0, xMax: 1, nx: 5 },
        alpha: 0.1,
        dt: 0.01,
        steps: 1,
        initial: () => 1,
        boundary: adiabaticBox(),
        source: () => Number.POSITIVE_INFINITY,
      }),
    ).toThrow(InvalidInputError);
  });

  it("refuses a grid that exceeds the cell budget", () => {
    expect(() =>
      solveThermal({
        gridX: { xMin: 0, xMax: 1, nx: 400 },
        gridY: { xMin: 0, xMax: 1, nx: 400 },
        alpha: 1e-6,
        dt: 1e-6,
        steps: 40,
        initial: () => 1,
        boundary: dirichletBox(0),
      }),
    ).toThrow(ResourceLimitError);
  });
});

function fieldEnergy(u: number[][], x: number[], y: number[]): number {
  return integrateField(u, x[1] - x[0], y[1] - y[0]);
}

describe("solveThermal range and sampling", () => {
  it("reports the range over every frame, boundaries included", () => {
    const result = solveThermal({
      gridX: unitSquare,
      gridY: unitSquare,
      alpha: 1,
      dt: 0.0005,
      steps: 20,
      initial: (x, y) => 2 * sinMode(x, y),
      boundary: dirichletBox(-1),
    });
    const flat = result.u.flat(2);
    expect(result.globalMin).toBe(Math.min(...flat));
    expect(result.globalMax).toBe(Math.max(...flat));
    expect(result.globalMin).toBe(-1);
  });

  it("samples a Dirichlet function once per boundary node, not once per step", () => {
    let calls = 0;
    const grid: Grid1D = { xMin: 0, xMax: 1, nx: 5 };
    solveThermal({
      gridX: grid,
      gridY: grid,
      alpha: 1,
      dt: 0.001,
      steps: 30,
      initial: () => 0,
      boundary: dirichletBox(() => {
        calls += 1;
        return 1;
      }),
    });
    // 16 boundary nodes sampled once while building the fixed mask.
    expect(calls).toBe(16);
  });
});
