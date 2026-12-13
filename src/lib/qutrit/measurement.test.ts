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
