import { describe, it, expect } from "vitest";
import { runNoiseSweep, fnv1a32, canonicalDigest } from "./research.ts";
import { QutritCircuit } from "./circuit.ts";

describe("research.ts", () => {
  const dummyCircuit: QutritCircuit = {
    id: "test",
    name: "test",
    numQutrits: 1,
    initial: 0,
    steps: [{ kind: "single", gate: "X3", target: 0 }],
  };

  it("computes fnv1a32 correctly", () => {
    expect(fnv1a32("")).toBe("811c9dc5");
    expect(fnv1a32("a")).toBe("e40c292c");
    expect(fnv1a32("foobar")).toBe("bf9cf968");
    expect(fnv1a32("hello")).toBe("4f9f2cab");
  });

  it("runs a sweep and is deterministic", () => {
    const params = {
      circuit: dummyCircuit,
      channel: "depolarizing" as const,
      pMin: 0,
      pMax: 1,
      points: 5,
      shots: 100,
      seed: 42,
    };
    const res1 = runNoiseSweep(params);
    const res2 = runNoiseSweep(params);
    expect(res1.digest).toBe(res2.digest);
    expect(res1.points).toHaveLength(5);
    expect(res1.points[0].p).toBe(0);
    expect(res1.points[4].p).toBe(1);
  });

  it("digest changes when params change", () => {
    const params = {
      circuit: dummyCircuit,
      channel: "depolarizing" as const,
      pMin: 0,
      pMax: 1,
      points: 5,
      shots: 100,
      seed: 42,
    };
    const res1 = runNoiseSweep(params);
    const res2 = runNoiseSweep({ ...params, seed: 43 });
    expect(res1.digest).not.toBe(res2.digest);
  });

  it("canonicalDigest handles rounding", () => {
    const p1 = { p: 0.1234567890123, fidelity: 0.9876543210987, purity: 0.999999999999, counts: [100, 0, 0] };
    const p2 = { p: 0.1234567890, fidelity: 0.9876543211, purity: 1.0, counts: [100, 0, 0] };
    const d1 = canonicalDigest([p1]);
    const d2 = canonicalDigest([p2]);
    expect(d1).toBe(d2);
  });
});
