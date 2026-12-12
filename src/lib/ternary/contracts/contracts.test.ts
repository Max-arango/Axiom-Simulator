import { describe, expect, it } from "vitest";
import {
  CIRCUIT_SCHEMA_VERSION,
  DEFAULT_ARITHMETIC_POLICY,
  DEFAULT_REPRESENTATION_CONFIG,
  DEFAULT_TRYTE_WIDTH,
  MAX_WORD_WIDTH,
  arithmeticPolicySchema,
  circuitV1Schema,
  executionTraceSchema,
  experimentRecordSchema,
  isTritValueForSystem,
  isValidWordWidth,
  operatorDescriptorSchema,
  parseLegacyCircuitPayload,
  parseVersionedCircuit,
  representationConfigSchema,
  serializeVersionedCircuit,
  tritSchema,
  tritWordSchema,
  tryteSchema,
  validateArithmeticPolicy,
  validateRepresentationConfig,
  validateTritSystem,
  versionedExecutionTraceV1Schema,
  versionedExperimentRecordV1Schema,
  wordWidthSchema,
  type VersionedCircuitV1,
} from "./index.ts";

function validCircuit(): Record<string, unknown> {
  return {
    system: "balanced",
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "G", kind: "gate", gate: "SUM" },
      { id: "O", kind: "output", label: "out" },
    ],
    edges: [
      { from: "A", to: "G", port: 0 },
      { from: "B", to: "G", port: 1 },
      { from: "G", to: "O", port: 0 },
    ],
    inputs: { A: 1, B: -1 },
  };
}

function validVersionedCircuit(): VersionedCircuitV1 {
  return {
    schemaVersion: CIRCUIT_SCHEMA_VERSION,
    circuit: validCircuit() as VersionedCircuitV1["circuit"],
  };
}

describe("trit and word schemas", () => {
  it("accepts both canonical digit systems", () => {
    expect(tritSchema.safeParse(-1).success).toBe(true);
    expect(tritSchema.safeParse(0).success).toBe(true);
    expect(tritSchema.safeParse(1).success).toBe(true);
    expect(tritSchema.safeParse(2).success).toBe(true);
    expect(tritSchema.safeParse(3).success).toBe(false);
    expect(tritSchema.safeParse(-2).success).toBe(false);
  });

  it("accepts a well-formed balanced six-trit word", () => {
    const word = { system: "balanced", width: 6, trits: [-1, 0, 1, 1, -1, 0] };
    expect(tritWordSchema.safeParse(word).success).toBe(true);
  });

  it("rejects trits length that does not match width", () => {
    const word = { system: "balanced", width: 6, trits: [0, 1] };
    expect(tritWordSchema.safeParse(word).success).toBe(false);
  });

  it("rejects digits that are illegal for the declared system", () => {
    expect(
      tritWordSchema.safeParse({ system: "unbalanced", width: 2, trits: [-1, 2] })
        .success,
    ).toBe(false);
    expect(
      tritWordSchema.safeParse({ system: "balanced", width: 2, trits: [2, 0] })
        .success,
    ).toBe(false);
  });

  it("enforces the six-trit tryte default", () => {
    expect(tryteSchema.safeParse({ system: "balanced", width: 6, trits: [0, 0, 0, 0, 0, 0] }).success).toBe(true);
    expect(tryteSchema.safeParse({ system: "balanced", width: 5, trits: [0, 0, 0, 0, 0] }).success).toBe(false);
    expect(DEFAULT_TRYTE_WIDTH).toBe(6);
  });

  it("validates word widths within the safe range", () => {
    expect(wordWidthSchema.safeParse(1).success).toBe(true);
    expect(wordWidthSchema.safeParse(MAX_WORD_WIDTH).success).toBe(true);
    expect(wordWidthSchema.safeParse(0).success).toBe(false);
    expect(wordWidthSchema.safeParse(MAX_WORD_WIDTH + 1).success).toBe(false);
    expect(wordWidthSchema.safeParse(2.5).success).toBe(false);
  });
});

describe("representation, operator and record schemas", () => {
  it("accepts and rejects representation configs", () => {
    expect(representationConfigSchema.safeParse({ system: "unbalanced", width: 6 }).success).toBe(true);
    expect(representationConfigSchema.safeParse({ system: "balanced", width: 0 }).success).toBe(false);
    expect(representationConfigSchema.safeParse({ system: "ternary", width: 6 }).success).toBe(false);
  });

  it("accepts a well-formed operator descriptor and rejects bad tags", () => {
    const op = {
      id: "op.K3.and",
      name: "AND",
      family: "K3",
      systems: ["balanced", "unbalanced"],
      arity: 2,
      description: "Kleene conjunction",
    };
    expect(operatorDescriptorSchema.safeParse(op).success).toBe(true);
    expect(operatorDescriptorSchema.safeParse({ ...op, systems: [] }).success).toBe(false);
    expect(operatorDescriptorSchema.safeParse({ ...op, family: "boolean" }).success).toBe(false);
    expect(operatorDescriptorSchema.safeParse({ ...op, arity: 3 }).success).toBe(false);
  });

  it("accepts a valid execution trace and rejects bad states", () => {
    const trace = {
      id: "trace-1",
      circuitId: "circuit-1",
      state: "halted",
      steps: [{ index: 0, nodeId: "A", values: { A: 1, G: -1 }, clock: 0 }],
    };
    expect(executionTraceSchema.safeParse(trace).success).toBe(true);
    expect(executionTraceSchema.safeParse({ ...trace, state: "done" }).success).toBe(false);
    expect(executionTraceSchema.safeParse({ ...trace, steps: [{ index: -1, values: {} }] }).success).toBe(false);
  });

  it("accepts a valid experiment record and rejects missing fields", () => {
    const experiment = {
      id: "exp-1",
      question: "Does width change carry count?",
      hypothesis: "Wider words carry less often.",
      parameters: { width: 6 },
      engineVersion: "0.1.0",
      metrics: { carries: 2 },
    };
    expect(experimentRecordSchema.safeParse(experiment).success).toBe(true);
    expect(experimentRecordSchema.safeParse({ ...experiment, question: "" }).success).toBe(false);
    expect(experimentRecordSchema.safeParse({ ...experiment, metrics: { carries: "2" } }).success).toBe(false);
  });
});

describe("policy contracts", () => {
  it("exposes balanced six-trit defaults", () => {
    expect(DEFAULT_REPRESENTATION_CONFIG).toEqual({ system: "balanced", width: 6 });
    expect(DEFAULT_ARITHMETIC_POLICY).toEqual({ overflow: "extend", divByZero: "error" });
  });

  it("checks trit membership without doing arithmetic", () => {
    expect(isTritValueForSystem(-1, "balanced")).toBe(true);
    expect(isTritValueForSystem(2, "balanced")).toBe(false);
    expect(isTritValueForSystem(2, "unbalanced")).toBe(true);
    expect(isTritValueForSystem(3, "unbalanced")).toBe(false);
    expect(isTritValueForSystem(1.5, "unbalanced")).toBe(false);
    expect(isTritValueForSystem("1", "unbalanced")).toBe(false);
  });

  it("checks width bounds", () => {
    expect(isValidWordWidth(1)).toBe(true);
    expect(isValidWordWidth(MAX_WORD_WIDTH)).toBe(true);
    expect(isValidWordWidth(0)).toBe(false);
    expect(isValidWordWidth(MAX_WORD_WIDTH + 1)).toBe(false);
    expect(isValidWordWidth(1.2)).toBe(false);
    expect(isValidWordWidth("6")).toBe(false);
  });

  it("validates arithmetic policies including all enum values", () => {
    for (const overflow of ["wrap", "saturate", "extend"] as const) {
      for (const divByZero of ["error", "zero"] as const) {
        expect(arithmeticPolicySchema.safeParse({ overflow, divByZero }).success).toBe(true);
      }
    }
    expect(validateArithmeticPolicy({ overflow: "extend", divByZero: "error" }).ok).toBe(true);
    expect(validateArithmeticPolicy({ overflow: "clip", divByZero: "error" }).ok).toBe(false);
    expect(validateArithmeticPolicy({ overflow: "wrap", divByZero: "nan" }).ok).toBe(false);
    expect(validateArithmeticPolicy({ overflow: "wrap" }).ok).toBe(false);
  });

  it("validates representation configs and system tags", () => {
    expect(validateRepresentationConfig({ system: "balanced", width: 6 }).ok).toBe(true);
    expect(validateRepresentationConfig({ system: "balanced", width: 99 }).ok).toBe(false);
    expect(validateTritSystem("unbalanced").ok).toBe(true);
    expect(validateTritSystem("base3").ok).toBe(false);
  });
});

describe("versioned circuit serialization", () => {
  it("parses a valid versioned circuit object and a JSON string", () => {
    const doc = validVersionedCircuit();
    const fromObject = parseVersionedCircuit(doc);
    expect(fromObject.ok).toBe(true);
    const fromString = parseVersionedCircuit(JSON.stringify(doc));
    expect(fromString.ok).toBe(true);
  });

  it("rejects missing, unknown and non-literal schemaVersion", () => {
    const circuit = validCircuit();
    expect(parseVersionedCircuit({ circuit }).ok).toBe(false);
    expect(parseVersionedCircuit({ schemaVersion: 2, circuit }).ok).toBe(false);
    expect(parseVersionedCircuit({ schemaVersion: "1", circuit }).ok).toBe(false);
  });

  it("rejects malformed JSON", () => {
    const result = parseVersionedCircuit("{not json");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("invalid JSON");
  });

  it("rejects out-of-range and wrong-system trits", () => {
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: { ...validCircuit(), inputs: { A: 5, B: 0 } },
      }).ok,
    ).toBe(false);
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: {
          system: "unbalanced",
          nodes: [{ id: "A", kind: "input" }],
          edges: [],
          inputs: { A: -1 },
        },
      }).ok,
    ).toBe(false);
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: {
          system: "balanced",
          nodes: [{ id: "A", kind: "input" }],
          edges: [],
          inputs: { A: 2 },
        },
      }).ok,
    ).toBe(false);
  });

  it("rejects unknown input ids, duplicate node ids and dangling edges", () => {
    const base = validCircuit();
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: { ...base, inputs: { A: 1, B: 0, Z: 1 } },
      }).ok,
    ).toBe(false);
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: {
          ...base,
          nodes: [
            { id: "A", kind: "input" },
            { id: "A", kind: "input" },
          ],
          edges: [],
          inputs: { A: 0 },
        },
      }).ok,
    ).toBe(false);
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: { ...base, edges: [{ from: "A", to: "Z", port: 0 }] },
      }).ok,
    ).toBe(false);
  });

  it("rejects bad ports and gate-less gate nodes", () => {
    expect(
      parseVersionedCircuit({
        schemaVersion: 1,
        circuit: { ...validCircuit(), edges: [{ from: "A", to: "G", port: 2 }] },
      }).ok,
    ).toBe(false);
    expect(circuitV1Schema.safeParse({
      system: "balanced",
      nodes: [{ id: "G", kind: "gate" }],
      edges: [],
      inputs: {},
    }).success).toBe(false);
  });

  it("round-trips serialize → parse", () => {
    const doc = validVersionedCircuit();
    const json = serializeVersionedCircuit(doc);
    const parsed = parseVersionedCircuit(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toEqual(doc);
  });

  it("throws when serializing an invalid document", () => {
    expect(() =>
      serializeVersionedCircuit({
        schemaVersion: 1,
        circuit: { ...validCircuit(), inputs: { A: 9, B: 0 } },
      } as unknown as VersionedCircuitV1),
    ).toThrow();
  });
});

describe("legacy localStorage compatibility", () => {
  it("upgrades a raw legacy circuit object", () => {
    const result = parseLegacyCircuitPayload(validCircuit());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.schemaVersion).toBe(1);
  });

  it("upgrades the existing { version: 1, circuit } envelope", () => {
    const result = parseLegacyCircuitPayload({ version: 1, circuit: validCircuit() });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.circuit.inputs).toEqual({ A: 1, B: -1 });
  });

  it("rejects an unsupported legacy version and non-object payloads", () => {
    expect(parseLegacyCircuitPayload({ version: 2, circuit: validCircuit() }).ok).toBe(false);
    expect(parseLegacyCircuitPayload("[]").ok).toBe(false);
    expect(parseLegacyCircuitPayload("{bad").ok).toBe(false);
  });
});

describe("versioned trace and experiment envelopes", () => {
  it("parses a V1 execution trace", () => {
    const trace = {
      id: "trace-1",
      circuitId: "circuit-1",
      state: "halted",
      steps: [{ index: 0, values: { A: 1 } }],
    };
    expect(versionedExecutionTraceV1Schema.safeParse({ schemaVersion: 1, trace }).success).toBe(true);
    expect(versionedExecutionTraceV1Schema.safeParse({ trace }).success).toBe(false);
  });

  it("parses a V1 experiment record", () => {
    const experiment = {
      id: "exp-1",
      question: "q",
      hypothesis: "h",
      parameters: {},
      engineVersion: "0.1.0",
      metrics: {},
    };
    expect(versionedExperimentRecordV1Schema.safeParse({ schemaVersion: 1, experiment }).success).toBe(true);
    expect(versionedExperimentRecordV1Schema.safeParse({ schemaVersion: 2, experiment }).success).toBe(false);
  });
});
