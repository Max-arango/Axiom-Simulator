import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { fluxArrowScale, fluxStride, sampleHeatFlux } from "@/thermal/fluxOverlay.ts";

function linearField(nx: number, ny: number, slopeX: number, slopeY: number): { u: number[][]; x: number[]; y: number[] } {
  const x = Array.from({ length: nx }, (_, i) => i);
  const y = Array.from({ length: ny }, (_, j) => j);
  const u = x.map((xv) => y.map((yv) => slopeX * xv + slopeY * yv));
  return { u, x, y };
}

describe("sampleHeatFlux", () => {
  it("implements q = −k ∇T on a linear field and points from hot toward cold", () => {
    const { u, x, y } = linearField(5, 5, 3, -2);
    const samples = sampleHeatFlux(u, x, y, { conductivity: 2, stride: 1 });
    expect(samples.length).toBe(9);
    for (const sample of samples) {
      expect(sample.qx).toBeCloseTo(-6, 10);
      expect(sample.qy).toBeCloseTo(4, 10);
      expect(sample.magnitude).toBeCloseTo(Math.hypot(6, 4), 10);
    }
  });

  it("flips the arrow for the gradient overlay", () => {
    const { u, x, y } = linearField(4, 4, -1, 0);
    const flux = sampleHeatFlux(u, x, y, { kind: "flux" });
    const gradient = sampleHeatFlux(u, x, y, { kind: "gradient" });
    expect(flux[0].qx).toBeCloseTo(1, 10);
    expect(gradient[0].qx).toBeCloseTo(-1, 10);
  });

  it("skips the boundary and honors stride", () => {
    const { u, x, y } = linearField(7, 5, 1, 0);
    const samples = sampleHeatFlux(u, x, y, { stride: 2 });
    expect(samples.every((sample) => sample.i > 0 && sample.i < 6 && sample.j > 0 && sample.j < 4)).toBe(true);
    expect(samples.some((sample) => sample.i === 1)).toBe(true);
    expect(samples.some((sample) => sample.i === 2)).toBe(false);
  });

  it("rejects a bad conductivity, stride, or ragged field", () => {
    const { u, x, y } = linearField(4, 4, 1, 0);
    expect(() => sampleHeatFlux(u, x, y, { conductivity: 0 })).toThrow(InvalidInputError);
    expect(() => sampleHeatFlux(u, x, y, { stride: 0 })).toThrow(InvalidInputError);
    expect(() => sampleHeatFlux([u[0]], x, y)).toThrow(InvalidInputError);
  });
});

describe("fluxArrowScale", () => {
  it("fits the longest arrow to the target length", () => {
    const samples = [
      { i: 1, j: 1, x: 0, y: 0, qx: 3, qy: 4, magnitude: 5 },
      { i: 2, j: 1, x: 1, y: 0, qx: 0, qy: 0, magnitude: 0 },
    ];
    expect(fluxArrowScale(samples, 20)).toBeCloseTo(4, 10);
    expect(fluxArrowScale([{ ...samples[1] }], 20)).toBe(0);
    expect(() => fluxArrowScale(samples, 0)).toThrow(InvalidInputError);
  });

  it("picks a stride that keeps about fourteen arrows on a side", () => {
    expect(fluxStride(50)).toBe(3);
    expect(fluxStride(4)).toBe(1);
    expect(() => fluxStride(10, 1)).toThrow(InvalidInputError);
  });

  it("a strided pass returns exactly the matching samples of the full pass", () => {
    const x = [0, 1, 2, 3, 4, 5];
    const y = [0, 1, 3, 4, 6];
    const field = x.map((xv) => y.map((yv) => xv * xv - 2 * xv * yv + yv));
    const full = sampleHeatFlux(field, x, y);
    const strided = sampleHeatFlux(field, x, y, { stride: 2 });
    expect(strided.length).toBeGreaterThan(0);
    for (const sample of strided) {
      expect(full).toContainEqual(sample);
    }
  });
});
