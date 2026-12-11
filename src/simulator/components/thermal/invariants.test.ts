import { describe, expect, it } from "vitest";
import { InvalidInputError, NumericalInstabilityError } from "@/simulator/mathlab/core/errors.ts";
import {
  FTCS_CFL_LIMIT,
  assertFtcsStable,
  assessBounds,
  assessEnergy,
  cellWeight,
  diffusionNumbers,
  fieldRange,
  integrateField,
  weightSum,
} from "@/thermal/invariants.ts";

describe("FTCS diffusion numbers", () => {
  it("matches rx = α dt / Δx² and allows the limit rx + ry = 1/2", () => {
    const dx = 0.05;
    const dt = 0.000625;
    const numbers = diffusionNumbers(1, dx, dx, dt);
    expect(numbers.rx).toBeCloseTo(0.25, 12);
    expect(numbers.ry).toBeCloseTo(0.25, 12);
    expect(numbers.sum).toBeCloseTo(0.5, 12);
    expect(numbers.limit).toBe(FTCS_CFL_LIMIT);
    expect(numbers.stable).toBe(true);
    expect(numbers.maxDt).toBeCloseTo(dt, 12);
    expect(() => assertFtcsStable(numbers)).not.toThrow();
  });

  it("refuses rx + ry > 1/2 and names the limit", () => {
    const numbers = diffusionNumbers(1, 0.05, 0.05, 0.001);
    expect(numbers.sum).toBeGreaterThan(0.5);
    expect(numbers.stable).toBe(false);
    expect(() => assertFtcsStable(numbers)).toThrow(NumericalInstabilityError);
    try {
      assertFtcsStable(numbers);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      expect(message).toMatch(/0\.5/);
      expect(message.toLowerCase()).toContain("rx+ry");
    }
  });

  it("rejects a non-positive spacing or diffusivity", () => {
    expect(() => diffusionNumbers(0, 0.1, 0.1, 0.01)).toThrow(InvalidInputError);
    expect(() => diffusionNumbers(1, -0.1, 0.1, 0.01)).toThrow(InvalidInputError);
    expect(() => diffusionNumbers(1, 0.1, 0.1, Number.NaN)).toThrow(InvalidInputError);
  });
});

describe("finite-volume weights", () => {
  it("gives corners 1/4, edges 1/2, and a weight sum of (nx-1)(ny-1)", () => {
    expect(cellWeight(0, 0, 5, 4)).toBe(0.25);
    expect(cellWeight(4, 2, 5, 4)).toBe(0.5);
    expect(cellWeight(2, 0, 5, 4)).toBe(0.5);
    expect(cellWeight(2, 1, 5, 4)).toBe(1);
    let sum = 0;
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 4; j++) sum += cellWeight(i, j, 5, 4);
    }
    expect(sum).toBe(weightSum(5, 4));
    expect(sum).toBe(4 * 3);
  });

  it("integrates a uniform field to the geometric area and rejects NaN", () => {
    const field = [
      [2, 2, 2],
      [2, 2, 2],
      [2, 2, 2],
    ];
    expect(integrateField(field, 0.5, 0.25)).toBeCloseTo(2 * (2 * 0.5) * (2 * 0.25), 12);
    field[1][1] = Number.NaN;
    expect(() => integrateField(field, 0.5, 0.25)).toThrow(InvalidInputError);
  });

  it("reports the range only for a fully finite field", () => {
    expect(fieldRange([[1, -2], [0.5, 4]])).toEqual({ min: -2, max: 4 });
    expect(() => fieldRange([[1], [Number.POSITIVE_INFINITY]])).toThrow(InvalidInputError);
  });
});

describe("bound and energy reports", () => {
  it("holds inside the tolerance and reports the excess outside it", () => {
    const held = assessBounds(0, 1, 0, 1, 1e-9);
    expect(held.held).toBe(true);
    expect(held.excess).toBe(0);
    const slipped = assessBounds(-1e-12, 1, 0, 1, 1e-9);
    expect(slipped.held).toBe(true);
    const broken = assessBounds(-0.1, 1.2, 0, 1, 1e-9);
    expect(broken.held).toBe(false);
    // The residual is measured past the tolerance band, so the high side is 0.2 - 1e-9.
    expect(broken.excess).toBeCloseTo(0.2 - 1e-9, 9);
  });

  it("does not claim energy conservation when the check does not apply", () => {
    const report = assessEnergy(false, 1, 2, 1, 1e-8);
    expect(report.applicable).toBe(false);
    expect(report.held).toBe(false);
    expect(Number.isNaN(report.absoluteError)).toBe(true);
    const conserved = assessEnergy(true, 1, 1.000000001, 1, 1e-8);
    expect(conserved.held).toBe(true);
    const drifted = assessEnergy(true, 1, 1.2, 1, 1e-8);
    expect(drifted.held).toBe(false);
    expect(drifted.absoluteError).toBeCloseTo(0.2, 12);
  });
});
