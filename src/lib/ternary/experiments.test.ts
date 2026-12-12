import { describe, expect, it } from "vitest";
import {
  ENGINE_VERSION,
  EXPERIMENT_SCHEMA_VERSION,
  RESEARCH_EXPERIMENT_PRESETS,
  canonicalJson,
  createSeededRng,
  deserializeExperimentResult,
  fnv1aHex,
  runExperiment,
  runParameterSweep,
  serializeExperimentResult,
  validateExperimentConfig,
  verifyReproducibility,
  type ArithmeticSweepConfig,
  type ExperimentConfig,
  type ExperimentResult,
  type GateDistributionConfig,
  type RadixSweepConfig,
  type SequentialBenchmarkConfig,
} from "./experiments.ts";
import type { System } from "./trit.ts";

const SYSTEMS: readonly System[] = ["balanced", "unbalanced"];

function isDeepFrozen(value: unknown): boolean {
  if (value === null || typeof value !== "object") return true;
  if (!Object.isFrozen(value)) return false;
  const record = value as Record<string, unknown>;
  return Object.keys(record).every((key) => isDeepFrozen(record[key]));
}

function parseJsonObject(json: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(json);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("expected a JSON object");
  }
  return parsed as Record<string, unknown>;
}

function arithmeticConfig(seed: number, system: System = "balanced"): ArithmeticSweepConfig {
  return {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "arith-test",
    name: "Arithmetic Test",
    kind: "arithmetic-sweep",
    system,
    seed,
    parameters: { widths: [4, 6], sampleCount: 5 },
  };
}

function radixConfig(system: System = "balanced"): RadixSweepConfig {
  return {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "radix-test",
    name: "Radix Test",
    kind: "radix-sweep",
    system,
    seed: 7,
    parameters: { widths: [1, 2, 3, 4, 5, 6, 7, 8] },
  };
}

function sequentialConfig(system: System = "balanced"): SequentialBenchmarkConfig {
  return {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "seq-test",
    name: "Sequential Test",
    kind: "sequential-benchmark",
    system,
    seed: 11,
    parameters: { presetId: "mod3-counter", cycles: 6 },
  };
}

function gateConfig(system: System = "balanced"): GateDistributionConfig {
  return {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "gate-test",
    name: "Gate Test",
    kind: "gate-distribution",
    system,
    seed: 13,
    parameters: {
      gates: ["NOT", "AND", "OR", "SUM", "CARRY", "COMPARE"],
      sampleCount: 40,
    },
  };
}

function withSystem(config: ExperimentConfig, system: System): ExperimentConfig {
  return {
    ...config,
    id: `${config.id}-${system}`,
    system,
  } as ExperimentConfig;
}

describe("experiments constants and helpers", () => {
  it("exposes the schema and engine versions", () => {
    expect(EXPERIMENT_SCHEMA_VERSION).toBe(1);
    expect(ENGINE_VERSION).toBe("axiom-ternary-engine/p3.0");
  });

  it("canonicalizes objects with sorted keys and preserves array order", () => {
    expect(canonicalJson({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
    expect(canonicalJson({ z: [{ b: 1, a: 2 }], a: true })).toBe(
      '{"a":true,"z":[{"a":2,"b":1}]}',
    );
    expect(canonicalJson([3, 1, 2])).toBe("[3,1,2]");
  });

  it("computes deterministic FNV-1a hex digests", () => {
    expect(fnv1aHex("")).toBe("811c9dc5");
    expect(fnv1aHex("hello")).toBe(fnv1aHex("hello"));
    expect(fnv1aHex("hello")).not.toBe(fnv1aHex("world"));
    expect(fnv1aHex("hello")).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("seeded PRNG", () => {
  it("is deterministic for the same seed and diverges for another seed", () => {
    const a = createSeededRng(123);
    const b = createSeededRng(123);
    const c = createSeededRng(124);
    const left = Array.from({ length: 20 }, () => a.nextUint32());
    const right = Array.from({ length: 20 }, () => b.nextUint32());
    const other = Array.from({ length: 20 }, () => c.nextUint32());
    expect(left).toEqual(right);
    expect(left).not.toEqual(other);
  });

  it("keeps floats and integers within range", () => {
    const rng = createSeededRng(42);
    for (let i = 0; i < 200; i++) {
      const float = rng.nextFloat();
      expect(float).toBeGreaterThanOrEqual(0);
      expect(float).toBeLessThan(1);
      const integer = rng.nextInt(-3, 7);
      expect(Number.isInteger(integer)).toBe(true);
      expect(integer).toBeGreaterThanOrEqual(-3);
      expect(integer).toBeLessThanOrEqual(7);
    }
  });

  it("produces only legal trits per system", () => {
    for (const system of SYSTEMS) {
      const rng = createSeededRng(99);
      const allowed = system === "balanced" ? [-1, 0, 1] : [0, 1, 2];
      for (let i = 0; i < 200; i++) {
        expect(allowed).toContain(rng.nextTrit(system));
      }
    }
  });

  it("rejects invalid seeds and bounds", () => {
    expect(() => createSeededRng(-1)).toThrow(/unsigned 32-bit/);
    expect(() => createSeededRng(1.5)).toThrow(/unsigned 32-bit/);
    expect(() => createSeededRng(2 ** 32)).toThrow(/unsigned 32-bit/);
    const rng = createSeededRng(1);
    expect(() => rng.nextInt(5, 1)).toThrow();
    expect(() => rng.nextInt(0.5, 2)).toThrow();
  });
});

describe("config validation", () => {
  it("accepts valid configs and rejects malformed ones", () => {
    expect(validateExperimentConfig(arithmeticConfig(1)).kind).toBe(
      "arithmetic-sweep",
    );
    expect(() =>
      validateExperimentConfig({ ...arithmeticConfig(1), seed: -1 }),
    ).toThrow(/unsigned 32-bit/);
    expect(() =>
      validateExperimentConfig({ ...arithmeticConfig(1), seed: 1.5 }),
    ).toThrow(/unsigned 32-bit/);
    expect(() =>
      validateExperimentConfig({ ...arithmeticConfig(1), seed: 2 ** 32 }),
    ).toThrow(/unsigned 32-bit/);
    expect(() =>
      validateExperimentConfig({ ...arithmeticConfig(1), kind: "bogus" }),
    ).toThrow(/unknown experiment kind/);
    expect(() =>
      validateExperimentConfig({ ...arithmeticConfig(1), system: "ternary" }),
    ).toThrow(/invalid experiment system/);
    expect(() =>
      validateExperimentConfig({ ...arithmeticConfig(1), schemaVersion: 2 }),
    ).toThrow(/unsupported experiment schemaVersion/);
  });

  it("rejects bad widths, counts, presets and gates", () => {
    expect(() =>
      validateExperimentConfig({
        ...radixConfig(),
        parameters: { widths: [] },
      }),
    ).toThrow(/non-empty array of widths/);
    expect(() =>
      validateExperimentConfig({
        ...radixConfig(),
        parameters: { widths: [0] },
      }),
    ).toThrow(/integer in \[1\.\.33\]/);
    expect(() =>
      validateExperimentConfig({
        ...radixConfig(),
        parameters: { widths: [34] },
      }),
    ).toThrow(/integer in \[1\.\.33\]/);
    expect(() =>
      validateExperimentConfig({
        ...arithmeticConfig(1),
        parameters: { widths: [4], sampleCount: 0 },
      }),
    ).toThrow(/integer in \[1\.\.100000\]/);
    expect(() =>
      validateExperimentConfig({
        ...sequentialConfig(),
        parameters: { presetId: "not-a-preset", cycles: 3 },
      }),
    ).toThrow(/known sequential preset/);
    expect(() =>
      validateExperimentConfig({
        ...gateConfig(),
        parameters: { gates: ["NOPE"], sampleCount: 3 },
      }),
    ).toThrow(/known gate name/);
  });
});

describe("runExperiment reproducibility", () => {
  it("is bit-for-bit reproducible for the same config and seed", () => {
    const config = arithmeticConfig(2024);
    const first = runExperiment(config);
    const second = runExperiment(config);
    expect(second.rows).toEqual(first.rows);
    expect(second.summary).toEqual(first.summary);
    expect(second.digest).toBe(first.digest);
    expect(serializeExperimentResult(second)).toBe(
      serializeExperimentResult(first),
    );
  });

  it("changes sampled vectors when the seed changes", () => {
    const first = runExperiment(arithmeticConfig(1));
    const second = runExperiment(arithmeticConfig(2));
    expect(canonicalJson(first.rows)).not.toBe(canonicalJson(second.rows));
    expect(first.digest).not.toBe(second.digest);
  });

  it("returns deeply frozen results", () => {
    const result = runExperiment(arithmeticConfig(55));
    expect(isDeepFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.rows[0])).toBe(true);
  });
});

describe("experiment kinds", () => {
  it("computes radix economy and value ranges for both systems", () => {
    const balanced = runExperiment(radixConfig("balanced"));
    const balancedRow = balanced.rows.find(
      (row) => row.kind === "radix-sweep" && row.width === 6,
    );
    if (!balancedRow || balancedRow.kind !== "radix-sweep") {
      throw new Error("missing balanced width-6 radix row");
    }
    expect(balancedRow.states).toBe(3 ** 6);
    expect(balancedRow.equivalentBits).toBe(
      Math.ceil(6 * Math.log2(3)),
    );
    expect(balancedRow.ternaryCost).toBe(18);
    expect(balancedRow.binaryCost).toBe(balancedRow.equivalentBits * 2);
    expect(balancedRow.minValue).toBe(-364);
    expect(balancedRow.maxValue).toBe(364);
    if (balanced.summary.kind !== "radix-sweep") {
      throw new Error("unexpected summary kind");
    }
    expect(balanced.summary.maxWidth).toBe(8);
    expect(balanced.summary.maxStates).toBe(3 ** 8);

    const unbalanced = runExperiment(radixConfig("unbalanced"));
    const unbalancedRow = unbalanced.rows.find(
      (row) => row.kind === "radix-sweep" && row.width === 6,
    );
    if (!unbalancedRow || unbalancedRow.kind !== "radix-sweep") {
      throw new Error("missing unbalanced width-6 radix row");
    }
    expect(unbalancedRow.minValue).toBe(0);
    expect(unbalancedRow.maxValue).toBe(728);
  });

  it("verifies arithmetic against the integer reference with zero mismatches", () => {
    for (const system of SYSTEMS) {
      const result = runExperiment(arithmeticConfig(321, system));
      expect(result.rows.length).toBe(10);
      for (const row of result.rows) {
        if (row.kind !== "arithmetic-sweep") {
          throw new Error("unexpected arithmetic row kind");
        }
        expect(row.addMismatch).toBe(0);
        expect(row.subMismatch).toBe(0);
        expect(row.mulMismatch).toBe(0);
      }
      if (result.summary.kind !== "arithmetic-sweep") {
        throw new Error("unexpected summary kind");
      }
      expect(result.summary.totalMismatches).toBe(0);
      expect(result.summary.totalSamples).toBe(10);
    }
  });

  it("measures sequential activity and final state digest", () => {
    const result = runExperiment(sequentialConfig("balanced"));
    expect(result.rows.length).toBe(6);
    if (result.summary.kind !== "sequential-benchmark") {
      throw new Error("unexpected summary kind");
    }
    expect(result.summary.cycles).toBe(6);
    expect(result.summary.totalTransitions).toBeGreaterThan(0);
    expect(result.summary.finalStateDigest).toMatch(/^[0-9a-f]{8}$/);
    const last = result.rows[result.rows.length - 1];
    if (!last || last.kind !== "sequential-benchmark") {
      throw new Error("missing final sequential row");
    }
    expect(last.cumulativeTransitions).toBe(result.summary.totalTransitions);
  });

  it("records complete gate output histograms", () => {
    const result = runExperiment(gateConfig("unbalanced"));
    expect(result.rows.length).toBe(6);
    for (const row of result.rows) {
      if (row.kind !== "gate-distribution") {
        throw new Error("unexpected gate row kind");
      }
      const total = row.counts.reduce((sum, entry) => sum + entry.count, 0);
      expect(total).toBe(row.samples);
    }
    if (result.summary.kind !== "gate-distribution") {
      throw new Error("unexpected summary kind");
    }
    expect(result.summary.gateCount).toBe(6);
    expect(result.summary.totalSamples).toBe(240);
  });

  it("runs all four kinds in both systems", () => {
    for (const system of SYSTEMS) {
      const configs: ExperimentConfig[] = [
        radixConfig(system),
        arithmeticConfig(31, system),
        sequentialConfig(system),
        gateConfig(system),
      ];
      for (const config of configs) {
        const result = runExperiment(config);
        expect(result.config.kind).toBe(config.kind);
        expect(result.config.system).toBe(system);
        expect(result.rows.length).toBeGreaterThan(0);
        expect(result.digest).toMatch(/^[0-9a-f]{8}$/);
      }
    }
  });

  it("runs every research preset in both systems", () => {
    expect(RESEARCH_EXPERIMENT_PRESETS.length).toBeGreaterThanOrEqual(3);
    const kinds = new Set(RESEARCH_EXPERIMENT_PRESETS.map((p) => p.kind));
    expect(kinds.size).toBe(4);
    for (const preset of RESEARCH_EXPERIMENT_PRESETS) {
      for (const system of SYSTEMS) {
        const result = runExperiment(withSystem(preset, system));
        expect(result.config.system).toBe(system);
        expect(result.rows.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("runParameterSweep", () => {
  it("collects runs, results and a comparison table deterministically", () => {
    const configs: ExperimentConfig[] = [
      radixConfig("balanced"),
      arithmeticConfig(77, "unbalanced"),
      gateConfig("unbalanced"),
    ];
    const report = runParameterSweep(configs);
    expect(report.runs).toHaveLength(3);
    expect(report.results).toHaveLength(3);
    expect(report.comparison).toHaveLength(3);
    expect(report.digest).toMatch(/^[0-9a-f]{8}$/);
    expect(report.runs.map((run) => run.id)).toEqual(
      configs.map((config) => config.id),
    );
    expect(report.comparison[0].metrics.maxStates).toBe(3 ** 8);
    expect(report.comparison[1].metrics.totalMismatches).toBe(0);
    expect(isDeepFrozen(report)).toBe(true);

    const again = runParameterSweep(configs);
    expect(again.digest).toBe(report.digest);
  });

  it("rejects empty sweep input", () => {
    expect(() => runParameterSweep([])).toThrow(/at least one/);
  });
});

describe("serialization", () => {
  it("round-trips a result through canonical JSON", () => {
    const result = runExperiment(arithmeticConfig(314, "unbalanced"));
    const json = serializeExperimentResult(result);
    const restored = deserializeExperimentResult(json);
    expect(restored).toEqual(result);
    expect(serializeExperimentResult(restored)).toBe(json);
    expect(isDeepFrozen(restored)).toBe(true);
  });

  it("rejects invalid JSON and missing fields", () => {
    expect(() => deserializeExperimentResult("{not json")).toThrow(
      /invalid experiment JSON/,
    );
    const result = runExperiment(radixConfig());
    const json = serializeExperimentResult(result);
    const missingSchema = parseJsonObject(json);
    delete missingSchema.schemaVersion;
    expect(() =>
      deserializeExperimentResult(JSON.stringify(missingSchema)),
    ).toThrow(/missing schemaVersion/);
    const missingSummary = parseJsonObject(json);
    delete missingSummary.summary;
    expect(() =>
      deserializeExperimentResult(JSON.stringify(missingSummary)),
    ).toThrow(/summary must be an object/);
  });

  it("rejects unsupported schema versions", () => {
    const result = runExperiment(radixConfig());
    const obj = parseJsonObject(serializeExperimentResult(result));
    obj.schemaVersion = 999;
    expect(() => deserializeExperimentResult(JSON.stringify(obj))).toThrow(
      /unsupported experiment schemaVersion/,
    );
  });

  it("rejects tampered digests and tampered rows", () => {
    const result = runExperiment(arithmeticConfig(17));
    const json = serializeExperimentResult(result);
    const tamperedDigest = parseJsonObject(json);
    tamperedDigest.digest = "00000000";
    expect(() =>
      deserializeExperimentResult(JSON.stringify(tamperedDigest)),
    ).toThrow(/digest mismatch/);

    const tamperedRows = parseJsonObject(json);
    const rows = tamperedRows.rows;
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error("expected serialized rows");
    }
    const row = rows[0];
    if (row === null || typeof row !== "object" || Array.isArray(row)) {
      throw new Error("expected a serialized row object");
    }
    (row as Record<string, unknown>).sum = 999999999;
    expect(() =>
      deserializeExperimentResult(JSON.stringify(tamperedRows)),
    ).toThrow(/digest mismatch/);
  });
});

describe("verifyReproducibility", () => {
  it("re-runs a config and confirms bit-for-bit equality", () => {
    const result = runExperiment(arithmeticConfig(9));
    const report = verifyReproducibility(result, arithmeticConfig(9));
    expect(report).toEqual({
      reproducible: true,
      digestMatch: true,
      diffs: [],
    });

    const rerun = runExperiment(arithmeticConfig(9));
    const fromResult = verifyReproducibility(result, rerun);
    expect(fromResult.reproducible).toBe(true);
    expect(fromResult.digestMatch).toBe(true);
    expect(fromResult.diffs).toEqual([]);
  });

  it("detects mismatches with path-level diffs", () => {
    const first = runExperiment(arithmeticConfig(9));
    const second = runExperiment(arithmeticConfig(10));
    const report = verifyReproducibility(first, second);
    expect(report.reproducible).toBe(false);
    expect(report.digestMatch).toBe(false);
    expect(report.diffs.length).toBeGreaterThan(0);
    expect(report.diffs.some((diff) => diff.startsWith("config.seed"))).toBe(
      true,
    );
  });
});

describe("research presets", () => {
  it("exposes the required preset names and a frozen array", () => {
    const names = RESEARCH_EXPERIMENT_PRESETS.map((preset) => preset.name);
    expect(names).toContain("Radix Economy Sweep (1–8 trits)");
    expect(
      names.some((name) =>
        name.startsWith("Balanced vs Unbalanced Carry/Overflow Sweep"),
      ),
    ).toBe(true);
    expect(names).toContain("Sequential Preset Activity Benchmark");
    expect(isDeepFrozen(RESEARCH_EXPERIMENT_PRESETS)).toBe(true);
    for (const preset of RESEARCH_EXPERIMENT_PRESETS) {
      expect(preset.schemaVersion).toBe(EXPERIMENT_SCHEMA_VERSION);
      expect(preset.seed).toBeGreaterThanOrEqual(0);
    }
  });
});
