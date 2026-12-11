import { describe, expect, it } from "vitest";
import { heat2d } from "./heat2d.ts";
import { heat2dCrankNicolson } from "./crankNicolson.ts";
import { NumericalInstabilityError, InvalidInputError } from "../core/errors.ts";
import type { Grid1D } from "./types.ts";

const unit = (nx: number): Grid1D => ({ xMin: 0, xMax: 1, nx });

describe("Crank–Nicolson heat equation", () => {
  it("matches the one-point closed form (g = (1−r)/(1+r))", () => {
    const grid = unit(3);
    const dt = 0.05; // dx = 0.5, rx = ry = 0.2, r = 0.4
    const g = (1 - 0.4) / (1 + 0.4);
    const steps = 4;
    const r = heat2dCrankNicolson({
      gridX: grid,
      gridY: grid,
      alpha: 1,
      dt,
      steps,
      initial: () => 1,
      boundary: { left: 0, right: 0, bottom: 0, top: 0 },
    });
    expect(r.method).toBe("Crank-Nicolson");
    expect(r.stable).toBe(true);
    expect(r.stabilityNumber).toBeCloseTo(0.4, 12);
    expect(r.warnings).toEqual([]);
    expect(r.u[steps][1][1]).toBeCloseTo(g ** steps, 10);
    expect(r.u[steps][0][1]).toBe(0);
    expect(r.u[steps][2][2]).toBe(0);
  });

  it("holds a linear Dirichlet field that is exactly harmonic", () => {
    const grid = unit(7);
    const r = heat2dCrankNicolson({
      gridX: grid,
      gridY: grid,
      alpha: 0.3,
      dt: 0.02,
      steps: 6,
      initial: (x) => x,
      boundary: { left: 0, right: 1, bottom: (x) => x, top: (x) => x },
    });
    const last = r.u[r.u.length - 1];
    for (let i = 0; i < r.x.length; i++) {
      for (let j = 0; j < r.y.length; j++) {
        expect(last[i][j]).toBeCloseTo(r.x[i], 8);
      }
    }
  });

  it("agrees with FTCS on a small step, and the gap shrinks linearly with dt", () => {
    const grid = unit(11); // dx = 0.1, rx + ry = 200 · dt
    const mode = (x: number, y: number) => Math.sin(Math.PI * x) * Math.sin(Math.PI * y);
    const boundary = { left: 0, right: 0, bottom: 0, top: 0 };
    const gapAt = (dt: number, steps: number): number => {
      const shared = { gridX: grid, gridY: grid, alpha: 1, dt, steps, initial: mode, boundary };
      const ftcs = heat2d(shared);
      const cn = heat2dCrankNicolson(shared);
      expect(cn.warnings).toEqual([]);
      let err = 0;
      const a = ftcs.u[steps];
      const b = cn.u[steps];
      for (let i = 0; i < a.length; i++) {
        for (let j = 0; j < a[i].length; j++) err = Math.max(err, Math.abs(a[i][j] - b[i][j]));
      }
      return err;
    };
    // Same final time T = 0.02. FTCS is O(Δt) and Crank–Nicolson is O(Δt²),
    // so their difference on this smooth mode is the FTCS truncation and
    // shrinks in proportion to Δt.
    const coarse = gapAt(0.001, 20); // rx+ry = 0.2
    const fine = gapAt(0.00025, 80); // rx+ry = 0.05
    expect(coarse).toBeLessThan(5e-3);
    expect(fine).toBeLessThan(coarse / 3);
    expect(fine).toBeLessThan(1e-3);
  });

  it("stays bounded when rx+ry > 1/2, where FTCS refuses", () => {
    const grid = unit(11);
    const dt = 0.01; // rx+ry = 2
    const steps = 30;
    const problem = {
      gridX: grid,
      gridY: grid,
      alpha: 1,
      dt,
      steps,
      initial: (x: number, y: number) => Math.sin(Math.PI * x) * Math.sin(Math.PI * y),
      boundary: { left: 0, right: 0, bottom: 0, top: 0 },
    };
    expect(() => heat2d(problem)).toThrow(NumericalInstabilityError);
    const cn = heat2dCrankNicolson(problem);
    expect(cn.stabilityNumber).toBeCloseTo(2, 8);
    expect(cn.stable).toBe(true);
    expect(cn.warnings.some((w) => w.includes("FTCS is unstable"))).toBe(true);
    const last = cn.u[steps];
    let maxAbs = 0;
    for (const row of last) {
      for (const value of row) {
        expect(Number.isFinite(value)).toBe(true);
        maxAbs = Math.max(maxAbs, Math.abs(value));
      }
    }
    expect(maxAbs).toBeLessThan(0.2);
    expect(maxAbs).toBeGreaterThan(0);
  });

  it("rejects a non-positive diffusivity and a non-finite sample", () => {
    const grid = unit(5);
    const base = {
      gridX: grid,
      gridY: grid,
      alpha: 1,
      dt: 0.01,
      steps: 1,
      initial: () => 0,
      boundary: { left: 0, right: 0, bottom: 0, top: 0 },
    };
    expect(() => heat2dCrankNicolson({ ...base, alpha: 0 })).toThrow(InvalidInputError);
    expect(() => heat2dCrankNicolson({ ...base, initial: () => Number.NaN })).toThrow(InvalidInputError);
  });
});

describe("Crank–Nicolson monotonicity warning", () => {
  const params = (dt: number) => ({
    gridX: unit(11),
    gridY: unit(11),
    alpha: 1,
    dt,
    steps: 5,
    initial: (x: number, y: number) => (x === 0.5 && y === 0.5 ? 1 : 0),
    boundary: { left: 0, right: 0, bottom: 0, top: 0 },
  });

  it("warns when a large step makes the field leave its initial range", () => {
    const r = heat2dCrankNicolson(params(0.05)); // rx + ry = 10
    expect(r.stable).toBe(true);
    expect(r.warnings.some((w) => w.includes("not monotone"))).toBe(true);
  });

  it("stays silent when the field stays inside its initial range", () => {
    const r = heat2dCrankNicolson(params(0.0005));
    expect(r.warnings).toEqual([]);
  });
});
