import { describe, it, expect } from "vitest";
import { simulateNoisyCircuit, sampleFromDensity } from "./noisy-circuit.ts";
import { QutritCircuit } from "./circuit.ts";

describe("noisy-circuit.ts", () => {
  const bellCircuit: QutritCircuit = {
    id: "bell",
    name: "Bell",
    numQutrits: 2,
    initial: 0,
    steps: [
      { kind: "single", gate: "H3", target: 0 },
      { kind: "two", gate: "CSUM", control: 0, target: 1 },
    ],
  };

  it("simulates with noise=none same as ideal", () => {
    const res = simulateNoisyCircuit(bellCircuit, { channel: "none", p: 0 });
    expect(res.finalFidelity).toBeCloseTo(1);
    expect(res.finalPurity).toBeCloseTo(1);
  });

  it("purity decreases with noise", () => {
    const res = simulateNoisyCircuit(bellCircuit, { channel: "depolarizing", p: 0.1 });
    expect(res.finalPurity).toBeLessThan(1);
    expect(res.finalFidelity).toBeLessThan(1);
  });

  it("samples from density", () => {
    const res = simulateNoisyCircuit(bellCircuit, { channel: "none", p: 0 });
    const sample = sampleFromDensity(res.finalRho, 1000, 42);
    expect(sample.counts).toHaveLength(9);
    const total = sample.counts.reduce((a, b) => a + b, 0);
    expect(total).toBe(1000);
    // For Bell state, only 0, 4, 8 are populated
    expect(sample.counts[0]).toBeGreaterThan(0);
    expect(sample.counts[4]).toBeGreaterThan(0);
    expect(sample.counts[8]).toBeGreaterThan(0);
    expect(sample.counts[1]).toBe(0);
  });
});
