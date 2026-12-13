import { describe, it, expect } from "vitest";
import { measure, sampleShots } from "./measurement";
import { mulberry32 } from "./circuit";
import { basisState } from "./state";
import { c } from "./complex";

describe("measurement", () => {
  it("collapses to basis state", () => {
    const state = [c(1/Math.sqrt(2)), c(1/Math.sqrt(2)), c(0)];
    const rng = mulberry32(42);
    const result = measure(state, rng);
    expect([0, 1]).toContain(result.outcome);
    expect(result.collapsed).toEqual(basisState(result.outcome, 1));
  });

  it("is deterministic per seed", () => {
    const state = [c(1/Math.sqrt(3)), c(1/Math.sqrt(3)), c(1/Math.sqrt(3))];
    const r1 = measure(state, mulberry32(123));
    const r2 = measure(state, mulberry32(123));
    expect(r1.outcome).toBe(r2.outcome);
  });

  it("sampleShots matches distribution", () => {
    const state = [c(1/Math.sqrt(2)), c(1/Math.sqrt(2)), c(0)];
    const counts = sampleShots(state, 10000, 42);
    expect(counts[0]).toBeGreaterThan(4500);
    expect(counts[1]).toBeGreaterThan(4500);
    expect(counts[2]).toBe(0);
  });

  it("handles zero norm gracefully", () => {
    const state = [c(0), c(0), c(0)];
    const counts = sampleShots(state, 100, 42);
    expect(counts).toEqual([0, 0, 0]);
  });
});

describe("measurement register handling", () => {
  it("normalises unnormalised states before sampling", () => {
    const state = [c(2), c(2), c(0)];
    const result = measure(state, mulberry32(5));
    expect(result.probabilities[0]).toBeCloseTo(0.5, 12);
    expect(result.probabilities[1]).toBeCloseTo(0.5, 12);
  });

  it("measures two-qutrit states over all nine basis states", () => {
    const amp = c(1 / Math.sqrt(3));
    const state = [amp, c(0), c(0), c(0), amp, c(0), c(0), c(0), amp];
    const counts = sampleShots(state, 9000, 11);
    expect(counts).toHaveLength(9);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(9000);
    expect(counts[0]).toBeGreaterThan(2500);
    expect(counts[4]).toBeGreaterThan(2500);
    expect(counts[8]).toBeGreaterThan(2500);
    const result = measure(state, mulberry32(11));
    expect([0, 4, 8]).toContain(result.outcome);
    expect(result.collapsed).toHaveLength(9);
  });

  it("is deterministic per seed", () => {
    const state = [c(1 / Math.sqrt(3)), c(1 / Math.sqrt(3)), c(1 / Math.sqrt(3))];
    expect(sampleShots(state, 500, 9)).toEqual(sampleShots(state, 500, 9));
  });

  it("returns a zero collapsed vector for a zero-norm state", () => {
    const result = measure([c(0), c(0), c(0)], mulberry32(1));
    expect(result.collapsed.every((a) => a.re === 0 && a.im === 0)).toBe(true);
  });
});
