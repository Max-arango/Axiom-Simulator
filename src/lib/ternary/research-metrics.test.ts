import { describe, expect, it } from "vitest";
import type { Circuit, CircuitNode } from "./circuit";
import type {
  SequentialCircuit,
  SequentialSignalValue,
  SequentialTraceEntry,
} from "./sequential";
import { SEQUENTIAL_PRESETS, createSequentialRunner } from "./sequential";
import type { System, Trit } from "./trit";
import {
  CIRCUIT_BENCHMARK_IDS,
  compareWithBinaryBaseline,
  computeCircuitMetrics,
  computeConversionCost,
  computeSwitchingActivity,
} from "./research-metrics.ts";
import type {
  BinaryBaselineComparison,
  CircuitBenchmarkId,
  CircuitMetrics,
} from "./research-metrics.ts";

const SYSTEMS: readonly System[] = ["balanced", "unbalanced"];

type PresetId = "mod3-counter" | "shift-register-3" | "memory-demo";

function presetCircuit(id: PresetId, system: System): SequentialCircuit {
  const preset = SEQUENTIAL_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`missing preset ${id}`);
  return preset.build(system);
}

function emptyCircuit(system: System): Circuit {
  return { nodes: [], edges: [], inputs: {}, system };
}

function traceEntry(
  cycle: number,
  signals: Record<string, SequentialSignalValue>,
): SequentialTraceEntry {
  return { cycle, signals, registers: {}, memory: {}, changes: [] };
}

function measuredCircuit(
  comparison: BinaryBaselineComparison,
  side: "ternary" | "binary",
): CircuitMetrics {
  const metrics = comparison[side].circuit;
  if (!metrics) throw new Error(`missing ${side} circuit metrics`);
  return metrics;
}

describe("computeCircuitMetrics", () => {
  it("returns exact zeroes for an empty circuit", () => {
    expect(computeCircuitMetrics(emptyCircuit("balanced"))).toEqual({
      gateCount: 0,
      inputCount: 0,
      outputCount: 0,
      wireCount: 0,
      depth: 0,
      maxFanOut: 0,
      avgFanOut: 0,
      gateBreakdown: {},
      stateElementCount: 0,
    });
  });

  it("measures a linear NOT -> NOT chain exactly", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "n1", kind: "gate", gate: "NOT" },
        { id: "n2", kind: "gate", gate: "NOT" },
        { id: "out", kind: "output" },
      ],
      edges: [
        { from: "A", to: "n1", port: 0 },
        { from: "n1", to: "n2", port: 0 },
        { from: "n2", to: "out", port: 0 },
      ],
      inputs: { A: 0 },
      system: "balanced",
    };

    expect(computeCircuitMetrics(circuit)).toEqual({
      gateCount: 2,
      inputCount: 1,
      outputCount: 1,
      wireCount: 3,
      depth: 3,
      maxFanOut: 1,
      avgFanOut: 3 / 4,
      gateBreakdown: { NOT: 2 },
      stateElementCount: 0,
    });
  });

  it("measures a reconvergent diamond and its fan-out", () => {
    const nodes: CircuitNode[] = [
      { id: "A", kind: "input" },
      { id: "B", kind: "input" },
      { id: "g1", kind: "gate", gate: "AND" },
      { id: "g2", kind: "gate", gate: "OR" },
      { id: "g3", kind: "gate", gate: "XOR" },
      { id: "out", kind: "output" },
    ];
    const circuit: Circuit = {
      nodes,
      edges: [
        { from: "A", to: "g1", port: 0 },
        { from: "B", to: "g1", port: 1 },
        { from: "A", to: "g2", port: 0 },
        { from: "B", to: "g2", port: 1 },
        { from: "g1", to: "g3", port: 0 },
        { from: "g2", to: "g3", port: 1 },
        { from: "g3", to: "out", port: 0 },
      ],
      inputs: { A: 0, B: 0 },
      system: "balanced",
    };

    expect(computeCircuitMetrics(circuit)).toEqual({
      gateCount: 3,
      inputCount: 2,
      outputCount: 1,
      wireCount: 7,
      depth: 3,
      maxFanOut: 2,
      avgFanOut: 7 / 6,
      gateBreakdown: { AND: 1, OR: 1, XOR: 1 },
      stateElementCount: 0,
    });
  });

  it("treats a sequential state boundary as a depth-0 source", () => {
    const metrics = computeCircuitMetrics(
      presetCircuit("mod3-counter", "balanced"),
    );

    expect(metrics).toEqual({
      gateCount: 1,
      inputCount: 1,
      outputCount: 1,
      wireCount: 4,
      depth: 1,
      maxFanOut: 2,
      avgFanOut: 1,
      gateBreakdown: { SUM: 1 },
      stateElementCount: 1,
    });
  });

  it("counts TRIT_REG state elements in a shift register", () => {
    const metrics = computeCircuitMetrics(
      presetCircuit("shift-register-3", "unbalanced"),
    );

    expect(metrics.gateCount).toBe(0);
    expect(metrics.inputCount).toBe(1);
    expect(metrics.outputCount).toBe(3);
    expect(metrics.wireCount).toBe(6);
    expect(metrics.depth).toBe(1);
    expect(metrics.maxFanOut).toBe(2);
    expect(metrics.avgFanOut).toBeCloseTo(6 / 7, 12);
    expect(metrics.gateBreakdown).toEqual({});
    expect(metrics.stateElementCount).toBe(3);
  });

  it("counts TRIT_MEM as a state element", () => {
    const metrics = computeCircuitMetrics(
      presetCircuit("memory-demo", "balanced"),
    );

    expect(metrics.gateCount).toBe(0);
    expect(metrics.inputCount).toBe(6);
    expect(metrics.outputCount).toBe(0);
    expect(metrics.wireCount).toBe(6);
    expect(metrics.depth).toBe(0);
    expect(metrics.maxFanOut).toBe(1);
    expect(metrics.stateElementCount).toBe(1);
  });

  it("rejects a combinational cycle because depth is undefined", () => {
    const cyclic: Circuit = {
      nodes: [
        { id: "a", kind: "gate", gate: "NOT" },
        { id: "b", kind: "gate", gate: "NOT" },
      ],
      edges: [
        { from: "a", to: "b", port: 0 },
        { from: "b", to: "a", port: 0 },
      ],
      inputs: {},
      system: "balanced",
    };

    expect(() => computeCircuitMetrics(cyclic)).toThrow(RangeError);
  });
});

describe("computeSwitchingActivity", () => {
  it("returns zeroes for empty and single-snapshot sequences", () => {
    expect(computeSwitchingActivity([])).toEqual({
      totalTransitions: 0,
      transitionsPerCycle: 0,
      peakCycleTransitions: 0,
      activeNodeRatio: 0,
    });
    expect(computeSwitchingActivity([[0, 0, 0]])).toEqual({
      totalTransitions: 0,
      transitionsPerCycle: 0,
      peakCycleTransitions: 0,
      activeNodeRatio: 0,
    });
  });

  it("counts exactly one flip per changed vector slot", () => {
    const vectors: readonly (readonly Trit[])[] = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 2, 0],
    ];

    expect(computeSwitchingActivity(vectors)).toEqual({
      totalTransitions: 2,
      transitionsPerCycle: 1,
      peakCycleTransitions: 1,
      activeNodeRatio: 2 / 3,
    });
  });

  it("reports peak activity across adjacent snapshots", () => {
    const vectors: readonly (readonly Trit[])[] = [
      [0, 0, 0],
      [1, 1, 0],
      [1, 1, 0],
    ];

    expect(computeSwitchingActivity(vectors)).toEqual({
      totalTransitions: 2,
      transitionsPerCycle: 1,
      peakCycleTransitions: 2,
      activeNodeRatio: 2 / 3,
    });
  });

  it("flattens vector-valued sequential signals per trit slot", () => {
    const entries = [
      traceEntry(1, { a: 0, word: [0, 0] }),
      traceEntry(2, { a: 1, word: [0, 1] }),
      traceEntry(3, { a: 1, word: [1, 1] }),
    ];

    expect(computeSwitchingActivity(entries)).toEqual({
      totalTransitions: 3,
      transitionsPerCycle: 1.5,
      peakCycleTransitions: 2,
      activeNodeRatio: 1,
    });
  });

  it("matches the exact mod-3 counter trace in both systems", () => {
    for (const system of SYSTEMS) {
      const runner = createSequentialRunner(
        presetCircuit("mod3-counter", system),
      );
      const trace = runner.run(4);

      expect(computeSwitchingActivity(trace.entries)).toEqual({
        totalTransitions: 9,
        transitionsPerCycle: 3,
        peakCycleTransitions: 3,
        activeNodeRatio: 3 / 4,
      });
    }
  });
});

describe("computeConversionCost", () => {
  it("matches known small-width values", () => {
    const one = computeConversionCost(1, "balanced");
    expect(one.bitsRequired).toBe(2);
    expect(one.stateSpaceTernary).toBe(3);
    expect(one.stateSpaceBinary).toBe(4);
    expect(one.wastedBinaryStates).toBe(1);
    expect(one.radixEconomyTernary).toBe(3);
    expect(one.radixEconomyBinary).toBe(4);

    const two = computeConversionCost(2, "unbalanced");
    expect(two.bitsRequired).toBe(4);
    expect(two.stateSpaceTernary).toBe(9);
    expect(two.stateSpaceBinary).toBe(16);
    expect(two.wastedBinaryStates).toBe(7);
    expect(two.radixEconomyTernary).toBe(6);
    expect(two.radixEconomyBinary).toBe(8);

    const six = computeConversionCost(6, "balanced");
    expect(six.bitsRequired).toBe(10);
    expect(six.stateSpaceTernary).toBe(729);
    expect(six.stateSpaceBinary).toBe(1024);
    expect(six.wastedBinaryStates).toBe(295);
    expect(six.radixEconomyTernary).toBe(18);
    expect(six.radixEconomyBinary).toBe(20);
    expect(six.informationDensityBitsPerTrit).toBeCloseTo(Math.log2(3), 12);
  });

  it("holds the 2^bits >= 3^n and exact radix invariants for many widths", () => {
    for (let n = 0; n <= 33; n++) {
      for (const mode of SYSTEMS) {
        const cost = computeConversionCost(n, mode);
        expect(cost.mode).toBe(mode);
        expect(cost.wordWidth).toBe(n);
        expect(cost.bitsRequired).toBe(Math.ceil(n * Math.log2(3)));
        expect(cost.stateSpaceTernary).toBe(3 ** n);
        expect(cost.stateSpaceBinary).toBe(2 ** cost.bitsRequired);
        expect(cost.stateSpaceBinary).toBeGreaterThanOrEqual(
          cost.stateSpaceTernary,
        );
        expect(cost.wastedBinaryStates).toBe(
          cost.stateSpaceBinary - cost.stateSpaceTernary,
        );
        expect(cost.radixEconomyTernary).toBe(3 * n);
        expect(cost.radixEconomyBinary).toBe(2 * cost.bitsRequired);
        expect(cost.conversionOperations).toBe(n);
        expect(cost.balancedConversionOperations).toBe(n);
        expect(cost.unbalancedConversionOperations).toBe(n);
      }
    }
  });

  it("rejects invalid widths and systems", () => {
    expect(() => computeConversionCost(-1, "balanced")).toThrow(RangeError);
    expect(() => computeConversionCost(1.5, "balanced")).toThrow(RangeError);
    expect(() => computeConversionCost(34, "balanced")).toThrow(RangeError);
    expect(() =>
      computeConversionCost(1, "invalid" as System),
    ).toThrow(RangeError);
  });
});

describe("compareWithBinaryBaseline", () => {
  it("covers the matched balanced integer range with a signed baseline", () => {
    const comparison = compareWithBinaryBaseline(6, { system: "balanced" });

    expect(comparison.kind).toBe("word-width");
    expect(comparison.system).toBe("balanced");
    expect(comparison.ternaryWordWidth).toBe(6);
    expect(comparison.binaryWordWidth).toBe(10);
    expect(comparison.conversion).toEqual(
      computeConversionCost(6, "balanced"),
    );
    expect(comparison.ternary.stateSpace).toBe(729);
    expect(comparison.binary.stateSpace).toBe(1024);
    expect(comparison.ternary.conversion).toEqual(
      computeConversionCost(6, "balanced"),
    );
    expect(comparison.binary.conversion).toBeNull();
    expect(comparison.ternary.circuit).toBeNull();
    expect(comparison.binary.circuit).toBeNull();
    expect(comparison.matchedIntegerRange).toEqual({
      ternaryMin: -364,
      ternaryMax: 364,
      ternaryStates: 729,
      binaryMin: -512,
      binaryMax: 511,
      binaryStates: 1024,
      binaryCoversTernaryRange: true,
      wastedBinaryStates: 295,
    });
  });

  it("covers the matched unbalanced integer range with an unsigned baseline", () => {
    const comparison = compareWithBinaryBaseline(6, { system: "unbalanced" });

    expect(comparison.matchedIntegerRange).toEqual({
      ternaryMin: 0,
      ternaryMax: 728,
      ternaryStates: 729,
      binaryMin: 0,
      binaryMax: 1023,
      binaryStates: 1024,
      binaryCoversTernaryRange: true,
      wastedBinaryStates: 295,
    });
  });

  it("compares half-adder and full-adder gate structures", () => {
    const half = compareWithBinaryBaseline("half-adder");
    const halfTernary = measuredCircuit(half, "ternary");
    const halfBinary = measuredCircuit(half, "binary");
    expect(halfTernary.gateCount).toBe(2);
    expect(halfTernary.gateBreakdown).toEqual({ CARRY: 1, SUM: 1 });
    expect(halfBinary.gateCount).toBe(2);
    expect(halfBinary.gateBreakdown).toEqual({ AND: 1, XOR: 1 });

    const full = compareWithBinaryBaseline("full-adder");
    const fullTernary = measuredCircuit(full, "ternary");
    const fullBinary = measuredCircuit(full, "binary");
    expect(fullTernary.gateCount).toBe(5);
    expect(fullTernary.gateBreakdown).toEqual({ CARRY: 2, SUM: 3 });
    expect(fullTernary.depth).toBe(4);
    expect(fullTernary.inputCount).toBe(3);
    expect(fullTernary.outputCount).toBe(2);
    expect(fullBinary.gateCount).toBe(5);
    expect(fullBinary.gateBreakdown).toEqual({ AND: 2, OR: 1, XOR: 2 });
    expect(fullBinary.depth).toBe(4);
  });

  it("compares a configurable n-trit adder stage by stage", () => {
    const comparison = compareWithBinaryBaseline("n-trit-adder", {
      width: 4,
      system: "unbalanced",
    });
    const ternary = measuredCircuit(comparison, "ternary");
    const binary = measuredCircuit(comparison, "binary");

    expect(comparison.ternaryWordWidth).toBe(4);
    expect(ternary.gateCount).toBe(20);
    expect(ternary.gateBreakdown).toEqual({ CARRY: 8, SUM: 12 });
    expect(ternary.inputCount).toBe(9);
    expect(ternary.outputCount).toBe(5);
    expect(ternary.wireCount).toBe(45);
    expect(ternary.depth).toBe(10);

    expect(binary.gateCount).toBe(20);
    expect(binary.gateBreakdown).toEqual({ AND: 8, OR: 4, XOR: 8 });
    expect(binary.inputCount).toBe(9);
    expect(binary.outputCount).toBe(5);
    expect(binary.wireCount).toBe(45);
    expect(binary.depth).toBe(10);
  });

  it("compares the mod-3 counter with its matched binary model", () => {
    const comparison = compareWithBinaryBaseline("mod-3-counter", {
      system: "balanced",
    });
    const ternary = measuredCircuit(comparison, "ternary");
    const binary = measuredCircuit(comparison, "binary");

    expect(ternary.gateCount).toBe(1);
    expect(ternary.stateElementCount).toBe(1);
    expect(ternary.gateBreakdown).toEqual({ SUM: 1 });
    expect(binary.gateCount).toBe(2);
    expect(binary.stateElementCount).toBe(2);
    expect(binary.gateBreakdown).toEqual({ NOT: 1, XOR: 1 });
    expect(binary.depth).toBe(1);
  });

  it("compares a configurable shift register", () => {
    const comparison = compareWithBinaryBaseline("shift-register", {
      width: 3,
      system: "balanced",
    });
    const ternary = measuredCircuit(comparison, "ternary");
    const binary = measuredCircuit(comparison, "binary");

    expect(ternary.gateCount).toBe(0);
    expect(ternary.stateElementCount).toBe(3);
    expect(ternary.inputCount).toBe(1);
    expect(ternary.outputCount).toBe(3);
    expect(ternary.wireCount).toBe(6);
    expect(binary.gateCount).toBe(0);
    expect(binary.stateElementCount).toBe(3);
    expect(binary.inputCount).toBe(1);
    expect(binary.outputCount).toBe(3);
    expect(binary.wireCount).toBe(6);
  });

  it("is deterministic and declares explicit assumptions for every mode", () => {
    for (const system of SYSTEMS) {
      const wordA = compareWithBinaryBaseline(6, { system });
      const wordB = compareWithBinaryBaseline(6, { system });
      expect(wordA).toEqual(wordB);
      expect(wordA.assumptions.length).toBeGreaterThan(0);
      expect(
        wordA.assumptions.every(
          (line) => typeof line === "string" && line.length > 0,
        ),
      ).toBe(true);
      expect(typeof wordA.methodologyNote).toBe("string");
      expect(wordA.methodologyNote.length).toBeGreaterThan(0);

      for (const benchmark of CIRCUIT_BENCHMARK_IDS) {
        const first = compareWithBinaryBaseline(benchmark, { system });
        const second = compareWithBinaryBaseline(benchmark, { system });
        expect(first).toEqual(second);
        expect(first.assumptions.length).toBeGreaterThan(0);
        expect(
          first.assumptions.every(
            (line) => typeof line === "string" && line.length > 0,
          ),
        ).toBe(true);
        expect(typeof first.methodologyNote).toBe("string");
        expect(first.methodologyNote.length).toBeGreaterThan(0);
      }
    }
  });

  it("rejects unknown benchmarks and invalid widths", () => {
    expect(() =>
      compareWithBinaryBaseline("unknown" as CircuitBenchmarkId),
    ).toThrow(RangeError);
    expect(() => compareWithBinaryBaseline(-1)).toThrow(RangeError);
    expect(() => compareWithBinaryBaseline(1.5)).toThrow(RangeError);
    expect(() =>
      compareWithBinaryBaseline("n-trit-adder", { width: 0 }),
    ).toThrow(RangeError);
    expect(() =>
      compareWithBinaryBaseline("shift-register", { width: 1.5 }),
    ).toThrow(RangeError);
  });
});
